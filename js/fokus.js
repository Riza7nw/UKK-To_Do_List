// =========================================================
// fokus.js — mode fokus: hitung mundur untuk mengerjakan satu tugas
// Yang disimpan adalah JAM BERAKHIRNYA, bukan hitungannya. Jadi waktunya tetap benar walau layar
// dikunci atau aplikasi ditutup. Server ikut mencatatnya di users/{uid}.fokus supaya
// api/pengingat-jam.js bisa mengirim notifikasi saat waktunya habis.
// =========================================================
import { db } from "./firebase.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ambil = (id) => document.getElementById(id);
const jendela = ambil("fokus");
const KUNCI = "tugasku-fokus";
const KUNCI_LAMA = "tugasku-fokus-detik";   // lama fokus yang terakhir dipakai, dalam detik
const PALING_LAMA = 24 * 60 * 60;           // detik
const BASI = 60 * 60 * 1000;   // sesi yang habis lebih dari sejam lalu tidak ditampilkan lagi

// Tiga kotak ini penentu lamanya, tombol pilihan cepat hanya mengisinya
const inputJam = ambil("jamFokus");
const inputMenit = ambil("menitFokus");
const inputDetik = ambil("detikFokus");

let uid = null;
let aksi = null;
let sesi = null;         // { uid, id, judul, menit, sampai, sisa } — menit boleh pecahan; sisa terisi (milidetik) saat dijeda
let detak;               // setInterval
let suara = null;        // AudioContext
let dering = null;       // GainNode dari nada dering yang sedang berbunyi
let kunciLayar = null;   // supaya layar tidak mati sendiri

// aksi = { mulai(id), selesaikan(id) }
export function siapkanFokus(user, aksiHalaman) {
  uid = user.uid;
  aksi = aksiHalaman;
  sesi = bacaSesi();
  if (sesi === null) return;
  jendela.showModal();
  tampilkan();
}

export function bukaFokus(t) {
  sesi = { uid: uid, id: t.id, judul: t.judul, menit: 0, sampai: 0, sisa: 0 };   // menit 0 = belum dimulai
  let terakhir = null;
  try { terakhir = Number(localStorage.getItem(KUNCI_LAMA)); } catch (err) { /* tidak bisa diakses */ }
  isiLama(terakhir >= 1 && terakhir <= PALING_LAMA ? terakhir : 25 * 60);
  jendela.showModal();
  tampilkan();
}

// 1500000 → "25:00", 5400000 → "1:30:00"
function formatSisa(ms) {
  const detik = Math.max(0, Math.ceil(ms / 1000));
  const jam = Math.floor(detik / 3600);
  const menit = Math.floor(detik / 60) % 60;
  const dua = (angka) => String(angka).padStart(2, "0");
  return (jam > 0 ? jam + ":" + dua(menit) : menit) + ":" + dua(detik % 60);
}

// ---------------- Tampilan: siap → berjalan ⇄ dijeda → habis ----------------
function keadaan() {
  if (sesi.menit === 0) return "siap";
  if (sesi.sisa > 0) return "jeda";
  return sesi.sampai > Date.now() ? "jalan" : "habis";
}

function tampilkan() {
  const k = keadaan();
  jendela.dataset.keadaan = k;
  ambil("fokusJudul").textContent = sesi.judul;
  ambil("fokusStatus").textContent = { siap: "Mau fokus berapa lama?", jalan: "Sedang fokus", jeda: "Dijeda",
    habis: "Waktunya habis, istirahat sebentar ya" }[k];
  ambil("fokusJeda").textContent = k === "jeda" ? "Lanjutkan" : "Jeda";
  ambil("fokusTutup").textContent = { siap: "Batal", habis: "Tutup" }[k] || "Akhiri";
  gambarWaktu();

  clearInterval(detak);
  if (k === "jalan") detak = setInterval(periksaWaktu, 250);
  aturKunciLayar(k === "jalan");
}

