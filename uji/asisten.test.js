import test from "node:test";
import { dbPalsu } from "./db-palsu.js";
import assert from "node:assert/strict";
import { SEKARANG, BATAS_PENGGUNA, BATAS_SEMUA, BATAS_TOKEN, bacaData, bacaJawaban, bacaJawabanUang, bacaObrolan, bakukan, balasanSementara, catatPemakaian, mintaPanduan, mintaSaran, merujuk, lengkapiJam, obrolanJanggal, cadanganToken, pakaiJatah, perluLengkap, rapikanPercakapan, susunPerintah, susunPerintahObrolan, susunPerintahUang } from "../server/asisten.js";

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
  assert.doesNotMatch(p, /\(besok\)/);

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
  const banyak = Array.from({ length: 50 }, (_, i) => ({ dari: "aku", teks: "p" + i }));
  assert.ok(!rapikanPercakapan(banyak).includes("p19\n") && rapikanPercakapan(banyak).includes("p20\n"));
  assert.equal(rapikanPercakapan([{ dari: "aku", teks: "besok les", tanggal: "2026-12-23" }, { dari: "asisten", teks: "ok", tanggal: "2026-12-24" }, { dari: "aku", teks: "a", tanggal: "2026-12-24" }]),
    "PERCAKAPAN SEBELUMNYA:\nPengguna (2026-12-23): besok les\nAsisten: ok\n\nPESAN TERBARU:\na");
  for (const rusak of [undefined, "x", [], [null], [{ dari: "asisten", teks: "a" }], [{ dari: "aku", teks: "x".repeat(1201) }]]) {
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
  const [penuh, ringkas] = [susunPerintahObrolan(KAMIS), susunPerintahObrolan(KAMIS, false)];
  assert.ok(/CARA PAKAI:/.test(penuh) && /"aksi": "aset"/.test(penuh) && !/perluPanduan/.test(penuh));
  assert.ok(!/CARA PAKAI:|"aksi": "aset"/.test(ringkas) && /"perluPanduan"/.test(ringkas) && ringkas.length < penuh.length * 0.85);
  for (const teks of ["gimana cara bikin kantong", "jual semua emasku", "beli bitcoin 100 ribu", "beli logam mulia 2 gram"]) assert.ok(perluLengkap("PESAN TERBARU:\n" + teks), teks);
  for (const teks of ["besok les jam 4", "tadi beli bensin 20 ribu", "hapus semua tugas yang selesai"]) assert.ok(!perluLengkap("PESAN TERBARU:\n" + teks), teks);
  assert.ok(mintaPanduan('{"aksi":[{"aksi":"perluPanduan"}]}') && mintaPanduan('{"balasan":"TugasKu belum bisa mencatat aset itu","aksi":[]}'));
  assert.ok(!mintaPanduan('{"balasan":"Jajannya habis berapa?","aksi":[]}'));
  assert.match(penuh, /"kategori"[\s\S]*"keKantong"[\s\S]*Rabu = 2026-12-23 \(kemarin\)/);
  const tetap = (waktu) => susunPerintahObrolan(waktu).split(SEKARANG)[0];   // tidak boleh memuat jam atau tanggal, supaya diingat AI
  assert.equal(tetap(KAMIS), tetap(new Date(KAMIS.getTime() + 40 * 86400000)));
});

