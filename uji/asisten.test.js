import test from "node:test";
import assert from "node:assert/strict";
import { BATAS_PENGGUNA, BATAS_SEMUA, bacaJawaban, bacaJawabanUang, bacaObrolan, obrolanJanggal, pakaiJatah, rapikanPercakapan, susunPerintah, susunPerintahObrolan, susunPerintahUang } from "../api/_asisten.js";

const KAMIS = new Date("2026-12-24T08:00:00Z");   // 15.00 WIB
const baca = (isi) => bacaJawaban(JSON.stringify(isi), KAMIS);

test("perintah memakai tanggal dan jam Indonesia", () => {
  const p = susunPerintah(new Date("2026-12-24T18:30:00Z"));   // sudah Jumat di Indonesia
  assert.match(p, /jam 01:30 WIB/);
  assert.match(p, /Jumat = 2026-12-25 \(hari ini\)/);
  assert.match(p, /Senin = 2026-12-28/);
});

test("jawaban lengkap terbaca walau dibungkus teks lain", () => {
  const isi = { judul: "Meeting", deadline: "2026-12-25", jam: "15:00", modal: 150000, kantong: "Dompet", kategori: "Kerja" };
  assert.deepEqual(bacaJawaban("```json\n" + JSON.stringify(isi) + "\n```", KAMIS), {
    judul: "Meeting", deskripsi: "", deadline: "2026-12-25", jam: "15:00", modal: 150000,
    kantong: "Dompet", prioritas: "sedang", kategori: "Kerja", ulang: "tidak"
  });
});

test("isi yang salah dibuang, bukan dipercaya", () => {
  const t = baca({ judul: "x".repeat(200), deadline: "2026-02-31", jam: "25:00", modal: -5, prioritas: "super", kategori: 1, ulang: "bulanan" });
  assert.equal(t.judul.length, 100);
  assert.deepEqual([t.deadline, t.jam, t.modal, t.prioritas, t.kategori, t.ulang], [null, null, 0, "sedang", "Lainnya", "tidak"]);
  assert.equal(baca({ judul: "a", deadline: "2026-12-21" }).deadline, null);   // sudah lewat
  assert.equal(baca({ judul: "a", deadline: "2026-12-25", jam: "25:00" }).jam, null);
  assert.equal(baca({ judul: " " }), null);
  assert.equal(bacaJawaban("Maaf, saya tidak bisa.", KAMIS), null);
  assert.equal(bacaJawaban("", KAMIS), null);
});

test("tanggal dihitung server dari nama hari atau angka tanggal", () => {
  const mulai = (isi) => {
    const t = bacaJawaban(JSON.stringify({ judul: "Piket", deadline: null, ...isi }), KAMIS);
    return [t.deadline, t.jam, t.ulang].join(" ");
  };
  const jumat = { ulang: "mingguan", hari: "Jumat", jam: "07:00" };
  assert.equal(mulai(jumat), "2026-12-25 07:00 mingguan");                                 // AI lupa tanggal
  assert.equal(mulai({ ...jumat, deadline: "2027-01-01" }), "2026-12-25 07:00 mingguan");  // AI loncat seminggu
  assert.equal(mulai({ ...jumat, hari: null, deadline: "2027-01-08" }), "2027-01-08 07:00 mingguan");
  assert.equal(mulai({ ...jumat, deadline: "2027-01-08" }), "2027-01-08 07:00 mingguan");  // "mulai 8 Januari"
  assert.equal(mulai({ ...jumat, angkaTanggal: 8, deadline: "2027-01-01" }), "2027-01-08 07:00 mingguan");
  assert.equal(bacaJawaban('"judul": "Dokter", "deadline": "2027-01-03"', KAMIS).deadline, "2027-01-03");   // tanpa { }
  assert.equal(mulai({ hari: "Senin", deadline: "2027-01-04" }), "2026-12-28  tidak");
  assert.equal(mulai({ hari: "Kamis", jam: "17:00" }), "2026-12-24 17:00 tidak");
  assert.equal(mulai({ hari: "Kamis", jam: "07:00" }), "2026-12-31 07:00 tidak");
  assert.equal(mulai({ ulang: "harian", jam: "05:00" }), "2026-12-25 05:00 harian");
  assert.equal(mulai({ ulang: "bulanan", angkaTanggal: 5, deadline: "2026-12-31" }), "2027-01-05  bulanan");
  assert.equal(mulai({ angkaTanggal: 5, deadline: "2027-03-05" }), "2027-03-05  tidak");   // bulannya disebut
  assert.equal(mulai({ ulang: "bulanan", angkaTanggal: 31 }), "2026-12-31  bulanan");
  assert.equal(mulai({ ulang: "mingguan", hari: "entah" }), "  tidak");
  assert.equal(mulai({}), "  tidak");
});

