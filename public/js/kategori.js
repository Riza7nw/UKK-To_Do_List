// =========================================================
// kategori.js — kategori uang buatan pengguna, di form Catat Uang dan lewat asisten
// Tabel kategori: { nama, ikon }. transaksi.kategori berisi id-nya, atau nama kategori bawaan (daftarnya di uang.js).
// Kosong = ditebak dari catatannya, jadi setiap uang masuk dan keluar selalu punya kategori.
// Tampilannya komponen/PilihanKategori.jsx dan komponen/DialogKategori.jsx.
// =========================================================
import { cocokKata, kunciTanggal } from "./bantu.js";
import { doc, serverTimestamp } from "./basisdata.js";
import { koleksiUang } from "./dompet.js";
import { daftarkanAksi } from "./obrolan.js";
import { belanjaPerKategori, formatRupiah, kategoriTransaksi, pilihanKategori } from "./uang.js";
import { jalankan } from "./umum.js";

let alat = null;   // dari keuangan.js: { uid, tulis, transaksi() }
let kategori = [];

export function siapkanKategori(isi) {
  alat = isi;
}
export function terimaKategori(daftar) {
  kategori = daftar.sort((a, b) => a.nama.localeCompare(b.nama));
}
export const kategoriSendiri = () => kategori;
export const kategoriUntuk = (jenis) => pilihanKategori(jenis, kategori);
export const kategoriCatatan = (t) => kategoriTransaksi(t, kategori);
// Pindah kantong, aset, saldo awal, dan utang bukan belanja atau pemasukan
export const punyaKategori = (t) => t.jenis !== "pindah" && !t.saldoAwal;

const refKategori = (id) => doc(koleksiUang(alat.uid, "kategori"), id);
const samaNama = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Hasilnya pesan kesalahan, atau "" jika namanya boleh dipakai
function periksaNama(nama, id = null) {
  if (nama === "") return "Isi nama kategorinya dulu";
  const ada = [...kategoriUntuk("keluar"), ...kategoriUntuk("masuk")].some((k) => k.id !== id && samaNama(k.nama, nama));
  return ada ? "Kategori \"" + nama + "\" sudah ada" : "";
}

// ---------------- Kategori baru yang dibuat bersama catatannya ----------------
// Hasilnya { salah } atau { id, tulis(batch) }
export function siapkanBaru(isi) {
  const salah = periksaNama(isi.nama);
  if (salah !== "") return { salah };
  const ref = doc(koleksiUang(alat.uid, "kategori"));
  return { id: ref.id, ref, tulis: (batch) => batch.set(ref, { ...isi, createdAt: serverTimestamp() }) };
}

// Kategori yang disebut ke asisten. Belum ada = dibuat bersama catatannya. Hasilnya { id, tulis(batch), nama, batal(batch, idCatatan) }
export function kategoriDisebut(nama, jenis) {
  const ada = cariKategori(nama, kategoriUntuk(jenis));
  if (ada) return { id: ada.id, nama: ada.ikon + " " + ada.nama, tulis() {}, batal() {} };
  const baru = siapkanBaru({ nama, ikon: IKON_AWAL });
  if (baru.salah) return { id: null, nama: "", tulis() {}, batal() {} };   // misalnya "Transport" untuk uang masuk
  return { ...baru, nama: IKON_AWAL + " " + nama, batal: (batch, idCatatan) => {
    const dipakai = alat.transaksi().some((t) => t.id !== idCatatan && t.kategori === baru.id);
    if (!dipakai && kategori.some((k) => k.id === baru.id)) batch.delete(baru.ref);
  } };
}
const IKON_AWAL = "🏷️";
const cariKategori = (nama, daftar) => daftar.find((k) => samaNama(k.nama, nama)) || daftar.find((k) => cocokKata(nama, k.nama));

// ---------------- Mengubah data. Hasilnya { salah } atau { batalkan } ----------------
async function buat(isi) {
  const baru = siapkanBaru(isi);
  if (baru.salah) return baru;
  await alat.tulis(baru.tulis);
  return { batalkan: () => alat.tulis((batch) => batch.delete(baru.ref)) };
}

