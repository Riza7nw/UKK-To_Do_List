// js/basisdata.js dijalankan dengan server tiruan: tampil seketika, urutannya terjaga, dan kembali jika ditolak
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve: (nama, konteks, lanjut) => nama === "./akun.js"
    ? { url: "data:text/javascript,export const auth = { currentUser: { uid: 'u', getIdToken: async () => 'token' } };", shortCircuit: true } : lanjut(nama, konteks)
});

const simpanan = new Map();
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
globalThis.localStorage = { getItem: (k) => simpanan.get(k) ?? null, setItem: (k, v) => simpanan.set(k, v), removeItem: (k) => simpanan.delete(k) };
globalThis.document = { hidden: false, addEventListener() {} };
globalThis.window = { addEventListener() {} };
globalThis.indexedDB = {};
const intervalAsli = globalThis.setInterval;
let periksaBerkala;
globalThis.setInterval = (f) => { periksaBerkala = f; };

const server = {
  profil: { id: "u", nama: "Uji", rekor_uang: null, aset: null, dipindahkan: null, versi: 4 },
  tugas: [{ pengguna: "u", id: "0001", judul: "Lama", selesai: false, jam: null, created_at: "2026-12-01T00:00:00+00:00" }],
  kantong: [{ pengguna: "u", id: "k1", nama: "Dompet", saldo: 1000, created_at: "2026-12-01T00:00:00+00:00" }],
  transaksi: Array.from({ length: 1500 }, (_, i) => ({ pengguna: "u", id: "t" + String(i).padStart(4, "0"), jenis: "masuk", jumlah: 1, kantong: "k1", tanggal: i < 1490 ? "2026-01-01" : "2026-12-" + (i - 1470) })),
  obrolan: Array.from({ length: 7 }, (_, i) => ({ pengguna: "u", id: "o" + i, judul: "Chat " + i, disematkan: false, diubah: 1000 + i, pesan: [{ waktu: i, dari: "aku", teks: "isi " + i }] })),
  kategori: [], tujuan: [],
  utang: [{ pengguna: "u", id: "h1", jenis: "piutang", orang: "Budi", jumlah: 50000, terbayar: 0, jatuh_tempo: "2027-01-01", created_at: "2026-12-01T00:00:00+00:00" }],
  diminta: [], tolak: null, jeda: 0
};
globalThis.fetch = async (alamat, { body, headers }) => {
  assert.equal(headers.Authorization, "Bearer token");
  const url = new URL(alamat, "https://situs");
  const jalur = url.pathname.replace("/rest/v1/", "");
  server.diminta.push([jalur, body && JSON.parse(body), url.searchParams.get("offset")]);
  if (server.jeda) await new Promise((r) => setTimeout(r, server.jeda));
  const jawab = (isi, status = 200) => new Response(JSON.stringify(isi), { status });
  if (jalur === "/api/pindahan") { server.profil.dipindahkan = "2026-12-27T00:00:00+00:00"; return jawab({ disalin: true }); }
  if (server.tolak) return jawab({ message: server.tolak }, 400);
  if (jalur === "rpc/simpan") return jawab(++server.profil.versi);
  if (jalur === "rpc/tambah_tugas") return jawab({ id: "0002", versi: ++server.profil.versi });
  if (jalur === "pengguna") return jawab([server.profil]);
  if (jalur === "obrolan") {
    const kolom = url.searchParams.get("select").split(","), id = url.searchParams.get("id")?.slice(3);
    return jawab(server.obrolan.filter((b) => !id || b.id === id).map((b) => Object.fromEntries(kolom.map((k) => [k, b[k]]))));
  }
  const mulai = Number(url.searchParams.get("offset"));
  return jawab(server[jalur].slice(mulai, mulai + 1000));
};

const { collection, db, deleteField, doc, getDoc, increment, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, tambahTugas, tungguTerkirim, updateDoc, where, writeBatch, hapusSalinanLokal } =
  await import("../public/js/basisdata.js");
globalThis.setInterval = intervalAsli;

const kol = (nama) => collection(db, "users", "u", nama);
const profil = doc(db, "users", "u");
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
const lihat = { tugas: [], kantong: [] };
const terakhir = (nama) => Object.fromEntries(lihat[nama].at(-1).map((d) => [d.id, d.data()]));
const dikirim = () => server.diminta.filter(([j]) => j === "rpc/simpan").at(-1)[1].perubahan;

