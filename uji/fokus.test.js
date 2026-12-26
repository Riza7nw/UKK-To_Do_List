import test from "node:test";
import assert from "node:assert/strict";
import { ingatkanFokus } from "../server/fokus.js";

const SEKARANG = new Date("2026-12-24T08:00:00Z");
const menit = (n) => SEKARANG.getTime() + n * 60000;
const PERANGKAT = { a: { endpoint: "https://web.push.apple.com/1" } };

function dbPalsu(pengguna) {
  const dok = (p) => { const isi = { ...p }; return { ref: p, exists: true, data: () => isi }; };
  let antre = Promise.resolve();
  return {
    collection: () => ({ where: (_f, _o, batas) => ({
      get: async () => ({ docs: pengguna.filter((p) => p.fokus && p.fokus.sampai <= batas).map(dok) })
    }) }),
    runTransaction: (f) => (antre = antre.then(() => f({ get: async (p) => dok(p), update: (p, u) => Object.assign(p, u) })))
  };
}

test("waktu habis dikabarkan sekali, yang belum habis dibiarkan", async () => {
  const pengguna = [
    { pengingat: true, perangkat: PERANGKAT, fokus: { judul: "Laporan", sampai: menit(-0.5) } },
    { pengingat: true, perangkat: PERANGKAT, fokus: { judul: "Belum", sampai: menit(3) } },
    { pengingat: false, perangkat: PERANGKAT, fokus: { judul: "Lonceng mati", sampai: menit(-1) } },
    { pengingat: true, perangkat: PERANGKAT, fokus: { judul: "Basi", sampai: menit(-30) } },
    { pengingat: true, perangkat: PERANGKAT, fokus: null }
  ];
  const db = dbPalsu(pengguna);
  const dikirim = [];
  const kirim = async (_l, isi) => dikirim.push(JSON.parse(isi).isi.split("\n")[0]);
  const hasil = await Promise.all([ingatkanFokus(db, SEKARANG, kirim), ingatkanFokus(db, SEKARANG, kirim)]);
  assert.deepEqual(dikirim, ["Laporan"]);
  assert.deepEqual(hasil.map((h) => h.gagal), [0, 0]);
  assert.deepEqual(pengguna.map((p) => Boolean(p.fokus)), [false, true, false, false, false]);
});
