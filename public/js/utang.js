// =========================================================
// utang.js — utang piutang di panel Keuangan dan lewat asisten
// Tabel utang: { jenis: "piutang" (uangku dipinjam) | "utang" (aku yang pinjam), orang, jumlah, terbayar, catatan, tanggal, jatuhTempo }
// Jika kantongnya dipilih, uangnya juga dicatat di Riwayat sebagai transaksi dengan utang = id-nya. Transaksi itu
// bertanda saldoAwal: mengubah isi kantong, tetapi bukan belanja atau pemasukan.
// Tampilannya komponen/KartuUtang.jsx dan komponen/DialogUtang.jsx.
// =========================================================
import { cocokKata, formatTanggal, formatWaktuDekat, kunciTanggal, tanyaYakin } from "./bantu.js";
import { adaDokumen, doc, getDoc, increment, serverTimestamp } from "./basisdata.js";
import { buangTransaksi, gantiTransaksi, koleksiUang, tulisTransaksi } from "./dompet.js";
import { daftarkanAksi } from "./obrolan.js";
import { rupiahLayar } from "./sensor.js";
import { formatRupiah, ringkasUtang, sisaUtang, urutkanUtang } from "./uang.js";
import { tampilkanKonfirmasi, tampilkanToast } from "./umum.js";

let alat = null;   // dari keuangan.js: { uid, tulis, simpan, periksa, kantong() }
let utang = [];

export function siapkanUtang(isi) {
  alat = isi;
}
export function terimaUtang(daftar) {
  utang = urutkanUtang(daftar);
}
export const semuaUtang = () => utang;

const cariUtang = (id) => utang.find((u) => u.id === id);
const belumLunas = () => utang.filter((u) => sisaUtang(u) > 0);
const refUtang = (id) => doc(koleksiUang(alat.uid, "utang"), id);
const refCatatan = (id) => doc(koleksiUang(alat.uid, "transaksi"), id);
const idAwal = (id) => "utang-" + id;   // transaksi saat uangnya dipinjamkan atau diterima
const idKantong = () => alat.kantong().map((k) => k.id);
const hariIni = () => kunciTanggal(new Date());

// ---------------- Catatan uangnya di Riwayat ----------------
const jenisAwal = (u) => (u.jenis === "piutang" ? "keluar" : "masuk");
const catatanAwal = (u) => (u.jenis === "piutang" ? "Dipinjam " : "Pinjam dari ") + u.orang;
const isiCatatan = (u, jenis, jumlah, kantong, tanggal, catatan) => ({ jenis, jumlah, kantong, tanggal, catatan, saldoAwal: true, utang: u.id });
const isiAwal = (u, kantong) => isiCatatan(u, jenisAwal(u), u.jumlah, kantong, u.tanggal, catatanAwal(u));
const isiBayar = (u, jumlah, kantong) => u.jenis === "piutang"
  ? isiCatatan(u, "masuk", jumlah, kantong, hariIni(), u.orang + " bayar utang")
  : isiCatatan(u, "keluar", jumlah, kantong, hariIni(), "Bayar utang ke " + u.orang);

// Catatan pembayaran dihapus dari Riwayat (arah -1) atau dikembalikan (arah 1): sisa utangnya ikut menyesuaikan
export function sesuaikanUtang(batch, t, arah) {
  const u = t.utang && cariUtang(t.utang);
  if (!u || t.jenis === jenisAwal(u)) return;
  batch.update(refUtang(u.id), { terbayar: increment(arah > 0 ? t.jumlah : -Math.min(t.jumlah, u.terbayar)) });
}

// ---------------- Mengubah data. Hasilnya { salah } atau { u, batalkan } ----------------
// kantong = id kantongnya, atau "" jika tidak dicatat di kantong
async function tambah(isi, kantong) {
  const ref = doc(koleksiUang(alat.uid, "utang"));
  const data = { ...isi, terbayar: 0, tanggal: hariIni() };
  const u = { ...data, id: ref.id };
  const t = kantong === "" ? null : isiAwal(u, kantong);
  const salah = t && alat.periksa(t);
  if (salah) return { salah };
  await alat.tulis((batch) => {
    batch.set(ref, { ...data, createdAt: serverTimestamp() });
    if (t) tulisTransaksi(batch, alat.uid, idAwal(u.id), t, idKantong());
  });
  return {
    u,
    batalkan: async () => {
      if (cariUtang(u.id)?.terbayar > 0) throw new Error("sudah ada yang dibayar");
      const adaCatatan = t && await adaDokumen(refCatatan(idAwal(u.id)));
      await alat.tulis((batch) => {
        batch.delete(ref);
        if (adaCatatan) buangTransaksi(batch, alat.uid, idAwal(u.id), t, idKantong());
      });
    }
  };
}

