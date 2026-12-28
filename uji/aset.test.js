import test from "node:test";
import assert from "node:assert/strict";
import { hitungTujuan, lajuUang, uangSumber, DAFTAR_ASET, bacaHarga, bacaUnit, formatUnit, hitungKekayaan, hitungLevel, kodeAset, modalTerjual, nilaiUnit, pengaruhAset, perkiraanHari, selisihUang, susunAset, totalPerPeriode } from "../public/js/aset.js";
import { KODE_ASET } from "../server/asisten.js";
import { ringkasPeriode } from "../public/js/minggu.js";
import { ringkasBulan } from "../public/js/uang.js";

const beli = { jenis: "pindah", kantong: "a", keKantong: "aset:BTC", jumlah: 900, unit: 1e8, tanggal: "2026-12-22" };
const jual = { jenis: "pindah", kantong: "aset:BTC", keKantong: "a", jumlah: 700, unit: 5e7, modalAset: 450, tanggal: "2026-12-23" };

test("harga dibaca dalam rupiah, kurs dari dua harga Bitcoin, isi aneh dilewati", () => {
  const h = bacaHarga({ bitcoin: { idr: 900e6, usd: 50000, eur: 0 }, ethereum: { idr: "x" }, "pax-gold": { idr: 31103476.8 } });
  assert.deepEqual([h.BTC, h.USD, Math.round(h.EMAS)], [900e6, 18000, 1000000]);
  assert.deepEqual(["EUR" in h, "ETH" in h, "SGD" in h], [false, false, false]);
  assert.deepEqual([bacaHarga(null), bacaHarga({})], [{}, {}]);
});

test("banyaknya aset: koma, titik, dan ribuan", () => {
  assert.deepEqual(["0,015", "0.015", "1.500", "1.500,5", "1.5", "5", ",5"].map(bacaUnit),
    [1500000, 1500000, 1500e8, 1500.5e8, 1.5e8, 5e8, 5e7]);
  assert.deepEqual(["", "abc", "-1", "1,2,3", "1e5", "0", "99999999999"].map(bacaUnit), [0, 0, 0, 0, 0, 0, 0]);
  for (const u of [1, 1500000, 123456789012, 1500e8]) assert.equal(bacaUnit(formatUnit(u)), u);
});

test("pengaruh transaksi ke aset", () => {
  assert.deepEqual(pengaruhAset(beli), { kode: "BTC", unit: 1e8, modal: 900 });
  assert.deepEqual(pengaruhAset(jual), { kode: "BTC", unit: -5e7, modal: -450 });
  assert.deepEqual(pengaruhAset({ jenis: "masuk", kantong: "aset:EMAS", jumlah: 5, unit: 2 }), { kode: "EMAS", unit: 2, modal: 5 });
  assert.deepEqual(pengaruhAset({ jenis: "keluar", kantong: "aset:EMAS", jumlah: 5, unit: 2, modalAset: 3 }), { kode: "EMAS", unit: -2, modal: -3 });
  assert.equal(pengaruhAset({ jenis: "pindah", kantong: "a", keKantong: "b", jumlah: 5 }), null);
  assert.deepEqual([kodeAset("aset:constructor"), kodeAset("aset:"), kodeAset(null)], [null, null, null]);
});

test("menjual sebagian membawa modal sebanding, menjual semua tidak menyisakan modal", () => {
  assert.equal(modalTerjual({ unit: 3, modal: 100 }, 1), 33);
  assert.equal(modalTerjual({ unit: 3, modal: 100 }, 3), 100);
});

test("kekayaan = kantong + aset, dan ketahuan jika harganya belum ada", () => {
  const aset = { BTC: { unit: 5e7, modal: 400 }, USD: { unit: 0, modal: 0 }, XYZ: { unit: 9 } };
  const k = hitungKekayaan([{ saldo: 100 }, { saldo: 50 }], aset, { BTC: 1000 });
  assert.deepEqual([k.uang, k.nilaiAset, k.total, k.lengkap, k.aset.length, k.aset[0].untung], [150, 500, 650, true, 1, 100]);
  assert.equal(hitungKekayaan([], aset, {}).lengkap, false);
  assert.equal(hitungKekayaan([], undefined, {}).lengkap, true);
  assert.deepEqual(susunAset({ BTC: { unit: 1e8, modal: 0 }, ETH: { unit: 1e8, modal: 0 } }, { BTC: 1, ETH: 2 }).map((a) => a.kode), ["ETH", "BTC"]);
});

test("beli dan jual aset bukan belanja: tidak masuk ringkasan bulan dan batas mingguan", () => {
  const punya = { jenis: "masuk", kantong: "aset:BTC", jumlah: 5, unit: 1, saldoAwal: true, tanggal: "2026-12-22" };
  assert.deepEqual(ringkasBulan([beli, jual, punya], "2026-12"), { masuk: 0, keluar: 0 });
  assert.equal(ringkasPeriode("mingguan", [], [beli, jual, punya], new Date(2026, 11, 24), 1)[0].keluar, 0);
});

test("total per minggu dihitung mundur, kantong yang sudah dihapus dilewati", () => {
  const daftar = [{ sampai: "2026-12-13" }, { sampai: "2026-12-20" }, { sampai: "2026-12-27" }];
  const t = [{ jenis: "masuk", kantong: "a", jumlah: 100, tanggal: "2026-12-15" }, { jenis: "keluar", kantong: "hilang", jumlah: 9, tanggal: "2026-12-22" }, beli];
  // sekarang: kantong 200 + 1 BTC seharga 1000. Sebelum beli: 1100. Sebelum masuk 100: 1000.
  assert.deepEqual(totalPerPeriode(daftar, 1200, t, ["a"], { BTC: 1000 }), [1000, 1100, 1200]);
});

