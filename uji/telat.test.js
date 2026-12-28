import test from "node:test";
import assert from "node:assert/strict";
import { mintaTeks } from "../pages/api/asisten.js";

// Tiap permintaan ke AI tiruan: { mulai: ms sampai kata pertama, gagal }
function tiruan(...daftar) {
  const catatan = { dikirim: 0, dihentikan: 0 };
  const minta = (kunci, permintaan, { sinyal, saatTeks }) => new Promise((selesai, batal) => {
    const nomor = catatan.dikirim++, { mulai, gagal } = daftar[nomor];
    let beres = false;
    const jam = setTimeout(() => {
      if (gagal) return batal(new Error("gagal " + nomor));
      saatTeks("jawaban");
      setTimeout(() => { beres = true; saatTeks("jawaban " + nomor); selesai("jawaban " + nomor); }, 10);
    }, mulai);
    sinyal.addEventListener("abort", () => { if (beres) return; catatan.dihentikan++; clearTimeout(jam); batal(new Error("dihentikan")); });
  });
  return [catatan, minta];
}
const TULISAN = { messages: [{ content: "halo" }] };

test("AI cepat menjawab: tidak ada permintaan kedua", async () => {
  const [catatan, minta] = tiruan({ mulai: 5 });
  assert.equal(await mintaTeks("k", TULISAN, {}, 30, minta), "jawaban 0");
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(catatan.dikirim, 1);
});

test("AI telat: yang lebih dulu selesai dipakai, yang lain dihentikan", async () => {
  const tampil = [];
  const [catatan, minta] = tiruan({ mulai: 500 }, { mulai: 5 });
  assert.equal(await mintaTeks("k", TULISAN, { saatTeks: (t) => tampil.push(t) }, 30, minta), "jawaban 1");
  assert.deepEqual([catatan, tampil], [{ dikirim: 2, dihentikan: 1 }, ["jawaban", "jawaban 1"]]);
  const [kedua, minta2] = tiruan({ mulai: 50 }, { mulai: 500 });
  assert.equal(await mintaTeks("k", TULISAN, {}, 30, minta2), "jawaban 0");
  assert.deepEqual(kedua, { dikirim: 2, dihentikan: 1 });
});

test("AI macet di tengah tulisan: digantikan, dan tulisan yang tampil tidak mundur", async () => {
  const tampil = [];
  let dikirim = 0;
  const minta = (kunci, permintaan, { saatTeks }) => new Promise((selesai) => {
    if (dikirim++ === 0) return setTimeout(() => saatTeks("sudah panjang"), 5);   // lalu diam
    setTimeout(() => saatTeks("sudah"), 5);
    setTimeout(() => { saatTeks("sudah panjang dan selesai"); selesai("selesai"); }, 15);
  });
  assert.equal(await mintaTeks("k", TULISAN, { saatTeks: (t) => tampil.push(t) }, 30, minta), "selesai");
  assert.deepEqual(tampil, ["sudah panjang", "sudah panjang dan selesai"]);
});

test("permintaan pertama putus setelah cadangan berjalan: cadangannya tetap ditunggu", async () => {
  assert.equal(await mintaTeks("k", TULISAN, {}, 30, tiruan({ mulai: 40, gagal: true }, { mulai: 50 })[1]), "jawaban 1");
});

test("gagal dan dibatalkan tetap diteruskan, lampiran hanya sekali", async () => {
  await assert.rejects(mintaTeks("k", TULISAN, {}, 30, tiruan({ mulai: 5, gagal: true })[1]), /gagal 0/);
  const batal = new AbortController();
  const [catatan, minta] = tiruan({ mulai: 500 }, { mulai: 500 });
  setTimeout(() => batal.abort(), 50);
  await assert.rejects(mintaTeks("k", TULISAN, { sinyal: batal.signal }, 30, minta), /dihentikan/);
  assert.equal(catatan.dihentikan, 2);
  const [satu, minta3] = tiruan({ mulai: 60 });
  await mintaTeks("k", { messages: [{ content: [] }] }, { sinyal: new AbortController().signal, saatTeks() {} }, 30, minta3);
  assert.equal(satu.dikirim, 1);
});
