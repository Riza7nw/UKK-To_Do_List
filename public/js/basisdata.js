// =========================================================
// basisdata.js — menyimpan dan membaca data di Supabase, dipakai halaman setelah login
// Nama fungsinya mengikuti Firestore (onSnapshot, writeBatch, ...), jadi panel tidak perlu tahu databasenya.
//   users/{uid} → tabel pengguna, users/{uid}/tasks → tugas, .../kantong → kantong, .../transaksi → transaksi, .../utang → utang,
//   .../kategori → kategori, .../tujuan → tujuan,
//   .../obrolan → obrolan (isi percakapannya, kolom pesan, baru diambil getDoc saat dibuka)
// Semua baris milik pengguna dimuat ke perangkat. Perubahan langsung tampil, lalu dikirim ke server.
// Perubahan dari perangkat lain diberitahukan lewat siaran.js, lalu datanya dimuat ulang.
// Tanpa internet data terakhir masih bisa dilihat, tetapi tidak bisa diubah.
// =========================================================
import { auth } from "./akun.js";
import { ALAMAT, KUNCI, keKolom, keNama } from "./kolom.js";
import { dengarkanSiaran } from "./siaran.js";

export { auth };
export const db = {};

const TABEL = { tasks: "tugas", kantong: "kantong", transaksi: "transaksi", obrolan: "obrolan", utang: "utang", kategori: "kategori", tujuan: "tujuan" };
const DAFTAR = ["tugas", "kantong", "transaksi", "obrolan", "utang", "kategori", "tujuan"];
const PILIH = { obrolan: "&select=pengguna,id,judul,disematkan,diubah" };   // tanpa isinya, supaya tetap cepat dimuat
const OBROLAN_DISALIN = 5;     // percakapan terbaru yang isinya bisa dibuka tanpa internet
const WAKTU = ["created_at", "updated_at", "selesai_pada", "dihapus_pada"];
const DIGABUNG = ["perangkat", "capaian_level"];   // kolom JSON di profil yang isinya ditambahkan, bukan diganti
const SALINAN = "tugasku-data";
const JEDA_PERIKSA = 15000;    // ms, dipakai selama siarannya tidak tersambung
const JEDA_CADANGAN = 60000;   // ms, selama tersambung, untuk siaran yang mungkin terlewat
const JEDA_KABAR = 400;        // ms, tulisan "Menyinkronkan" hanya muncul jika memuatnya lebih lama dari ini
const BATAS_JAWAB = 15000;
const PER_HALAMAN = 1000;      // paling banyak baris per permintaan di Supabase

let asli = null;         // isi terakhir dari server: { profil, tugas: Map, kantong: Map, transaksi: Map, obrolan: Map }
let versi = -1;
let dariServer = false;  // false = asli masih salinan di perangkat
let menunggu = [];       // perubahan yang sudah tampil tetapi belum dijawab server
let antrean = Promise.resolve();
let sedangMemuat = null;
let selesaiMenulis = 0;  // naik setiap ada perubahan yang selesai
let siaran = null;       // penghubung Supabase Realtime
let sedangMenulis = 0;   // perubahan yang belum dijawab server. Siarannya bisa tiba lebih dulu daripada jawabannya
let versiTerdengar = -1; // versi terbaru yang disiarkan server
let terakhirDiperiksa = 0;
let ditutup = false;
const pendengar = [];

// ---------------- Menyebut dokumen dan isinya ----------------
let nomorAcak = 0;
const idAcak = () => crypto.randomUUID?.().replaceAll("-", "").slice(0, 20) || "x" + Date.now().toString(36) + (nomorAcak++) + Math.random().toString(36).slice(2, 10);

export const collection = (_, users, uid, nama) => ({ tabel: TABEL[nama] });
// doc(db, "users", uid) = profil, doc(db, "users", uid, "tasks", id) atau doc(koleksi, id) = satu baris, doc(koleksi) = baris baru
export function doc(asal, ...jalur) {
  if (asal !== db) return { tabel: asal.tabel, id: jalur[0] ?? idAcak() };
  return jalur.length === 2 ? { tabel: "pengguna", id: jalur[1] } : { tabel: TABEL[jalur[2]], id: jalur[3] };
}

export const where = (kolom, _, nilai) => (baris) => baris.filter((b) => b[keKolom(kolom)] >= nilai);   // hanya ">=" yang dipakai
export const orderBy = (kolom) => (baris) => baris.sort((a, b) => b[keKolom(kolom)].localeCompare(a[keKolom(kolom)]));   // hanya "desc" yang dipakai
export const limit = (banyak) => (baris) => baris.slice(0, banyak);
export const query = (koleksi, ...syarat) => ({ ...koleksi, syarat });

