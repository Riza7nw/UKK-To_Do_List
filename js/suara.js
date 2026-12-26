// =========================================================
// suara.js — asisten membacakan jawabannya, memakai suara bawaan perangkat (tanpa biaya dan tanpa internet)
// Mati sejak awal. Pilihannya diingat di perangkat ini.
// =========================================================
import { tutupiNominal } from "./sensor.js";

const KUNCI = "tugasku-suara";
const bisa = "speechSynthesis" in window;
let aktif = false;
try {
  aktif = bisa && localStorage.getItem(KUNCI) === "ya";
} catch (err) {
  // penyimpanan browser diblokir → mulai dari mati
}

const suaraIndonesia = () => speechSynthesis.getVoices().find((s) => /^(id|in)\b/i.test(s.lang));

// kabari(pesan) = menampilkan pesan singkat di bawah chat
export function siapkanSuara(tombol, kabari) {
  if (!bisa) return;
  speechSynthesis.getVoices();   // daftar suaranya baru dimuat setelah diminta
  const pasang = () => {
    tombol.setAttribute("aria-pressed", aktif);
    tombol.title = aktif ? "Matikan suara asisten" : "Bacakan jawaban asisten";
  };
  tombol.classList.remove("tersembunyi");
  tombol.addEventListener("click", () => {
    if (!aktif && speechSynthesis.getVoices().length > 0 && !suaraIndonesia()) {
      kabari("Suara bahasa Indonesia belum terpasang di perangkat ini");
      return;
    }
    aktif = !aktif;
    try { localStorage.setItem(KUNCI, aktif ? "ya" : "tidak"); } catch (err) { /* berlaku untuk kunjungan ini saja */ }
    pasang();
    if (aktif) bacakan("Suara asisten aktif");
    else diam();
  });
  pasang();
}

export function diam() {
  if (bisa) speechSynthesis.cancel();
}

// iPhone hanya mau bersuara jika pernah dimulai dari sebuah ketukan. Dipanggil saat pesan dikirim.
export function izinkanSuara() {
  if (!aktif) return;
  diam();
  speechSynthesis.speak(new SpeechSynthesisUtterance(""));
}

export function bacakan(teks) {
  if (!aktif || document.hidden) return;
  const suara = suaraIndonesia();
  // Per kalimat, karena sebagian browser berhenti di tengah kalimat yang terlalu panjang
  siapDibaca(teks).forEach((kalimat) => {
    const ucapan = new SpeechSynthesisUtterance(kalimat);
    ucapan.lang = "id-ID";
    if (suara) ucapan.voice = suara;
    speechSynthesis.speak(ucapan);
  });
}

// "✅ Bensin Rp20.000" → "Bensin 20.000 rupiah". Nominal yang sedang ditutup tidak ikut diucapkan.
function siapDibaca(teks) {
  return tutupiNominal(teks)
    .replace(/\s*\[\d+\]/g, "")   // nomor sumber
    .replace(/Rp•+/g, "nominal disembunyikan")
    .replace(/Rp([\d.]*\d)/g, "$1 rupiah")
    .replace(/\b([01]\d|2[0-3])[.:]([0-5]\d)\b(?!\d|\.\d| rupiah)/g, (_, jam, menit) => Number(jam) + (menit === "00" ? "" : " lewat " + Number(menit) + " menit"))
    .replace(/[\p{Extended_Pictographic}\uFE0F•"]/gu, " ")
    .split(/(?<=[.!?])\s+|\n+| · /).map((k) => k.trim()).filter((k) => /[\p{L}\d]/u.test(k));
}
