// =========================================================
// umum.js — bagian yang dipakai panel Tugas, Keuangan, dan Statistik:
// cek login, logout, jendela konfirmasi, toast, dan pita offline
// =========================================================
import { auth, hapusSalinanLokal } from "./firebase.js";
import { hapusSemuaLampiran } from "./simpan-lampiran.js";
import { perluVerifikasi } from "./bantu.js";
import { matikanPengingat, siapkanPengingat } from "./pengingat.js";
import {
  onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ---------------- Login & logout ----------------
let pengguna = null;        // akun yang sedang login
const menungguLogin = [];   // fungsi mulai() dari tiap panel

// mulai(user) dijalankan setelah dipastikan sudah login
export function bukaHalaman(mulai) {
  if (pengguna !== null) mulai(pengguna);
  else menungguLogin.push(mulai);
}

onAuthStateChanged(auth, (user) => {
  if (user === null || perluVerifikasi(user)) {
    window.location.href = "index.html";   // belum login atau email belum diverifikasi
    return;
  }
  pengguna = user;
  document.body.classList.remove("memuat");   // tampilkan isi halaman
  menungguLogin.splice(0).forEach((mulai) => mulai(user));
  siapkanPengingat(user.uid, tampilkanToast);
});

document.getElementById("btnLogout").addEventListener("click", () => {
  tampilkanKonfirmasi("Keluar dari TugasKu?", "Kamu bisa masuk lagi kapan saja.", keluar);
});

export async function keluar() {
  try {
    const batasWaktu = new Promise((lanjut) => setTimeout(lanjut, 3000));   // jaringan jelek → tetap keluar
    await Promise.race([matikanPengingat(pengguna.uid), batasWaktu]);
  } catch (err) {
    console.warn("Pengingat belum terhapus dari server:", err);
  }
  await hapusSemuaLampiran();
  await hapusSalinanLokal();   // sebelum signOut, karena setelah itu halaman langsung berpindah
  await signOut(auth);
  window.location.href = "index.html";
}

// ---------------- Offline ----------------
// Saat offline, Firestore menyimpan perubahan di perangkat dan baru mengirimnya setelah
// tersambung lagi. Janjinya tidak selesai sampai saat itu, jadi tidak perlu ditunggu.
// Kadang HP merasa online padahal sambungan ke server macet, jadi menunggunya dibatasi.
const BATAS_TUNGGU = 3000;
let serverMacet = false;

export async function tungguJikaOnline(janji) {
  let ditinggal = !navigator.onLine;
  janji.then(() => { serverMacet = false; }, (err) => {
    serverMacet = false;   // menolak pun berarti server menjawab
    if (ditinggal) tampilkanToast("Gagal mengirim perubahan: " + err.message, true);
  });
  if (ditinggal) return;

  // Setelah sekali macet, perubahan berikutnya tidak perlu menunggu selama itu lagi
  const batas = new Promise((lanjut) => setTimeout(() => {
    ditinggal = true;
    serverMacet = true;
    lanjut();
  }, serverMacet ? 300 : BATAS_TUNGGU));
  await Promise.race([janji.then(() => {}), batas]);
}

function tampilkanStatusInternet() {
  document.querySelectorAll(".pita-offline").forEach((pita) => pita.classList.toggle("tersembunyi", navigator.onLine));
}
window.addEventListener("online", tampilkanStatusInternet);
window.addEventListener("offline", tampilkanStatusInternet);
tampilkanStatusInternet();

// ---------------- Jendela konfirmasi ----------------
// tampilkanKonfirmasi(judul, pesan, aksi)
//   → klik Konfirmasi: jalankan "aksi"
//   → klik Batal / area gelap / tombol Esc: jendela ditutup, tidak terjadi apa-apa
const modal           = document.getElementById("modal");
const modalBatal      = document.getElementById("modalBatal");
const modalKonfirmasi = document.getElementById("modalKonfirmasi");

let aksiKonfirmasi = null;   // fungsi yang dijalankan jika klik Konfirmasi

export function tampilkanKonfirmasi(judul, pesan, aksi) {
  document.getElementById("modalJudul").textContent = judul;
  document.getElementById("modalPesan").textContent = pesan;
  aksiKonfirmasi = aksi;
  modal.classList.remove("tersembunyi");
  modalBatal.focus();   // fokus ke Batal supaya tidak terhapus tanpa sengaja
}

function tutupKonfirmasi() {
  modal.classList.add("tersembunyi");
  aksiKonfirmasi = null;
}

modalBatal.addEventListener("click", tutupKonfirmasi);

modalKonfirmasi.addEventListener("click", () => {
  const aksi = aksiKonfirmasi;
  tutupKonfirmasi();
  if (aksi !== null) {
    aksi();
  }
});

// klik area gelap di luar kotak → tutup
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    tutupKonfirmasi();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.classList.contains("tersembunyi")) {
    tutupKonfirmasi();
  }
});

// ---------------- Toast ----------------
let timerToast;
const toast = document.getElementById("toast");   // disimpan, karena bisa ikut terbuang bersama dialog yang dihapus

// batalkan (opsional) = fungsi untuk tombol "Batalkan" di dalam toast
export function tampilkanToast(teks, error = false, batalkan = null) {
  // <dialog> selalu paling depan, jadi toast dipindah ke dalamnya selama dialog terbuka
  (document.querySelector("dialog[open]") || document.body).appendChild(toast);
  toast.textContent = teks;
  if (batalkan !== null) {
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.textContent = "Batalkan";
    tombol.addEventListener("click", () => {
      toast.classList.remove("tampil");
      batalkan();
    });
    toast.appendChild(tombol);
  }
  toast.className = error ? "toast tampil error" : "toast tampil";

  clearTimeout(timerToast);   // hentikan timer toast sebelumnya
  timerToast = setTimeout(() => {
    toast.classList.remove("tampil");
  }, batalkan === null ? 2500 : 6000);
}
