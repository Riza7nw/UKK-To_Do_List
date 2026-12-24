// Notifikasi saat waktu mode fokus habis. Dijalankan tiap menit oleh api/pengingat-jam.js.
// users/{uid}.fokus = { judul, sampai }, ditulis js/fokus.js dan dikosongkan setelah dikabarkan.
import { kirimKePerangkat } from "./_ingatkan.js";

const BASI = 10 * 60 * 1000;   // lebih lama dari ini (misalnya baru tersambung lagi) tidak dikabarkan

// Hasilnya { terkirim, gagal }
export async function ingatkanFokus(db, waktu, kirim) {
  const sekarang = waktu.getTime();
  const habis = await db.collection("users").where("fokus.sampai", "<=", sekarang).get();

  const hasil = await Promise.allSettled(habis.docs.map(async (dok) => {
    // Kosongkan dulu, baru kirim: dua panggilan yang bersamaan tidak mengirim dua kali
    const fokus = await db.runTransaction(async (tx) => {
      const terbaru = (await tx.get(dok.ref)).data();
      if (!terbaru || !terbaru.fokus || !(terbaru.fokus.sampai <= sekarang)) return null;   // sudah diakhiri atau dimulai lagi
      tx.update(dok.ref, { fokus: null });
      return terbaru.fokus;
    });
    if (fokus === null || dok.data().pengingat !== true || fokus.sampai < sekarang - BASI) return 0;

    const judul = String(fokus.judul).slice(0, 100);
    return kirimKePerangkat(dok, { judul: "Waktu fokus habis", isi: judul + "\nIstirahat sebentar ya.", tag: "fokus" }, kirim, 10 * 60);
  }));
  const gagal = hasil.filter((h) => h.status === "rejected");
  gagal.forEach((h) => console.error("Notifikasi fokus gagal:", h.reason));
  return { terkirim: hasil.reduce((jumlah, h) => jumlah + (h.value || 0), 0), gagal: gagal.length };
}
