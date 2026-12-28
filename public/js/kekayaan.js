// =========================================================
// kekayaan.js — aset, total kekayaan, dan level di panel Keuangan (tampilannya di komponen/PanelKeuangan.jsx dan DialogKeuangan.jsx)
// Disimpan di users/{uid}: aset { BTC: { unit, modal } }, rekorUang, dan capaianLevel { 3: "2026-12-25" }
// =========================================================
import { adaDokumen, db } from "./basisdata.js";
import { DAFTAR_ASET, formatUnit, hitungKekayaan, hitungLevel, idAset, kodeAset, modalTerjual, nilaiUnit, uangSumber } from "./aset.js";
import { cocokkanKantong, formatTanggal, kunciTanggal } from "./bantu.js";
import { formatRupiah } from "./uang.js";
import { hargaTerakhir, muatHarga, saatHargaBerubah } from "./harga.js";
import { rupiahLayar, sedangDisensor } from "./sensor.js";
import { buangTransaksi, koleksiUang, tulisTransaksi } from "./dompet.js";
import { daftarkanAksi } from "./obrolan.js";
import { tampilkanToast } from "./umum.js";
import { doc, setDoc } from "./basisdata.js";

let uid = null;
let simpan = null;        // dari keuangan.js: menyimpan satu paket perubahan
let kantong = null;       // null = belum termuat
let profil = null;
let kabari = () => {};    // dari keuangan.js: gambar ulang tampilannya
let timerRekor;

export function siapkanKekayaan(idPengguna, fungsiSimpan, fungsiKabari) {
  uid = idPengguna;
  simpan = fungsiSimpan;
  kabari = fungsiKabari;
}

export function terimaProfil(baru) {
  profil = baru;
  if (milikSaya().length > 0) muatHarga();
  jadwalkanRekor();
}

export function terimaKantong(daftarKantong, sudahTermuat) {
  if (sudahTermuat) kantong = daftarKantong;
  jadwalkanRekor();
}

export const kekayaan = () => hitungKekayaan(kantong || [], profil?.aset, hargaTerakhir().harga);
// ---------------- Sumber uang untuk tujuan tabungan, lihat tujuan.js ----------------
export const uangDari = (sumber) => sumber ? uangSumber(sumber, kantong || [], milikSaya()) : kekayaan().total;
// Yang bisa dipilih: semua kantong dan aset yang dimiliki, ditambah aset yang sudah terpilih walau sedang habis
export function daftarSumber(terpilih = []) {
  const kode = new Set([...milikSaya().map((a) => a.kode), ...terpilih.map(kodeAset).filter(Boolean)]);
  return [...(kantong || []).map((k) => ({ id: k.id, nama: k.nama, ikon: k.ikon })),
    ...[...kode].map((x) => ({ id: idAset(x), nama: DAFTAR_ASET[x].nama, ikon: DAFTAR_ASET[x].ikon }))];
}

export const unitDimiliki = (kode) => profil?.aset?.[kode]?.unit || 0;
// Kantong, aset, dan harganya sudah termuat, jadi totalnya bisa dipercaya
export const kekayaanSiap = () => kantong !== null && profil !== null && kekayaan().lengkap;
const milikSaya = () => kekayaan().aset;
saatHargaBerubah(() => { jadwalkanRekor(); kabari(); });
export const hargaSekarang = (kode) => hargaTerakhir().harga[kode];

// Tunggu kantong dan aset sama-sama terbaru, karena datangnya terpisah
function jadwalkanRekor() {
  clearTimeout(timerRekor);
  timerRekor = setTimeout(catatRekor, 1500);
}

// =========================================================
// 1. TULISAN
// =========================================================
export function kalimatHarga() {
  const { waktu } = hargaTerakhir();
  if (waktu === 0) return "Harga belum bisa diambil. Cek internetmu.";
  const kapan = new Date(waktu);
  const jam = kapan.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const hari = kunciTanggal(kapan) === kunciTanggal(new Date()) ? "" : formatTanggal(kunciTanggal(kapan)) + " ";
  return "Harga CoinGecko, " + hari + jam + ".";
}

