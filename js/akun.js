// =========================================================
// akun.js — koneksi ke Firebase dan akun yang sedang login
// Dipisah dari firebase.js supaya halaman Login tidak ikut memuat database (dua pertiga ukuran unduhan)
// =========================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  browserLocalPersistence, browserPopupRedirectResolver, browserSessionPersistence, indexedDBLocalPersistence,
  initializeAuth, inMemoryPersistence, signInWithPopup, updateCurrentUser
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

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

export const app = initializeApp(firebaseConfig);

// Untuk login / register / logout. Tidak memakai getAuth() atau popupRedirectResolver, karena di HP
// keduanya memuat bingkai Google dulu dan menahan SEMUA login sampai bingkai itu selesai dimuat.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]
});

// Login Google punya koneksi sendiri, jadi bingkai yang lambat hanya memengaruhi tombol Google.
// Dipanggil saat halaman Login dibuka supaya bingkainya sudah siap ketika tombolnya diketuk.
// Hasilnya fungsi masuk(google) yang memindahkan akunnya ke "auth".
export function siapkanLoginGoogle() {
  const authGoogle = initializeAuth(initializeApp(firebaseConfig, "google"), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver
  });
  authGoogle.languageCode = "id";

  return async (google) => {
    const hasil = await signInWithPopup(authGoogle, google);
    await updateCurrentUser(auth, hasil.user);
    return auth.currentUser;
  };
}
