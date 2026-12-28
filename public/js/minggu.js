// =========================================================
// minggu.js — hitungan statistik per periode dan batas belanja (tanpa halaman & database, supaya mudah diuji)
// Minggu dimulai hari Senin.
// =========================================================
import { kunciTanggal, sudahLewat } from "./bantu.js";

// Date → tanggal Senin di minggu itu, contoh: "2026-12-21". geser = -1 berarti minggu sebelumnya.
export function awalMinggu(tanggal, geser = 0) {
  const sejakSenin = (tanggal.getDay() + 6) % 7;   // Senin 0 … Minggu 6
  return kunciTanggal(new Date(tanggal.getFullYear(), tanggal.getMonth(), tanggal.getDate() - sejakSenin + geser * 7));
}

// Pilihan periode batas belanja (users/{uid}.batasPeriode)
export const PERIODE = {
  harian:   { per: "hari", ini: "hari ini" },
  mingguan: { per: "minggu", ini: "minggu ini" },
  bulanan:  { per: "bulan", ini: "bulan ini" },
  tahunan:  { per: "tahun", ini: "tahun ini" }
};

// Belum pernah memilih = mingguan
export const bacaPeriode = (nilai) => Object.hasOwn(PERIODE, nilai) ? nilai : "mingguan";

// Hari, minggu, bulan, atau tahun yang memuat tanggal itu: { mulai, sampai }. geser = -1 berarti satu periode sebelumnya.
export function rentangPeriode(jenis, tanggal, geser = 0) {
  const t = tanggal.getFullYear(), b = tanggal.getMonth(), h = tanggal.getDate();
  const hari = (tahun, bulan, tgl) => kunciTanggal(new Date(tahun, bulan, tgl));
  const [mulai, sampai] = {
    harian: () => [hari(t, b, h + geser), hari(t, b, h + geser)],
    mingguan: () => [awalMinggu(tanggal, geser), kunciTanggal(new Date(new Date(awalMinggu(tanggal, geser + 1) + "T00:00:00") - 1))],
    bulanan: () => [hari(t, b + geser, 1), hari(t, b + geser + 1, 0)],   // tanggal 0 = hari terakhir bulan sebelumnya
    tahunan: () => [hari(t + geser, 0, 1), hari(t + geser, 11, 31)]
  }[jenis]();
  return { mulai, sampai };
}

// Periode yang sedang berjalan beserta uang keluarnya: { mulai, sampai, keluar }
export function belanjaPeriode(jenis, transaksi, sekarang) {
  const { mulai, sampai } = rentangPeriode(jenis, sekarang);
  const keluar = transaksi
    .filter((x) => x.jenis === "keluar" && !x.saldoAwal && x.tanggal >= mulai && x.tanggal <= sampai)
    .reduce((jumlah, x) => jumlah + x.jumlah, 0);
  return { mulai, sampai, keluar };
}

// Ringkasan beberapa periode terakhir, yang terlama lebih dulu. Periode yang sedang berjalan ada di paling akhir.
// jenis = salah satu PERIODE, tugas.waktuSelesai = Date atau null
export function ringkasPeriode(jenis, tugas, transaksi, sekarang, jumlah) {
  const daftar = Array.from({ length: jumlah }, (_, i) =>
    ({ ...rentangPeriode(jenis, sekarang, i - jumlah + 1), selesai: 0, terlambat: 0, masuk: 0, keluar: 0 }));
  const cari = (tanggal) => daftar.find((m) => tanggal >= m.mulai && tanggal <= m.sampai);

  tugas.filter((t) => !t.dihapus).forEach((t) => {
    if (t.selesai && t.waktuSelesai) {
      const periode = cari(kunciTanggal(t.waktuSelesai));
      if (periode) periode.selesai++;
    }
    // Terlambat dihitung di periode deadline-nya: belum selesai, atau selesainya sesudah deadline
    const diperiksa = t.selesai ? t.waktuSelesai : sekarang;
    const periode = t.deadline ? cari(t.deadline) : undefined;
    if (periode && diperiksa && sudahLewat(t, diperiksa)) periode.terlambat++;
  });

  // Pindah kantong dan saldo awal bukan pemasukan / pengeluaran
  transaksi.filter((t) => t.jenis !== "pindah" && !t.saldoAwal).forEach((t) => {
    const periode = cari(t.tanggal);
    if (periode) periode[t.jenis] += t.jumlah;
  });
  return daftar;
}
