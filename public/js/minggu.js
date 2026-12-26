// =========================================================
// minggu.js — hitungan statistik mingguan dan periode batas belanja (tanpa halaman & database, supaya mudah diuji)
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

// Periode yang sedang berjalan beserta uang keluarnya: { mulai, sampai, keluar }
export function belanjaPeriode(jenis, transaksi, sekarang) {
  const t = sekarang.getFullYear(), b = sekarang.getMonth();
  const hari = (tahun, bulan, tanggal) => kunciTanggal(new Date(tahun, bulan, tanggal));
  const senin = new Date(awalMinggu(sekarang) + "T00:00:00");
  const [mulai, sampai] = {
    harian: () => [kunciTanggal(sekarang), kunciTanggal(sekarang)],
    mingguan: () => [kunciTanggal(senin), hari(senin.getFullYear(), senin.getMonth(), senin.getDate() + 6)],
    bulanan: () => [hari(t, b, 1), hari(t, b + 1, 0)],   // tanggal 0 = hari terakhir bulan sebelumnya
    tahunan: () => [hari(t, 0, 1), hari(t, 11, 31)]
  }[jenis]();
  const keluar = transaksi
    .filter((x) => x.jenis === "keluar" && !x.saldoAwal && x.tanggal >= mulai && x.tanggal <= sampai)
    .reduce((jumlah, x) => jumlah + x.jumlah, 0);
  return { mulai, sampai, keluar };
}

// Ringkasan beberapa minggu terakhir, yang terlama lebih dulu. Minggu ini ada di paling akhir.
// tugas.waktuSelesai = Date atau null
export function ringkasMinggu(tugas, transaksi, sekarang, jumlahMinggu) {
  const daftar = [];
  for (let i = jumlahMinggu - 1; i >= 0; i--) {
    const mulai = awalMinggu(sekarang, -i);
    const senin = new Date(mulai + "T00:00:00");
    const sampai = kunciTanggal(new Date(senin.getFullYear(), senin.getMonth(), senin.getDate() + 6));
    daftar.push({ mulai: mulai, sampai: sampai, selesai: 0, terlambat: 0, masuk: 0, keluar: 0 });
  }
  const cari = (tanggal) => daftar.find((m) => tanggal >= m.mulai && tanggal <= m.sampai);

  tugas.filter((t) => !t.dihapus).forEach((t) => {
    if (t.selesai && t.waktuSelesai) {
      const minggu = cari(kunciTanggal(t.waktuSelesai));
      if (minggu) minggu.selesai++;
    }
    // Terlambat dihitung di minggu deadline-nya: belum selesai, atau selesainya sesudah deadline
    const diperiksa = t.selesai ? t.waktuSelesai : sekarang;
    const minggu = t.deadline ? cari(t.deadline) : undefined;
    if (minggu && diperiksa && sudahLewat(t, diperiksa)) minggu.terlambat++;
  });

  // Pindah kantong dan saldo awal bukan pemasukan / pengeluaran
  transaksi.filter((t) => t.jenis !== "pindah" && !t.saldoAwal).forEach((t) => {
    const minggu = cari(t.tanggal);
    if (minggu) minggu[t.jenis] += t.jumlah;
  });
  return daftar;
}
