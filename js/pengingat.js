// =========================================================
// pengingat.js — tombol lonceng: notifikasi deadline setiap pagi dan menjelang jam tugas
// Perangkat didaftarkan di users/{uid}.perangkat, lalu api/pengingat.js dan api/pengingat-jam.js yang mengirim.
// =========================================================
import { db } from "./firebase.js";
import { KUNCI_PUBLIK } from "./kunci-notifikasi.js";
import {
  deleteField, doc, setDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const tombol = document.getElementById("btnPengingat");
const didukung = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// uid = pengguna yang login, kabari = fungsi tampilkanToast(teks, error)
export async function siapkanPengingat(uid, kabari) {
  tombol.addEventListener("click", async () => {
    tombol.disabled = true;
    try {
      await gantiPengingat(uid, kabari);
    } catch (err) {
      kabari("Pengingat gagal diatur: " + err.message, true);
    }
    tombol.disabled = false;
  });

  const langganan = await ambilLangganan();
  gambarTombol(langganan !== null);
  if (langganan !== null && navigator.onLine) {
    simpanPerangkat(uid, langganan).catch(() => {});   // alamatnya bisa berubah, jadi disegarkan
  }
}

async function gantiPengingat(uid, kabari) {
  if (!didukung) {
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
    kabari(apple ? "Pasang TugasKu ke Layar Utama dulu, lalu aktifkan dari sana"
                 : "Browser ini belum mendukung notifikasi", true);
    return;
  }

  // Harus langsung setelah klik (sebelum await lain), kalau tidak iPhone bisa menolaknya.
  // Jika sudah pernah dijawab, pertanyaannya tidak muncul lagi.
  if (await Notification.requestPermission() !== "granted") {
    kabari("Notifikasi belum diizinkan. Aktifkan lewat Pengaturan perangkat", true);
    return;
  }

  if (await ambilLangganan() !== null) {
    await matikanPengingat(uid);
    kabari("Pengingat dimatikan di perangkat ini");
    return;
  }

  const pekerja = await navigator.serviceWorker.ready;
  const langganan = await pekerja.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keByte(KUNCI_PUBLIK)
  });
  try {
    await simpanPerangkat(uid, langganan);
  } catch (err) {
    await langganan.unsubscribe();   // server tidak tahu perangkat ini → jangan terlihat aktif
    throw err;
  }
  gambarTombol(true);
  kabari("Pengingat aktif 🔔 Dikirim sekitar jam 6 pagi, dan 10 menit sebelum jam tugas");
}

// Dipanggil juga saat logout, supaya pengingat akun lama tidak muncul lagi di perangkat ini
export async function matikanPengingat(uid) {
  const langganan = await ambilLangganan();
  if (langganan === null) return;

  const id = await idPerangkat(langganan);
  await langganan.unsubscribe();
  gambarTombol(false);
  if (navigator.onLine) {
    await updateDoc(doc(db, "users", uid), { ["perangkat." + id]: deleteField() });
  }
}

// Angka merah di ikon aplikasi: deadline hari ini + terlambat
export function aturLencana(jumlah) {
  if ("setAppBadge" in navigator) {
    navigator.setAppBadge(jumlah).catch(() => {});   // 0 = lencana hilang
  }
}

async function ambilLangganan() {
  if (!didukung) return null;
  const pekerja = await navigator.serviceWorker.getRegistration();
  if (!pekerja) return null;
  return pekerja.pushManager.getSubscription();
}

async function simpanPerangkat(uid, langganan) {
  const { endpoint, keys } = langganan.toJSON();
  const id = await idPerangkat(langganan);
  await setDoc(doc(db, "users", uid), {
    pengingat: true,
    perangkat: { [id]: { endpoint: endpoint, p256dh: keys.p256dh, auth: keys.auth } }
  }, { merge: true });
}

// Nama pendek dan tetap untuk satu perangkat, dihitung dari alamat kirimnya
async function idPerangkat(langganan) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(langganan.endpoint));
  return "p" + Array.from(new Uint8Array(hash).slice(0, 10), (b) => b.toString(16).padStart(2, "0")).join("");
}

function gambarTombol(aktif) {
  tombol.textContent = aktif ? "🔔" : "🔕";
  tombol.title = aktif ? "Matikan pengingat deadline" : "Aktifkan pengingat deadline";
  tombol.setAttribute("aria-label", tombol.title);
  tombol.setAttribute("aria-pressed", aktif);
}

function keByte(base64url) {
  const teks = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(teks, (huruf) => huruf.charCodeAt(0));
}