test("obrolan: hari yang disebut pengguna mengalahkan tanggal dari AI", () => {
  const tanggal = (teks, ...tugas) => bacaObrolan(JSON.stringify({ balasan: "", aksi: tugas.map((t) => ({ aksi: "tugas", judul: "Les", ...t })) }),
    KAMIS, "PERCAKAPAN SEBELUMNYA:\nPengguna: besok\n\nPESAN TERBARU:\n" + teks).aksi.map((a) => a.deadline + " " + a.jam).join();
  assert.equal(tanggal("Besok les jam 4", { deadline: "2026-12-24", jam: "16:00" }), "2026-12-25 16:00");
  assert.equal(tanggal("lusa les", {}), "2026-12-26 null");
  assert.equal(tanggal("Senin rapat jam 9", { jam: "09:00" }), "2026-12-28 09:00");
  assert.equal(tanggal("Senin rapat", { deadline: "2027-01-04" }), "2027-01-04 null");      // "Senin tanggal 4" dari AI dibiarkan
  assert.equal(tanggal("les minggu depan", { deadline: "2026-12-31" }), "2026-12-31 null");
  assert.equal(tanggal("besok les, lusa renang", { deadline: "2026-12-25" }, { deadline: "2026-12-26" }), "2026-12-25 null,2026-12-26 null");
  assert.equal(tanggal("besok atau lusa les", { deadline: "2026-12-26" }), "2026-12-26 null");
  const geser = (teks) => bacaObrolan('{"balasan":"","aksi":[{"aksi":"ubahTugas","judul":"les","geserHari":1}]}', KAMIS, "PESAN TERBARU:\n" + teks).aksi[0].ubah;
  assert.deepEqual([geser("undur les ke besok"), geser("les jadi hari senin"), geser("undur les sehari")],
    [{ deadline: "2026-12-25" }, { deadline: "2026-12-28" }, { geserHari: 1 }]);
  assert.equal(tanggal("jam 5 aja", { deadline: "2026-12-30" }), "2026-12-30 null");
});

test("obrolan: mengubah, menghapus, kantong, aset, batas, dan pengaturan", () => {
  const satu = (a) => bacaObrolan(JSON.stringify({ balasan: "", aksi: [a] }), KAMIS)?.aksi[0] ?? null;
  const ubah = (isi) => satu({ aksi: "ubahTugas", judul: "les", ...isi })?.ubah ?? null;
  assert.deepEqual(ubah({ jam: "17:00" }), { jam: "17:00" });   // tanggalnya tidak ikut berubah
  assert.deepEqual(ubah({ hari: "Jumat", deadline: "2027-01-01" }), { deadline: "2026-12-25" });
  assert.deepEqual(ubah({ geserHari: 7, ulang: "tidak", prioritas: "sedang" }), { geserHari: 7, prioritas: "sedang", ulang: "tidak" });
  assert.deepEqual(ubah({ kosongkan: ["jam", "judul", "modal"], modal: 5000 }), { modal: 5000, kosongkan: ["jam"] });
  for (const kosong of [{}, { jam: "25:00" }, { geserHari: 0 }, { kosongkan: ["selesai"] }, { selesai: true }]) assert.equal(ubah(kosong), null);
  assert.equal(satu({ aksi: "hapusTugas", judul: " " }), null);
  assert.equal(satu({ aksi: "statusTugas", judul: "les", status: "permanen" }), null);
  assert.deepEqual(satu({ aksi: "langkah", judul: "PKL", langkah: ["Bab 1", "", 3] }).langkah, ["Bab 1"]);
  assert.deepEqual(satu({ aksi: "tugas", judul: "Target", langkah: [{ teks: "Mandi", jam: "08:00" }, "Makan", { teks: "" }] }).jamLangkah, ["08:00", null]);
  assert.deepEqual(satu({ aksi: "banyakTugas", lakukan: "hapus", judul: ["Mandi", "", 1, "Makan"] }), { aksi: "banyakTugas", lakukan: "hapus", judul: ["Mandi", "Makan"] });

  assert.deepEqual(satu({ aksi: "ubahUang", cari: "bensin", jumlahBaru: 25000, tanggal: "2027-01-01" }),
    { aksi: "ubahUang", cari: "bensin", jumlah: 0, ubah: { jumlah: 25000 } });
  assert.equal(satu({ aksi: "ubahUang", cari: "bensin" }), null);
  assert.deepEqual(satu({ aksi: "hapusUang" }), { aksi: "hapusUang", cari: "", jumlah: 0 });

  assert.deepEqual(satu({ aksi: "buatKantong", nama: "Jajan", ikon: "🦄", saldo: 50000 }),
    { aksi: "buatKantong", nama: "Jajan", ikon: "💰", target: null, saldo: 50000 });
  assert.deepEqual(satu({ aksi: "ubahKantong", nama: "Jajan", target: 0 }).ubah, { target: null });
  assert.deepEqual(satu({ aksi: "ubahKantong", nama: "Jajan", saldo: 0 }).ubah, { saldo: 0 });
  assert.equal(satu({ aksi: "ubahKantong", nama: "Jajan", saldo: -9 }), null);
  assert.equal(satu({ aksi: "hapusKantong" }), null);

  assert.deepEqual(satu({ aksi: "aset", jenis: "beli", kode: "EMAS", banyak: 0.5, semua: true }), { aksi: "aset", jenis: "beli", kode: "EMAS",
    unit: 5e7, nilai: 0, semua: false, kantong: "", sudahPunya: false, tanggal: "2026-12-24" });
  for (const rusak of [{ kode: "DOGE", nilai: 1 }, { kode: "BTC" }, { kode: "BTC", banyak: -1 }, { kode: "BTC", banyak: 1e12 }]) {
    assert.equal(satu({ aksi: "aset", jenis: "beli", ...rusak }), null);
  }
  assert.deepEqual(satu({ aksi: "batas", jumlah: 0, periode: "abad", persen: 100 }), { aksi: "batas", jumlah: 0 });
  assert.deepEqual(satu({ aksi: "pengaturan", tema: "gelap", sensor: "ya", pengingat: false }), { aksi: "pengaturan", tema: "gelap", pengingat: false });
  assert.equal(satu({ aksi: "pengaturan", tema: "biru" }), null);
  assert.equal(bacaObrolan('{"balasan":"Sudah kuganti ya","aksi":[]}', KAMIS), null);
  assert.ok(bacaObrolan('{"balasan":"Kalau sudah diatur, notifikasinya datang tiap pagi.","aksi":[]}', KAMIS));
});

