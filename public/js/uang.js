// =========================================================
// uang.js — hitungan keuangan (tanpa halaman & database, supaya mudah diuji)
// Transaksi: { jenis: "masuk" | "keluar" | "pindah", jumlah, kantong, keKantong, tanggal, catatan }
// Semua jumlah dalam rupiah bulat.
// =========================================================

import { bandingkanWaktu, cocokKata } from "./bantu.js";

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

// Keadaan batas belanja. tingkat: "aman", "hampir" (mulai mulaiPersen), atau "lewat".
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

// Uang di kantong yang tersisa setelah disisihkan untuk semua tugas yang butuh modal: { sisihan, bebas, jumlahTugas }
export function uangBebas(tugas, totalKantong) {
  const perlu = tugas.filter(butuhModal);
  const sisihan = perlu.reduce((jumlah, t) => jumlah + t.modal, 0);
  return { sisihan, bebas: totalKantong - sisihan, jumlahTugas: perlu.length };
}

// ---------------- Utang piutang ----------------
export const sisaUtang = (u) => Math.max(0, u.jumlah - Math.max(0, u.terbayar || 0));

// { kembali: uangku yang masih di orang lain, bayar: yang masih harus kubayar }
export function ringkasUtang(daftar) {
  const total = (jenis) => daftar.filter((u) => u.jenis === jenis).reduce((jumlah, u) => jumlah + sisaUtang(u), 0);
  return { kembali: total("piutang"), bayar: total("utang") };
}

// Jatuh tempo terdekat dulu, yang tanpa tanggal di bawah, lalu yang terbaru dicatat
export const urutkanUtang = (daftar) => [...daftar].sort((a, b) => (a.jatuhTempo || "9999").localeCompare(b.jatuhTempo || "9999") || b.dibuat - a.dibuat);

// ---------------- Kategori belanja, ditebak dari catatannya ----------------
// Yang pertama cocok dipakai, jadi yang kata-katanya paling khusus ditulis lebih dulu.
const denganPola = (daftar) => daftar.map(([ikon, nama, kata]) => ({ ikon, nama, pola: new RegExp("(?<![\\p{L}\\p{N}])(" + kata + ")(nya)?(?![\\p{L}\\p{N}])", "iu") }));
const KATEGORI = denganPola([
  ["📱", "Pulsa dan tagihan", "pulsa|kuota|paket data|internet|wi-?fi|listrik|token|pdam|air galon|galon|tagihan|kos|kost|kontrakan|sewa|cicilan|angsuran|pajak|bpjs|asuransi|gas elpiji|elpiji|langganan"],
  ["🎮", "Hiburan", "game|games|gim|diamond|mobile legends|mlbb|ff|free fire|roblox|steam|nonton|bioskop|film|netflix|spotify|youtube|konser|karaoke|liburan|wisata|jalan-jalan|main|nongkrong|billiard|futsal"],
  ["📚", "Sekolah", "sekolah|kuliah|kampus|spp|ukt|les|kursus|buku|pulpen|pensil|penghapus|penggaris|alat tulis|atk|fotokopi|fotocopy|print|ngeprint|jilid|seragam|tugas|praktikum|pkl|ujian|kas kelas|uang kas|study tour"],
  ["🛵", "Transport", "bensin|pertalite|pertamax|solar|parkir|ojek|ojol|gojek|grab|goride|gocar|angkot|bus|bis|kereta|krl|mrt|lrt|busway|transjakarta|tiket|tol|taksi|travel|transport|transportasi|ongkos|servis|service|bengkel|oli|ban|tambal"],
  ["💊", "Kesehatan", "obat|dokter|klinik|puskesmas|rumah sakit|apotek|apotik|vitamin|masker|periksa|gigi|berobat"],
  ["🎁", "Berbagi", "sedekah|infak|infaq|zakat|donasi|sumbangan|kado|hadiah|patungan|traktir|nraktir|kondangan|ortu|orang tua|ibu|ayah|adik|kakak"],
  ["🍜", "Makan dan minum", "makan|makanan|minum|minuman|jajan|sarapan|nasi|mie|mi|bakso|soto|sate|ayam|geprek|seblak|cilok|cireng|batagor|siomay|martabak|gorengan|roti|kue|donat|snack|camilan|cemilan|es|kopi|ngopi|teh|susu|jus|boba|air|buah|warteg|kantin|cafe|kafe|resto|restoran|gofood|grabfood|shopeefood|mcd|kfc|pizza|burger|indomie|warung|sayur|beras|telur|telor"],
  ["🛍️", "Belanja", "belanja|baju|kaos|celana|jaket|sepatu|sandal|tas|topi|jilbab|kerudung|skincare|sabun|sampo|shampoo|parfum|makeup|potong rambut|cukur|pangkas|laundry|shopee|tokopedia|lazada|tiktok shop|indomaret|alfamart|supermarket|pasar|hp|handphone|laptop|charger|casing|kabel|headset|earphone"]
]);
const KATEGORI_MASUK = denganPola([
  ["💼", "Gaji dan usaha", "gaji|gajian|upah|honor|bonus|thr|lembur|jualan|jual|penjualan|laku|untung|laba|orderan|proyek|freelance|komisi"],
  ["👛", "Uang saku", "uang saku|saku|uang jajan|jajan|dikasih|kiriman|beasiswa|hadiah|kado|angpau|ortu|orang tua|ibu|ayah|mama|papa|bapak|nenek|kakek|kakak|om|tante"]
]);
const LAINNYA = { ikon: "📦", nama: "Lainnya" };