test("catatan uang: tanggal ke belakang, isi diperiksa", () => {
  const p = susunPerintahUang(KAMIS);
  assert.match(p, /Rabu = 2026-12-23 \(kemarin\)/);
  assert.doesNotMatch(p, /besok/);

  const uang = (isi) => bacaJawabanUang(JSON.stringify({ jenis: "keluar", jumlah: 50000, ...isi }), KAMIS);
  assert.deepEqual(uang({ kantong: "Dompet", keKantong: "Bank", catatan: "Bensin", tanggal: "2026-12-23" }),
    { jenis: "keluar", jumlah: 50000, kantong: "Dompet", keKantong: "", catatan: "Bensin", tanggal: "2026-12-23" });
  assert.equal(uang({ jenis: "pindah", keKantong: "Bank" }).keKantong, "Bank");
  assert.equal(uang({ tanggal: "2026-12-30" }).tanggal, "2026-12-24");   // belum terjadi
  assert.equal(uang({ hari: "Senin", tanggal: "2026-12-14" }).tanggal, "2026-12-21");   // AI loncat seminggu
  assert.equal(uang({ angkaTanggal: 20, tanggal: "2026-12-13" }).tanggal, "2026-12-20");
  assert.equal(uang({ angkaTanggal: 20, tanggal: "2026-11-20" }).tanggal, "2026-11-20");
  assert.equal(uang({ hari: "Kamis" }).tanggal, "2026-12-24");
  for (const rusak of [{ jumlah: null }, { jumlah: -1 }, { jumlah: 1.5 }, { jenis: "hibah" }]) assert.equal(uang(rusak), null);
  assert.equal(bacaJawabanUang("maaf", KAMIS), null);
});