test("obrolan: banyak data sekaligus, fokus, dan penolakan lama", () => {
  const satu = (a, teks = "x") => bacaObrolan(JSON.stringify({ balasan: "", aksi: [a] }), KAMIS, "PESAN TERBARU:\n" + teks)?.aksi[0] ?? null;
  assert.deepEqual(satu({ aksi: "banyakTugas", lakukan: "hapus", yang: "selesai", kategori: "Sekolah" }, "hapus tugas sekolah yang selesai"),
    { aksi: "banyakTugas", lakukan: "hapus", yang: "selesai", kategori: "Sekolah" });
  for (const kabur of [{ lakukan: "hapus" }, { yang: "semua" }, { lakukan: "hapus", yang: "penting" }, { lakukan: "geser", yang: "hari_ini" }]) {
    assert.equal(satu({ aksi: "banyakTugas", ...kabur }), null);   // tidak ditebak menjadi "semua"
  }
  const geser = { aksi: "banyakTugas", lakukan: "geser", yang: "hari_ini", geserHari: 1 };
  assert.equal(satu(geser, "undur semua tugas hari ini ke besok").deadline, "2026-12-25");
  assert.equal(satu(geser, "undur sehari").geserHari, 1);
  assert.deepEqual(satu({ aksi: "banyakUang", rentang: "bulan_ini", jenis: "x" }), { aksi: "banyakUang", rentang: "bulan_ini", jenis: "", cari: "" });
  assert.equal(satu({ aksi: "banyakUang" }), null);
  assert.deepEqual(satu({ aksi: "hapusTugas", judul: "les", permanen: true }), { aksi: "hapusTugas", judul: "les", permanen: true });
  assert.deepEqual(satu({ aksi: "fokus", judul: "les", menit: 9999 }), { aksi: "fokus", judul: "les", menit: 0 });
  assert.equal(satu({ aksi: "buka", halaman: "https://x" }), null);
  assert.deepEqual([satu({ aksi: "keluar" }), satu({ aksi: "hapusKantong", semua: true })], [{ aksi: "keluar" }, { aksi: "hapusKantong", nama: "", semua: true }]);

  // Penolakan lama tidak ikut dikirim, dan penolakan baru ditanyakan sekali lagi
  assert.equal(rapikanPercakapan([{ dari: "asisten", teks: "Aku belum bisa menghapus tugas" }, { dari: "aku", teks: "hapus les" }]), "PESAN TERBARU:\nhapus les");
  assert.equal(obrolanJanggal({ balasan: "Maaf, belum bisa lewat asisten", aksi: [] }, "PESAN TERBARU:\nhapus semua"), true);
});