function gambarWaktu() {
  const k = keadaan();
  const sisa = { siap: detikDipilih() * 1000, jeda: sesi.sisa, habis: 0, jalan: sesi.sampai - Date.now() }[k];
  const teks = formatSisa(sisa);
  ambil("fokusWaktu").textContent = teks;
  ambil("fokusWaktu").classList.toggle("panjang", teks.length > 5);   // ada jamnya → hurufnya lebih kecil
}

function periksaWaktu() {
  gambarWaktu();
  if (keadaan() !== "habis") return;
  if (!document.hidden) kabariServer(null);   // sudah terlihat di layar, notifikasi tidak perlu
  tampilkan();
  mulaiDering();
}

// Lama yang dipilih dalam detik, 0 jika belum benar. Kotak kosong dihitung 0, dan 90 menit juga boleh.
function detikDipilih() {
  const total = Number(inputJam.value) * 3600 + Number(inputMenit.value) * 60 + Number(inputDetik.value);
  const benar = [inputJam, inputMenit, inputDetik].every((kotak) => !kotak.validity.badInput && !kotak.validity.rangeUnderflow && !kotak.validity.stepMismatch);
  return benar && total >= 1 && total <= PALING_LAMA ? total : 0;
}

function isiLama(detik) {
  inputJam.value = Math.floor(detik / 3600);
  inputMenit.value = Math.floor(detik / 60) % 60;
  inputDetik.value = detik % 60;
  periksaLama();
}

// Tombol pilihan cepat menyala hanya jika sama dengan isi kotaknya
function periksaLama() {
  const detik = detikDipilih();
  inputMenit.setCustomValidity(detik === 0 ? "Isi lama fokus antara 1 detik dan 24 jam" : "");
  document.getElementsByName("menit").forEach((pilihan) => { pilihan.checked = Number(pilihan.value) * 60 === detik; });
  gambarWaktu();
}

// ---------------- Tombol ----------------
[inputJam, inputMenit, inputDetik].forEach((kotak) => {
  kotak.addEventListener("input", periksaLama);
  kotak.addEventListener("focus", () => kotak.select());   // langsung bisa ditimpa
});
document.getElementsByName("menit").forEach((pilihan) => pilihan.addEventListener("change", () => isiLama(Number(pilihan.value) * 60)));

ambil("formFokus").addEventListener("submit", (e) => {
  e.preventDefault();
  suara = suara || siapkanSuara();   // iPhone hanya mengizinkan suara yang disiapkan saat tombol diketuk
  const detik = detikDipilih();
  try { localStorage.setItem(KUNCI_LAMA, detik); } catch (err) { /* tidak bisa disimpan */ }
  sesi.menit = detik / 60;
  jalankan(detik * 1000);
  aksi.mulai(sesi.id);
});

ambil("fokusJeda").addEventListener("click", () => {
  if (keadaan() === "jeda") {
    jalankan(sesi.sisa);
  } else if (keadaan() === "jalan") {
    sesi.sisa = sesi.sampai - Date.now();
    simpanSesi();
    kabariServer(null);
    tampilkan();
  }
});

ambil("fokusLagi").addEventListener("click", () => {
  sesi.menit = 0;
  hapusSesi();
  tampilkan();
});

ambil("fokusSelesai").addEventListener("click", () => {
  const id = sesi.id;
  tutup();
  aksi.selesaikan(id);
});

ambil("fokusTutup").addEventListener("click", tutup);
// Tombol Esc / kembali: jangan sampai sesi yang berjalan berhenti tanpa sengaja
jendela.addEventListener("cancel", (e) => {
  e.preventDefault();
  if (keadaan() === "siap" || keadaan() === "habis") tutup();
});

function jalankan(ms) {
  sesi.sampai = Date.now() + ms;
  sesi.sisa = 0;
  simpanSesi();
  kabariServer({ judul: sesi.judul, sampai: sesi.sampai });
  tampilkan();
}

function tutup() {
  const k = keadaan();
  clearInterval(detak);
  aturKunciLayar(false);
  hapusSesi();
  if (k !== "siap") kabariServer(null);
  jendela.close();
}

// ---------------- Penyimpanan ----------------
function simpanSesi() {
  try { localStorage.setItem(KUNCI, JSON.stringify(sesi)); } catch (err) { /* tidak bisa disimpan */ }
}

