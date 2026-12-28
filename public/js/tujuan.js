// =========================================================
// tujuan.js — tujuan tabungan di panel Keuangan dan lewat asisten
// Tabel tujuan: { nama, jumlah, tenggat, tercapai }. Kemajuannya dihitung dari semua kantong dan aset (kekayaan.js).
// tercapai = tanggal pertama kali uangnya cukup. Sejak itu tujuannya pindah ke riwayat, walau uangnya kemudian dipakai.
// Tampilannya komponen/KartuTujuan.jsx.
// =========================================================
import { hitungTujuan, lajuUang } from "./aset.js";
import { cocokKata, formatTanggal, kunciTanggal } from "./bantu.js";
import { doc, serverTimestamp } from "./basisdata.js";
import { koleksiUang } from "./dompet.js";
import { kekayaan, kekayaanSiap } from "./kekayaan.js";
import { daftarkanAksi } from "./obrolan.js";
import { rupiahLayar } from "./sensor.js";
import { formatRupiah } from "./uang.js";
import { jalankan, tampilkanToast } from "./umum.js";

let alat = null;      // dari keuangan.js: { uid, tulis }
let tujuan = [];
let terbaru = [];     // catatan uang 60 hari terakhir, untuk menghitung lajunya
let timerPeriksa;

export function siapkanTujuan(isi) {
  alat = isi;
}
export function terimaTujuan(daftar) {
  tujuan = daftar.sort((a, b) => a.jumlah - b.jumlah);   // yang paling dekat tercapai lebih dulu
  jadwalkanPeriksa();
}
export function terimaTerbaru(daftar) {
  terbaru = daftar;
}

const hariIni = () => kunciTanggal(new Date());
const refTujuan = (id) => doc(koleksiUang(alat.uid, "tujuan"), id);
export const tujuanBerjalan = () => tujuan.filter((x) => !x.tercapai);
export const tujuanTercapai = () => tujuan.filter((x) => x.tercapai).sort((a, b) => b.tercapai.localeCompare(a.tercapai));
export const kemajuan = (x) => hitungTujuan(x, kekayaan().total, lajuUang(terbaru, hariIni()), hariIni());

// ---------------- Ditandai tercapai ----------------
// Ditunggu sebentar, karena kantong dan aset datangnya terpisah
export function jadwalkanPeriksa() {
  clearTimeout(timerPeriksa);
  timerPeriksa = setTimeout(tandaiTercapai, 1500);
}
async function tandaiTercapai() {
  if (alat === null || !kekayaanSiap()) return;
  const cukup = tujuanBerjalan().filter((x) => kekayaan().total >= x.jumlah);
  if (cukup.length === 0) return;
  try {
    await alat.tulis((batch) => cukup.forEach((x) => batch.update(refTujuan(x.id), { tercapai: hariIni() })));
    tampilkanToast("🎉 Tujuan tercapai: " + cukup.map((x) => x.nama).join(", "));
  } catch (err) {
    console.warn("Tujuan belum ditandai tercapai:", err);
  }
}

// ---------------- Tulisan ----------------
const namaBulan = (tanggal) => new Date(tanggal + "T00:00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" });

export function kalimatPerkiraan({ sisa, perkiraan, masihLama }) {
  if (sisa === 0) return "Uangmu sudah cukup";
  if (masihLama) return "Lebih dari 10 tahun lagi";
  return perkiraan === null ? "Perkiraan muncul setelah uangmu bertambah" : "Perkiraan tercapai " + namaBulan(perkiraan);
}
export function kalimatTenggat(x, { perBulan }, rupiah = rupiahLayar) {
  if (!x.tenggat) return "";
  return x.tenggat < hariIni() ? "Lewat target " + formatTanggal(x.tenggat)
    : "Target " + formatTanggal(x.tenggat) + (perBulan === null ? "" : ", sisihkan " + rupiah(perBulan) + " per bulan");
}

// Untuk asisten, hanya jika pengguna mengizinkan datanya dilihat
export const dataTujuan = () => tujuanBerjalan().slice(0, 10).map((x) => {
  const k = kemajuan(x);
  return x.nama + " " + formatRupiah(x.jumlah) + ", " + k.persen + "%, sisa " + formatRupiah(k.sisa) + (k.perkiraan ? ", perkiraan tercapai " + namaBulan(k.perkiraan) : "") + (x.tenggat ? ", target " + x.tenggat : "");
}).join("; ");

// ---------------- Mengubah data. Hasilnya { salah } atau { batalkan } ----------------
function periksa({ nama, jumlah }, id = null) {
  if (nama === "") return "Isi nama tujuannya dulu";
  if (jumlah <= 0) return "Isi jumlah uangnya dulu";
  return tujuanBerjalan().some((x) => x.id !== id && x.nama.toLowerCase() === nama.toLowerCase()) ? "Tujuan \"" + nama + "\" sudah ada" : "";
}

