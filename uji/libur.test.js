import test from "node:test";
import assert from "node:assert/strict";
import { hariBesar, liburLengkap } from "../public/js/libur.js";

// Semua hari dalam setahun yang jenisnya cocok, contoh: ["2026-01-01", ...]
function cari(tahun, jenis) {
  const hasil = [];
  for (let d = Date.UTC(tahun, 0, 1); d < Date.UTC(tahun + 1, 0, 1); d += 86400000) {
    const kunci = new Date(d).toISOString().slice(0, 10);
    if (hariBesar(kunci).some((h) => h.jenis === jenis)) hasil.push(kunci);
  }
  return hasil;
}

test("jumlah libur dan cuti bersama sama dengan SKB 3 Menteri", () => {
  assert.deepEqual([2026, 2027].map((t) => [cari(t, "libur").length, cari(t, "cuti").length]), [[17, 8], [18, 8]]);
});

test("cuti bersama selalu di hari kerja dan bukan tanggal merah", () => {
  for (const kunci of [...cari(2026, "cuti"), ...cari(2027, "cuti")]) {
    assert.ok(![0, 6].includes(new Date(kunci).getUTCDay()), kunci);
    assert.ok(!hariBesar(kunci).some((h) => h.jenis === "libur"), kunci);
  }
});

test("nama hari besar, hari biasa, dan tahun yang belum ada daftarnya", () => {
  assert.deepEqual(hariBesar("2026-12-25"), [{ jenis: "libur", nama: "Hari Natal" }]);
  assert.deepEqual(hariBesar("2026-12-24"), [{ jenis: "cuti", nama: "Cuti bersama Natal" }]);
  assert.deepEqual(hariBesar("2027-03-10"), [{ jenis: "libur", nama: "Idul Fitri 1448 H" }]);
  assert.deepEqual(hariBesar("2027-01-23"), [{ jenis: "peringatan", nama: "Kuningan" }]);
  assert.deepEqual(hariBesar("2026-06-17"), [{ jenis: "peringatan", nama: "Galungan" }]);   // 210 hari sebelumnya
  assert.deepEqual(hariBesar("2026-12-26"), []);
  assert.equal(hariBesar("2030-08-17")[0].nama, "Hari Kemerdekaan RI");
  assert.deepEqual([liburLengkap(2027), liburLengkap(2028)], [true, false]);
});
