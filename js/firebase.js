// =========================================================
// firebase.js — koneksi ke Firebase
// File ini di-import oleh auth.js dan app.js
// =========================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  browserLocalPersistence, browserPopupRedirectResolver, browserSessionPersistence, indexedDBLocalPersistence, initializeAuth
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  waitForPendingWrites, terminate, clearIndexedDbPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// GANTI isi objek ini dengan config dari:
// Firebase Console → Project settings (ikon gerigi) → Your apps → Web app
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDJP2yWGUMt77KV8C_LFPWgS6I7Txq54pk",
  authDomain: "todolist-5d913.firebaseapp.com",
  projectId: "todolist-5d913",
  storageBucket: "todolist-5d913.firebasestorage.app",
  messagingSenderId: "555013584725",
  appId: "1:555013584725:web:4fec9786a3f6d76dbea1dc",
  measurementId: "G-4136G5KEZ7"
};

const app = initializeApp(firebaseConfig);

// Untuk login / register / logout. getAuth() juga memuat perlengkapan login Google dan sejenisnya, yang
// di iPhone ditunggu setiap kali dibuka. Jadi bagian itu hanya dimuat di halaman yang punya tombol Google.
const adaTombolGoogle = document.getElementById("btnGoogle") !== null;
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
  popupRedirectResolver: adaTombolGoogle ? browserPopupRedirectResolver : undefined
});

// Database Firestore. Salinannya disimpan di perangkat, jadi tugas tetap tampil tanpa
// internet, dan perubahan saat offline dikirim otomatis setelah tersambung lagi.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

// Menunggu semua perubahan di perangkat sampai ke server
export function tungguTerkirim() {
  return waitForPendingWrites(db);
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
