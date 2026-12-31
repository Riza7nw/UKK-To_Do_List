import test from "node:test";
import assert from "node:assert/strict";
import { ringkasTugas, sebutHari } from "../public/js/ringkasan.js";
import { bacaObrolan, buangPikiran, liburTerdekat } from "../server/asisten.js";

const SENIN = new Date(2026, 11, 28, 10);

test("hari dan sisa uang dihitung aplikasi, bukan ditebak AI", () => {
  assert.equal(sebutHari("2026-12-28", SENIN), "2026-12-28 (hari ini, Senin)");
  assert.equal(sebutHari("2027-01-03", SENIN), "2027-01-03 (6 hari lagi, Minggu)");
  assert.equal(sebutHari("2026-12-25", SENIN), "2026-12-25 (3 hari lalu, Jumat)");
  const tugas = [
    { judul: "Bayar SPP", deadline: "2026-12-31", prioritas: "tinggi", kategori: "Sekolah", modal: 200000, selesai: false },
    { judul: "PR", deadline: "2026-12-29", jam: "07:00", prioritas: "tinggi", kategori: "Sekolah", selesai: false, subtugas: [{ teks: "nomor 1", selesai: true }] },
    { judul: "Dibuang", modal: 999999, selesai: false, dihapus: true }, { judul: "Beres", modal: 5000, prioritas: "sedang", kategori: "Pribadi", selesai: true }
  ];
  assert.equal(ringkasTugas(tugas, [{ saldo: 70000 }, { saldo: 350000 }], SENIN), `Tugas belum selesai (2):
- PR | 2026-12-29 (besok, Selasa) jam 07:00 | prioritas tinggi | Sekolah | langkah: [x] nomor 1
- Bayar SPP | 2026-12-31 (3 hari lagi, Kamis) | prioritas tinggi | Sekolah | butuh Rp200.000
Sudah selesai, terbaru dulu:
- Beres | tanpa tanggal | prioritas sedang | Pribadi
Total saldo semua kantong Rp420.000; dibutuhkan semua tugas di atas Rp200.000; uang bebas setelah kebutuhan itu Rp220.000`);
  assert.match(ringkasTugas(tugas, [{ saldo: 50000 }], SENIN), /tidak ada, kurang Rp150\.000$/);
  assert.equal(ringkasTugas([], [], SENIN), "Tugas belum selesai (0):");
});

test("coretan AI dibuang, dan libur terdekat disebut sisa harinya", () => {
  assert.equal(buangPikiran('{"pikir": "aku \\"tidak bisa\\" lihat\\n4x2=8", "balasan": "8", "aksi": []}'), '{"balasan": "8", "aksi": []}');
  assert.equal(buangPikiran('{"balasan": "8"}'), '{"balasan": "8"}');
  assert.match(liburTerdekat(SENIN), /Idul Fitri 1448 H 2027-03-\d\d \(\d+ hari lagi\)/);
});

test("pertanyaan dijawab, bukan diganti tugas yang tidak diminta", () => {
  const jawaban = '{"balasan": "Rp25.000 per hari.", "aksi": [{"aksi": "tugas", "judul": "Nabung HP", "deadline": "2027-03-10"}]}';
  assert.deepEqual(bacaObrolan(jawaban, SENIN, "sehari kudu nabung brp?"), { balasan: "Rp25.000 per hari.", aksi: [] });
  assert.equal(bacaObrolan(jawaban, SENIN, "sehari nabung brp? ingetin juga ya").aksi.length, 1);
  assert.equal(bacaObrolan(jawaban, SENIN, "nabung buat hp sebelum 10 maret").aksi.length, 1);
});

test("tanda kutip di dalam coretan AI tidak merusak jawabannya", () => {
  const rusak = '{"pikir": "\'yg td\' merujuk catatan "Kopi", jadi dihapus.\nSelesai", "balasan": "", "aksi": [{"aksi": "hapusUang", "cari": "Kopi"}]}';
  assert.equal(bacaObrolan(buangPikiran(rusak), SENIN, "eh yg td cancel aja").aksi[0].aksi, "hapusUang");
  assert.equal(buangPikiran('{"pikir": "isi \\"balasan\\": \\"x\\", dst", "aksi": []}'), '{"aksi": []}');
  assert.equal(buangPikiran('{"aksi": [], "pikir": "akhir"}'), '{"aksi": [], "pikir": "akhir"}');
});

test("tugas selesai diceritakan beserta langkahnya, terbaru dulu", () => {
  const t = (judul, deadline, langkah, lain) => ({ judul, deadline, prioritas: "sedang", kategori: "Kerja", selesai: true, subtugas: langkah.map((teks) => ({ teks, selesai: true })), ...lain });
  const teks = ringkasTugas([
    t("Harian", "2026-12-26", ["Riset", "Unggah"]), t("Harian", "2026-12-27", ["Riset", "Unggah"], { jam: "15:00" }), t("Edit", "2026-12-25", ["Potong"]),
    t("Rapat", null, [], { selesaiPada: { toMillis: () => new Date(2026, 11, 28, 9).getTime() } }), t("Dibuang", "2026-12-27", ["x"], { dihapus: true })
  ], [], SENIN);
  assert.equal(teks, `Tugas belum selesai (0):
Sudah selesai, terbaru dulu:
- Rapat | 2026-12-28 (hari ini, Senin) | prioritas sedang | Kerja
- Harian | 2026-12-27 (kemarin, Minggu) jam 15:00 | prioritas sedang | Kerja | langkah: Riset; Unggah
- Harian | 2026-12-26 (2 hari lalu, Sabtu) | prioritas sedang | Kerja | langkah: sama dengan yang 2026-12-27
- Edit | 2026-12-25 (3 hari lalu, Jumat) | prioritas sedang | Kerja | langkah: Potong`);
  const banyak = Array.from({ length: 60 }, (_, i) => t("Tugas " + i, "2026-12-01", Array(20).fill("langkah yang cukup panjang " + i)));
  assert.ok(ringkasTugas(banyak, [], SENIN).length < 4000);
});
