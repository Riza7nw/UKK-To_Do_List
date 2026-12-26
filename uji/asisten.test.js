import test from "node:test";
import assert from "node:assert/strict";
import { BATAS_PENGGUNA, BATAS_SEMUA, BATAS_TOKEN, bacaData, bacaJawaban, bacaJawabanUang, bacaObrolan, balasanSementara, catatPemakaian, mintaPanduan, obrolanJanggal, pakaiJatah, perluLengkap, rapikanPercakapan, susunPerintah, susunPerintahObrolan, susunPerintahUang } from "../api/_asisten.js";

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
  const banyak = Array.from({ length: 50 }, (_, i) => ({ dari: "aku", teks: "p" + i }));
  assert.ok(!rapikanPercakapan(banyak).includes("p19\n") && rapikanPercakapan(banyak).includes("p20\n"));
  assert.equal(rapikanPercakapan([{ dari: "aku", teks: "besok les", tanggal: "2026-12-23" }, { dari: "asisten", teks: "ok", tanggal: "2026-12-24" }, { dari: "aku", teks: "a", tanggal: "2026-12-24" }]),
    "PERCAKAPAN SEBELUMNYA:\nPengguna (2026-12-23): besok les\nAsisten: ok\n\nPESAN TERBARU:\na");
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
  const [penuh, ringkas] = [susunPerintahObrolan(KAMIS), susunPerintahObrolan(KAMIS, false)];
  assert.ok(/Cara pakai TugasKu:/.test(penuh) && /"aksi": "aset"/.test(penuh) && !/perluPanduan/.test(penuh));
  assert.ok(!/Cara pakai TugasKu:|"aksi": "aset"/.test(ringkas) && /"perluPanduan"/.test(ringkas) && ringkas.length < penuh.length * 0.85);
  for (const teks of ["gimana cara bikin kantong", "jual semua emasku", "beli bitcoin 100 ribu", "beli logam mulia 2 gram"]) assert.ok(perluLengkap("PESAN TERBARU:\n" + teks), teks);
  for (const teks of ["besok les jam 4", "tadi beli bensin 20 ribu", "hapus semua tugas yang selesai"]) assert.ok(!perluLengkap("PESAN TERBARU:\n" + teks), teks);
  assert.ok(mintaPanduan('{"aksi":[{"aksi":"perluPanduan"}]}') && mintaPanduan('{"balasan":"TugasKu belum bisa mencatat aset itu","aksi":[]}'));
  assert.ok(!mintaPanduan('{"balasan":"Jajannya habis berapa?","aksi":[]}'));
  assert.match(penuh, /Rabu = 2026-12-23 \(kemarin\)[\s\S]*"kategori"[\s\S]*"keKantong"/);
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

test("pemakaian: token semua akun dibatasi, dan jatah kembali jika asisten gagal", async () => {
  const db = dbPalsu({});
  await pakaiJatah(db, "a", "2026-12-24");
  await catatPemakaian(db, "a", "2026-12-24", 5000, true);
  assert.equal(await pakaiJatah(db, "a", "2026-12-24"), BATAS_PENGGUNA - 1);   // yang gagal tidak dihitung
  await catatPemakaian(db, "a", "2026-12-24", BATAS_TOKEN, false);
  assert.equal(await pakaiJatah(db, "b", "2026-12-24"), null);
  assert.equal(await pakaiJatah(db, "b", "2026-12-25"), BATAS_PENGGUNA - 1);   // besok mulai dari nol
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