test("obrolan: lanjutan percakapan memakai hari yang terakhir dibahas", () => {
  const lanjut = (teks, a, kartu = "[sudah dicatat] tugas: Bangun (2026-12-27 jam 06:00)") => bacaObrolan(JSON.stringify({ balasan: "", aksi: [a] }), KAMIS,
    rapikanPercakapan([{ dari: "aku", teks: "x" }, { dari: "asisten", teks: kartu }, { dari: "aku", teks }])).aksi[0];
  const ayam = { aksi: "tugas", judul: "Beli ayam", deadline: "2026-12-24", jam: "19:00" };
  assert.equal(lanjut("terus siangnya jam 1 aku ingin beli ayam", { ...ayam, jam: "13:00" }).deadline, "2026-12-27");
  assert.equal(lanjut("malamnya beli ayam", { ...ayam, deadline: null }).deadline, "2026-12-27");
  assert.equal(lanjut("nanti malam jam 7 beli ayam", ayam).deadline, "2026-12-24");
  assert.equal(lanjut("terus hari ini jam 7 beli ayam", ayam).deadline, "2026-12-24");
  assert.equal(lanjut("terus besoknya beli ayam", { ...ayam, deadline: "2026-12-27" }).deadline, "2026-12-28");
  assert.equal(lanjut("terus malamnya beli ayam", ayam, "[dibatalkan pengguna] tugas: Bangun (2026-12-27)").deadline, "2026-12-24");
  assert.equal(lanjut("terus malamnya makan 15 ribu", { aksi: "uang", jenis: "keluar", jumlah: 15000, tanggal: "2026-12-24" },
    "[sudah dicatat] uang: Bensin (2026-12-23)").tanggal, "2026-12-23");
});

// Hitungannya di supabase/006_pengaman.sql. Di sini cukup dipastikan batas dan nama isiannya sampai ke sana.
test("jatah harian dan pemakaian token dihitung database dengan batas yang benar", async () => {
  const db = dbPalsu({});
  db.jawaban = 49;
  assert.equal(await pakaiJatah(db, "a", "2026-12-24", cadanganToken(false)), 49);
  await catatPemakaian(db, "a", "2026-12-24", 5000, true, 20000);
  assert.deepEqual(db.dipanggil, [
    ["pakai_jatah", { uid: "a", hari_ini: "2026-12-24", batas_pengguna: BATAS_PENGGUNA, batas_semua: BATAS_SEMUA, batas_token: BATAS_TOKEN, cadangan: 20000 }],
    ["catat_pemakaian", { uid: "a", hari_ini: "2026-12-24", token_baru: 5000, gagal: true, cadangan: 20000 }]
  ]);
});