async function bayar(u, jumlah, kantong) {
  if (jumlah <= 0) return { salah: "Isi jumlah uangnya dulu" };
  if (jumlah > sisaUtang(u)) return { salah: "Sisanya hanya " + rupiahLayar(sisaUtang(u)) };
  const t = kantong === "" ? null : isiBayar(u, jumlah, kantong);
  const salah = t && alat.periksa(t);
  if (salah) return { salah };
  const catatan = doc(koleksiUang(alat.uid, "transaksi"));
  await alat.tulis((batch) => {
    batch.update(refUtang(u.id), { terbayar: increment(jumlah) });
    if (t) tulisTransaksi(batch, alat.uid, catatan.id, t, idKantong());
  });
  return {
    u: { ...u, terbayar: u.terbayar + jumlah },
    batalkan: async () => {
      if (t && !await adaDokumen(catatan)) return;   // sudah dihapus dari Riwayat, sisanya sudah menyesuaikan
      const ada = cariUtang(u.id);
      await alat.tulis((batch) => {
        if (ada) batch.update(refUtang(u.id), { terbayar: increment(-Math.min(jumlah, ada.terbayar)) });
        if (t) buangTransaksi(batch, alat.uid, catatan.id, t, idKantong());
      });
    }
  };
}

// ubahan = kolom yang berganti. Catatan awalnya di Riwayat ikut disesuaikan.
async function ubah(u, ubahan) {
  const baru = { ...u, ...ubahan };
  if (baru.terbayar > baru.jumlah) return { salah: "Yang sudah dibayar melebihi jumlahnya" };
  const awal = await getDoc(refCatatan(idAwal(u.id)));
  const lama = awal.exists() ? awal.data() : null;
  const t = lama && { ...isiAwal(baru, lama.kantong), tanggal: lama.tanggal };
  const salah = t && idKantong().includes(lama.kantong) && alat.periksa(t, lama);
  if (salah) return { salah };
  await alat.tulis((batch) => {
    batch.update(refUtang(u.id), ubahan);
    if (t) gantiTransaksi(batch, alat.uid, idAwal(u.id), lama, t, idKantong());
  });
  const semula = Object.fromEntries(Object.keys(ubahan).map((k) => [k, u[k] ?? null]));
  return { u: baru, batalkan: async () => {
    const kini = cariUtang(u.id);
    const hasil = kini && await ubah(kini, semula);
    if (hasil?.salah) throw new Error(hasil.salah);
  } };
}

// Catatan uangnya di Riwayat tetap ada
async function hapus(u) {
  await alat.tulis((batch) => batch.delete(refUtang(u.id)));
  const { id, dibuat, ...isi } = u;
  return { batalkan: () => alat.tulis((batch) => batch.set(refUtang(id), isi)) };
}

// ---------------- Tulisan ----------------
export const keteranganUtang = (u) => (u.jenis === "piutang" ? "Pinjam uangmu" : "Kamu pinjam");
export const lewatTempo = (u) => Boolean(u.jatuhTempo) && sisaUtang(u) > 0 && u.jatuhTempo < hariIni();
export const tulisanTempo = (u) => (!u.jatuhTempo ? "" : (lewatTempo(u) ? "Lewat jatuh tempo, " : "Jatuh tempo ")
  + formatWaktuDekat({ deadline: u.jatuhTempo }, new Date()).replace(/^(Kemarin|Hari ini|Besok)/, (teks) => teks.toLowerCase()));

export function kalimatUtang() {
  const { kembali, bayar: harus } = ringkasUtang(utang);
  return [kembali > 0 && "Uangmu di orang lain " + rupiahLayar(kembali), harus > 0 && "Harus kamu bayar " + rupiahLayar(harus)].filter(Boolean).join(". ") + ".";
}

