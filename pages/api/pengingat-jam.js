// =========================================================
// /api/pengingat-jam — dipanggil cron-job.org setiap menit.
// (Jadwal bawaan paket gratis Vercel hanya bisa sekali sehari.)
//
// Rahasia di Vercel: JADWAL_SECRET, sama dengan header Authorization di cron-job.org,
// ditambah FIREBASE_SERVICE_ACCOUNT dan VAPID_PRIVATE_KEY seperti api/pengingat.js.
// Butuh indeks Firestore: grup koleksi "tasks", deadline naik + jam naik.
// =========================================================
import { sendNotification } from "web-push";
import { ingatkanFokus } from "../../server/fokus.js";
import { ingatkanJam } from "../../server/jam.js";
import { rahasiaCocok, siapkanServer } from "../../server/siap.js";

export default async function handler(req, res) {
  if (!rahasiaCocok(req.headers.authorization, process.env.JADWAL_SECRET)) {
    return res.status(401).json({ pesan: "Tidak diizinkan" });
  }
  try {
    const db = siapkanServer();
    const waktu = new Date();
    const semua = await Promise.allSettled([
      ingatkanJam(db, waktu, sendNotification),
      ingatkanFokus(db, waktu, sendNotification)
    ]);
    const rusak = semua.find((h) => h.status === "rejected");
    if (rusak) throw rusak.reason;   // yang satu lagi tetap sudah dijalankan
    const [jam, fokus] = semua.map((h) => h.value);
    const hasil = { terkirim: jam.terkirim + fokus.terkirim, gagal: jam.gagal + fokus.gagal };
    return res.status(hasil.gagal > 0 ? 500 : 200).json(hasil);
  } catch (err) {
    console.error("Pengingat jam gagal:", err.message);   // jika indeks belum ada, pesannya berisi tautan pembuatnya
    return res.status(500).json({ pesan: "Gagal, lihat log Vercel" });
  }
}
