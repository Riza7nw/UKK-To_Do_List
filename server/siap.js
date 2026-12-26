// Persiapan yang sama untuk api/pengingat.js dan api/pengingat-jam.js
import { timingSafeEqual } from "node:crypto";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { setVapidDetails } from "web-push";
import { KUNCI_PUBLIK } from "../public/js/kunci-notifikasi.js";

// Header harus berisi "Bearer <rahasia>". Rahasia yang belum dipasang selalu ditolak.
export function rahasiaCocok(header, rahasia) {
  if (!rahasia || !header) return false;
  const diterima = Buffer.from(header);
  const seharusnya = Buffer.from("Bearer " + rahasia.trim());
  return diterima.length === seharusnya.length && timingSafeEqual(diterima, seharusnya);
}

// Siapkan pengiriman notifikasi, hasilnya koneksi Firestore
export function siapkanServer() {
  if (getApps().length === 0) {
    initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  }
  setVapidDetails("https://tugasku-ukk.vercel.app", KUNCI_PUBLIK, process.env.VAPID_PRIVATE_KEY);
  return getFirestore();
}
