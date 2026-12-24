// =========================================================
// sensor.js — menutupi nominal uang di layar, supaya aman dari orang yang mengintip
// Tombol mata ada di halaman Keuangan dan Statistik. Pilihannya diingat di perangkat ini.
// =========================================================
import { formatRupiah } from "./uang.js";

const KUNCI = "tugasku-sensor";
let disensor = false;
try {
  disensor = localStorage.getItem(KUNCI) === "ya";
} catch (err) {
  // penyimpanan browser diblokir → nominal ditampilkan
}

// Dipakai untuk semua nominal yang tampil di layar: "Rp150.000", atau "Rp•••••" saat disensor
export function rupiahLayar(jumlah) {
  return disensor ? "Rp•••••" : formatRupiah(jumlah);
}

// Hidupkan tombol mata. gambarUlang = fungsi untuk menulis ulang isi halaman.
export function siapkanSensor(gambarUlang) {
  const tombol = document.getElementById("btnSensor");
  const pasang = () => {
    tombol.setAttribute("aria-pressed", disensor);
    tombol.title = disensor ? "Tampilkan nominal" : "Sembunyikan nominal";
  };
  pasang();
  tombol.addEventListener("click", () => {
    disensor = !disensor;
    try { localStorage.setItem(KUNCI, disensor ? "ya" : "tidak"); } catch (err) { /* berlaku untuk kunjungan ini saja */ }
    pasang();
    gambarUlang();
  });
}
