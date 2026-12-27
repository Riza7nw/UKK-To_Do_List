// Persiapan yang sama untuk api/pengingat.js dan api/pengingat-jam.js
import { timingSafeEqual } from "node:crypto";
import { setVapidDetails } from "web-push";
import { KUNCI_PUBLIK } from "../public/js/kunci-notifikasi.js";
import { buatDb } from "./basisdata.js";

// Header harus berisi "Bearer <rahasia>". Rahasia yang belum dipasang selalu ditolak.
export function rahasiaCocok(header, rahasia) {
  if (!rahasia || !header) return false;
  const diterima = Buffer.from(header);
  const seharusnya = Buffer.from("Bearer " + rahasia.trim());
  return diterima.length === seharusnya.length && timingSafeEqual(diterima, seharusnya);
}

// Siapkan pengiriman notifikasi, hasilnya koneksi database
export function siapkanServer() {
  setVapidDetails("https://tugasku-ukk.vercel.app", KUNCI_PUBLIK, process.env.VAPID_PRIVATE_KEY);
  return buatDb();
}