const TAMBAH = Symbol("tambah");
const BUANG = Symbol("buang");
export const increment = (jumlah) => ({ [TAMBAH]: jumlah });
export const deleteField = () => BUANG;
export const serverTimestamp = () => "now";   // dibaca PostgreSQL sebagai jam server

function keNilai(nilai) {
  if (nilai instanceof Date) return nilai.toISOString();
  return typeof nilai?.toMillis === "function" ? new Date(nilai.toMillis()).toISOString() : nilai;
}

function susunData(data) {
  const isi = {}, tambah = {};
  for (const [nama, nilai] of Object.entries(data)) {
    if (nilai === undefined) continue;
    if (nilai?.[TAMBAH] !== undefined) tambah[keKolom(nama)] = nilai[TAMBAH];
    else isi[keKolom(nama)] = keNilai(nilai);
  }
  return { data: isi, tambah };
}

function susunProfil(data) {
  const p = { aksi: "profil", data: {}, gabung: {}, buang: {}, aset: {} };
  for (const [nama, nilai] of Object.entries(data)) {
    const [kolom, kunci] = keKolom(nama).split(".");
    if (nilai === BUANG) p.buang[kolom] = nama.split(".")[1];
    else if (kolom === "aset") {
      for (const [kode, a] of Object.entries(nilai)) p.aset[kode] = { unit: a.unit[TAMBAH], modal: a.modal[TAMBAH] };
    } else if (DIGABUNG.includes(kolom) && kunci === undefined) p.gabung[kolom] = nilai;
    else p.data[kolom] = keNilai(nilai);
  }
  return p;
}

const baru = (ref, data) => (ref.tabel === "pengguna" ? susunProfil(data) : { aksi: "baru", tabel: ref.tabel, id: ref.id, data: susunData(data).data });
const ubah = (ref, data) => (ref.tabel === "pengguna" ? susunProfil(data) : { aksi: "ubah", tabel: ref.tabel, id: ref.id, ...susunData(data) });
const hapus = (ref) => ({ aksi: "hapus", tabel: ref.tabel, id: ref.id });

// ---------------- Menerapkan perubahan di perangkat (aturannya sama dengan fungsi simpan di server) ----------------
const isiJam = (data, saat) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === "now" && WAKTU.includes(k) ? saat : v]));
const jumlahkan = (a, b) => Number(((a || 0) + (b || 0)).toFixed(12));   // 0,1 + 0,2 tetap 0,3

function terapkan(isi, daftar, saat) {
  const hasil = { ...isi };
  for (const p of daftar) {
    if (p.aksi === "profil") {
      const profil = { ...hasil.profil, ...isiJam(p.data, saat) };
      for (const [k, v] of Object.entries(p.gabung)) profil[k] = { ...profil[k], ...v };
      for (const [k, kunci] of Object.entries(p.buang)) {
        profil[k] = { ...profil[k] };
        delete profil[k][kunci];
      }
      for (const [kode, a] of Object.entries(p.aset)) {
        const lama = profil.aset?.[kode];
        profil.aset = { ...profil.aset, [kode]: { unit: jumlahkan(lama?.unit, a.unit), modal: jumlahkan(lama?.modal, a.modal) } };
      }
      hasil.profil = profil;
      continue;
    }
    if (hasil[p.tabel] === isi[p.tabel]) hasil[p.tabel] = new Map(isi[p.tabel]);
    const tabel = hasil[p.tabel];
    if (p.aksi === "hapus") tabel.delete(p.id);
    else if (p.aksi === "baru") tabel.set(p.id, { id: p.id, ...isiJam(p.data, saat) });
    else if (tabel.has(p.id)) {
      const b = { ...tabel.get(p.id), ...isiJam(p.data, saat) };
      for (const [k, v] of Object.entries(p.tambah)) b[k] = jumlahkan(b[k], v);
      tabel.set(p.id, b);
    }
  }
  return hasil;
}

const sekarang = () => menunggu.reduce((isi, m) => terapkan(isi, m.daftar, m.saat), asli);

// ---------------- Memberi tahu panel ----------------
const isiBaris = (baris) => Object.fromEntries(Object.entries(baris).map(([k, v]) => [keNama(k),
  v === null ? v : WAKTU.includes(k) ? { toMillis: () => Date.parse(v) } : typeof v === "object" ? structuredClone(v) : v]));

