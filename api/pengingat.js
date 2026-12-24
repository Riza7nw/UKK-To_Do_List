// =========================================================
// /api/pengingat — dijalankan Vercel setiap pagi sekitar 06.00 WIB (lihat vercel.json)
// Mengirim notifikasi deadline ke semua perangkat yang mengaktifkan pengingat.
//
// Rahasia yang harus ada di Vercel → Settings → Environment Variables:
//   FIREBASE_SERVICE_ACCOUNT  isi file JSON service account dari Firebase Console
//   VAPID_PRIVATE_KEY         pasangan dari KUNCI_PUBLIK di js/kunci-notifikasi.js
//   CRON_SECRET               dikirim otomatis oleh Vercel, supaya orang lain tidak bisa memicu
// =========================================================
import { timingSafeEqual } from "node:crypto";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { sendNotification, setVapidDetails } from "web-push";
import { KUNCI_PUBLIK } from "../js/kunci-notifikasi.js";
import { ingatkan } from "./_ingatkan.js";

export default async function handler(req, res) {
  if (!dariJadwal(req.headers.authorization)) {
    return res.status(401).json({ pesan: "Tidak diizinkan" });
  }

  if (getApps().length === 0) {
    initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  }
  setVapidDetails("https://tugasku-ukk.vercel.app", KUNCI_PUBLIK, process.env.VAPID_PRIVATE_KEY);

  const waktu = new Date();
  const pengguna = await getFirestore().collection("users").where("pengingat", "==", true).get();
  const hasil = await Promise.allSettled(pengguna.docs.map((dok) => ingatkan(dok, waktu, sendNotification)));

  const gagal = hasil.filter((h) => h.status === "rejected");
  gagal.forEach((h) => console.error("Gagal memproses satu pengguna:", h.reason));
  const terkirim = hasil.reduce((jumlah, h) => jumlah + (h.value || 0), 0);
  return res.status(gagal.length > 0 ? 500 : 200).json({ terkirim: terkirim, gagal: gagal.length });
}

function dariJadwal(header) {
  if (!process.env.CRON_SECRET || !header) return false;
  const diterima = Buffer.from(header);
  const seharusnya = Buffer.from("Bearer " + process.env.CRON_SECRET);
  return diterima.length === seharusnya.length && timingSafeEqual(diterima, seharusnya);
}