// Untuk asisten, hanya jika pengguna mengizinkan datanya dilihat
export const dataUtang = () => belumLunas().slice(0, 15).map((u) => (u.jenis === "piutang" ? u.orang + " pinjam uang pengguna" : "pengguna pinjam dari " + u.orang)
  + " sisa " + formatRupiah(sisaUtang(u)) + (u.jatuhTempo ? " jatuh tempo " + u.jatuhTempo : "")).join("; ");

// ---------------- Dari form ----------------
async function jalankan(kerja, tutup, pesan) {
  try {
    const hasil = await kerja();
    if (hasil.salah) return tampilkanToast(hasil.salah, true);
    tutup();
    tampilkanToast(pesan(hasil), false, async () => {
      try {
        await hasil.batalkan();
      } catch (err) {
        tampilkanToast("Gagal membatalkan: " + err.message, true);
      }
    });
  } catch (err) {
    tampilkanToast("Gagal menyimpan: " + err.message, true);
  }
}

// lama = utang yang diedit, atau null untuk yang baru
export async function simpanUtang(isi, kantong, lama, tutup) {
  if (isi.orang === "") return tampilkanToast("Isi nama orangnya dulu", true);
  if (isi.jumlah <= 0) return tampilkanToast("Isi jumlah uangnya dulu", true);
  if (lama === null) return jalankan(() => tambah(isi, kantong), tutup, () => "Dicatat ✅");
  return jalankan(() => ubah(cariUtang(lama.id) || lama, isi), tutup, () => "Diperbarui ✏️");
}

export const bayarUtang = (u, jumlah, kantong, tutup) =>
  jalankan(() => bayar(cariUtang(u.id) || u, jumlah, kantong), tutup, (hasil) => (sisaUtang(hasil.u) === 0 ? "Lunas 🎉" : "Dicatat ✅ Sisa " + rupiahLayar(sisaUtang(hasil.u))));

export function tanyaHapusUtang(u) {
  tampilkanKonfirmasi("Hapus catatan " + u.orang + "?", "Hanya catatan utangnya yang dihapus. Catatan uangnya di Riwayat dan isi kantong tidak berubah.",
    () => jalankan(() => hapus(u), () => {}, () => "Catatan utang dihapus"));
}

// ---------------- Lewat obrolan asisten ----------------
daftarkanAksi({ utang: utangLewatObrolan, bayarUtang: bayarLewatObrolan, ubahUtang: ubahLewatObrolan, hapusUtang: hapusLewatObrolan });

const gagal = (rincian) => ({ gagal: true, judul: "Belum dicatat", rincian });
const barisUtang = (u) => u.orang + " " + formatRupiah(sisaUtang(u));

// Kantong yang disebut, atau pertanyaan kantong mana. lanjut(id) dengan "" = tidak dicatat di kantong
function denganKantong(nama, tanya, lanjut) {
  const daftar = alat.kantong();
  if (daftar.length === 0) return lanjut("");
  const cocok = nama && daftar.find((k) => k.nama.toLowerCase() === nama.toLowerCase());
  if (cocok) return lanjut(cocok.id);
  return { judul: tanya, pilihan: [...daftar.map((k) => ({ teks: k.ikon + " " + k.nama, pilih: async () => lanjut(k.id) })),
    { teks: "Tidak dicatat di kantong", pilih: async () => lanjut("") }] };
}

const denganUtang = (orang, jenis, lunasJuga, kerja) => {
  const cocok = (lunasJuga ? utang : belumLunas()).filter((u) => cocokKata(orang, u.orang) && (!jenis || u.jenis === jenis));
  if (cocok.length === 0) return { gagal: true, judul: "Tidak ada utang atas nama " + orang, rincian: "Coba sebut namanya seperti di kartu Utang piutang." };
  if (cocok.length === 1) return kerja(cocok[0]);
  return { judul: "Yang mana?", pilihan: cocok.slice(0, 6).map((u) => ({ teks: keteranganUtang(u) + " · " + barisUtang(u) + (u.catatan ? " (" + u.catatan + ")" : ""), pilih: async () => kerja(u) })) };
};