test("obrolan: langkah menyatu dengan tugas barunya, dan hapus banyak tidak melenceng", () => {
  const baca = (aksi, pesan) => bacaObrolan(JSON.stringify({ balasan: "", aksi }), KAMIS, "PESAN TERBARU:\n" + pesan).aksi;
  const satu = baca([{ aksi: "tugas", judul: "Target Minggu" }, { aksi: "langkah", judul: "target minggu", langkah: ["Mandi", "Makan"], lakukan: "tambah" }], "bikin target minggu isinya mandi sama makan");
  assert.equal(satu.length, 1);
  assert.deepEqual(satu[0].langkah, ["Mandi", "Makan"]);
  assert.deepEqual(baca([{ aksi: "banyakTugas", lakukan: "buang", yang: "hari_ini", kategori: "Lainnya" }], "jadwalnya hapus semua"),
    [{ aksi: "banyakTugas", lakukan: "hapus", yang: "hari_ini" }]);
  assert.equal(baca([{ aksi: "banyakTugas", lakukan: "buang", yang: "semua" }], "hapus permanen semua")[0].lakukan, "buang");
  const tanpaIsi = { balasan: "", aksi: [{ aksi: "tugas", judul: "Target", deadline: "2026-12-27" }] };
  assert.ok(obrolanJanggal(tanpaIsi, "PESAN TERBARU:\nbikin target yang ada sub tugasnya"));
});

test("obrolan: bertanya balik dengan pilihan, dan balasan yang datang sebagian", () => {
  const baca = (isi) => bacaObrolan(JSON.stringify(isi), KAMIS, "PESAN TERBARU:\nx");
  assert.deepEqual(baca({ balasan: "Berapa?", pilihan: ["10 ribu", "10 ribu", "", 5, "20 ribu"], aksi: [] }).pilihan, ["10 ribu", "20 ribu"]);
  assert.equal(baca({ balasan: "Berapa?", pilihan: ["10 ribu"], aksi: [] }).pilihan, undefined);
  assert.equal(baca({ balasan: "Oke.", pilihan: ["a", "b"], aksi: [] }).pilihan, undefined);

  assert.equal(balasanSementara('{"balas'), "");
  assert.equal(balasanSementara('{"balasan": "Dahulukan \\"PR\\"\\n• Bes\\'), 'Dahulukan "PR"\n• Bes');
  assert.equal(balasanSementara('{"balasan":"Ya\\u00e'), "Ya");
  assert.equal(balasanSementara('{"balasan":"Ya.","aksi":[]}'), "Ya.");
  assert.equal(balasanSementara('{"balasan":"Sudah kucatat ya'), "");

  const tanya = "PESAN TERBARU:\nsaldo 50 ribu cukup nggak buat besok?";
  const jawaban = { balasan: "Cukup.", aksi: [] };
  assert.equal(obrolanJanggal(jawaban, tanya), true);
  assert.equal(obrolanJanggal(jawaban, tanya, true), false);
  assert.ok(/DATA PENGGUNA/.test(susunPerintahObrolan(KAMIS, false, true)) && !/DATA PENGGUNA/.test(susunPerintahObrolan(KAMIS)));
  assert.equal(bacaData({}), "");
});

test("obrolan: tidak menebak mana yang dihapus", () => {
  const hapus = (judul, teks, sebelum = []) => bacaObrolan(JSON.stringify({ balasan: "", aksi: [{ aksi: "hapusTugas", judul }] }), KAMIS, rapikanPercakapan([...sebelum, { dari: "aku", teks }]));
  assert.deepEqual(hapus("Main PS", "yg itu hapus aja").aksi, []);
  assert.equal(hapus("Main PS", "main ps itu hapus aja").aksi.length, 1);
  assert.equal(hapus("Main PS", "yg itu hapus aja", [{ dari: "asisten", teks: "[sudah dicatat] tugas: Main PS" }]).aksi.length, 1);
  const langkah = bacaObrolan('{"aksi":[{"aksi":"langkah","judul":"PR","langkah":"Bab 2","lakukan":"selesai"}]}', KAMIS);
  assert.deepEqual(langkah.aksi[0].langkah, ["Bab 2"]);
});

