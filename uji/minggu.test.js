import test from "node:test";
import assert from "node:assert/strict";
import { awalMinggu, ringkasMinggu } from "../public/js/minggu.js";

const KAMIS = new Date(2026, 11, 24, 15, 0);
const hitung = (tugas, transaksi = []) => ringkasMinggu(tugas, transaksi, KAMIS, 6);

test("minggu dimulai Senin, juga saat pergantian tahun", () => {
  assert.equal(awalMinggu(KAMIS), "2026-12-21");
  assert.equal(awalMinggu(new Date(2026, 11, 21, 0, 0)), "2026-12-21");
  assert.equal(awalMinggu(new Date(2026, 11, 27, 23, 59)), "2026-12-21");
  assert.equal(awalMinggu(new Date(2027, 0, 2)), "2026-12-28");
  const m = hitung([]);
  assert.deepEqual([m.length, m[0].mulai, m[5].mulai, m[5].sampai], [6, "2026-11-16", "2026-12-21", "2026-12-27"]);
});

test("tugas selesai dihitung di minggu selesainya, terlambat di minggu deadline-nya", () => {
  const m = hitung([
    { selesai: true, waktuSelesai: new Date(2026, 11, 22, 9, 0), deadline: "2026-12-18" },   // telat
    { selesai: true, waktuSelesai: new Date(2026, 11, 23, 9, 0), deadline: "2026-12-23" },   // tepat waktu
    { selesai: true, waktuSelesai: new Date(2026, 11, 23, 9, 0), deadline: "2026-12-23", jam: "08:00" },
    { selesai: true, waktuSelesai: null, deadline: "2026-12-22" },                           // waktunya tidak diketahui
    { selesai: false, waktuSelesai: null, deadline: "2026-12-24", jam: "14:00" },
    { selesai: false, waktuSelesai: null, deadline: "2026-12-26" },
    { selesai: true, dihapus: true, waktuSelesai: new Date(2026, 11, 23), deadline: "2026-12-01" },
    { selesai: true, waktuSelesai: new Date(2026, 0, 5), deadline: null }                    // terlalu lama
  ]);
  assert.deepEqual([m[5].selesai, m[5].terlambat, m[4].selesai, m[4].terlambat], [3, 2, 0, 1]);
});

test("uang: pindah kantong dan saldo awal tidak dihitung", () => {
  const m = hitung([], [
    { jenis: "keluar", jumlah: 50000, tanggal: "2026-12-21" },
    { jenis: "masuk", jumlah: 700000, tanggal: "2026-12-27" },
    { jenis: "keluar", jumlah: 1000, tanggal: "2026-12-20" },
    { jenis: "pindah", jumlah: 9999, tanggal: "2026-12-22" },
    { jenis: "masuk", jumlah: 9999, tanggal: "2026-12-22", saldoAwal: true }
  ]);
  assert.deepEqual([m[5].masuk, m[5].keluar, m[4].keluar], [700000, 50000, 1000]);
});