function hapusSesi() {
  try { localStorage.removeItem(KUNCI); } catch (err) { /* tidak bisa diakses */ }
}

function bacaSesi() {
  try {
    const s = JSON.parse(localStorage.getItem(KUNCI));
    if (s && s.uid === uid && s.menit > 0 && (s.sisa > 0 || s.sampai > Date.now() - BASI)) return s;
  } catch (err) { /* rusak atau tidak bisa diakses */ }
  hapusSesi();
  return null;
}

// fokus = { judul, sampai } atau null. Kegagalan tidak mengganggu hitung mundur di layar.
function kabariServer(fokus) {
  setDoc(doc(db, "users", uid), { fokus: fokus }, { merge: true })
    .catch((err) => console.warn("Notifikasi fokus:", err));
}

// ---------------- Layar & suara ----------------
async function aturKunciLayar(nyala) {
  try {
    if (!nyala) {
      const lama = kunciLayar;
      kunciLayar = null;
      if (lama) await lama.release();
    } else if ("wakeLock" in navigator && !document.hidden && (kunciLayar === null || kunciLayar.released)) {
      kunciLayar = await navigator.wakeLock.request("screen");
    }
  } catch (err) {
    kunciLayar = null;   // misal baterai lemah → layar mati seperti biasa
  }
}

function siapkanSuara() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  return Audio ? new Audio() : null;
}

// Nada dering bergaya marimba, [detik ke-, frekuensi]. Diulang sampai layar diketuk, paling lama setengah menit.
const NADA = [[0, 784], [0.15, 988], [0.3, 1175], [0.6, 988], [0.75, 1319], [1.05, 1175], [1.35, 880], [1.5, 988]];
const PANJANG_NADA = 2.4;                 // detik, termasuk jeda sebelum diulang
const GETAR = [400, 200, 400, 1400];      // milidetik: getar, diam, getar, diam. Totalnya sama dengan PANJANG_NADA
const ULANGAN = 12;

function mulaiDering() {
  hentikanDering();
  if (navigator.vibrate) navigator.vibrate(Array(ULANGAN).fill(GETAR).flat());   // iPhone belum menyediakannya untuk web
  if (suara === null) return;
  suara.resume().catch(() => {});
  dering = suara.createGain();
  dering.gain.value = 0.35;
  dering.connect(suara.destination);
  for (let ulang = 0; ulang < ULANGAN; ulang++) {
    NADA.forEach(([jeda, frekuensi]) => {
      const mulai = suara.currentTime + 0.05 + ulang * PANJANG_NADA + jeda;
      pukul(frekuensi, mulai, 1, 0.5);
      pukul(frekuensi * 4, mulai, 0.25, 0.12);   // bunyi "tok" di awal pukulan
    });
  }
}

// Satu pukulan: langsung keras, lalu memudar
function pukul(frekuensi, mulai, keras, lama) {
  const nada = suara.createOscillator();
  const volume = suara.createGain();
  nada.frequency.value = frekuensi;
  volume.gain.setValueAtTime(0.0001, mulai);
  volume.gain.exponentialRampToValueAtTime(keras, mulai + 0.005);
  volume.gain.exponentialRampToValueAtTime(0.0001, mulai + lama);
  nada.connect(volume).connect(dering);
  nada.start(mulai);
  nada.stop(mulai + lama);
}

function hentikanDering() {
  if (navigator.vibrate) navigator.vibrate(0);
  if (dering === null) return;
  dering.disconnect();
  dering = null;
}

// Ketukan di mana saja mendiamkan dering, sekaligus menyiapkan suara untuk sesi yang dibuka lagi
jendela.addEventListener("click", () => {
  suara = suara || siapkanSuara();
  hentikanDering();
});
jendela.addEventListener("close", hentikanDering);

// Dibuka lagi setelah layar dikunci → waktunya langsung disesuaikan
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hentikanDering();
  if (document.hidden || sesi === null || !jendela.open) return;
  if (jendela.dataset.keadaan === "jalan" && keadaan() === "habis") kabariServer(null);   // sudah dilihat sendiri
  tampilkan();
});