export function kategoriBelanja(catatan) {
  const { ikon, nama } = KATEGORI.find((k) => k.pola.test(catatan || "")) || LAINNYA;
  return { ikon, nama };
}

// Kategori yang bisa dipilih: buatan pengguna dulu, lalu bawaan. sendiri = [{ id, ikon, nama }]
export const pilihanKategori = (jenis, sendiri = []) => [...sendiri, ...(jenis === "masuk" ? KATEGORI_MASUK : KATEGORI), LAINNYA]
  .map(({ id, ikon, nama }) => ({ id: id || nama, ikon, nama }));

// Yang dipilih pengguna. Belum dipilih atau sudah dihapus = ditebak dari catatannya, kategori buatan sendiri lebih dulu.
export function kategoriTransaksi({ jenis, catatan, kategori }, sendiri = []) {
  const pilihan = pilihanKategori(jenis, sendiri);
  const tebakan = sendiri.find((k) => cocokKata(k.nama, catatan || ""))
    || (jenis === "masuk" ? KATEGORI_MASUK : KATEGORI).find((k) => k.pola.test(catatan || "")) || LAINNYA;
  return (kategori && pilihan.find((k) => k.id === kategori)) || pilihan.find((k) => k.id === (tebakan.id || tebakan.nama));
}

// Uang keluar pada mulai <= tanggal <= sampai, per kategori dari yang terbesar: [{ ikon, nama, jumlah, catatan }]
// catatan = sampai 3 catatan berbeda yang paling besar, supaya jelas isinya apa
export function belanjaPerKategori(transaksi, mulai, sampai, sendiri = []) {
  const hasil = new Map();
  transaksi.filter((t) => t.jenis === "keluar" && !t.saldoAwal && t.tanggal >= mulai && t.tanggal <= sampai)
    .sort((a, b) => b.jumlah - a.jumlah)
    .forEach((t) => {
      const { ikon, nama } = kategoriTransaksi(t, sendiri);
      const isi = hasil.get(nama) || { ikon, nama, jumlah: 0, catatan: [] };
      isi.jumlah += t.jumlah;
      if (t.catatan && isi.catatan.length < 3 && !isi.catatan.includes(t.catatan)) isi.catatan.push(t.catatan);
      hasil.set(nama, isi);
    });
  return [...hasil.values()].sort((a, b) => b.jumlah - a.jumlah);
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
