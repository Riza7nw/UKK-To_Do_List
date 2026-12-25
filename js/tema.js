// =========================================================
// tema.js — suasana halaman mengikuti jam asli: pagi, siang, sore, malam (dipakai di semua halaman)
// Dimuat di <head> supaya terpasang SEBELUM halaman tampil,
// jadi layar tidak berkedip putih saat malam.
// <html data-waktu="pagi | siang | sore | malam">  → warna langit, style.css bagian 1m
// <html data-tema="terang | gelap">                → warna panel, style.css bagian 1l (gelap saat malam)
// <html data-musim="natal | tahun-baru | hujan">   → hiasan musiman, style.css bagian 3b
// =========================================================

// Bagian hari menurut jam perangkat. Dipakai juga untuk salam di app.js.
function waktuHari(sekarang) {
  const jam = sekarang.getHours();
  if (jam >= 4 && jam < 11)  return "pagi";
  if (jam >= 11 && jam < 15) return "siang";
  if (jam >= 15 && jam < 18) return "sore";
  return "malam";
}

// Hiasan musiman menurut tanggal perangkat, "bulan-tanggal". Hari besar yang tanggalnya
// berpindah tiap tahun nanti ditulis lengkap dengan tahunnya.
const MUSIM = [
  { nama: "tahun-baru", mulai: "12-31", sampai: "12-31" },
  { nama: "tahun-baru", mulai: "01-01", sampai: "01-03" },
  { nama: "natal",      mulai: "12-01", sampai: "12-30" },
  { nama: "hujan",      mulai: "11-01", sampai: "11-30" },
  { nama: "hujan",      mulai: "01-04", sampai: "03-31" }
];

// "" jika tidak ada hiasan musiman
function musimHari(sekarang) {
  const dua = (angka) => String(angka).padStart(2, "0");
  const hari = dua(sekarang.getMonth() + 1) + "-" + dua(sekarang.getDate());
  return MUSIM.find((m) => hari >= m.mulai && hari <= m.sampai)?.nama ?? "";
}

const WARNA_BILAH = { pagi: "#a9d8f3", siang: "#8fd3f4", sore: "#f7b58c", malam: "#0b1533" };
const WARNA_BILAH_HUJAN = { pagi: "#a3b8c4", siang: "#93acba", sore: "#b79a90", malam: "#0d1626" };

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
  const musim = musimHari(new Date());
  document.documentElement.dataset.musim = musim;
  document.documentElement.dataset.tema = waktu === "malam" ? "gelap" : "terang";
  document.querySelector('meta[name="theme-color"]').content = (musim === "hujan" ? WARNA_BILAH_HUJAN : WARNA_BILAH)[waktu];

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
  const { waktu, musim } = document.documentElement.dataset;
  if (waktuTampil() !== waktu || musimHari(new Date()) !== musim) gantiHalus();
}
setInterval(periksaWaktu, 30000);
document.addEventListener("visibilitychange", periksaWaktu);

pasangTema();

document.addEventListener("DOMContentLoaded", () => {
  pasangTema();
  document.getElementById("btnTema").addEventListener("click", gantiTema);
});