export const unitLayar = (a) => (sedangDisensor() ? "•••" : formatUnit(a.unit)) + " " + a.satuan;

export function kalimatUntung(a) {
  if (a.modal === 0 || !a.untung) return "";
  const persen = Math.abs(a.untung / a.modal * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return (a.untung < 0 ? "Rugi " : "Untung ") + rupiahLayar(Math.abs(a.untung)) + " (" + persen + "%)";
}

// =========================================================
// 2. BELI & JUAL
// =========================================================
export { muatHarga };

// isian = { jual, kode, unit, jumlah, kantong: id atau "", tanggal }
export async function simpanAset({ jual, kode, unit, jumlah, kantong: idTempat, tanggal }, tutup) {
  const tempat = (kantong || []).find((k) => k.id === idTempat);
  const salah = periksaAset(jual, kode, unit, jumlah, tempat);
  if (salah !== "") {
    tampilkanToast(salah, true);
    return;
  }
  const t = susunCatatanAset(jual, kode, unit, jumlah, tempat, tanggal);
  if (!await simpan((batch) => tulisTransaksi(batch, uid, null, t, idKantong()))) return;
  tutup();
  tampilkanToast(DAFTAR_ASET[kode].nama + (jual ? " dijual ✅" : " ditambahkan ✅"));
}

const idKantong = () => (kantong || []).map((k) => k.id);

// Hasilnya pesan kesalahan, atau "" jika boleh disimpan. tempat = kantongnya, atau undefined.
function periksaAset(jual, kode, unit, jumlah, tempat) {
  const a = DAFTAR_ASET[kode];
  if (unit <= 0) return "Isi banyaknya dulu, misalnya 0,5";
  if (jual && unitDimiliki(kode) === 0) return "Kamu belum punya " + a.nama;
  if (jual && unit > unitDimiliki(kode)) return a.nama + " milikmu hanya " + unitLayar({ ...a, unit: unitDimiliki(kode) });
  if (jumlah <= 0) return jual ? "Isi hasil penjualannya dulu" : "Isi harga belinya dulu";
  if (!jual && tempat && jumlah > tempat.saldo) return "Saldo " + tempat.nama + " hanya " + rupiahLayar(tempat.saldo);
  return "";
}

function susunCatatanAset(jual, kode, unit, jumlah, tempat, tanggal) {
  const nama = DAFTAR_ASET[kode].nama;
  const t = { jumlah, unit, tanggal, catatan: (jual ? "Jual " : "Beli ") + nama };
  if (jual) t.modalAset = modalTerjual(profil.aset[kode], unit);
  if (tempat) {
    return { ...t, jenis: "pindah", kantong: jual ? idAset(kode) : tempat.id, keKantong: jual ? tempat.id : idAset(kode) };
  }
  // saldoAwal: bukan pemasukan atau belanja, jadi tidak masuk ringkasan bulan
  return { ...t, jenis: jual ? "keluar" : "masuk", kantong: idAset(kode), saldoAwal: true, catatan: jual ? t.catatan : "Punya " + nama };
}

// ---------------- Lewat obrolan asisten (kartunya digambar obrolan.js) ----------------
daftarkanAksi({ aset: asetLewatObrolan });

// idTempat = kantong yang dipilih pengguna lewat tombol, "" = tanpa kantong
async function asetLewatObrolan(a, idTempat) {
  const jual = a.jenis === "jual";
  const aset = DAFTAR_ASET[a.kode];
  const punya = unitDimiliki(a.kode);
  if (jual && punya === 0) return { gagal: true, judul: "Kamu belum punya " + aset.nama };

  let unit = a.semua ? punya : a.unit;
  let nilai = a.nilai;
  const dihitung = a.dihitung || unit === 0 || nilai === 0;   // salah satunya dihitung dari harga sekarang
  if (unit === 0 || nilai === 0) {
    await muatHarga();
    const harga = hargaTerakhir().harga[a.kode];
    if (!harga) return { gagal: true, judul: "Harga " + aset.nama + " belum bisa diambil", rincian: "Sebutkan banyaknya dan harganya sekaligus." };
    if (unit === 0) unit = Math.round(nilai / harga * 1e8);
    else nilai = nilaiUnit(unit, harga);
  }

  const teks = (jual ? "Jual " : a.sudahPunya ? "Punya " : "Beli ") + aset.nama + " " + formatRupiah(nilai);
  if (idTempat === undefined) idTempat = a.sudahPunya ? "" : cocokkanKantong(a.kantong, kantong || []) || undefined;
  if (idTempat === undefined && (kantong || []).length > 0) {
    // Angka yang sudah dihitung ikut dibawa, supaya tidak berubah selagi pengguna memilih
    const lanjut = (id) => () => asetLewatObrolan({ ...a, semua: false, unit, nilai, dihitung }, id);
    return {
      judul: teks + (jual ? ", uangnya masuk ke mana?" : ", dibayar dari mana?"),
      pilihan: [...kantong.map((k) => ({ teks: k.ikon + " " + k.nama, pilih: lanjut(k.id) })), { teks: "Tanpa kantong", pilih: lanjut("") }]
    };
  }

  const tempat = (kantong || []).find((k) => k.id === idTempat);
  const salah = periksaAset(jual, a.kode, unit, nilai, tempat);
  if (salah !== "") return { gagal: true, judul: "Belum dicatat: " + teks, rincian: salah };

  const t = susunCatatanAset(jual, a.kode, unit, nilai, tempat, a.tanggal);
  const ref = doc(koleksiUang(uid, "transaksi"));
  const paksa = async (isi) => { if (!await simpan(isi)) throw new Error("belum tersimpan"); };
  await paksa((batch) => tulisTransaksi(batch, uid, ref.id, t, idKantong()));

  const rincian = [formatUnit(unit) + " " + aset.satuan, tempat ? (jual ? "Masuk ke " : "Dari ") + tempat.nama : "Tanpa kantong", formatTanggal(a.tanggal)];
  if (dihitung) rincian.push("Dihitung dari harga sekarang" + (a.kode === "EMAS" ? " (emas dunia, harga toko bisa berbeda)" : ""));
  return {
    judul: "✅ " + teks,
    rincian: rincian.join(" · "),
    batalkan: async () => {
      if (!await adaDokumen(ref)) return;   // sudah dihapus dari Riwayat
      if (!jual && unitDimiliki(a.kode) < unit) throw new Error("sebagian sudah dijual");
      await paksa((batch) => buangTransaksi(batch, uid, ref.id, t, idKantong()));
    }
  };
}

// =========================================================
// 3. LEVEL & REKOR
// =========================================================
// Hasilnya null jika belum bisa dihitung. Nama level menunjukkan kisaran uangnya, jadi ikut disembunyikan saat nominal disensor.
export function levelSekarang() {
  const k = kekayaan();
  if (kantong === null || profil === null || !k.lengkap || sedangDisensor()) return null;
  return { ...hitungLevel(k.total), rekor: Math.max(profil.rekorUang || 0, k.total), capaian: profil.capaianLevel || {} };
}

// Simpan rekor baru, dan beri selamat jika mencapai level yang belum pernah
function catatRekor() {
  const k = kekayaan();
  if (uid === null || kantong === null || profil === null || !k.lengkap || k.total <= (profil.rekorUang || 0)) return;
  const pertama = profil.rekorUang === undefined;
  const lama = hitungLevel(profil.rekorUang || 0).level;
  const baru = hitungLevel(k.total);
  const isi = { rekorUang: k.total };
  if (!pertama && baru.level > lama) {
    isi.capaianLevel = {};
    for (let n = lama + 1; n <= baru.level; n++) isi.capaianLevel[n] = kunciTanggal(new Date());
    if (!sedangDisensor()) tampilkanToast("🎉 Naik ke level " + baru.level + ": " + baru.nama);
  }
  setDoc(doc(db, "users", uid), isi, { merge: true }).catch((err) => console.warn("Rekor belum tersimpan:", err));
}
