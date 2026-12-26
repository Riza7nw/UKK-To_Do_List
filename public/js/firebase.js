// =========================================================
// firebase.js — koneksi ke database, dipakai halaman setelah login
// Akun dan pengaturan Firebase ada di akun.js
// =========================================================
import { app, auth } from "./akun.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  waitForPendingWrites, terminate, clearIndexedDbPersistence, getDoc, getDocFromCache
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export { auth };

// Database Firestore. Salinannya disimpan di perangkat, jadi tugas tetap tampil tanpa
// internet, dan perubahan saat offline dikirim otomatis setelah tersambung lagi.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

// Menunggu semua perubahan di perangkat sampai ke server
export function tungguTerkirim() {
  return waitForPendingWrites(db);
}

// Masih adakah dokumen ini? Jika server tidak segera menjawab, dilihat dari salinan di perangkat.
export async function adaDokumen(ref) {
  const batas = new Promise((lanjut) => setTimeout(() => lanjut(null), 3000));
  const snap = await Promise.race([getDoc(ref), batas]) || await getDocFromCache(ref).catch(() => null);
  return snap !== null && snap.exists();
}

// Dipanggil saat logout: hapus salinan tugas dari perangkat, supaya tidak tertinggal
// di HP / komputer yang dipakai bersama.
export async function hapusSalinanLokal() {
  try {
    const terkirim = await Promise.race([
      waitForPendingWrites(db).then(() => true),
      new Promise((lanjut) => setTimeout(() => lanjut(false), 3000))
    ]);
    if (!terkirim) return;   // masih ada perubahan yang belum terkirim → jangan dibuang
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (err) {
    console.warn("Salinan lokal tidak terhapus:", err);   // misal TugasKu terbuka di tab lain
  }
}
