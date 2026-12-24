// =========================================================
// /api/pengingat-batas — dipanggil TugasKu setelah uang keluar dicatat.
// Server menghitung sendiri dari database, lalu mengirim notifikasi jika batas mingguan
// hampir habis atau terlewati. Hanya untuk akun yang sedang login.
// Rahasia di Vercel: FIREBASE_SERVICE_ACCOUNT dan VAPID_PRIVATE_KEY, sama seperti api/pengingat.js.
// =========================================================
import { sendNotification } from "web-push";
import { ingatkanBatas } from "./_batas.js";
import { bacaUid } from "./_login.js";
import { siapkanServer } from "./_siap.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ pesan: "Metode tidak didukung" });

  let uid;
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    uid = await bacaUid(token, JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT).project_id);
  } catch (err) {
    console.warn("Login ditolak:", err.code || err.name);
    return res.status(401).json({ pesan: "Silakan login ulang" });
  }

  try {
    const db = siapkanServer();
    const terkirim = await ingatkanBatas(db, db.collection("users").doc(uid), new Date(), sendNotification);
    return res.status(200).json({ terkirim: terkirim });
  } catch (err) {
    console.error("Pengingat batas gagal:", err.message);
    return res.status(500).json({ pesan: "Gagal, lihat log Vercel" });
  }
}
