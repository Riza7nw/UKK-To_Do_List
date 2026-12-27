// Notifikasi saat waktu mode fokus habis. Dijalankan tiap menit oleh api/pengingat-jam.js.
// Kolom fokus di tabel pengguna = { judul, sampai }, ditulis js/fokus.js dan dikosongkan setelah dikabarkan.
import { kirimKePerangkat } from "./ingatkan.js";

const BASI = 10 * 60 * 1000;   // lebih lama dari ini (misalnya baru tersambung lagi) tidak dikabarkan

// Hasilnya { terkirim, gagal }
export async function ingatkanFokus(db, waktu, kirim) {
  const sekarang = waktu.getTime();
  const habis = await db.baca("pengguna", { "fokus->sampai": "lte." + sekarang });

  const hasil = await Promise.allSettled(habis.map(async (profil) => {
    // Kosongkan dulu, baru kirim: dua panggilan yang bersamaan tidak mengirim dua kali
    const { fokus } = profil;
    const diambil = await db.ubah("pengguna", { id: "eq." + profil.id, "fokus->sampai": "eq." + fokus.sampai }, { fokus: null });
    if (diambil.length === 0 || profil.pengingat !== true || fokus.sampai < sekarang - BASI) return 0;

    const judul = String(fokus.judul).slice(0, 100);
    return kirimKePerangkat(db, profil, { judul: "Waktu fokus habis", isi: judul + "\nIstirahat sebentar ya.", tag: "fokus" }, kirim, 10 * 60);
  }));
  const gagal = hasil.filter((h) => h.status === "rejected");
  gagal.forEach((h) => console.error("Notifikasi fokus gagal:", h.reason));
  return { terkirim: hasil.reduce((jumlah, h) => jumlah + (h.value || 0), 0), gagal: gagal.length };
}