test("obrolan: pertanyaan tentang fitur asisten dijawab dari petunjuk", () => {
  for (const teks of ["ada fitur batalkan respon?", "bisa stop jawaban kamu ga", "kamu bisa ngomong ga"]) {
    assert.ok(perluLengkap(rapikanPercakapan([{ dari: "aku", teks }])), teks);
  }
  assert.ok(!perluLengkap(rapikanPercakapan([{ dari: "aku", teks: "besok les jam 4" }])));
  assert.match(susunPerintahObrolan(KAMIS, true), /Membatalkan respons asisten: .*■/);
});

test("bahasa sehari-hari dibakukan untuk pemeriksa", () => {
  assert.equal(bakukan("Bsk brp ya, kemaren lusa ga"), "besok berapa ya, kemarin gak");
  assert.equal(bakukan("tergantung galon"), "tergantung galon");
  for (const teks of ["aman ga klo beli sepatu 350", "pusing bgt tugas numpuk", "nyampe jam brp"]) assert.ok(mintaSaran("PESAN TERBARU:\n" + teks), teks);
  assert.ok(!mintaSaran("PESAN TERBARU:\nbsk les jam 4"));
  const tugas = (pesan, deadline) => bacaObrolan(JSON.stringify({ balasan: "", aksi: [{ aksi: "tugas", judul: "Les", deadline }] }), KAMIS, "PESAN TERBARU:\n" + pesan).aksi[0].deadline;
  assert.equal(tugas("bsk les", "2026-12-24"), "2026-12-25");
  assert.equal(tugas("kemaren lusa lupa, ingetin les", "2026-12-24"), "2026-12-24");   // "lusa" di sini bukan dua hari lagi
});

test("obrolan: gumaman AI ditanyakan ulang, kemarin lusa dihitung pasti", () => {
  for (const teks of ["This is a simple request. Let me note it.", "Cukup hitung dari jadwal.\n\n..."]) assert.equal(bacaObrolan(teks, KAMIS), null, teks);
  assert.equal(bacaObrolan("Halo! Mau catat apa?", KAMIS).balasan, "Halo! Mau catat apa?");
  const uang = JSON.stringify({ balasan: "", aksi: [{ aksi: "uang", jenis: "keluar", jumlah: 55000, catatan: "Kuota", tanggal: "2026-12-23" }] });
  assert.equal(bacaObrolan(uang, KAMIS, rapikanPercakapan([{ dari: "aku", teks: "kemaren lusa beli kuota 55k" }])).aksi[0].tanggal, "2026-12-22");
});

test("obrolan: tugas yang hanya punya jam tidak perlu ditanyakan ulang", () => {
  const baca = (teks, jam) => bacaObrolan(JSON.stringify({ balasan: "", aksi: jam.map((j) => ({ aksi: "tugas", judul: "Les " + j, jam: j })) }), KAMIS, rapikanPercakapan([{ dari: "aku", teks }])).aksi.map((a) => a.deadline);
  assert.deepEqual(baca("ntar abis maghrib les, trs abis isya main", ["23:58", "23:59"]), ["2026-12-24", "2026-12-24"]);
  assert.deepEqual(baca("ntar les", ["00:00"]), ["2026-12-25"]);
  assert.deepEqual(baca("besok les jam 4 sama rapat jam 5", ["16:00", "17:00"]), [null, null]);   // harinya disebut: biar ditanyakan ulang
  assert.match(susunPerintahObrolan(KAMIS), /satu aksi uang sendiri/);
});

