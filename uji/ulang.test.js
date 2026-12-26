import test from "node:test";
import assert from "node:assert/strict";
import { berulang, buatPenerus, deadlineBerikutnya, teksUlang } from "../public/js/ulang.js";

const maju = (ulang, deadline, hariIni, ulangTanggal) => deadlineBerikutnya({ ulang, deadline, ulangTanggal }, hariIni);

test("harian: besok, atau hari ini jika sudah telat", () => {
  assert.equal(maju("harian", "2026-12-31", "2026-12-31"), "2027-01-01");
  assert.equal(maju("harian", "2026-12-20", "2026-12-24"), "2026-12-24");
});

test("Senin–Jumat melewati akhir pekan", () => {
  assert.equal(maju("harikerja", "2026-12-25", "2026-12-25"), "2026-12-28");   // Jumat → Senin
  assert.equal(maju("harikerja", "2026-12-24", "2026-12-26"), "2026-12-28");   // telat, hari ini Sabtu
});

test("mingguan tetap di hari yang sama", () => {
  assert.equal(maju("mingguan", "2026-12-28", "2026-12-25"), "2027-01-04");    // selesai lebih awal
  assert.equal(maju("mingguan", "2026-12-07", "2026-12-24"), "2026-12-28");    // telat dua minggu
});

test("bulanan: tanggal 31 menyesuaikan bulan pendek lalu kembali", () => {
  assert.equal(maju("bulanan", "2027-01-31", "2027-01-31"), "2027-02-28");
  assert.equal(maju("bulanan", "2027-02-28", "2027-02-28", 31), "2027-03-31");
  assert.equal(maju("bulanan", "2026-12-01", "2026-12-01"), "2027-01-01");
});

test("penerus menyalin isi, mengosongkan centang, tanpa status lama", () => {
  const p = buatPenerus({ id: "0001", judul: "Kas", prioritas: "tinggi", kategori: "Sekolah", deadline: "2027-01-31",
    ulang: "bulanan", selesai: true, penerus: null, subtugas: [{ teks: "a", selesai: true }] }, "2027-01-31");
  assert.deepEqual(p, { judul: "Kas", deskripsi: "", prioritas: "tinggi", kategori: "Sekolah", deadline: "2027-02-28", jam: null,
    ulang: "bulanan", ulangTanggal: 31, modal: 0, modalKantong: null, subtugas: [{ teks: "a", selesai: false }] });
});

test("tugas lama tanpa field ulang tidak dianggap berulang", () => {
  assert.equal(berulang({}), false);
  assert.equal(berulang({ ulang: "tidak" }), false);
  assert.equal(teksUlang({ ulang: "mingguan", deadline: "2026-12-28" }), "Tiap Senin");
});
