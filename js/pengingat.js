// =========================================================
// pengingat.js — tombol lonceng: notifikasi deadline setiap pagi dan menjelang jam tugas
// Perangkat didaftarkan di users/{uid}.perangkat, lalu api/pengingat.js dan api/pengingat-jam.js yang mengirim.
// =========================================================
import { db } from "./firebase.js";
import { mulaiDering, sedangBerdering } from "./dering.js";
import { fokusBaruBerdering } from "./fokus.js";
import { KUNCI_PUBLIK } from "./kunci-notifikasi.js";
import { tungguJikaOnline } from "./umum.js";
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

  // Notifikasi masuk saat TugasKu terbuka (dikabari sw.js) → nada dering yang sama dengan mode fokus
  if (didukung) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data?.jenis !== "notifikasi") return;
      if (e.data.tag === "fokus" && fokusBaruBerdering()) return;
      kabari("🔔 " + e.data.judul);
      if (!sedangBerdering()) mulaiDering(4);   // sekitar 10 detik, atau sampai layar diketuk
    });
  }

  const langganan = await ambilLangganan();
  gambarTombol(langganan !== null);
  if (langganan !== null && navigator.onLine) {
    simpanPerangkat(uid, langganan).catch(() => {});   // alamatnya bisa berubah, jadi disegarkan
  }
  if (langganan === null && navigator.onLine) setTimeout(() => kenalkanPengingat(uid, kabari), 1500);
}

// Pop-up perkenalan notifikasi: satu kali per akun di tiap perangkat.
// Izin dari browser baru diminta setelah tombolnya ditekan, karena sekali ditolak sulit dibuka lagi.
function kenalkanPengingat(uid, kabari) {
  const terpasang = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const perluPasang = !didukung && perangkatApple() && !terpasang;   // iPhone: notifikasi hanya untuk aplikasi terpasang
  if (!perluPasang && (!didukung || Notification.permission === "denied")) return;
  if (document.querySelector("dialog[open]") !== null) return;       // jangan menimpa yang sedang dibuka, coba lagi lain kali

  const kunci = "kenal-notifikasi-" + uid;
  try {
    if (localStorage.getItem(kunci) === "ya") return;
    localStorage.setItem(kunci, "ya");
  } catch (err) {
    return;   // tidak bisa diingat → jangan ditampilkan, daripada muncul terus
  }

  const dialog = document.createElement("dialog");
  dialog.className = "lembar sambutan";
  dialog.setAttribute("aria-labelledby", "judulNotifikasi");
  dialog.innerHTML = `
    <span class="sambutan-lonceng" aria-hidden="true">🔔</span>
    <h2 id="judulNotifikasi">Mau diingatkan?</h2>
    <ul>
      <li><span aria-hidden="true">🌅</span> Daftar deadline setiap pagi, sekitar jam 6</li>
      <li><span aria-hidden="true">⏰</span> 10 menit sebelum jam tugas, dan tepat pada jamnya</li>
      <li><span aria-hidden="true">💰</span> Saat batas belanjamu hampir habis</li>
    </ul>
    ${perluPasang
      ? `<p>Di iPhone, pasang TugasKu dulu: buka di Safari, ketuk <b>Bagikan</b>, lalu <b>Tambah ke Layar Utama</b>. Setelah itu buka dari ikonnya.</p>
         <button type="button" class="btn btn-primary btn-block" data-aksi="tutup">Mengerti</button>`
      : `<button type="button" class="btn btn-primary btn-block" data-aksi="nyala">Aktifkan notifikasi</button>
         <button type="button" class="btn btn-ghost btn-block" data-aksi="tutup">Nanti saja</button>
         <p>Bisa diubah kapan saja lewat tombol lonceng di atas.</p>`}`;

  dialog.addEventListener("click", (e) => {
    const aksi = e.target.closest("[data-aksi]")?.dataset.aksi;
    if (aksi === undefined && e.target !== dialog) return;   // klik area gelap = tutup
    dialog.close();
    if (aksi === "nyala") tombol.click();                    // sama persis dengan menekan lonceng
  });
  dialog.addEventListener("close", () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
}

// iPad modern mengaku sebagai Mac, bedanya punya layar sentuh
function perangkatApple() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

async function gantiPengingat(uid, kabari) {
  if (!didukung) {
    kabari(perangkatApple() ? "Pasang TugasKu ke Layar Utama dulu, lalu aktifkan dari sana"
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
    await tungguJikaOnline(updateDoc(doc(db, "users", uid), { ["perangkat." + id]: deleteField() }));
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
  await tungguJikaOnline(setDoc(doc(db, "users", uid), {
    pengingat: true,
    perangkat: { [id]: { endpoint: endpoint, p256dh: keys.p256dh, auth: keys.auth } }
  }, { merge: true }));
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