test("obrolan: tujuan tabungan dan kategori uang", () => {
  const satu = (a) => bacaObrolan(JSON.stringify({ balasan: "", aksi: [a] }), KAMIS)?.aksi[0] ?? null;
  assert.deepEqual(satu({ aksi: "tujuan", nama: "Laptop", jumlah: 8000000, tenggat: "2027-06-30" }), { aksi: "tujuan", nama: "Laptop", jumlah: 8000000, tenggat: "2027-06-30" });
  assert.equal(satu({ aksi: "tujuan", nama: "Laptop", jumlah: 5, tenggat: "2020-01-01" }).tenggat, null);
  assert.deepEqual([satu({ aksi: "tujuan", nama: "Laptop" }), satu({ aksi: "tujuan", nama: "", jumlah: 5 }), satu({ aksi: "ubahTujuan", nama: "Laptop" }), satu({ aksi: "hapusTujuan" })], [null, null, null, null]);
  assert.deepEqual(satu({ aksi: "ubahTujuan", nama: "Laptop", jumlahBaru: 9000000, hapusTenggat: true }).ubah, { jumlah: 9000000, tenggat: null });
  assert.deepEqual(satu({ aksi: "tujuan", nama: "Laptop", jumlah: 5, dari: ["DANA", 7, ""] }).dari, ["DANA"]);
  assert.deepEqual(satu({ aksi: "ubahTujuan", nama: "Laptop", dari: "semua" }).ubah, { dari: ["semua"] });
  assert.deepEqual([satu({ aksi: "buatKategori", nama: "Kucing", ikon: "🐱" }).ikon, satu({ aksi: "buatKategori", nama: "Kucing", ikon: "kucing" }).ikon, satu({ aksi: "buatKategori", nama: "Cinta", ikon: "❤️" }).ikon], ["🐱", "", "❤️"]);
  assert.deepEqual([satu({ aksi: "ubahKategori", nama: "Kucing", namaBaru: "Hewan" }).ubah, satu({ aksi: "ubahKategori", nama: "Kucing" }), satu({ aksi: "hapusKategori", nama: " " })], [{ nama: "Hewan" }, null, null]);
  const uang = { aksi: "uang", jenis: "keluar", jumlah: 5000, catatan: "Pakan" };
  assert.deepEqual([satu({ ...uang, kategori: "Kucing" }).kategori, "kategori" in satu(uang)], ["Kucing", false]);
  assert.deepEqual(satu({ aksi: "ubahUang", cari: "pakan", kategori: "Kucing" }).ubah, { kategori: "Kucing" });
});

test("obrolan: utang piutang", () => {
  const satu = (a) => bacaObrolan(JSON.stringify({ balasan: "", aksi: [a] }), KAMIS)?.aksi[0] ?? null;
  assert.deepEqual(satu({ aksi: "utang", jenis: "piutang", orang: "Budi", jumlah: 50000, hari: "jumat" }),
    { aksi: "utang", jenis: "piutang", orang: "Budi", jumlah: 50000, kantong: "", jatuhTempo: "2026-12-25", catatan: "" });
  for (const salah of [{ jenis: "pinjam" }, { orang: " " }, { jumlah: 0 }]) assert.equal(satu({ aksi: "utang", jenis: "utang", orang: "Budi", jumlah: 5, ...salah }), null);
  const tempo = (teks, isi) => bacaObrolan(JSON.stringify({ balasan: "", aksi: [{ aksi: "utang", jenis: "piutang", orang: "Budi", jumlah: 5000, ...isi }] }), KAMIS, "PESAN TERBARU:\n" + teks).aksi[0].jatuhTempo;
  assert.deepEqual([tempo("dibalikin jumat", { jatuhTempo: "2027-01-18" }), tempo("besok dibayar", { jatuhTempo: "2026-12-24" }), tempo("senin kemarin budi pinjam", {}), tempo("dibayar jumat minggu depan", { jatuhTempo: "2027-01-01" })],
    ["2026-12-25", "2026-12-25", null, "2027-01-01"]);
  const dua = bacaObrolan(JSON.stringify({ balasan: "", aksi: [{ aksi: "utang", jenis: "utang", orang: "Sinta", jumlah: 100000 },
    { aksi: "uang", jenis: "masuk", jumlah: 100000, kantong: "DANA", catatan: "Dipinjam dari Sinta" }, { aksi: "uang", jenis: "keluar", jumlah: 100000, catatan: "Beli buku" }] }), KAMIS).aksi;
  assert.deepEqual(dua.map((a) => a.aksi + " " + a.kantong + " " + a.catatan), ["utang DANA ", "uang  Beli buku"]);   // kembarannya disatukan
  assert.equal(bacaObrolan("Saya akan menjawab tanpa perlu alat lain.", KAMIS), null);
  assert.deepEqual(satu({ aksi: "bayarUtang", orang: "Budi" }), { aksi: "bayarUtang", orang: "Budi", jenis: "", jumlah: 0, kantong: "" });
  assert.deepEqual(satu({ aksi: "ubahUtang", orang: "Budi", jumlahBaru: 70000 }).ubah, { jumlah: 70000 });
  assert.equal(satu({ aksi: "ubahUtang", orang: "Budi" }), null);
  assert.deepEqual([satu({ aksi: "hapusUtang" }), satu({ aksi: "lihat", tentang: "utang" })], [null, { aksi: "lihat", tentang: "utang" }]);
});

