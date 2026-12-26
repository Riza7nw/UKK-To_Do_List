import test from "node:test";
import assert from "node:assert/strict";
import { bandingkanWaktu, cocokkanKantong, formatWaktuDekat, pecahTautan, perluVerifikasi, sudahLewat, waktuCatat } from "../public/js/bantu.js";

test("urutan: tanggal, jam, lalu yang tanpa jam dan tanpa deadline", () => {
  const list = [{ id: 1 }, { id: 2, deadline: "2026-12-24" }, { id: 3, deadline: "2026-12-24", jam: "15:00" },
                { id: 4, deadline: "2026-12-24", jam: "07:30" }, { id: 5, deadline: "2026-12-23" }];
  assert.deepEqual(list.sort(bandingkanWaktu).map((t) => t.id), [5, 4, 3, 2, 1]);
});

test("terlambat memperhitungkan jam hanya di hari yang sama", () => {
  const kini = new Date(2026, 11, 24, 15, 0);
  const lewat = (deadline, jam) => sudahLewat({ deadline, jam }, kini);
  assert.equal(lewat("2026-12-24", "14:59"), true);
  assert.equal(lewat("2026-12-24", "15:00"), false);
  assert.equal(lewat("2026-12-24"), false);
  assert.equal(lewat("2026-12-25", "08:00"), false);
  assert.equal(lewat("2026-12-23", "23:00"), true);
  assert.equal(lewat(null), false);
});

test("kantong dicocokkan dari namanya, tidak pernah menebak yang salah", () => {
  const satu = [{ id: "a", nama: "Dompet" }];
  const dua = [...satu, { id: "b", nama: "Bank" }];
  assert.equal(cocokkanKantong("dompet", dua), "a");
  assert.equal(cocokkanKantong("", satu), "a");
  assert.equal(cocokkanKantong("", dua), "");
  assert.equal(cocokkanKantong("gopay", satu), "");
});

test("waktu dekat ditulis dengan kata sehari-hari", () => {
  const kamis = new Date(2026, 11, 24, 21, 30);
  const tulis = (deadline, jam) => formatWaktuDekat({ deadline, jam }, kamis);
  assert.deepEqual([tulis("2026-12-23"), tulis("2026-12-24", "20:00"), tulis("2026-12-25"), tulis("2026-12-26", "15:00"), tulis("2026-12-30")],
    ["Kemarin", "Hari ini, 20.00", "Besok", "Sabtu, 15.00", "Rabu"]);
  assert.match(tulis("2026-12-31"), /31 Des/);
  assert.match(tulis("2026-12-22"), /22 Des/);
});

test("waktu catatan uang sampai detik, dengan tanggal jika ditulis di hari lain", () => {
  const dibuat = new Date(2026, 11, 25, 14, 5, 9).getTime();
  assert.deepEqual(waktuCatat("2026-12-25", dibuat), ["Pukul", "14.05.09"]);
  assert.deepEqual(waktuCatat("2026-12-20", dibuat), ["Dicatat", "25 Des 2026, 14.05.09"]);
  assert.deepEqual(waktuCatat("2026-12-25", new Date(2026, 11, 25, 0, 0, 3).getTime()), ["Pukul", "00.00.03"]);
});

test("hanya akun baru yang wajib verifikasi email", () => {
  const perlu = (emailVerified, creationTime) => perluVerifikasi({ emailVerified, metadata: { creationTime } });
  assert.equal(perlu(false, "Mon, 30 Nov 2026 10:00:00 GMT"), false);
  assert.equal(perlu(false, "Sat, 26 Dec 2026 10:00:00 GMT"), true);
  assert.equal(perlu(true, "Sat, 26 Dec 2026 10:00:00 GMT"), false);
});

test("tautan dipisahkan dari tulisannya", () => {
  assert.deepEqual(pecahTautan("Lihat [CoinMarketCap](https://coinmarketcap.com/x/) atau https://www.kompas.com/a."),
    ["Lihat ", { teks: "CoinMarketCap", url: "https://coinmarketcap.com/x/" }, " atau ", { teks: "kompas.com", url: "https://www.kompas.com/a" }, "."]);
  for (const teks of ["tanpa tautan [1]", "[x](javascript:alert(1))", "http://", ""]) assert.ok(pecahTautan(teks).every((b) => typeof b === "string"), teks);
});
