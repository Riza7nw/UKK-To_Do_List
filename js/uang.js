// =========================================================
// uang.js — hitungan keuangan (tanpa halaman & database, supaya mudah diuji)
// Transaksi: { jenis: "masuk" | "keluar" | "pindah", jumlah, kantong, keKantong, tanggal, catatan }
// Semua jumlah dalam rupiah bulat.
// =========================================================

import { bandingkanWaktu } from "./bantu.js";

// 150000 → "Rp150.000"
export function formatRupiah(jumlah) {
  const angka = Math.abs(jumlah).toLocaleString("id-ID");
  return (jumlah < 0 ? "-Rp" : "Rp") + angka;
}

// "Rp150.000" → 150000 (selain angka dibuang)
export function bacaRupiah(teks) {
  return Number(String(teks).replace(/\D/g, "").slice(0, 13));
}

// Perubahan saldo tiap kantong akibat satu transaksi, contoh: { a: -5000, b: 5000 }
export function pengaruh(t) {
  if (t.jenis === "masuk") return { [t.kantong]: t.jumlah };
  if (t.jenis === "keluar") return { [t.kantong]: -t.jumlah };
  return { [t.kantong]: -t.jumlah, [t.keKantong]: t.jumlah };
}

// Uang masuk & keluar dalam satu bulan ("2026-12").
// Pindah kantong dan saldo awal tidak dihitung, karena bukan pemasukan / pengeluaran.
export function ringkasBulan(transaksi, bulan) {
  const hasil = { masuk: 0, keluar: 0 };
  transaksi.forEach((t) => {
    if (t.jenis !== "pindah" && !t.saldoAwal && t.tanggal.startsWith(bulan)) hasil[t.jenis] += t.jumlah;
  });
  return hasil;
}

// Mulai berapa persen pengguna ingin diperingatkan (users/{uid}.batasPersen). Belum diatur = 80.
export function bacaPersen(nilai) {
  const persen = Number(nilai);
  return Number.isInteger(persen) && persen >= 1 && persen <= 99 ? persen : 80;
}

// Keadaan batas belanja mingguan. tingkat: "aman", "hampir" (mulai mulaiPersen), atau "lewat".
export function periksaBatas(terpakai, batas, mulaiPersen) {
  const sisa = batas - terpakai;
  return {
    sisa: sisa,
    persen: Math.min(Math.floor(terpakai / batas * 100), 100),
    tingkat: sisa < 0 ? "lewat" : terpakai * 100 >= batas * mulaiPersen ? "hampir" : "aman"
  };
}

// Tugas aktif yang membutuhkan modal
export function butuhModal(t) {
  return t.modal > 0 && Boolean(t.modalKantong) && !t.selesai && !t.dihapus;
}

// Kekurangan modal tiap tugas, contoh: { "0003": 50000 }.
// Tugas dengan deadline lebih dekat memakai saldo lebih dulu.
export function hitungKekurangan(tugas, kantong) {
  const sisa = {};
  kantong.forEach((k) => { sisa[k.id] = k.saldo; });

  const kurang = {};
  tugas.filter((t) => butuhModal(t) && t.modalKantong in sisa)
    .sort(bandingkanWaktu)
    .forEach((t) => {
      const tersedia = Math.max(sisa[t.modalKantong], 0);
      if (tersedia < t.modal) kurang[t.id] = t.modal - tersedia;
      sisa[t.modalKantong] -= t.modal;
    });
  return kurang;
}

// Periksa isi file pindahan dan hitung saldonya. Isi yang tidak dikenal dibuang.
// Melempar Error jika filenya bukan file pindahan yang benar.
export function bacaFilePindahan(teks) {
  let data;
  try {
    data = JSON.parse(teks);
  } catch {
    throw new Error("File ini tidak bisa dibaca");
  }
  if (!data || data.format !== "tugasku-keuangan-1" || !Array.isArray(data.kantong) || !Array.isArray(data.transaksi)) {
    throw new Error("Ini bukan file pindahan TugasKu");
  }

  const idAman = (id) => typeof id === "string" && /^[\w-]{1,60}$/.test(id);
  const saldo = {};
  data.kantong.forEach((k) => {
    if (!idAman(k.id) || typeof k.nama !== "string" || k.nama === "") throw new Error("Data kantong tidak lengkap");
    saldo[k.id] = 0;
  });

  const transaksi = data.transaksi.map((t, nomor) => {
    const benar = idAman(t.id) && ["masuk", "keluar", "pindah"].includes(t.jenis)
      && Number.isSafeInteger(t.jumlah) && t.jumlah > 0 && /^\d{4}-\d{2}-\d{2}$/.test(t.tanggal)
      && t.kantong in saldo && (t.jenis !== "pindah" || t.keKantong in saldo);
    if (!benar) throw new Error("Catatan nomor " + (nomor + 1) + " tidak lengkap");

    for (const [id, jumlah] of Object.entries(pengaruh(t))) saldo[id] += jumlah;
    return { id: t.id, jenis: t.jenis, jumlah: t.jumlah, kantong: t.kantong, tugas: null, tanggal: t.tanggal,
             keKantong: t.jenis === "pindah" ? t.keKantong : null, catatan: String(t.catatan || "").slice(0, 100) };
  });
  const kantong = data.kantong.map((k) => ({
    id: k.id, nama: k.nama.slice(0, 40), ikon: String(k.ikon || "💰").slice(0, 8), target: k.target || null, saldo: saldo[k.id]
  }));
  return { kantong, transaksi };
}
