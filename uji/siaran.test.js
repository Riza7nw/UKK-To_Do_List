// js/siaran.js dan pemakaiannya di js/basisdata.js, dengan WebSocket dan server tiruan
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve: (nama, konteks, lanjut) => nama === "./akun.js"
    ? { url: "data:text/javascript,export const auth = { currentUser: { uid: 'u', getIdToken: async () => 'token' } };", shortCircuit: true } : lanjut(nama, konteks)
});

const soket = [];
globalThis.WebSocket = class {
  constructor(alamat) { this.alamat = alamat; this.kirim = []; this.ditutup = false; soket.push(this); }
  send(teks) { this.kirim.push(JSON.parse(teks)); }
  close() { this.ditutup = true; }
  terima(event, payload, topic = "realtime:abc") { this.onmessage({ data: JSON.stringify({ topic, event, payload }) }); }
  tersambung() { this.onopen(); this.terima("phx_reply", { status: "ok" }); }
};

const kelas = new Set();
const pendengarDokumen = {};
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { hidden: false, addEventListener: (n, f) => { pendengarDokumen[n] = f; }, body: { classList: { add: (k) => kelas.add(k), remove: (k) => kelas.delete(k) } } };
globalThis.window = { addEventListener() {} };
globalThis.indexedDB = {};

const server = { versi: 1, judul: "Awal", dimuat: 0, jeda: 0, tahan: null };
globalThis.fetch = async (alamat) => {
  const jalur = new URL(alamat, "https://situs").pathname.replace("/rest/v1/", "");
  const jawab = (isi) => new Response(JSON.stringify(isi));
  if (jalur === "rpc/tambah_tugas") { const versi = ++server.versi; await server.tahan; return jawab({ id: "0002", versi }); }
  if (jalur === "pengguna") return jawab([{ id: "u", kanal: "abc", dipindahkan: "2026-12-27T00:00:00+00:00", versi: server.versi }]);
  if (jalur === "tugas") { server.dimuat++; const judul = server.judul; await new Promise((r) => setTimeout(r, server.jeda)); return jawab([{ pengguna: "u", id: "0001", judul }]); }
  return jawab([]);
};

const intervalAsli = globalThis.setInterval;
globalThis.setInterval = (f, ms) => { const t = intervalAsli(f, ms); t.unref(); return t; };
const { dengarkanSiaran } = await import("../public/js/siaran.js");
const { collection, db, onSnapshot, tambahTugas, hapusSalinanLokal } = await import("../public/js/basisdata.js");
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
const siar = (versi) => soket[0].terima("broadcast", { event: "versi", payload: { versi } });

test("perubahan perangkat lain langsung dimuat, siaran yang sudah diketahui diabaikan", async () => {
  let judul;
  onSnapshot(collection(db, "users", "u", "tasks"), (s) => { judul = s.docs[0].data().judul; });
  await jeda(30);
  assert.deepEqual([soket.length, judul], [1, "Awal"]);
  soket[0].tersambung();
  assert.equal(soket[0].kirim[0].topic, "realtime:abc");
  await jeda(20);
  server.judul = "Dari HP"; server.versi = 2;
  siar(2);
  await jeda(20);
  assert.deepEqual([judul, server.dimuat], ["Dari HP", 2]);
  siar(2);
  await jeda(20);
  assert.equal(server.dimuat, 2);

  server.jeda = 30; server.judul = "Tiga"; server.versi = 3;   // siaran berikutnya tiba selagi memuat
  siar(3);
  await jeda(10);
  server.judul = "Empat"; server.versi = 4;
  siar(4);
  await jeda(120);
  server.jeda = 0;
  assert.equal(judul, "Empat");
});

test("siaran dari perubahan sendiri tidak memuat ulang, walau tiba sebelum jawabannya", async () => {
  const sebelum = server.dimuat;
  let lepas;
  server.tahan = new Promise((r) => { lepas = r; });
  const janji = tambahTugas({ judul: "Baru" });
  await jeda(10);
  siar(server.versi);
  await jeda(10);
  lepas();
  assert.equal(await janji, "0002");
  await jeda(20);
  assert.equal(server.dimuat, sebelum);
});

test("tab yang tersembunyi menunggu dibuka, dan tulisannya hanya muncul jika lama", async () => {
  const sebelum = server.dimuat;
  document.hidden = true;
  siar(++server.versi);
  await jeda(20);
  assert.equal(server.dimuat, sebelum);
  document.hidden = false;
  server.jeda = 600;
  pendengarDokumen.visibilitychange();
  await jeda(200);
  assert.deepEqual([server.dimuat, kelas.has("sinkron")], [sebelum + 1, false]);
  await jeda(300);
  assert.equal(kelas.has("sinkron"), true);
  await jeda(300);
  assert.equal(kelas.has("sinkron"), false);
  server.jeda = 0;
  await hapusSalinanLokal();
  assert.equal(soket[0].ditutup, true);   // logout
});

test("terputus: disambung lagi makin jarang, langsung jika diminta, berhenti setelah ditutup", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const mulai = soket.length, banyak = () => soket.length - mulai;
  let tersambung = 0;
  const siaran = dengarkanSiaran("abc", () => {}, () => { tersambung++; });
  soket.at(-1).tersambung();
  assert.deepEqual([siaran.siap(), tersambung], [true, 1]);
  soket.at(-1).onclose();
  assert.equal(siaran.siap(), false);
  t.mock.timers.tick(2000);
  assert.equal(banyak(), 2);
  soket.at(-1).onclose();
  t.mock.timers.tick(2000);
  assert.equal(banyak(), 2);
  siaran.sambung();
  siaran.sambung();
  assert.equal(banyak(), 3);
  soket.at(-1).tersambung();
  t.mock.timers.tick(25000);
  assert.equal(soket.at(-1).kirim.at(-1).event, "heartbeat");
  t.mock.timers.tick(25000);   // tidak dijawab = mati diam-diam
  assert.equal(siaran.siap(), false);
  t.mock.timers.tick(2000);
  assert.equal(banyak(), 4);
  siaran.tutup();
  t.mock.timers.tick(200000);
  assert.equal(banyak(), 4);
});
