// =========================================================
// sensor.js — menutupi nominal uang di layar, supaya aman dari orang yang mengintip
// Pilihannya diingat di perangkat ini.
// =========================================================
import { formatRupiah } from "./uang.js";

const KUNCI = "tugasku-sensor";
let disensor = false;
try {
  disensor = localStorage.getItem(KUNCI) === "ya";
} catch (err) {
  // penyimpanan browser diblokir → nominal ditampilkan
}

export const sedangDisensor = () => disensor;

// Dipakai untuk semua nominal yang tampil di layar: "Rp150.000", atau "Rp•••••" saat disensor
export function rupiahLayar(jumlah) {
  return disensor ? "Rp•••••" : formatRupiah(jumlah);
}

// Menutupi nominal di teks yang sudah terlanjur tampil
export function tutupiNominal(teks) {
  return disensor ? teks.replace(/Rp[\d.]*\d/g, "Rp•••••") : teks;
}

// Tombol mata ada di panel Keuangan dan Statistik, dan mengatur semua panel sekaligus
const daftarTombol = document.querySelectorAll(".btn-sensor");
const daftarGambarUlang = [];

// gambarUlang = fungsi untuk menulis ulang nominal di sebuah panel
export function siapkanSensor(gambarUlang) {
  daftarGambarUlang.push(gambarUlang);
}

function pasangTombol() {
  daftarTombol.forEach((tombol) => {
    tombol.setAttribute("aria-pressed", disensor);
    tombol.title = disensor ? "Tampilkan nominal" : "Sembunyikan nominal";
  });
}

export function aturSensor(nilai) {
  disensor = nilai;
  try { localStorage.setItem(KUNCI, disensor ? "ya" : "tidak"); } catch (err) { /* berlaku untuk kunjungan ini saja */ }
  pasangTombol();
  daftarGambarUlang.forEach((gambarUlang) => gambarUlang());
}
daftarTombol.forEach((tombol) => tombol.addEventListener("click", () => aturSensor(!disensor)));
pasangTombol();
