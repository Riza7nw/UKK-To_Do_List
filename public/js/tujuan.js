// =========================================================
// tujuan.js — tujuan tabungan di panel Keuangan dan lewat asisten
// Tabel tujuan: { nama, jumlah, tenggat, tercapai, sumber }. sumber = id kantong dan aset yang dihitung, null = semuanya (kekayaan.js).
// tercapai = tanggal pertama kali uangnya cukup. Sejak itu tujuannya pindah ke riwayat, walau uangnya kemudian dipakai.
// Tampilannya komponen/KartuTujuan.jsx.
// =========================================================
import { hitungTujuan, lajuUang } from "./aset.js";
import { cocokKata, formatTanggal, kunciTanggal } from "./bantu.js";
import { doc, serverTimestamp } from "./basisdata.js";
import { koleksiUang } from "./dompet.js";
import { daftarSumber, kekayaanSiap, uangDari } from "./kekayaan.js";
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
export const kemajuan = (x) => hitungTujuan(x, uangDari(x.sumber), lajuUang(terbaru, hariIni(), x.sumber || null), hariIni());

// ---------------- Ditandai tercapai ----------------
// Ditunggu sebentar, karena kantong dan aset datangnya terpisah
export function jadwalkanPeriksa() {
  clearTimeout(timerPeriksa);
  timerPeriksa = setTimeout(tandaiTercapai, 1500);
}
async function tandaiTercapai() {
  if (alat === null || !kekayaanSiap()) return;
  const cukup = tujuanBerjalan().filter((x) => uangDari(x.sumber) >= x.jumlah);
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

// "Dari Bank dan Emas", kosong jika semuanya dihitung
export function kalimatSumber(x) {
  if (!x.sumber) return "";
  const nama = daftarSumber(x.sumber).filter((s) => x.sumber.includes(s.id)).map((s) => s.nama);
  if (nama.length === 0) return "Kantongnya sudah dihapus, pilih lagi lewat Edit";
  return "Dari " + (nama.length > 3 ? nama.slice(0, 2).join(", ") + ", dan " + (nama.length - 2) + " lainnya" : nama.join(", ").replace(/, ([^,]*)$/, " dan $1"));
}

// Untuk asisten, hanya jika pengguna mengizinkan datanya dilihat
export const dataTujuan = () => tujuanBerjalan().slice(0, 10).map((x) => {
  const k = kemajuan(x);
  return x.nama + " " + formatRupiah(x.jumlah) + ", " + k.persen + "%, sisa " + formatRupiah(k.sisa) + (k.perkiraan ? ", perkiraan tercapai " + namaBulan(k.perkiraan) : "") + (x.tenggat ? ", target " + x.tenggat : "") + (x.sumber ? ", dihitung " + kalimatSumber(x).toLowerCase() : "");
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
  // Jumlahnya dinaikkan, atau kantong yang baru dipilih isinya belum cukup → berjalan lagi
  const gantiSumber = "sumber" in ubahan && JSON.stringify(ubahan.sumber) !== JSON.stringify(x.sumber ?? null);
  if (x.tercapai && (baru.jumlah > x.jumlah || (gantiSumber && uangDari(baru.sumber) < baru.jumlah))) ubahan = { ...ubahan, tercapai: null };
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
  return [k.sisa > 0 && "Sisa " + formatRupiah(k.sisa), kalimatPerkiraan(k), kalimatTenggat(x, k, formatRupiah), kalimatSumber(x)].filter(Boolean).join(" · ");
}

// Nama yang disebut → id sumbernya. Hasilnya null = semuanya, undefined = ada yang tidak ditemukan.
function cariSumber(dari) {
  const ada = daftarSumber();
  const id = new Set();
  for (const nama of dari) {
    const kecil = nama.toLowerCase();
    const persis = ada.filter((s) => s.nama.toLowerCase() === kecil);
    const cocok = persis.length > 0 ? persis
      : kecil === "semua kantong" ? ada.filter((s) => !s.id.startsWith("aset:"))
      : kecil === "semua aset" ? ada.filter((s) => s.id.startsWith("aset:"))
      : kecil.startsWith("semua") ? null : ada.filter((s) => cocokKata(nama, s.nama));
    if (cocok === null) return null;
    if (cocok.length === 0) return undefined;
    cocok.forEach((s) => id.add(s.id));
  }
  return [...id];
}
// Kantong yang disebut tidak ada → pengguna memilih sendiri
const pilihSumber = (lanjut) => ({
  judul: "Uangnya dihitung dari mana?",
  pilihan: [...daftarSumber().map((s) => ({ teks: s.ikon + " " + s.nama, pilih: () => lanjut([s.id]) })), { teks: "Semua uang", pilih: () => lanjut(null) }]
});

async function tambahLewatObrolan({ nama, jumlah, tenggat, dari }, terpilih) {
  const sumber = terpilih !== undefined ? terpilih : dari ? cariSumber(dari) : null;
  if (sumber === undefined) return pilihSumber((id) => tambahLewatObrolan({ nama, jumlah, tenggat }, id));
  const isi = { nama, jumlah, tenggat, sumber };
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

async function ubahLewatObrolan({ nama, ubah: { dari, ...ubahan } }) {
  return denganTujuan(nama, tujuan, async function kerja(x, terpilih) {
    const sumber = terpilih !== undefined ? terpilih : dari && cariSumber(dari);
    if (dari && sumber === undefined) return pilihSumber((id) => kerja(x, id));
    if (dari) ubahan = { ...ubahan, sumber };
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