async function utangLewatObrolan({ jenis, orang, jumlah, kantong, jatuhTempo, catatan }) {
  const kalimat = (jenis === "piutang" ? orang + " pinjam " : "Pinjam dari " + orang + " ") + formatRupiah(jumlah);
  return denganKantong(kantong, kalimat + (jenis === "piutang" ? ", dari kantong mana?" : ", masuk ke kantong mana?"), async (id) => {
    const hasil = await tambah({ jenis, orang, jumlah, catatan, jatuhTempo }, id);
    if (hasil.salah) return gagal(hasil.salah);
    return { judul: "✅ " + kalimat, rincian: tempat(id) + (jatuhTempo ? " · Jatuh tempo " + formatTanggal(jatuhTempo) : ""), batalkan: hasil.batalkan };
  });
}

const tempat = (id) => (id === "" ? "Tidak dicatat di kantong" : "Kantong " + alat.kantong().find((k) => k.id === id).nama);

async function bayarLewatObrolan({ orang, jenis, jumlah, kantong }) {
  return denganUtang(orang, jenis, false, (u) => {
    const dibayar = jumlah || sisaUtang(u);   // tidak disebut = lunas
    if (dibayar > sisaUtang(u)) return gagal("Sisa utangnya hanya " + formatRupiah(sisaUtang(u)) + ".");
    const kalimat = u.jenis === "piutang" ? u.orang + " bayar " + formatRupiah(dibayar) : "Bayar " + formatRupiah(dibayar) + " ke " + u.orang;
    return denganKantong(kantong, kalimat + (u.jenis === "piutang" ? ", masuk ke kantong mana?" : ", dari kantong mana?"), async (id) => {
      const hasil = await bayar(cariUtang(u.id) || u, dibayar, id);
      if (hasil.salah) return gagal(hasil.salah);
      const sisa = sisaUtang(hasil.u);
      return { judul: "✅ " + kalimat, rincian: (sisa === 0 ? "Lunas 🎉" : "Sisa " + formatRupiah(sisa)) + " · " + tempat(id), batalkan: hasil.batalkan };
    });
  });
}

async function ubahLewatObrolan({ orang, jenis, ubah: ubahan }) {
  return denganUtang(orang, jenis, false, async (u) => {
    const hasil = await ubah(u, ubahan);
    if (hasil.salah) return gagal(hasil.salah);
    return { judul: "✏️ " + hasil.u.orang + " " + formatRupiah(hasil.u.jumlah),
      rincian: [keteranganUtang(hasil.u), hasil.u.terbayar > 0 && "Sisa " + formatRupiah(sisaUtang(hasil.u)), hasil.u.jatuhTempo && "Jatuh tempo " + formatTanggal(hasil.u.jatuhTempo)].filter(Boolean).join(" · "),
      batalkan: hasil.batalkan };
  });
}

async function hapusLewatObrolan({ orang, jenis }) {
  return denganUtang(orang, jenis, true, (u) => tanyaYakin("Hapus catatan utang " + u.orang + "?", "Isi kantong dan Riwayat tidak berubah. Jika sudah dibayar, bilang saja \"" + u.orang + " sudah bayar\".",
    [{ teks: keteranganUtang(u), rincian: formatRupiah(u.jumlah) }], "Ya, hapus", async () => {
      const { batalkan } = await hapus(u);
      return { judul: "🗑️ Catatan utang " + u.orang + " dihapus", batalkan };
    }));
}

export function lihatUtang() {
  const daftar = belumLunas();
  if (daftar.length === 0) return { judul: "Tidak ada utang yang belum lunas" };
  const { kembali, bayar: harus } = ringkasUtang(utang);
  return {
    judul: [kembali > 0 && "Uangmu di orang lain " + formatRupiah(kembali), harus > 0 && "Harus kamu bayar " + formatRupiah(harus)].filter(Boolean).join(", "),
    daftar: daftar.slice(0, 10).map((u) => ({ teks: u.orang, rincian: keteranganUtang(u) + " " + formatRupiah(sisaUtang(u)) + (u.jatuhTempo ? " · " + tulisanTempo(u) : "") }))
  };
}
