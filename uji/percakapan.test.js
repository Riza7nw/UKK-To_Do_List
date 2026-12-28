import test from "node:test";
import assert from "node:assert/strict";
import { judulDari, kelompokkan, rapikanJudul } from "../public/js/percakapan.js";

const KINI = new Date(2026, 11, 29, 0, 30);
const pada = (...t) => new Date(...t).getTime();

test("judul percakapan dari pesan pertama pengguna", () => {
  assert.equal(judulDari([{ dari: "asisten", teks: "Halo" }, { dari: "aku", teks: "  besok les\n jam 4 " }]), "Besok les jam 4");
  assert.equal(judulDari([{ dari: "aku", teks: "tolong jelaskan cara menghitung luas permukaan tabung lengkap" }]), "Tolong jelaskan cara menghitung luas permukaan…");
  assert.equal(judulDari([{ dari: "aku", teks: "a".repeat(90) }]).length, 49);
  assert.equal(judulDari([]), "Percakapan baru");
  assert.equal(rapikanJudul(" " + "b".repeat(100)).length, 80);
});

test("percakapan dikelompokkan menurut hari kalender, sematan paling atas", () => {
  const daftar = [
    { id: "a", judul: "Les", diubah: pada(2026, 11, 29, 0, 5) }, { id: "b", judul: "Jajan bakso", diubah: pada(2026, 11, 28, 23, 50) },
    { id: "c", judul: "PR", diubah: pada(2026, 11, 22) }, { id: "d", judul: "Lama", diubah: pada(2026, 10, 3) },
    { id: "e", judul: "Penting", diubah: pada(2026, 9, 1), disematkan: true }
  ].map((p) => ({ disematkan: false, ...p }));
  const ringkas = (d, cari) => kelompokkan(d, KINI, cari).map((k) => k.nama + ": " + k.isi.map((p) => p.id).join());
  assert.deepEqual(ringkas(daftar), ["Disematkan: e", "Hari ini: a", "Kemarin: b", "7 hari terakhir: c", "November 2026: d"]);
  assert.deepEqual(ringkas(daftar, "BAKSO jaj"), ["Kemarin: b"]);
  assert.deepEqual(ringkas(daftar, "xyz"), []);
});