test("rujukan ke yang pernah ada dipikirkan lebih lama, dan tugasnya untuk hari ini", () => {
  const W = new Date("2026-12-31T03:00:00Z");
  const buat = (teks, isi = {}) => bacaObrolan(JSON.stringify({ balasan: "", aksi: [{ aksi: "tugas", judul: "Harian", langkah: ["Riset"], ...isi }] }), W, "PESAN TERBARU:\n" + teks).aksi[0].deadline;
  assert.equal(buat("seperti kemaren"), "2026-12-31");
  assert.equal(buat("seperti kemaren", { deadline: "2027-01-02" }), "2027-01-02");
  assert.equal(buat("besok kayak kemarin"), "2027-01-01");
  assert.equal(buat("catat harian"), null);
  const p = (teks) => "PESAN TERBARU:\n" + teks;
  for (const teks of ["Buatkan jadwal seperti kemaren", "pakai yang kmrn", "kayak biasanya aja", "bikin lagi dong", "samain kayak senin"]) assert.ok(merujuk(p(teks)), teks);
  for (const teks of ["besok les jam 4", "tadi beli bensin sama parkir 7 ribu", "kemarin jajan 5 ribu"]) assert.ok(!merujuk(p(teks)), teks);
});

test("jam yang lupa disalin dari kemarin diambil dari data", () => {
  const W = new Date("2026-12-31T03:20:00Z");   // jam 10:20 WIB
  const data = "Sudah selesai, terbaru dulu:\n- Les Inggris | 2026-12-30 (kemarin, Rabu) jam 16:00 | prioritas sedang | Pribadi\n- Senam | 2026-12-30 (kemarin, Rabu) jam 06:00 | prioritas sedang\n- Harian | 2026-12-29 (2 hari lalu, Selasa) jam 14:10 | prioritas sedang";
  const jam = (judul, teks = "jadwal seperti kemaren", isi = {}) =>
    lengkapiJam({ balasan: "", aksi: [{ aksi: "tugas", judul, jam: null, deadline: "2026-12-31", ...isi }] }, "PESAN TERBARU:\n" + teks, data, W).aksi[0].jam;
  assert.equal(jam("Les inggris"), "16:00");
  assert.equal(jam("Senam"), null);   // jam 6 pagi ini sudah lewat
  assert.equal(jam("Senam", "besok kayak kemarin", { deadline: "2027-01-01" }), "06:00");
  assert.equal(jam("Harian"), null);  // jam dari hari lain tidak dicampur
  assert.equal(jam("Les Inggris", "seperti kemarin tapi tanpa jam"), null);
  assert.equal(jam("Les Inggris", "les inggris"), null);
});
