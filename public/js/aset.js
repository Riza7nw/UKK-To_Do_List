// =========================================================
// aset.js — hitungan aset dan level (tanpa halaman & database, supaya mudah diuji)
// Aset disimpan di users/{uid}.aset, contoh: { BTC: { unit: 1500000, modal: 13000000 } }
//   unit  = banyaknya, dalam seperseratus juta (0,015 BTC → 1500000), supaya tidak ada pecahan yang meleset
//   modal = rupiah yang dipakai untuk membelinya, untuk menghitung untung atau rugi
// Di transaksi, aset ditulis sebagai kantong "aset:BTC". Membeli = pindah dari kantong ke aset.
// =========================================================
import { geserTanggal } from "./bantu.js";
import { pengaruh } from "./uang.js";

export const SATU_UNIT = 1e8;
const GRAM_PER_OZ = 31.1034768;   // harga emas dunia per troy ounce

export const DAFTAR_ASET = {
  BTC:  { nama: "Bitcoin", ikon: "₿", satuan: "BTC" },
  ETH:  { nama: "Ethereum", ikon: "Ξ", satuan: "ETH" },
  ONDO: { nama: "Ondo Finance", ikon: "O", satuan: "ONDO" },
  EMAS: { nama: "Emas", ikon: "Au", satuan: "gram" },
  USD:  { nama: "Dolar AS", ikon: "$", satuan: "USD" },
  EUR:  { nama: "Euro", ikon: "€", satuan: "EUR" },
  SGD:  { nama: "Dolar Singapura", ikon: "S$", satuan: "SGD" },
  MYR:  { nama: "Ringgit Malaysia", ikon: "RM", satuan: "MYR" },
  JPY:  { nama: "Yen Jepang", ikon: "¥", satuan: "JPY" },
  AUD:  { nama: "Dolar Australia", ikon: "A$", satuan: "AUD" },
  GBP:  { nama: "Pound Inggris", ikon: "£", satuan: "GBP" }
};
const MATA_UANG = ["USD", "EUR", "SGD", "MYR", "JPY", "AUD", "GBP"];

export const idAset = (kode) => "aset:" + kode;

// "aset:BTC" → "BTC", selain aset → null
export function kodeAset(id) {
  const kode = typeof id === "string" && id.startsWith("aset:") ? id.slice(5) : "";
  return Object.hasOwn(DAFTAR_ASET, kode) ? kode : null;
}

// Jawaban CoinGecko → harga rupiah per satuan. Kurs dihitung dari harga Bitcoin di dua mata uang.
// Harga yang kosong atau aneh dilewati, supaya tidak menimpa harga lama yang benar.
export function bacaHarga(data) {
  const harga = {};
  const isi = (kode, nilai) => { if (Number.isFinite(nilai) && nilai > 0) harga[kode] = nilai; };
  const btc = data?.bitcoin || {};
  isi("BTC", btc.idr);
  isi("ETH", data?.ethereum?.idr);
  isi("ONDO", data?.["ondo-finance"]?.idr);
  isi("EMAS", data?.["pax-gold"]?.idr / GRAM_PER_OZ);
  MATA_UANG.forEach((kode) => isi(kode, btc.idr / btc[kode.toLowerCase()]));
  return harga;
}

// "0,015" atau "0.015" → 1500000. "1.500" → 1500 satuan, seperti penulisan Indonesia.
export function bacaUnit(teks) {
  let angka = String(teks).trim().replace(/\s/g, "");
  if (angka.includes(",") || /^[1-9]\d{0,2}(\.\d{3})+$/.test(angka)) angka = angka.replace(/\./g, "").replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(angka)) return 0;
  const unit = Math.round(Number(angka) * SATU_UNIT);
  return Number.isSafeInteger(unit) ? unit : 0;
}

export function formatUnit(unit) {
  return (unit / SATU_UNIT).toLocaleString("id-ID", { maximumFractionDigits: 8 });
}

export const nilaiUnit = (unit, harga) => Math.round(unit / SATU_UNIT * harga);

// Perubahan aset akibat satu transaksi, atau null jika bukan transaksi aset
export function pengaruhAset(t) {
  const tujuan = kodeAset(t.jenis === "pindah" ? t.keKantong : t.jenis === "masuk" ? t.kantong : null);
  if (tujuan !== null) return { kode: tujuan, unit: t.unit || 0, modal: t.jumlah };
  const asal = t.jenis === "masuk" ? null : kodeAset(t.kantong);
  return asal === null ? null : { kode: asal, unit: -(t.unit || 0), modal: -(t.modalAset || 0) };
}

// Modal yang ikut keluar saat menjual sebagian aset
export function modalTerjual(milik, unit) {
  return unit >= milik.unit ? milik.modal : Math.round(milik.modal * unit / milik.unit);
}

// Aset yang benar-benar dimiliki, yang nilainya terbesar lebih dulu. nilai = null jika harganya belum ada.
export function susunAset(aset, harga) {
  return Object.keys(DAFTAR_ASET).filter((kode) => aset?.[kode]?.unit > 0).map((kode) => {
    const { unit, modal = 0 } = aset[kode];
    const nilai = harga[kode] ? nilaiUnit(unit, harga[kode]) : null;
    return { kode, unit, modal, nilai, untung: nilai === null ? null : nilai - modal, ...DAFTAR_ASET[kode] };
  }).sort((a, b) => (b.nilai ?? 0) - (a.nilai ?? 0));
}

// Isi kantong + nilai aset. lengkap = false jika ada aset yang harganya belum diketahui.
export function hitungKekayaan(kantong, aset, harga) {
  const milik = susunAset(aset, harga);
  const uang = kantong.reduce((jumlah, k) => jumlah + k.saldo, 0);
  const nilaiAset = milik.reduce((jumlah, a) => jumlah + (a.nilai ?? 0), 0);
  return { uang, nilaiAset, total: uang + nilaiAset, aset: milik, lengkap: milik.every((a) => a.nilai !== null) };
}

