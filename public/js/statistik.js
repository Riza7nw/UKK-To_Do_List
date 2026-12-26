// =========================================================
// statistik.js — logika panel Statistik (dashboard.html#statistik)
// Ringkasan satu minggu + grafik beberapa minggu terakhir. Ketuk batang untuk memilih minggu.
// =========================================================
import { buatElemen, formatTanggal, kunciTanggal } from "./bantu.js";
import { db } from "./firebase.js";
import { hitungKekayaan, hitungLevel, perkiraanHari, selisihUang, totalPerMinggu } from "./aset.js";
import { hargaTerakhir, muatHarga, saatHargaBerubah } from "./harga.js";
import { koleksiUang } from "./dompet.js";
import { awalMinggu, ringkasMinggu } from "./minggu.js";
import { rupiahLayar, sedangDisensor, siapkanSensor } from "./sensor.js";
import { bukaHalaman, tampilkanToast } from "./umum.js";
import { doc, onSnapshot, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ambil = (id) => document.getElementById(id);
const JUMLAH_MINGGU = 6;

let tugas = [];
let transaksi = [];                     // sejak 60 hari lalu, cukup untuk 6 minggu dan laju 30 hari
let kantong = [];
let aset;                               // users/{uid}.aset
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

  onSnapshot(koleksiUang(user.uid, "kantong"), (snap) => {
    kantong = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    gambarKekayaan();
  }, gagalMuat);
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    aset = snap.data()?.aset;
    if (hitungKekayaan([], aset, {}).aset.length > 0) muatHarga();
    gambarKekayaan();
  }, gagalMuat);
  saatHargaBerubah(gambarKekayaan);

  const sejak = hariLalu(60);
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
  gambarKekayaan();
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

  tandaiMinggu();
}

function tandaiMinggu() {
  document.querySelectorAll(".grafik-minggu").forEach((tombol) => {
    tombol.setAttribute("aria-pressed", tombol.dataset.minggu === dipilih);
  });
}

// ---------------- Kekayaan ----------------
function hariLalu(jumlah) {
  const d = new Date();
  return kunciTanggal(new Date(d.getFullYear(), d.getMonth(), d.getDate() - jumlah));
}

function gambarKekayaan() {
  if (daftar.length === 0) return;
  const { harga } = hargaTerakhir();
  const k = hitungKekayaan(kantong, aset, harga);
  const idKantong = kantong.map((x) => x.id);
  const total = totalPerMinggu(daftar, k.total, transaksi, idKantong, harga);
  daftar.forEach((m, nomor) => { m.total = total[nomor]; });

  ambil("infoKekayaan").textContent = !k.lengkap ? "Harga aset belum termuat, jadi nilainya belum ikut dihitung."
    : "Akhir tiap minggu." + (k.aset.length > 0 ? " Nilai aset memakai harga sekarang." : "");
  gambarGrafik(ambil("grafikKekayaan"), ["total"], rupiahLayar);
  tandaiMinggu();
  ambil("infoLaju").textContent = kalimatLaju(k);

  const isi = [...kantong.map((x) => ({ nama: x.ikon + " " + x.nama, nilai: x.saldo })), ...k.aset]
    .filter((x) => x.nilai > 0).sort((a, b) => b.nilai - a.nilai);
  const jumlah = isi.reduce((n, x) => n + x.nilai, 0);
  ambil("infoIsi").textContent = isi.length === 0 ? "Belum ada isi kantong atau aset." : "Dari yang terbesar.";
  const wadah = ambil("isiKekayaan");
  wadah.innerHTML = "";
  isi.forEach((x) => {
    const persen = x.nilai / jumlah * 100;
    const baris = buatElemen("li", "", "");
    baris.append(buatElemen("span", "", x.nama), buatElemen("strong", "", rupiahLayar(x.nilai)), buatElemen("small", "", persen < 1 ? "<1%" : Math.round(persen) + "%"));
    const jalur = buatElemen("span", "level-jalur", "");
    const batang = buatElemen("span", "", "");
    batang.style.width = persen + "%";
    jalur.appendChild(batang);
    baris.appendChild(jalur);
    wadah.appendChild(baris);
  });
}

// Uang yang bertambah 30 hari terakhir, dan kapan level berikutnya tercapai dengan laju itu
function kalimatLaju(k) {
  const sekarang = selisihUang(transaksi, hariLalu(29), hariLalu(0));
  const dulu = selisihUang(transaksi, hariLalu(59), hariLalu(30));
  const kata = (n) => n === 0 ? "tidak berubah" : (n > 0 ? "bertambah " : "berkurang ") + rupiahLayar(Math.abs(n));
  let teks = "30 hari terakhir uangmu " + kata(sekarang) + ". 30 hari sebelumnya " + kata(dulu) + ".";
  const level = hitungLevel(k.total);
  const hari = level.berikut === null ? null : perkiraanHari(level.kurang, sekarang);
  if (hari !== null && hari <= 3650 && k.lengkap && !sedangDisensor()) {
    teks += " Dengan laju ini, level " + level.berikut.level + " (" + level.berikut.nama + ") tercapai sekitar " + formatTanggal(hariLalu(-hari)) + ".";
  }
  return teks;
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

// 1495000 → "1,5 jt", supaya muat di atas batang
function ringkasAngka(jumlah) {
  return new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(jumlah);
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
      satu.style.height = (Math.max(m[jenis], 0) / terbesar) * 100 + "%";
      if (daftarJenis[0] === "selesai") satu.dataset.angka = m[jenis];   // angkanya muat jika batangnya satu
      if (daftarJenis[0] === "total") satu.dataset.angka = sedangDisensor() ? "" : ringkasAngka(m[jenis]);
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
