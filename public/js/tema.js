// =========================================================
// tema.js — suasana halaman mengikuti jam asli: pagi, siang, sore, malam (dipakai di semua halaman)
// Dimuat di <head> supaya terpasang SEBELUM halaman tampil,
// jadi layar tidak berkedip putih saat malam.
// <html data-waktu="pagi | siang | sore | malam">  → warna langit, style.css bagian 1m
// <html data-tema="terang | gelap">                → warna panel, style.css bagian 1l (gelap saat malam)
// <html data-musim="natal | hujan | imlek | ...">   → hiasan musiman, style.css bagian 3b
// =========================================================

// Bagian hari menurut jam perangkat. Dipakai juga untuk salam di app.js.
function waktuHari(sekarang) {
  const jam = sekarang.getHours();
  if (jam >= 4 && jam < 11)  return "pagi";
  if (jam >= 11 && jam < 15) return "siang";
  if (jam >= 15 && jam < 18) return "sore";
  return "malam";
}

// Hiasan musiman menurut tanggal perangkat. "bulan-tanggal" berulang tiap tahun.
// Hari besar yang tanggalnya berpindah ditulis dengan tahunnya dan DITAMBAH TIAP TAHUN
// dari SKB 3 Menteri (setneg.go.id). Awal Ramadan mengikuti sidang isbat, jadi bisa bergeser sehari.
// Daftar tanggal merah untuk kalender ada di libur.js, ditambah pada saat yang sama.
// Yang ditulis lebih atas didahulukan: hari besar dulu, lalu Galungan, lalu musim yang panjang.
const MUSIM = [
  { nama: "imlek",      mulai: "2027-02-04", sampai: "2027-02-07" },
  { nama: "imlek",      mulai: "2027-02-20", sampai: "2027-02-20" },   // Cap Go Meh
  { nama: "ogoh",       mulai: "2027-03-07", sampai: "2027-03-07" },   // pawai ogoh-ogoh, malam sebelum Nyepi
  { nama: "nyepi",      mulai: "2027-03-08", sampai: "2027-03-08" },
  { nama: "idulfitri",  mulai: "2027-03-09", sampai: "2027-03-14" },   // tanggal 9 = Lebaran Muhammadiyah dan malam takbiran
  { nama: "jumat-agung", mulai: "2027-03-26", sampai: "2027-03-27" },
  { nama: "paskah",     mulai: "2027-03-28", sampai: "2027-03-29" },
  { nama: "kenaikan",   mulai: "2027-05-06", sampai: "2027-05-06" },
  { nama: "iduladha",   mulai: "2027-05-16", sampai: "2027-05-18" },
  { nama: "waisak",     mulai: "2027-05-19", sampai: "2027-05-21" },
  { nama: "muharam",    mulai: "2027-06-05", sampai: "2027-06-06" },   // pawai obor malam 1 Muharam
  { nama: "maulid",     mulai: "2027-08-14", sampai: "2027-08-15" },
  { nama: "isra-mikraj", mulai: "2027-01-05", sampai: "2027-01-05" },
  { nama: "isra-mikraj", mulai: "2027-12-26", sampai: "2027-12-26" },
  { nama: "kartini",    mulai: "04-21", sampai: "04-21" },
  { nama: "buruh",      mulai: "05-01", sampai: "05-01" },
  { nama: "hardiknas",  mulai: "05-02", sampai: "05-02" },
  { nama: "pancasila",  mulai: "06-01", sampai: "06-01" },
  { nama: "merdeka",    mulai: "08-16", sampai: "08-18" },
  { nama: "santri",     mulai: "10-22", sampai: "10-22" },
  { nama: "pemuda",     mulai: "10-28", sampai: "10-28" },
  { nama: "pahlawan",   mulai: "11-10", sampai: "11-10" },
  { nama: "guru",       mulai: "11-25", sampai: "11-25" },
  { nama: "ibu",        mulai: "12-22", sampai: "12-22" },
  { nama: "natal",      mulai: "12-24", sampai: "12-25" },
  { nama: "tahun-baru", mulai: "12-31", sampai: "12-31" },
  { nama: "tahun-baru", mulai: "01-01", sampai: "01-03" },
  { nama: "galungan",   saat: masaGalungan },
  { nama: "ramadan",    mulai: "2027-02-08", sampai: "2027-03-08" },
  { nama: "natal",      mulai: "12-01", sampai: "12-30" },
  { nama: "hujan",      mulai: "11-01", sampai: "11-30" },
  { nama: "hujan",      mulai: "01-04", sampai: "03-31" },
  { nama: "peralihan",  mulai: "04-01", sampai: "05-31" },
  { nama: "kemarau",    mulai: "06-01", sampai: "09-30" },
  { nama: "peralihan",  mulai: "10-01", sampai: "10-31" }
];

// Galungan berulang tiap 210 hari (kalender pawukon Bali), Kuningan 10 hari sesudahnya
function masaGalungan(sekarang) {
  const hari = Date.UTC(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate());
  const selisih = Math.round((hari - Date.UTC(2027, 0, 13)) / 86400000);
  return ((selisih % 210) + 210) % 210 <= 10;
}

// "" jika tidak ada hiasan musiman
function musimHari(sekarang) {
  const dua = (angka) => String(angka).padStart(2, "0");
  const hari = dua(sekarang.getMonth() + 1) + "-" + dua(sekarang.getDate());
  const lengkap = sekarang.getFullYear() + "-" + hari;
  const cocok = (m) => {
    if (m.saat) return m.saat(sekarang);
    const kini = m.mulai.length > 5 ? lengkap : hari;
    return kini >= m.mulai && kini <= m.sampai;
  };
  return MUSIM.find(cocok)?.nama ?? "";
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
  pilihTema(PILIHAN_TEMA[pilihanTema].berikutnya);
}

// Dipakai juga oleh asisten (pengaturan-obrolan.js)
function pilihTema(pilihan) {
  pilihanTema = pilihan;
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

// Hurufnya dimuat dari sini supaya tidak menahan halaman tampil. Skrip di dalam halaman dilarang oleh vercel.json.
document.head.appendChild(Object.assign(document.createElement("link"), {
  rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
}));

// Garis fokus hanya tampil selama berpindah dengan tombol Tab, tidak saat mengetuk
document.addEventListener("keydown", (e) => {
  if (e.key === "Tab") document.documentElement.classList.add("pakai-keyboard");
});
document.addEventListener("pointerdown", () => document.documentElement.classList.remove("pakai-keyboard"), true);

document.addEventListener("DOMContentLoaded", () => {
  pasangTema();
  document.getElementById("btnTema").addEventListener("click", gantiTema);
});
