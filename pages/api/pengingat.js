// =========================================================
// /api/pengingat — dijalankan Vercel setiap pagi sekitar 06.00 WIB (lihat vercel.json)
// Mengirim notifikasi deadline ke semua perangkat yang mengaktifkan pengingat,
// ditambah batas belanja yang belum sempat dikabarkan (misalnya dicatat saat offline).
//
// Rahasia yang harus ada di Vercel → Settings → Environment Variables:
//   FIREBASE_SERVICE_ACCOUNT  isi file JSON service account dari Firebase Console
//   VAPID_PRIVATE_KEY         pasangan dari KUNCI_PUBLIK di js/kunci-notifikasi.js
//   CRON_SECRET               dikirim otomatis oleh Vercel, supaya orang lain tidak bisa memicu
// =========================================================
import { sendNotification } from "web-push";
import { ingatkanBatas } from "../../server/batas.js";
import { ingatkan } from "../../server/ingatkan.js";
import { rahasiaCocok, siapkanServer } from "../../server/siap.js";

export default async function handler(req, res) {
  if (!rahasiaCocok(req.headers.authorization, process.env.CRON_SECRET)) {
    return res.status(401).json({ pesan: "Tidak diizinkan" });
  }

  const db = siapkanServer();
  const waktu = new Date();
  const pengguna = await db.collection("users").where("pengingat", "==", true).get();
  const hasil = await Promise.allSettled(pengguna.docs.flatMap((dok) => [
    ingatkan(dok, waktu, sendNotification),
    ingatkanBatas(db, dok.ref, waktu, sendNotification)
  ]));

  const gagal = hasil.filter((h) => h.status === "rejected");
  gagal.forEach((h) => console.error("Satu pengingat gagal:", h.reason));
  const terkirim = hasil.reduce((jumlah, h) => jumlah + (h.value || 0), 0);
  return res.status(gagal.length > 0 ? 500 : 200).json({ terkirim: terkirim, gagal: gagal.length });
}
