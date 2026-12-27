import test from "node:test";
import assert from "node:assert/strict";
import handler from "../pages/api/pindahan.js";
import { hitungAsal, keBaris, pindahkan, pindahkanSemua } from "../server/pindahan.js";
import { susunSaringan } from "../server/basisdata.js";
import { dbPalsu } from "./db-palsu.js";

const waktu = { toDate: () => new Date("2026-12-01T00:00:00Z") };
const firestorePalsu = (profil, isi) => ({ collection: () => ({ doc: () => ({
  get: async () => ({ exists: profil !== null, data: () => profil ?? undefined }),
  collection: (n) => ({ get: async () => ({ docs: (isi[n] || []).map(({ id, ...d }) => ({ id, data: () => d })) }) })
}) }) });

test("nama kolom dan waktu disesuaikan, yang tidak dikenal di profil dilewati", async () => {
  assert.deepEqual(keBaris({ selesaiPada: waktu, keKantong: null, modalTercatat: { jumlah: 5 } }, "1"),
    { id: "1", selesai_pada: "2026-12-01T00:00:00.000Z", ke_kantong: null, modal_tercatat: { jumlah: 5 } });
  const db = dbPalsu({});
  await pindahkan(firestorePalsu({ nama: "A", nomorTerakhir: 2, aneh: 1 }, { tasks: [{ id: "0002", judul: "x" }], kantong: [{ id: "k", saldo: 5 }] }), db, "u", false);
  assert.deepEqual(db.dipanggil, [["pindahkan", { uid: "u", profil: { nama: "A", nomor_terakhir: 2 },
    daftar_tugas: [{ id: "0002", judul: "x" }], daftar_kantong: [{ id: "k", saldo: 5 }], daftar_transaksi: [] }]]);
});

test("akun baru yang belum verifikasi email ditolak", async () => {
  const db = dbPalsu({});
  assert.equal(await pindahkan(firestorePalsu(null, {}), db, "u", false), null);
  assert.equal(db.dipanggil.length, 0);
  await pindahkan(firestorePalsu(null, {}), db, "u", true);
  assert.equal(db.dipanggil.length, 1);
});

test("semua akun: yang gagal tidak menghentikan yang lain", async () => {
  const fs = firestorePalsu({ nama: "A" }, {});
  const asli = fs.collection;
  fs.collection = () => ({ ...asli(), listDocuments: async () => ["a", "b", "c"].map((id) => ({ id })) });
  const db = { panggil: async (_f, { uid }) => { if (uid === "b") throw new Error("putus"); return uid === "a"; } };
  assert.deepEqual(await pindahkanSemua(fs, db), { disalin: 1, sudahPernah: 1, gagal: 1 });
  const isi = firestorePalsu({}, { tasks: [{ id: "1", selesai: true }, { id: "2", selesai: false }], kantong: [{ id: "k", saldo: 5 }], transaksi: [{ id: "t", jumlah: 7 }] }).collection().doc();
  assert.deepEqual(await hitungAsal({ collection: () => ({ listDocuments: async () => [isi, isi] }) }),
    { akun: 2, tugas: 4, selesai: 2, kantong: 2, saldo: 10, transaksi: 2, jumlah: 14 });
});

test("tanpa login atau rahasia: ditolak", async () => {
  for (const authorization of [undefined, "Bearer undefined", "Bearer salah"]) {
    const res = { status(kode) { this.kode = kode; return this; }, json() {} };
    await handler({ method: "POST", headers: { authorization } }, res);
    assert.equal(res.kode, 401);
  }
});

test("dua syarat untuk satu kolom", () => {
  assert.equal(susunSaringan({ jam: ["gte.16:00", "lte.16:10"], id: "eq.a b" }), "jam=gte.16%3A00&jam=lte.16%3A10&id=eq.a+b");
});