async function tambah(isi) {
  const salah = periksa(isi);
  if (salah !== "") return { salah };
  const ref = doc(koleksiUang(alat.uid, "tujuan"));
  await alat.tulis((batch) => batch.set(ref, { ...isi, tercapai: null, createdAt: serverTimestamp() }));
  return { batalkan: () => alat.tulis((batch) => batch.delete(ref)) };
}

async function ubah(x, ubahan) {
  const baru = { ...x, ...ubahan };
  const salah = periksa(baru, x.id);
  if (salah !== "") return { salah };
  if (x.tercapai && baru.jumlah > x.jumlah) ubahan = { ...ubahan, tercapai: null };   // jumlahnya dinaikkan, jadi berjalan lagi
  await alat.tulis((batch) => batch.update(refTujuan(x.id), ubahan));
  const semula = Object.fromEntries(Object.keys(ubahan).map((kolom) => [kolom, x[kolom] ?? null]));
  return { x: baru, batalkan: () => alat.tulis((batch) => batch.update(refTujuan(x.id), semula)) };
}

async function hapus(x) {
  await alat.tulis((batch) => batch.delete(refTujuan(x.id)));
  const { id, dibuat, ...isi } = x;
  return { batalkan: () => alat.tulis((batch) => batch.set(refTujuan(id), isi)) };
}

// ---------------- Dari form ----------------
export const simpanTujuan = (isi, lama, tutup) => lama === null
  ? jalankan(() => tambah(isi), tutup, () => "Tujuan dibuat 🎯")
  : jalankan(() => ubah(lama, isi), tutup, () => "Tujuan diperbarui ✏️");
export const hapusTujuan = (x) => jalankan(() => hapus(x), () => {}, () => "Tujuan " + x.nama + " dihapus");

// ---------------- Lewat obrolan asisten ----------------
daftarkanAksi({ tujuan: tambahLewatObrolan, ubahTujuan: ubahLewatObrolan, hapusTujuan: hapusLewatObrolan });

function rincian(x) {
  const k = kemajuan(x);
  return [k.sisa > 0 && "Sisa " + formatRupiah(k.sisa), kalimatPerkiraan(k), kalimatTenggat(x, k, formatRupiah)].filter(Boolean).join(" · ");
}

async function tambahLewatObrolan({ nama, jumlah, tenggat }) {
  const isi = { nama, jumlah, tenggat };
  const hasil = await tambah(isi);
  if (hasil.salah) return { gagal: true, judul: hasil.salah };
  return { judul: "🎯 " + nama + " " + formatRupiah(jumlah), rincian: rincian(isi), batalkan: hasil.batalkan };
}

function denganTujuan(nama, daftar, kerja) {
  const cocok = daftar.filter((x) => cocokKata(nama, x.nama));
  if (cocok.length === 0) return { gagal: true, judul: "Tujuan \"" + nama + "\" tidak ditemukan", rincian: "Coba sebut namanya seperti di kartu Tujuan tabungan." };
  if (cocok.length === 1) return kerja(cocok[0]);
  return { judul: "Tujuan yang mana?", pilihan: cocok.slice(0, 6).map((x) => ({ teks: x.nama + " " + formatRupiah(x.jumlah), pilih: async () => kerja(x) })) };
}

async function ubahLewatObrolan({ nama, ubah: ubahan }) {
  return denganTujuan(nama, tujuan, async (x) => {
    const hasil = await ubah(x, ubahan);
    if (hasil.salah) return { gagal: true, judul: hasil.salah };
    return { judul: "✏️ " + hasil.x.nama + " " + formatRupiah(hasil.x.jumlah), rincian: rincian(hasil.x), batalkan: hasil.batalkan };
  });
}

async function hapusLewatObrolan({ nama }) {
  return denganTujuan(nama, tujuan, async (x) => {
    const { batalkan } = await hapus(x);
    return { judul: "🗑️ Tujuan " + x.nama + " dihapus", rincian: "Uangmu tidak berubah.", batalkan };
  });
}

export function lihatTujuan() {
  const daftar = tujuanBerjalan();
  if (daftar.length === 0) return { judul: "Belum ada tujuan tabungan", rincian: "Coba bilang \"mau nabung buat laptop 8 juta\"." };
  return { judul: "Tujuan tabunganmu", daftar: daftar.slice(0, 10).map((x) => ({ teks: x.nama + " " + kemajuan(x).persen + "%", rincian: rincian(x) })) };
}
