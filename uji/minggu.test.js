import test from "node:test";
import assert from "node:assert/strict";
import { awalMinggu, rentangPeriode, ringkasPeriode } from "../public/js/minggu.js";

const KAMIS = new Date(2026, 11, 24, 15, 0);
const hitung = (tugas, transaksi = []) => ringkasPeriode("mingguan", tugas, transaksi, KAMIS, 6);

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

test("rentang harian, mingguan, bulanan, tahunan juga di pergantian bulan dan tahun", () => {
  const r = (jenis, d, geser) => Object.values(rentangPeriode(jenis, d, geser)).join(" ");
  assert.equal(r("harian", new Date(2027, 0, 1, 23, 59), -1), "2026-12-31 2026-12-31");
  assert.equal(r("mingguan", new Date(2027, 0, 3), -1), "2026-12-21 2026-12-27");
  assert.equal(r("bulanan", new Date(2027, 2, 31), -1), "2027-02-01 2027-02-28");   // 31 Februari tidak ada
  assert.equal(r("bulanan", new Date(2027, 0, 31), -2), "2026-11-01 2026-11-30");
  assert.equal(r("tahunan", new Date(2028, 1, 29), -1), "2027-01-01 2027-12-31");
});

test("ringkasan harian, bulanan, dan tahunan", () => {
  const tugas = [
    { selesai: true, waktuSelesai: new Date(2026, 11, 23, 23, 59), deadline: "2026-12-22" },
    { selesai: true, waktuSelesai: new Date(2025, 5, 1), deadline: null }
  ];
  const uang = [["keluar", 5, "2026-12-24"], ["keluar", 7, "2026-12-01"], ["masuk", 9, "2026-11-30"], ["masuk", 11, "2025-01-01"], ["masuk", 13, "2021-12-31"]]
    .map(([jenis, jumlah, tanggal]) => ({ jenis, jumlah, tanggal }));
  const h = ringkasPeriode("harian", tugas, uang, KAMIS, 7);
  assert.deepEqual([h.length, h[0].mulai, h[6].keluar, h[5].selesai, h[4].terlambat, h[5].terlambat], [7, "2026-12-18", 5, 1, 1, 0]);
  const b = ringkasPeriode("bulanan", tugas, uang, KAMIS, 6);
  assert.deepEqual([b[0].mulai, b[5].keluar, b[4].masuk, b[5].selesai], ["2026-07-01", 12, 9, 1]);
  const t = ringkasPeriode("tahunan", tugas, uang, KAMIS, 5);
  assert.deepEqual([t[0].mulai, t[4].keluar, t[4].masuk, t[3].masuk, t[3].selesai, t[0].masuk], ["2022-01-01", 12, 9, 11, 1, 0]);
});