test("obrolan: percakapan dirapikan, aksi diperiksa satu per satu", () => {
  assert.equal(rapikanPercakapan([{ dari: "aku", teks: " halo " }]), "PESAN TERBARU:\nhalo");
  assert.equal(rapikanPercakapan([{ dari: "aku", teks: "beli bensin" }, { dari: "asisten", teks: "Berapa?" }, { dari: "aku", teks: "20 ribu" }]),
    "PERCAKAPAN SEBELUMNYA:\nPengguna: beli bensin\nAsisten: Berapa?\n\nPESAN TERBARU:\n20 ribu");
  const banyak = Array.from({ length: 30 }, (_, i) => ({ dari: "aku", teks: "p" + i }));
  assert.ok(!rapikanPercakapan(banyak).includes("p19\n") && rapikanPercakapan(banyak).includes("p20\n"));
  for (const rusak of [undefined, "x", [], [null], [{ dari: "asisten", teks: "a" }], [{ dari: "aku", teks: "x".repeat(301) }]]) {
    assert.equal(rapikanPercakapan(rusak), null);
  }

  const obrolan = (isi) => bacaObrolan(JSON.stringify(isi), KAMIS);
  const hasil = obrolan({ balasan: "", aksi: [
    { aksi: "tugas", judul: "Les", hari: "Senin" }, { aksi: "uang", jenis: "keluar", jumlah: 20000, catatan: "Bensin" },
    { aksi: "uang", jenis: "keluar", jumlah: null }, { aksi: "selesai", judul: "PKL" }, { aksi: "lihat", tentang: "saldo" }
  ] });
  assert.deepEqual(hasil.aksi.map((a) => a.aksi), ["tugas", "uang", "selesai", "lihat"]);
  assert.deepEqual([hasil.aksi[0].deadline, hasil.aksi[1].tanggal], ["2026-12-28", "2026-12-24"]);
  assert.deepEqual(obrolan({ balasan: "Hai", aksi: [{ aksi: "hapus" }, { aksi: "constructor" }, null, { aksi: "lihat", tentang: "rahasia" }] }), { balasan: "Hai", aksi: [] });
  assert.deepEqual(bacaObrolan("Halo juga!", KAMIS), { balasan: "Halo juga!", aksi: [] });
  assert.equal(bacaObrolan('"balasan": "", "aksi": [{"aksi": "selesai", "judul": "PKL"}]', KAMIS).aksi[0].judul, "PKL");   // tanpa { }
  assert.equal(obrolan({ balasan: "Sudah kucatat!", aksi: [{ aksi: "selesai", judul: "PKL" }] }).balasan, "");
  assert.equal(obrolan({ balasan: "Jajannya berapa?", aksi: [{ aksi: "selesai", judul: "PKL" }] }).balasan, "Jajannya berapa?");

  assert.equal(obrolan({ balasan: "Santai, udah kusembunyikan tugasnya", aksi: [] }), null);   // mengaku-ngaku
  assert.equal(obrolan({ balasan: "...", aksi: [] }), null);

  // Penjelasan panjang tidak dipotong, boleh menyebut "sudah dicatat", dan tidak ditanyakan ulang
  const panduan = "• Tugas yang sudah dicatat bisa diedit.\n".repeat(50).trim();
  assert.equal(obrolan({ balasan: panduan, aksi: [] }).balasan, panduan);
  assert.equal(bacaObrolan('{"balasan": "Satu\nDua", "aksi": []}', KAMIS).balasan, "Satu\nDua");   // baris baru mentah
  assert.match(obrolan({ balasan: "Ini kalimat utuh. ".repeat(400), aksi: [] }).balasan, /utuh\.$/);

  const janggal = (isi, teks) => obrolanJanggal(isi && obrolan(isi), rapikanPercakapan([{ dari: "aku", teks }]));
  const les = { balasan: "", aksi: [{ aksi: "tugas", judul: "Les" }] };
  assert.equal(janggal(null, "halo"), true);
  assert.equal(janggal(les, "Besok les"), true);
  assert.equal(janggal(les, "ingatkan les"), false);
  assert.equal(janggal({ balasan: "Semangat!", aksi: [] }, "PKL udah kelar"), true);
  assert.equal(janggal({ balasan: "Halo!", aksi: [] }, "halo"), false);
  assert.equal(janggal({ balasan: "Coba buka Keuangan", aksi: [] }, "saldo berapa"), true);

  for (const rusak of ["", '{"balasan": "terpot', "{}"]) assert.equal(bacaObrolan(rusak, KAMIS), null);
  assert.match(susunPerintahObrolan(KAMIS), /Rabu = 2026-12-23 \(kemarin\)[\s\S]*"kategori"[\s\S]*"keKantong"/);
});

function dbPalsu(data = {}) {
  const dokumen = (id) => ({ id });
  return {
    data,
    collection: () => ({ doc: dokumen }),
    runTransaction: (f) => f({
      get: async ({ id }) => ({ exists: id in data, data: () => data[id] }),
      set: (ref, isi) => { data[ref.id] = isi; }
    })
  };
}

test("jatah harian per pengguna, dan kembali penuh besoknya", async () => {
  const db = dbPalsu();
  for (let i = 1; i <= BATAS_PENGGUNA; i++) assert.equal(await pakaiJatah(db, "a", "2026-12-24"), BATAS_PENGGUNA - i);
  assert.equal(await pakaiJatah(db, "a", "2026-12-24"), null);
  assert.equal(await pakaiJatah(db, "b", "2026-12-24"), BATAS_PENGGUNA - 1);
  assert.equal(await pakaiJatah(db, "a", "2026-12-25"), BATAS_PENGGUNA - 1);
});

test("jatah semua akun membatasi pengguna baru juga", async () => {
  const db = dbPalsu({ _semua: { hari: "2026-12-24", jumlah: BATAS_SEMUA } });
  assert.equal(await pakaiJatah(db, "baru", "2026-12-24"), null);
  assert.equal(db.data.baru, undefined);
});