test("pertama dibuka: data lama disalin dulu, lalu semua halaman dimuat", async () => {
  onSnapshot(kol("tasks"), (s) => lihat.tugas.push(s.docs));
  onSnapshot(kol("kantong"), (s) => lihat.kantong.push(s.docs));
  assert.equal((await getDoc(profil)).data().nama, "Uji");
  assert.equal((await getDoc(profil)).data().rekorUang, undefined);   // kolom kosong = belum pernah diisi
  assert.equal(server.diminta.filter(([j]) => j === "/api/pindahan").length, 1);
  const t = terakhir("tugas")["0001"];
  assert.deepEqual([t.judul, t.jam, t.createdAt.toMillis()], ["Lama", null, Date.UTC(2026, 11, 1)]);
  let baris;
  onSnapshot(query(kol("transaksi"), orderBy("tanggal", "desc"), limit(3)), (s) => { baris = s.docs.map((d) => d.data().tanggal); });
  let baru;
  onSnapshot(query(kol("transaksi"), where("tanggal", ">=", "2026-12-25")), (s) => { baru = s.docs.length; });
  await jeda(5);
  assert.deepEqual(baris, ["2026-12-29", "2026-12-28", "2026-12-27"]);   // halaman kedua ikut termuat
  assert.equal(baru, 5);
});

test("satu paket: langsung tampil, dan bentuknya sesuai fungsi simpan", async () => {
  server.jeda = 30;
  const batch = writeBatch(db);
  batch.set(doc(kol("transaksi"), "tugas-0001"), { jenis: "keluar", jumlah: 300, kantong: "k1", keKantong: null, tanggal: "2026-12-27", createdAt: serverTimestamp() });
  batch.update(doc(kol("kantong"), "k1"), { saldo: increment(-300) });
  batch.update(doc(db, "users", "u", "tasks", "0001"), { selesai: true, selesaiPada: serverTimestamp(), modalTercatat: { jumlah: 300, kantong: "k1" } });
  batch.set(profil, { aset: { BTC: { unit: increment(0.1), modal: increment(100) } } }, { merge: true });
  const janji = batch.commit();
  assert.equal(terakhir("kantong").k1.saldo, 700);
  assert.ok(Math.abs(terakhir("tugas")["0001"].selesaiPada.toMillis() - Date.now()) < 1000);
  await janji;
  server.jeda = 0;
  assert.deepEqual(dikirim(), [
    { aksi: "baru", tabel: "transaksi", id: "tugas-0001", data: { jenis: "keluar", jumlah: 300, kantong: "k1", ke_kantong: null, tanggal: "2026-12-27", created_at: "now" } },
    { aksi: "ubah", tabel: "kantong", id: "k1", data: {}, tambah: { saldo: -300 } },
    { aksi: "ubah", tabel: "tugas", id: "0001", data: { selesai: true, selesai_pada: "now", modal_tercatat: { jumlah: 300, kantong: "k1" } }, tambah: {} },
    { aksi: "profil", data: {}, gabung: {}, buang: {}, aset: { BTC: { unit: 0.1, modal: 100 } } }
  ]);
  await setDoc(profil, { aset: { BTC: { unit: increment(0.2), modal: increment(-50) } } }, { merge: true });
  assert.deepEqual((await getDoc(profil)).data().aset, { BTC: { unit: 0.3, modal: 50 } });
});

test("yang dihapus permanen bisa dikembalikan persis seperti semula", async () => {
  const { salinDokumen } = await import("../public/js/dompet.js");
  const ref = doc(kol("tasks"), "0001"), semula = terakhir("tugas")["0001"];
  const kembalikan = await salinDokumen([ref, doc(kol("tasks"), "tidak-ada")]);
  const batch = writeBatch(db);
  batch.delete(ref);
  await batch.commit();
  assert.equal(terakhir("tugas")["0001"], undefined);
  await kembalikan();
  const [p, ...lain] = dikirim();
  assert.deepEqual([lain.length, p.aksi, p.tabel, p.id, p.data.judul, p.data.created_at], [0, "baru", "tugas", "0001", semula.judul, "2026-12-01T00:00:00.000Z"]);
  assert.ok(!("id" in p.data) && !("pengguna" in p.data));   // jika ikut, database menolaknya
  assert.equal(terakhir("tugas")["0001"].judul, semula.judul);
});

