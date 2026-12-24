// =========================================================
// statistik.js — logika panel Statistik (dashboard.html#statistik)
// Ringkasan satu minggu + grafik beberapa minggu terakhir. Ketuk batang untuk memilih minggu.
// =========================================================
import { buatElemen, kunciTanggal } from "./bantu.js";
import { koleksiUang } from "./dompet.js";
import { awalMinggu, ringkasMinggu } from "./minggu.js";
import { rupiahLayar, siapkanSensor } from "./sensor.js";
import { bukaHalaman, tampilkanToast } from "./umum.js";
import { onSnapshot, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ambil = (id) => document.getElementById(id);
const JUMLAH_MINGGU = 6;

let tugas = [];
let transaksi = [];
let daftar = [];                        // hasil ringkasMinggu
let dipilih = awalMinggu(new Date());   // tanggal Senin dari minggu yang ditampilkan

// =========================================================
// 1. MUAT DATA
// =========================================================
bukaHalaman((user) => {
  onSnapshot(koleksiUang(user.uid, "tasks"), (snap) => {
    tugas = snap.docs.map((d) => {
      const t = d.data({ serverTimestamps: "estimate" });
      const waktu = t.selesaiPada || t.updatedAt;   // tugas lama belum punya selesaiPada
      return { ...t, waktuSelesai: t.selesai && waktu ? new Date(waktu.toMillis()) : null };
    });
    render();
  }, gagalMuat);

  const sejak = awalMinggu(new Date(), 1 - JUMLAH_MINGGU);
  onSnapshot(query(koleksiUang(user.uid, "transaksi"), where("tanggal", ">=", sejak)), (snap) => {
    transaksi = snap.docs.map((d) => d.data());
    render();
  }, gagalMuat);
});

function gagalMuat(err) {
  tampilkanToast("Gagal memuat data: " + err.message, true);
}

// =========================================================
// 2. TAMPILKAN
// =========================================================
function render() {
  daftar = ringkasMinggu(tugas, transaksi, new Date(), JUMLAH_MINGGU);
  gambarGrafik(ambil("grafikTugas"), ["selesai"], String);
  gambarGrafik(ambil("grafikUang"), ["masuk", "keluar"], rupiahLayar);
  gambarTabel();
  pilihMinggu(daftar.some((m) => m.mulai === dipilih) ? dipilih : awalMinggu(new Date()));
}

function pilihMinggu(mulai) {
  dipilih = mulai;
  const nomor = daftar.findIndex((m) => m.mulai === mulai);
  const minggu = daftar[nomor];
  const sebelumnya = daftar[nomor - 1];   // undefined untuk minggu paling lama

  ambil("namaMinggu").textContent = namaMinggu(nomor);
  ambil("rentangMinggu").textContent = rentang(minggu);
  const tulis = (jenis, format) => {
    ambil(jenis).textContent = format(minggu[jenis]);
    ambil(jenis + "Banding").textContent = sebelumnya ? "Sebelumnya " + format(sebelumnya[jenis]) : "";
  };
  tulis("selesai", String);
  tulis("terlambat", String);
  tulis("masuk", rupiahLayar);
  tulis("keluar", rupiahLayar);
  ambil("legendaMasuk").textContent = rupiahLayar(minggu.masuk);     // di HP ringkasannya jauh di atas grafik
  ambil("legendaKeluar").textContent = rupiahLayar(minggu.keluar);

  document.querySelectorAll(".grafik-minggu").forEach((tombol) => {
    tombol.setAttribute("aria-pressed", tombol.dataset.minggu === mulai);
  });
}

function namaMinggu(nomor) {
  const lalu = daftar.length - 1 - nomor;
  return lalu === 0 ? "Minggu ini" : lalu === 1 ? "Minggu lalu" : lalu + " minggu lalu";
}

// "2026-12-21" → "21 Des"
function tanggalPendek(tanggal) {
  return new Date(tanggal + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function rentang(minggu) {
  return tanggalPendek(minggu.mulai) + " – " + tanggalPendek(minggu.sampai);
}

// Satu kolom per minggu, satu batang per jenis. Tinggi batang dibandingkan dengan angka terbesar.
function gambarGrafik(wadah, daftarJenis, format) {
  const fokus = wadah.contains(document.activeElement) ? document.activeElement.dataset.minggu : null;
  const terbesar = Math.max(1, ...daftar.flatMap((m) => daftarJenis.map((jenis) => m[jenis])));
  wadah.innerHTML = "";

  daftar.forEach((m, nomor) => {
    const tombol = buatElemen("button", "grafik-minggu", "");
    tombol.type = "button";
    tombol.dataset.minggu = m.mulai;
    const isi = daftarJenis.map((jenis) => jenis + " " + format(m[jenis])).join(", ");
    tombol.setAttribute("aria-label", namaMinggu(nomor) + ", " + rentang(m) + ": " + isi);
    tombol.title = rentang(m) + ": " + isi;

    const batang = buatElemen("span", "grafik-batang", "");
    daftarJenis.forEach((jenis) => {
      const satu = buatElemen("span", "batang batang-" + jenis, "");
      satu.style.height = (m[jenis] / terbesar) * 100 + "%";
      if (daftarJenis.length === 1) satu.dataset.angka = m[jenis];   // angkanya muat jika batangnya satu
      batang.appendChild(satu);
    });
    tombol.appendChild(batang);
    tombol.appendChild(buatElemen("span", "grafik-tanggal", tanggalPendek(m.mulai)));
    tombol.addEventListener("click", () => pilihMinggu(m.mulai));
    wadah.appendChild(tombol);
    if (m.mulai === fokus) tombol.focus();
  });
}

function gambarTabel() {
  const isi = ambil("isiTabel");
  isi.innerHTML = "";
  [...daftar].reverse().forEach((m) => {
    const baris = document.createElement("tr");
    const judul = buatElemen("th", "", rentang(m));
    judul.scope = "row";
    baris.appendChild(judul);
    [m.selesai, m.terlambat, rupiahLayar(m.masuk), rupiahLayar(m.keluar)]
      .forEach((nilai) => baris.appendChild(buatElemen("td", "", nilai)));
    isi.appendChild(baris);
  });
}

// Aplikasi dibuka lagi setelah berganti hari → hitung ulang
let hariTerakhir = kunciTanggal(new Date());
document.addEventListener("visibilitychange", () => {
  const hariIni = kunciTanggal(new Date());
  if (document.hidden || hariIni === hariTerakhir) return;
  hariTerakhir = hariIni;
  dipilih = awalMinggu(new Date());
  render();
});

siapkanSensor(render);