function potret(ref, isi) {
  if (ref.tabel === "pengguna") {
    // Kolom kosong dihilangkan, supaya "belum pernah diisi" tetap terbaca undefined
    const ada = isi.profil && Object.fromEntries(Object.entries(isi.profil).filter(([, v]) => v !== null));
    return { exists: () => Boolean(ada), data: () => (ada ? isiBaris(ada) : undefined), metadata: { fromCache: !dariServer } };
  }
  if (ref.id !== undefined) {
    const b = isi[ref.tabel].get(ref.id);
    return { exists: () => b !== undefined, data: () => (b ? isiBaris(b) : undefined) };
  }
  const baris = (ref.syarat || []).reduce((daftar, saring) => saring(daftar), [...isi[ref.tabel].values()]);
  return { docs: baris.map((b) => ({ id: b.id, data: () => isiBaris(b) })) };
}

function umumkan(tabel) {
  if (asli === null || ditutup) return;
  const isi = sekarang();
  [...pendengar].filter((p) => tabel === undefined || tabel.has(p.ref.tabel)).forEach((p) => p.saat(potret(p.ref, isi)));
}

export function onSnapshot(ref, saat, gagal) {
  const p = { ref, saat, gagal };
  pendengar.push(p);
  if (asli === null) bacaSalinan();
  queueMicrotask(() => { if (asli !== null && pendengar.includes(p)) saat(potret(ref, sekarang())); });
  if (!dariServer) muat().catch(() => {});
  return () => { pendengar.splice(pendengar.indexOf(p), 1); };
}

// ---------------- Bicara dengan server ----------------
async function minta(alamat, isi) {
  if (!navigator.onLine) throw new Error("Butuh internet untuk menyimpan perubahan");
  const badan = isi === undefined ? undefined : JSON.stringify(isi);
  let res;
  try {
    const token = await auth.currentUser.getIdToken();
    res = await fetch(alamat.startsWith("/") ? alamat : ALAMAT + alamat, {
      method: badan === undefined ? "GET" : "POST", body: badan, cache: "no-store", signal: AbortSignal.timeout(BATAS_JAWAB),
      headers: { apikey: KUNCI, Authorization: "Bearer " + token, "Content-Type": "application/json" },
      keepalive: badan !== undefined && badan.length < 20000   // tetap terkirim walau aplikasinya langsung ditutup
    });
  } catch (err) {
    console.warn("Server:", err);
    throw new Error("Tidak tersambung ke server, coba lagi");
  }
  const jawaban = await res.json().catch(() => null);
  if (!res.ok) throw new Error(jawaban?.message || jawaban?.pesan || "Server bermasalah (" + res.status + ")");
  return jawaban;
}

async function ambilTabel(tabel, saring) {
  const semua = [];
  for (;;) {
    const potongan = await minta(tabel + "?" + saring + "&order=id&limit=" + PER_HALAMAN + "&offset=" + semua.length);
    semua.push(...potongan);
    if (potongan.length < PER_HALAMAN) return semua;
  }
}

async function ambilSemua() {
  const uid = encodeURIComponent(auth.currentUser.uid);
  // Profil dibaca lebih dulu: jika datanya berubah selagi dimuat, versinya tertinggal dan nanti dimuat ulang
  let [profil] = await minta("pengguna?id=eq." + uid);
  if (!profil?.dipindahkan) {
    await minta("/api/pindahan", {});   // pertama kali: data lama disalin dari Firestore
    [profil] = await minta("pengguna?id=eq." + uid);
  }
  const isi = await Promise.all(DAFTAR.map((t) => ambilTabel(t, "pengguna=eq." + uid + (PILIH[t] || ""))));
  const hasil = { profil, ...Object.fromEntries(DAFTAR.map((t, i) => [t, new Map(isi[i].map(({ pengguna, ...b }) => [b.id, b]))])) };
  hasil.obrolan.forEach((b) => {   // yang sudah pernah dibuka dan belum berubah tidak perlu diambil lagi
    const lama = asli?.obrolan.get(b.id);
    if (lama?.pesan && lama.diubah === b.diubah) b.pesan = lama.pesan;
  });
  return hasil;
}

function muat() {
  sedangMemuat ??= (async () => {
    try {
      let isi, sebelum;
      do {   // ada yang tersimpan selagi dimuat: isinya mungkin sudah usang
        sebelum = selesaiMenulis;
        isi = await ambilSemua();
      } while (sebelum !== selesaiMenulis);
      asli = isi;
      versi = isi.profil.versi;
      dariServer = true;
      umumkan();
      simpanSalinan();
      mulaiSiaran();
    } catch (err) {
      if (asli === null) pendengar.forEach((p) => p.gagal?.(err));
      throw err;
    } finally {
      sedangMemuat = null;
    }
    susul();
  })();
  return sedangMemuat;
}

