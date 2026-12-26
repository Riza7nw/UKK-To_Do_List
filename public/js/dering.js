// =========================================================
// dering.js — nada dering TugasKu, dipakai mode fokus dan semua notifikasi yang masuk saat aplikasi terbuka
// Saat aplikasi tertutup, halaman web tidak bisa memutar nada sendiri: yang berbunyi adalah nada notifikasi HP.
// =========================================================
let suara = null;     // AudioContext
let dipakai = false;  // true selama mode fokus berjalan: suara dibiarkan siap
let dering = null;    // GainNode dari nada dering yang sedang berbunyi
let berhenti;         // setTimeout

// Nada dering bergaya marimba, [detik ke-, frekuensi]. Diulang sampai layar diketuk, paling lama setengah menit.
const NADA = [[0, 784], [0.15, 988], [0.3, 1175], [0.6, 988], [0.75, 1319], [1.05, 1175], [1.35, 880], [1.5, 988]];
const PANJANG_NADA = 2.4;                 // detik, termasuk jeda sebelum diulang
const GETAR = [400, 200, 400, 1400];      // milidetik: getar, diam, getar, diam. Totalnya sama dengan PANJANG_NADA
const ULANGAN = 12;

// Browser hanya mengizinkan suara yang disiapkan saat layar diketuk.
// Setelah itu ditidurkan supaya hemat baterai, dan dibangunkan saat ada notifikasi.
export function siapkanSuara(tetap) {
  dipakai = dipakai || tetap === true;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (suara === null && Audio) {
    suara = new Audio();
    suara.resume().then(tidurkan).catch(() => {});
  } else if (dipakai && suara !== null) {
    suara.resume().catch(() => {});
  }
}

// Mode fokus selesai → suara boleh ditidurkan lagi
export function lepasSuara() {
  dipakai = false;
  tidurkan();
}

function tidurkan() {
  if (suara !== null && dering === null && !dipakai) suara.suspend().catch(() => {});
}

export function mulaiDering(ulangan = ULANGAN) {
  hentikanDering();
  if (navigator.vibrate) navigator.vibrate(Array(ulangan).fill(GETAR).flat());   // iPhone belum menyediakannya untuk web
  if (suara === null) return;
  suara.resume().catch(() => {});
  dering = suara.createGain();
  dering.gain.value = 0.35;
  dering.connect(suara.destination);
  for (let ulang = 0; ulang < ulangan; ulang++) {
    NADA.forEach(([jeda, frekuensi]) => {
      const mulai = suara.currentTime + 0.05 + ulang * PANJANG_NADA + jeda;
      pukul(frekuensi, mulai, 1, 0.5);
      pukul(frekuensi * 4, mulai, 0.25, 0.12);   // bunyi "tok" di awal pukulan
    });
  }
  berhenti = setTimeout(hentikanDering, ulangan * PANJANG_NADA * 1000 + 500);
}

export function sedangBerdering() {
  return dering !== null;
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

export function hentikanDering() {
  clearTimeout(berhenti);
  if (dering === null) return;
  if (navigator.vibrate) navigator.vibrate(0);
  dering.disconnect();
  dering = null;
  tidurkan();
}

// Ketukan di mana saja mendiamkan dering, sekaligus menyiapkan suara untuk notifikasi berikutnya
["click", "keydown"].forEach((jenis) => document.addEventListener(jenis, () => {
  hentikanDering();
  siapkanSuara();
}, true));
document.addEventListener("visibilitychange", hentikanDering);   // layar dikunci atau aplikasi dibuka lagi
