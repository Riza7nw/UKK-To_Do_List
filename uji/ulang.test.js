import test from "node:test";
import assert from "node:assert/strict";
import { berulang, buatPenerus, deadlineBerikutnya, hitungRuntutan, jadwalUlang, teksUlang } from "../public/js/ulang.js";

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

test("jadwal ulang: hari ini, besok jika jamnya lewat, yang mingguan tetap di harinya", () => {
  const selasa = new Date(2026, 11, 29, 15, 0);
  const j = (isi) => jadwalUlang({ deadline: "2026-12-21", ...isi }, selasa);   // 21 Des = Senin
  assert.deepEqual([j({}), j({ jam: "16:00" }), j({ jam: "09:00" }), j({ ulang: "harian" })], ["2026-12-29", "2026-12-29", "2026-12-30", "2026-12-29"]);
  assert.deepEqual([j({ ulang: "mingguan" }), j({ ulang: "harikerja" }), j({ ulang: "bulanan", ulangTanggal: 21 })], ["2027-01-04", "2026-12-29", "2026-12-29"]);
  assert.equal(jadwalUlang({ deadline: "2026-12-29", jam: "09:00", ulang: "harian" }, new Date(2026, 11, 31, 15, 0)), "2027-01-01");
});

test("runtutan putus saat telat atau terlewat", () => {
  const buat = (hari, selesaiHari = hari) => hari.map((h, i) => ({ id: "t" + i, penerus: "t" + (i + 1), ulang: "harian", deadline: "2026-12-" + h, selesai: true, waktu: new Date(2026, 11, selesaiHari[i], 20) }));
  const hitung = (daftar, deadline) => hitungRuntutan({ id: "t" + daftar.length, ulang: "harian", deadline }, new Map(daftar.map((t) => [t.penerus, t])), (t) => t.waktu);
  assert.equal(hitung(buat([25, 26, 27]), "2026-12-28"), 3);
  assert.equal(hitung(buat([24, 26, 27]), "2026-12-28"), 2);            // 25 terlewat
  assert.equal(hitung(buat([25, 26, 27], [25, 27, 27]), "2026-12-28"), 1);   // yang 26 telat
  assert.equal(hitung(buat([25, 26]), "2026-12-29"), 0);                // yang terakhir terlewat
  assert.equal(hitung([], "2026-12-29"), 0);
});