async function ubah(k, ubahan) {
  const salah = ubahan.nama === undefined ? "" : periksaNama(ubahan.nama, k.id);
  if (salah !== "") return { salah };
  await alat.tulis((batch) => batch.update(refKategori(k.id), ubahan));
  const semula = Object.fromEntries(Object.keys(ubahan).map((kolom) => [kolom, k[kolom]]));
  return { batalkan: () => alat.tulis((batch) => batch.update(refKategori(k.id), semula)) };
}

// Catatannya tetap menyimpan id-nya, jadi semuanya kembali seperti semula saat dibatalkan
async function hapus(k) {
  await alat.tulis((batch) => batch.delete(refKategori(k.id)));
  const { id, dibuat, ...isi } = k;
  return { batalkan: () => alat.tulis((batch) => batch.set(refKategori(id), isi)) };
}

// ---------------- Dari form ----------------
export const simpanKategori = (isi, lama, tutup) => lama === null
  ? jalankan(() => buat(isi), tutup, () => "Kategori dibuat ✅")
  : jalankan(() => ubah(lama, isi), tutup, () => "Kategori diperbarui ✏️");
export const hapusKategori = (k) => jalankan(() => hapus(k), () => {}, () => "Kategori " + k.nama + " dihapus");

// ---------------- Lewat obrolan asisten ----------------
daftarkanAksi({ buatKategori: buatLewatObrolan, ubahKategori: ubahLewatObrolan, hapusKategori: hapusLewatObrolan });

async function buatLewatObrolan({ nama, ikon }) {
  const hasil = await buat({ nama, ikon: ikon || IKON_AWAL });
  if (hasil.salah) return { gagal: true, judul: hasil.salah };
  return { judul: "✅ Kategori " + (ikon || IKON_AWAL) + " " + nama, rincian: "Catatan yang menyebut \"" + nama + "\" otomatis masuk ke sini.", batalkan: hasil.batalkan };
}

function denganKategori(nama, kerja) {
  const k = cariKategori(nama, kategori);
  if (k) return kerja(k);
  if (cariKategori(nama, [...kategoriUntuk("keluar"), ...kategoriUntuk("masuk")])) {
    return { gagal: true, judul: "Kategori bawaan tidak bisa diubah atau dihapus", rincian: "Buat kategori sendiri, lalu pakai yang itu." };
  }
  return { gagal: true, judul: "Kategori \"" + nama + "\" tidak ditemukan" };
}

async function ubahLewatObrolan({ nama, ubah: ubahan }) {
  return denganKategori(nama, async (k) => {
    const hasil = await ubah(k, ubahan);
    if (hasil.salah) return { gagal: true, judul: hasil.salah };
    const jadi = { ...k, ...ubahan };
    return { judul: "✏️ Kategori " + jadi.ikon + " " + jadi.nama, rincian: "Sebelumnya " + k.ikon + " " + k.nama, batalkan: hasil.batalkan };
  });
}

async function hapusLewatObrolan({ nama }) {
  return denganKategori(nama, async (k) => {
    const { batalkan } = await hapus(k);
    return { judul: "🗑️ Kategori " + k.nama + " dihapus", rincian: "Catatannya tetap ada, kategorinya kembali otomatis.", batalkan };
  });
}

// Uang keluar bulan ini per kategori
const belanjaBulanIni = () => {
  const hari = kunciTanggal(new Date());
  return belanjaPerKategori(alat.transaksi(), hari.slice(0, 7) + "-01", hari, kategori);
};
export function lihatKategori() {
  const daftar = belanjaBulanIni();
  if (daftar.length === 0) return { judul: "Bulan ini belum ada uang keluar" };
  return { judul: "Uang keluar bulan ini per kategori", daftar: daftar.map((k) => ({ teks: k.ikon + " " + k.nama, rincian: formatRupiah(k.jumlah) })) };
}
// Untuk asisten, hanya jika pengguna mengizinkan datanya dilihat
export const dataKategori = () => [
  belanjaBulanIni().map((k) => k.nama + " " + formatRupiah(k.jumlah)).join("; "),
  kategori.map((k) => k.nama).join(", ")
];