// Adakah perubahan dari perangkat lain?
async function periksa() {
  if (ditutup || pendengar.length === 0 || menunggu.length > 0) return;
  if (!dariServer) return muat();
  terakhirDiperiksa = Date.now();
  const [profil] = await minta("pengguna?select=versi&id=eq." + encodeURIComponent(auth.currentUser.uid));
  if (profil && profil.versi > versi) await muatDariLain();
}

// Memuat perubahan perangkat lain. Tulisannya di css: body.sinkron
async function muatDariLain() {
  const kabar = setTimeout(() => document.body?.classList.add("sinkron"), JEDA_KABAR);
  try {
    await muat();
  } finally {
    clearTimeout(kabar);
    document.body?.classList.remove("sinkron");
  }
}

function mulaiSiaran() {
  if (siaran !== null || ditutup || !asli.profil?.kanal || !globalThis.WebSocket) return;
  siaran = dengarkanSiaran(asli.profil.kanal, (nomor) => {
    versiTerdengar = Math.max(versiTerdengar, nomor);
    susul();
  }, periksaDiam);
}

// Ada versi yang lebih baru dan tidak sedang sibuk? Jika sibuk, dipanggil lagi setelah selesai.
function susul() {
  if (versiTerdengar > versi && dariServer && sedangMenulis === 0 && sedangMemuat === null && !ditutup && !document.hidden && navigator.onLine) {
    muatDariLain().catch(() => {});
  }
}

const periksaDiam = () => { if (!document.hidden && navigator.onLine) periksa().catch(() => {}); };
const bangun = () => {
  if (!document.hidden && navigator.onLine) siaran?.sambung();
  periksaDiam();
};
setInterval(() => { if (!siaran?.siap() || Date.now() - terakhirDiperiksa >= JEDA_CADANGAN) periksaDiam(); }, JEDA_PERIKSA);
document.addEventListener("visibilitychange", bangun);
window.addEventListener("online", bangun);

// ---------------- Menyimpan ----------------
// Perubahan dikirim satu per satu sesuai urutannya. Jika ditolak, tampilannya kembali seperti semula.
function kirim(daftar) {
  if (!navigator.onLine) return Promise.reject(new Error("Butuh internet untuk menyimpan perubahan"));
  const tabel = new Set(daftar.map((p) => p.tabel || "pengguna"));
  const m = { daftar, saat: new Date().toISOString() };
  menunggu.push(m);
  umumkan(tabel);
  return berurutan(() => minta("rpc/simpan", { perubahan: daftar }), (versiBaru) => {
    menunggu = menunggu.filter((x) => x !== m);
    if (asli !== null) asli = terapkan(asli, daftar, m.saat);
    return versiBaru;
  }, () => {
    menunggu = menunggu.filter((x) => x !== m);
    umumkan(tabel);
  });
}

function berurutan(jalankan, berhasil, gagal = () => {}) {
  sedangMenulis++;
  const janji = antrean.then(async () => {
    try {
      const jawaban = await jalankan();
      selesaiMenulis++;
      sedangMenulis--;
      const versiBaru = berhasil(jawaban);
      if (versiBaru === versi + 1) versi = versiBaru;
      else if (versiBaru > versi && dariServer) muat().catch(() => {});   // perangkat lain juga baru mengubah sesuatu
      simpanSalinan();
      susul();
      return jawaban;
    } catch (err) {
      selesaiMenulis++;
      sedangMenulis--;
      gagal();
      if (dariServer) muat().catch(() => {});   // jawabannya bisa hilang di jalan padahal sudah tersimpan
      throw err;
    }
  });
  antrean = janji.catch(() => {});
  return janji;
}

export const updateDoc = (ref, data) => kirim([ubah(ref, data)]);
export const deleteDoc = (ref) => kirim([hapus(ref)]);
export const setDoc = (ref, data) => kirim([baru(ref, data)]);   // pada profil selalu digabung

// Beberapa perubahan sekaligus: berhasil semua atau gagal semua
export function writeBatch() {
  const daftar = [];
  return {
    set: (ref, data) => { daftar.push(baru(ref, data)); },
    update: (ref, data) => { daftar.push(ubah(ref, data)); },
    delete: (ref) => { daftar.push(hapus(ref)); },
    commit: () => (daftar.length === 0 ? Promise.resolve() : kirim(daftar))
  };
}

