// =========================================================
// tema.js — suasana halaman mengikuti jam asli: pagi, siang, sore, malam (dipakai di semua halaman)
// Dimuat di <head> supaya terpasang SEBELUM halaman tampil,
// jadi layar tidak berkedip putih saat malam.
// <html data-waktu="pagi | siang | sore | malam">  → warna langit, style.css bagian 1m
// <html data-tema="terang | gelap">                → warna panel, style.css bagian 1l (gelap saat malam)
// =========================================================

// Bagian hari menurut jam perangkat. Dipakai juga untuk salam di app.js.
function waktuHari(sekarang) {
  const jam = sekarang.getHours();
  if (jam >= 4 && jam < 11)  return "pagi";
  if (jam >= 11 && jam < 15) return "siang";
  if (jam >= 15 && jam < 18) return "sore";
  return "malam";
}

const WARNA_BILAH = { pagi: "#a9d8f3", siang: "#8fd3f4", sore: "#f7b58c", malam: "#0b1533" };

// Tombolnya berputar: otomatis → terang → gelap → otomatis
const PILIHAN_TEMA = {
  otomatis: { ikon: "🕐", judul: "Mengikuti waktu. Ketuk untuk selalu terang", berikutnya: "terang" },
  terang:   { ikon: "☀️", judul: "Selalu terang. Ketuk untuk selalu gelap", berikutnya: "gelap" },
  gelap:    { ikon: "🌙", judul: "Selalu gelap. Ketuk untuk mengikuti waktu", berikutnya: "otomatis" }
};

let pilihanTema = "otomatis";
try {
  const tersimpan = localStorage.getItem("suasana");
  if (Object.hasOwn(PILIHAN_TEMA, tersimpan)) pilihanTema = tersimpan;
} catch (err) {
  // penyimpanan browser diblokir → mengikuti waktu
}

// Waktu yang ditampilkan, sesuai jam dan pilihan pengguna
function waktuTampil() {
  const asli = waktuHari(new Date());
  if (pilihanTema === "gelap") return "malam";
  if (pilihanTema === "terang" && asli === "malam") return "siang";
  return asli;
}

function pasangTema() {
  const waktu = waktuTampil();
  document.documentElement.dataset.waktu = waktu;
  document.documentElement.dataset.tema = waktu === "malam" ? "gelap" : "terang";
  document.querySelector('meta[name="theme-color"]').content = WARNA_BILAH[waktu];

  const tombol = document.getElementById("btnTema");
  if (tombol === null) return;   // halaman belum selesai dimuat
  tombol.textContent = PILIHAN_TEMA[pilihanTema].ikon;
  tombol.title = PILIHAN_TEMA[pilihanTema].judul;
  tombol.setAttribute("aria-label", tombol.title);
}

// Perpindahan halus antar waktu, jika browser mendukung
function gantiHalus() {
  if (document.startViewTransition && !document.hidden) document.startViewTransition(pasangTema);
  else pasangTema();
}

function gantiTema() {
  pilihanTema = PILIHAN_TEMA[pilihanTema].berikutnya;
  try {
    localStorage.setItem("suasana", pilihanTema);
  } catch (err) {
    // tidak bisa disimpan → berlaku untuk kunjungan ini saja
  }
  gantiHalus();
}

// Halaman yang terbuka lama ikut berganti saat waktunya tiba
function periksaWaktu() {
  if (waktuTampil() !== document.documentElement.dataset.waktu) gantiHalus();
}
setInterval(periksaWaktu, 30000);
document.addEventListener("visibilitychange", periksaWaktu);

pasangTema();

document.addEventListener("DOMContentLoaded", () => {
  pasangTema();
  document.getElementById("btnTema").addEventListener("click", gantiTema);
});
