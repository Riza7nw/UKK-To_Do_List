// =========================================================
// /api/pengingat-jam — dipanggil cron-job.org setiap menit.
// (Jadwal bawaan paket gratis Vercel hanya bisa sekali sehari.)
//
// Rahasia di Vercel: JADWAL_SECRET, sama dengan header Authorization di cron-job.org,
// ditambah FIREBASE_SERVICE_ACCOUNT dan VAPID_PRIVATE_KEY seperti api/pengingat.js.
// Butuh indeks Firestore: grup koleksi "tasks", deadline naik + jam naik.
// =========================================================
import { sendNotification } from "web-push";
import { ingatkanJam } from "./_jam.js";
import { rahasiaCocok, siapkanServer } from "./_siap.js";

export default async function handler(req, res) {
  if (!rahasiaCocok(req.headers.authorization, process.env.JADWAL_SECRET)) {
    return res.status(401).json({ pesan: "Tidak diizinkan" });
  }
  try {
    const hasil = await ingatkanJam(siapkanServer(), new Date(), sendNotification);
    return res.status(hasil.gagal > 0 ? 500 : 200).json(hasil);
  } catch (err) {
    console.error("Pengingat jam gagal:", err.message);   // jika indeks belum ada, pesannya berisi tautan pembuatnya
    return res.status(500).json({ pesan: "Gagal, lihat log Vercel" });
  }
}