// Tugas baru bernomor 0001, 0002, ... Nomornya diberikan server, jadi tidak bisa dobel.
// idAsal (opsional) = tugas berulang yang baru selesai, dan "data" adalah tugas penerusnya.
// Hasilnya id tugas baru, atau null jika tugas asal sudah punya penerus.
export async function tambahTugas(data, idAsal = null) {
  const isi = susunData(data).data;
  const { id } = await berurutan(() => minta("rpc/tambah_tugas", { isi, asal: idAsal }), (hasil) => {
    if (hasil.id !== null && asli !== null) {
      const daftar = [{ aksi: "baru", tabel: "tugas", id: hasil.id,
        data: { ...isi, nomor: Number(hasil.id), selesai: false, dikerjakan: false, created_at: "now" } }];
      if (idAsal) daftar.push({ aksi: "ubah", tabel: "tugas", id: idAsal, data: { penerus: hasil.id }, tambah: {} });
      asli = terapkan(asli, daftar, new Date().toISOString());
      umumkan(new Set(["tugas"]));
    }
    return hasil.versi;
  });
  if (id === null) await muat().catch(() => {});   // penerusnya dibuat perangkat lain
  return id;
}

// Menunggu semua perubahan sampai ke server
export const tungguTerkirim = () => antrean;

// ---------------- Membaca sekali ----------------
export async function getDoc(ref) {
  if (asli === null) bacaSalinan();
  if (!asli?.profil && !dariServer) await muat();
  if (ref.tabel === "obrolan") await lengkapiObrolan(ref.id);
  return potret(ref, sekarang());
}

async function lengkapiObrolan(id) {
  const ada = sekarang().obrolan.get(id);
  if (!ada || ada.pesan) return;
  const [baris] = await minta("obrolan?select=pesan,diubah&pengguna=eq." + encodeURIComponent(auth.currentUser.uid) + "&id=eq." + encodeURIComponent(id));
  const kini = asli.obrolan.get(id);
  if (!kini) return;
  const isi = new Map(asli.obrolan);
  if (baris) isi.set(id, { ...kini, ...baris });
  else isi.delete(id);   // sudah dihapus di perangkat lain
  asli = { ...asli, obrolan: isi };
  simpanSalinan();
}

// Masih adakah baris ini? Jika server tidak segera menjawab, dilihat dari yang ada di perangkat.
export async function adaDokumen(ref) {
  await Promise.race([antrean.then(periksa).catch(() => {}), new Promise((lanjut) => setTimeout(lanjut, 3000))]);
  return asli !== null && potret(ref, sekarang()).exists();
}

// ---------------- Salinan di perangkat, supaya data tetap terlihat tanpa internet ----------------
let jadwalSalinan = null;

function simpanSalinan() {
  clearTimeout(jadwalSalinan);
  jadwalSalinan = setTimeout(() => {
    if (ditutup || asli === null) return;
    try {
      localStorage.setItem(SALINAN, JSON.stringify({ uid: auth.currentUser.uid, profil: asli.profil,
        ...Object.fromEntries(DAFTAR.map((t) => [t, [...asli[t].values()]])), obrolan: salinanObrolan() }));
    } catch (err) {
      console.warn("Salinan di perangkat:", err);   // penyimpanan penuh → hanya tidak bisa dibuka tanpa internet
      hapusSalinan();
    }
  }, 300);
}

function salinanObrolan() {
  return [...asli.obrolan.values()].sort((a, b) => b.diubah - a.diubah)
    .map(({ pesan, ...b }, i) => (pesan && i < OBROLAN_DISALIN ? { ...b, pesan } : b));
}

function bacaSalinan() {
  try {
    const s = JSON.parse(localStorage.getItem(SALINAN));
    if (s === null) return;
    if (s.uid !== auth.currentUser.uid) return hapusSalinan();
    asli = { profil: s.profil, ...Object.fromEntries(DAFTAR.map((t) => [t, new Map((s[t] || []).map((b) => [b.id, b]))])) };
  } catch (err) {
    hapusSalinan();
  }
}

function hapusSalinan() {
  try { localStorage.removeItem(SALINAN); } catch (err) { /* tidak bisa diakses */ }
}

// Dipanggil saat logout, supaya data tidak tertinggal di HP / komputer yang dipakai bersama
export async function hapusSalinanLokal() {
  await Promise.race([antrean, new Promise((lanjut) => setTimeout(lanjut, 3000))]);
  ditutup = true;
  siaran?.tutup();
  hapusSalinan();
  indexedDB.databases?.().then((semua) => semua.filter((d) => d.name?.startsWith("firestore/")).forEach((d) => indexedDB.deleteDatabase(d.name))).catch(() => {});   // sisa versi lama
}