test("profil: perangkat digabung dan dibuang satu per satu", async () => {
  await setDoc(profil, { pengingat: true, perangkat: { p1: { endpoint: "a" } } }, { merge: true });
  await setDoc(profil, { perangkat: { p2: { endpoint: "b" } } }, { merge: true });
  await updateDoc(profil, { "perangkat.p1": deleteField() });
  assert.deepEqual(dikirim(), [{ aksi: "profil", data: {}, gabung: {}, buang: { perangkat: "p1" }, aset: {} }]);
  assert.deepEqual((await getDoc(profil)).data().perangkat, { p2: { endpoint: "b" } });
});

test("tugas baru langsung ada di daftar setelah diberi nomor", async () => {
  assert.equal(await tambahTugas({ judul: "Baru", deadline: null, subtugas: undefined }), "0002");
  const t = terakhir("tugas")["0002"];
  assert.deepEqual([t.judul, t.nomor, t.selesai, t.deadline], ["Baru", 2, false, null]);
});

test("ditolak server: tampilannya kembali, dan yang berikutnya tetap jalan", async () => {
  server.tolak = "Data ini sudah tidak ada";
  server.jeda = 10;
  const janji = updateDoc(doc(kol("kantong"), "k1"), { saldo: increment(5000) });
  assert.equal(terakhir("kantong").k1.saldo, 5700);
  await assert.rejects(janji, /sudah tidak ada/);
  assert.equal(terakhir("kantong").k1.saldo, 700);
  server.tolak = null;
  server.jeda = 0;
  await tungguTerkirim();
  await jeda(20);
});

test("perubahan dari perangkat lain ikut termuat, dan tanpa perubahan tidak dimuat ulang", async () => {
  server.tugas[0].judul = "Diubah di laptop";
  const sebelum = server.diminta.length;
  server.profil.versi++;
  periksaBerkala();
  await jeda(30);
  assert.equal(terakhir("tugas")["0001"].judul, "Diubah di laptop");
  assert.ok(server.diminta.length - sebelum > 3);
  const setelah = server.diminta.length;
  periksaBerkala();
  await jeda(30);
  assert.equal(server.diminta.length - setelah, 1);
});

test("isi percakapan baru diambil saat dibuka, sekali saja, dan yang terbaru ikut disalin", async () => {
  let daftar;
  onSnapshot(kol("obrolan"), (x) => { daftar = x.docs.map((d) => d.data()); });
  await jeda(5);
  assert.deepEqual([daftar.length, daftar[0].judul, daftar[0].pesan], [7, "Chat 0", undefined]);
  const buka = async (id) => (await getDoc(doc(db, "users", "u", "obrolan", id))).data();
  const diambil = () => server.diminta.filter(([j]) => j === "obrolan").length;
  const awal = diambil();
  for (let i = 0; i < 7; i++) assert.equal((await buka("o" + i)).pesan[0].teks, "isi " + i);
  await buka("o3");
  assert.equal(diambil(), awal + 7);
  await jeda(350);
  assert.equal(JSON.parse(simpanan.get("tugasku-data")).obrolan.filter((b) => b.pesan).length, 5);

  server.obrolan[3] = { ...server.obrolan[3], diubah: 5000, pesan: [{ waktu: 9, dari: "aku", teks: "dari HP" }] };   // dilanjutkan di perangkat lain
  server.profil.versi++;
  periksaBerkala();
  await jeda(30);
  assert.equal((await buka("o3")).pesan[0].teks, "dari HP");
  assert.equal((await buka("o4")).pesan[0].teks, "isi 4");
  assert.equal((await buka("tidak-ada")), undefined);
});

test("tanpa internet perubahan ditolak, datanya tetap tersimpan di perangkat sampai logout", async () => {
  await jeda(350);
  assert.equal(JSON.parse(simpanan.get("tugasku-data")).tugas.length, 1);
  navigator.onLine = false;
  await assert.rejects(updateDoc(doc(kol("tasks"), "0001"), { judul: "x" }), /Butuh internet/);
  assert.equal(terakhir("tugas")["0001"].judul, "Diubah di laptop");
  await hapusSalinanLokal();
  assert.equal(simpanan.size, 0);
});
