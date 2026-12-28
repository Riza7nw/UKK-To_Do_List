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
    { judul: "Dibuang", modal: 999999, selesai: false, dihapus: true }, { judul: "Beres", modal: 5000, selesai: true }
  ];
  assert.equal(ringkasTugas(tugas, [{ saldo: 70000 }, { saldo: 350000 }], SENIN), `Tugas belum selesai (2):
- PR | 2026-12-29 (besok, Selasa) jam 07:00 | prioritas tinggi | Sekolah | langkah: [x] nomor 1
- Bayar SPP | 2026-12-31 (3 hari lagi, Kamis) | prioritas tinggi | Sekolah | butuh Rp200.000
Sudah selesai: Beres (tanpa tanggal)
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