// Total kekayaan di akhir tiap periode, dihitung mundur dari total sekarang.
// Harga aset masa lalu tidak disimpan, jadi yang dipakai harga sekarang.
export function totalPerPeriode(daftar, totalSekarang, transaksi, idKantong, harga) {
  const perubahan = (t) => {
    let jumlah = Object.entries(pengaruh(t)).reduce((n, [id, x]) => n + (idKantong.includes(id) ? x : 0), 0);
    const a = pengaruhAset(t);
    if (a !== null) jumlah += nilaiUnit(a.unit, harga[a.kode] || 0);
    return jumlah;
  };
  return daftar.map((m, nomor) => nomor === daftar.length - 1 ? totalSekarang
    : totalSekarang - transaksi.filter((t) => t.tanggal > m.sampai).reduce((n, t) => n + perubahan(t), 0));
}

// Uang masuk dikurangi uang keluar pada mulai <= tanggal <= sampai
export function selisihUang(transaksi, mulai, sampai) {
  return transaksi.filter((t) => t.jenis !== "pindah" && !t.saldoAwal && t.tanggal >= mulai && t.tanggal <= sampai)
    .reduce((n, t) => n + (t.jenis === "masuk" ? t.jumlah : -t.jumlah), 0);
}

// ---------------- Level (sama seperti CuanQuest) ----------------
export const LEVEL = [
  [0, "Pemula"], [1e6, "Penabung"], [3e6, "Pengumpul"], [7e6, "Pejuang Finansial"], [15e6, "Ahli Cuan"],
  [30e6, "Sultan Muda"], [60e6, "Hartawan"], [120e6, "Konglomerat"], [250e6, "Taipan"], [500e6, "Legenda"]
].map(([mulai, nama], i) => ({ level: i + 1, mulai, nama }));

// Level mengikuti total sekarang, jadi bisa turun. berikut = null di level tertinggi.
export function hitungLevel(total) {
  const sekarang = LEVEL.findLast((l) => total >= l.mulai) || LEVEL[0];
  const berikut = LEVEL[sekarang.level] || null;
  if (berikut === null) return { ...sekarang, berikut, kurang: 0, persen: 100 };
  const persen = Math.floor((total - sekarang.mulai) / (berikut.mulai - sekarang.mulai) * 100);
  return { ...sekarang, berikut, kurang: berikut.mulai - total, persen: Math.max(persen, 0) };
}

// Berapa hari lagi sampai, dengan laju 30 hari terakhir. null = belum bisa diperkirakan.
export function perkiraanHari(kurang, selisih30Hari) {
  return selisih30Hari > 0 && kurang > 0 ? Math.ceil(kurang / (selisih30Hari / 30)) : null;
}

// ---------------- Tujuan tabungan ----------------
// sumber = id kantong dan aset yang dihitung, contoh ["abc", "aset:BTC"]. null = semuanya.
export function uangSumber(sumber, kantong, milik) {
  return kantong.reduce((n, k) => n + (sumber.includes(k.id) ? k.saldo : 0), 0)
    + milik.reduce((n, a) => n + (sumber.includes(idAset(a.kode)) ? a.nilai ?? 0 : 0), 0);
}

// Rata-rata uang yang bertambah per 30 hari, dari 60 hari terakhir. Baru mulai mencatat = dari 30 hari terakhir saja.
// Dengan sumber, uang yang dipindah masuk atau keluar dari sumber itu ikut dihitung.
export function lajuUang(transaksi, hariIni, sumber = null) {
  const mulai = geserTanggal(hariIni, -59);
  const separuh = geserTanggal(hariIni, -29);
  const dipakai = transaksi.filter((t) => !t.saldoAwal && t.tanggal >= mulai && t.tanggal <= hariIni
    && (sumber === null ? t.jenis !== "pindah" : Object.keys(pengaruh(t)).some((id) => sumber.includes(id))));
  const selisih = sumber === null ? selisihUang(dipakai, mulai, hariIni)
    : dipakai.reduce((n, t) => n + Object.entries(pengaruh(t)).reduce((m, [id, x]) => m + (sumber.includes(id) ? x : 0), 0), 0);
  return selisih / (dipakai.some((t) => t.tanggal < separuh) ? 2 : 1);
}

// perkiraan = tanggal tercapainya dengan laju itu, null jika uangnya tidak bertambah atau lebih dari 10 tahun lagi
// perBulan = yang perlu disisihkan supaya sempat sebelum tenggat, dibulatkan ke atas ke ribuan
export function hitungTujuan({ jumlah, tenggat }, modal, laju, hariIni) {
  const sisa = Math.max(0, jumlah - modal);
  const persen = sisa === 0 ? 100 : Math.max(0, Math.floor(modal / jumlah * 100));
  const hari = perkiraanHari(sisa, laju);
  const masihLama = hari !== null && hari > 3650;
  const perkiraan = hari === null || masihLama ? null : geserTanggal(hariIni, hari);
  const sampaiTenggat = tenggat ? Math.round((Date.parse(tenggat) - Date.parse(hariIni)) / 864e5) : 0;
  const perBulan = sisa > 0 && sampaiTenggat > 0 ? Math.min(sisa, Math.ceil(sisa / Math.max(1, sampaiTenggat / 30) / 1000) * 1000) : null;
  return { sisa, persen, perkiraan, masihLama, perBulan, telat: sisa > 0 && Boolean(tenggat) && (tenggat < hariIni || masihLama || (perkiraan !== null && perkiraan > tenggat)) };
}