test("level mengikuti total sekarang", () => {
  const a = hitungLevel(2e6);
  assert.deepEqual([a.level, a.nama, a.berikut.nama, a.kurang, a.persen], [2, "Penabung", "Pengumpul", 1e6, 50]);
  assert.deepEqual([hitungLevel(999999).level, hitungLevel(1e6).level, hitungLevel(-5).level, hitungLevel(-5).persen], [1, 2, 1, 0]);
  assert.deepEqual([hitungLevel(9e9).level, hitungLevel(9e9).berikut, hitungLevel(9e9).persen], [10, null, 100]);
});

test("laju 30 hari dan perkiraan sampai", () => {
  const t = [["masuk", 100, "2026-12-01"], ["keluar", 40, "2026-12-30"], ["pindah", 9, "2026-12-05"], ["masuk", 7, "2026-11-30"]]
    .map(([jenis, jumlah, tanggal]) => ({ jenis, jumlah, tanggal }));
  assert.equal(selisihUang(t, "2026-12-01", "2026-12-30"), 60);
  assert.deepEqual([perkiraanHari(100, 60), perkiraanHari(100, 0), perkiraanHari(0, 60), perkiraanHari(5, -9)], [50, null, null, null]);
});

test("semua aset punya harga dan dikenal asisten", () => {
  const kurs = { idr: 900e6, usd: 5e4, eur: 5e4, sgd: 5e4, myr: 5e4, jpy: 5e4, aud: 5e4, gbp: 5e4 };
  const harga = bacaHarga({ bitcoin: kurs, ethereum: { idr: 5e7 }, "ondo-finance": { idr: 2843.69 }, "pax-gold": { idr: 7e7 } });
  assert.deepEqual(Object.keys(harga).sort(), Object.keys(DAFTAR_ASET).sort());
  assert.deepEqual([...KODE_ASET].sort(), Object.keys(DAFTAR_ASET).sort());
  assert.equal(nilaiUnit(bacaUnit("100"), harga.ONDO), 284369);
});

test("tujuan tabungan: sisa, perkiraan, dan yang perlu disisihkan", () => {
  const t = (jenis, jumlah, tanggal, lain) => ({ jenis, jumlah, tanggal, ...lain });
  const baru = [t("masuk", 900, "2026-12-20"), t("keluar", 300, "2026-12-29"), t("masuk", 9999, "2026-12-01", { saldoAwal: true })];
  assert.equal(lajuUang(baru, "2026-12-29"), 600);
  assert.equal(lajuUang([...baru, t("masuk", 200, "2026-11-10"), t("masuk", 5000, "2026-10-01")], "2026-12-29"), 400);
  assert.deepEqual(hitungTujuan({ jumlah: 8000000, tenggat: "2027-02-27" }, 2000000, 600000, "2026-12-29"),
    { sisa: 6000000, persen: 25, perkiraan: "2027-10-25", masihLama: false, perBulan: 3000000, telat: true });
  assert.deepEqual(hitungTujuan({ jumlah: 1000, tenggat: null }, 999, 0, "2026-12-29"), { sisa: 1, persen: 99, perkiraan: null, masihLama: false, perBulan: null, telat: false });
  assert.deepEqual(hitungTujuan({ jumlah: 1000, tenggat: "2026-01-01" }, 5000, 5, "2026-12-29"), { sisa: 0, persen: 100, perkiraan: null, masihLama: false, perBulan: null, telat: false });
  assert.deepEqual([hitungTujuan({ jumlah: 9e9 }, 0, 5, "2026-12-29").masihLama, hitungTujuan({ jumlah: 9e9 }, 0, 5, "2026-12-29").perkiraan], [true, null]);
  assert.equal(hitungTujuan({ jumlah: 1000 }, -50, 5, "2026-12-29").persen, 0);
});

test("tujuan dari kantong tertentu: uang dan lajunya hanya dari sana", () => {
  const kantong = [{ id: "a", saldo: 100 }, { id: "b", saldo: 2000 }], milik = [{ kode: "EMAS", nilai: 500 }, { kode: "BTC", nilai: null }];
  assert.deepEqual([["a"], ["b", "aset:EMAS"], ["aset:BTC"], ["terhapus"]].map((s) => uangSumber(s, kantong, milik)), [100, 2500, 0, 0]);
  const tr = [
    { jenis: "masuk", kantong: "b", jumlah: 900, tanggal: "2026-12-20" }, { jenis: "keluar", kantong: "a", jumlah: 100, tanggal: "2026-12-21" },
    { jenis: "pindah", kantong: "b", keKantong: "a", jumlah: 400, tanggal: "2026-12-22" }, { jenis: "pindah", kantong: "b", keKantong: "aset:EMAS", jumlah: 200, tanggal: "2026-12-23" },
    { jenis: "masuk", kantong: "a", jumlah: 5000, saldoAwal: true, tanggal: "2026-12-23" }, { jenis: "masuk", kantong: "b", jumlah: 100, tanggal: "2026-11-10" }
  ];
  const laju = (sumber) => lajuUang(tr, "2026-12-29", sumber);
  assert.deepEqual([laju(null), laju(["a"]), laju(["aset:EMAS"]), laju(["a", "b"]), laju(["b"])], [450, 300, 200, 350, 200]);
});
