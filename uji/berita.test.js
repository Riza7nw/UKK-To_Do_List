import assert from "node:assert/strict";
import { test } from "node:test";
import { bacaObrolan } from "../server/asisten.js";
import { bacaRss, kataBerita, susunBahanBerita, susunHarga, tambahSumber } from "../server/berita.js";

const KINI = new Date("2026-12-27T03:00:00Z");
const butir = (judul, tautan, terbit = "Sat, 26 Dec 2026 01:00:00 GMT", lain = "") => `<item><title>${judul}</title><link>${tautan}</link><pubDate>${terbit}</pubDate>${lain}</item>`;

test("berita: RSS dibaca, alamat asli diambil, isi aneh dilewati", () => {
  const hasil = bacaRss(butir("Bitcoin &amp; emas - Kompas", "http://www.bing.com/news/apiclick.aspx?a=1&amp;url=https%3a%2f%2fkompas.com%2fa_(b)", undefined,
    "<description>&lt;b&gt;Turun&lt;/b&gt; 2%</description><News:Source>Kompas</News:Source>")
    + butir("Jahat", "javascript:alert(1)") + butir("Tanpa https", "http://x.com/a") + butir("Tanpa tanggal", "https://x.com/a", "kapan"), KINI);
  assert.deepEqual(hasil, [{ judul: "Bitcoin & emas", sumber: "Kompas", ringkas: "Turun 2%", url: "https://kompas.com/a_%28b%29", tanggal: "2026-12-26" }]);
  assert.deepEqual(bacaRss("<html>bukan rss</html>", KINI), []);
});

test("berita: yang lama dibuang jika yang baru cukup", () => {
  const lama = butir("Lama", "https://x.com/l", "Mon, 05 Jan 2026 01:00:00 GMT");
  const baru = [1, 2, 3].map((n) => butir("Baru " + n, "https://x.com/" + n)).join("");
  assert.equal(bacaRss(lama + baru, KINI).length, 3);
  assert.equal(bacaRss(lama, KINI).length, 1);
});

test("berita: nomor sumber diurutkan ulang dan tautannya ditambahkan", () => {
  const berita = ["A", "B", "C"].map((n) => ({ judul: "Judul " + n, sumber: n, url: "https://x.com/" + n, tanggal: "2026-12-26", ringkas: "" }));
  assert.equal(tambahSumber("Satu [3]. Dua [1, 25 Des 2026, 3] [9].", berita), "Satu [1]. Dua [2] [1].\n\nSumber:\n1. [C: Judul C](https://x.com/C)\n2. [A: Judul A](https://x.com/A)");
  assert.equal(tambahSumber("Kosong", []), "Kosong");
  assert.match(susunBahanBerita("PESAN TERBARU:\nx", "k", { berita, harga: "" }), /^HASIL PENCARIAN "k":\n\[1\] 2026-12-26 \| A \| Judul A\n/);
});

test("berita: harga pasar dan aksi cari", () => {
  assert.equal(susunHarga({ bitcoin: { idr: 9e8, usd: 5e4, usd_24h_change: -1.25 } }), "Bitcoin Rp900.000.000 ($50.000), turun 1,3% dalam 24 jam");
  assert.deepEqual(bacaObrolan('{"balasan":"","aksi":[{"aksi":"cari","kata":"bitcoin turun"},{"aksi":"cari"}]}', KINI).aksi, [{ aksi: "cari", kata: "bitcoin turun" }]);
});

test("berita: permintaan yang jelas langsung dicari, sisanya diserahkan ke AI", () => {
  const cari = (teks) => kataBerita("PERCAKAPAN SEBELUMNYA:\nPengguna: berita emas\n\nPESAN TERBARU:\n" + teks);
  assert.equal(cari("Coba carikan informasi kenapa Bitcoin turun"), "Bitcoin turun");
  assert.equal(cari("Oke coba cek harga grafik Bitcoin terkini"), "harga Bitcoin");
  assert.equal(cari("ada berita gempa di indonesia ga minggu ini"), "gempa di indonesia");
  assert.equal(cari("coba cari yang lebih baru lagi dong"), "emas");
  assert.equal(cari("dolar lagi naik ya? cari tau dong"), "dolar naik");
  assert.equal(kataBerita("PERCAKAPAN SEBELUMNYA:\nPengguna: saldoku berapa\n\nPESAN TERBARU:\ncoba cari lagi"), null);
  for (const teks of ["kenapa pengeluaranku naik", "besok les jam 4", "cariin tugas matematika", "carikan transaksi bensin", "besok cari berita di koran", "tugas baca berita ekonomi", "tadi beli koran berita 5 ribu", "kenapa turun"]) assert.equal(cari(teks), null, teks);
});

test("berita: panggilan alat palsu dari AI diubah menjadi pencarian", () => {
  const cari = (teks) => bacaObrolan(teks, KINI)?.aksi[0]?.kata;
  assert.equal(cari("[web_search: gempa bumi Indonesia] (not executed: the limit was reached)"), "gempa bumi Indonesia");
  assert.equal(cari("<tool_call>\n<search><args>\n<query>Bitcoin news</query></args></search></tool_call>"), "Bitcoin news");
  assert.equal(cari("<tool_call>\n<function=web_search>\n<parameter=query>\nBitcoin drop\n</parameter>"), "Bitcoin drop");
  assert.equal(bacaObrolan("<tool_call></tool_call>", KINI), null);
});
