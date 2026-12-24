import test from "node:test";
import assert from "node:assert/strict";
import { bandingkanWaktu, sudahLewat } from "../js/bantu.js";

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
