// =========================================================
// /api/pindahan — dipanggil js/basisdata.js saat sebuah akun pertama kali dibuka setelah pindah ke Supabase.
// Menyalin data lama akun itu dari Firestore. Akun baru tidak punya data lama, jadi hanya ditandai.
// Dengan header "Authorization: Bearer <JADWAL_SECRET>" semua akun disalin sekaligus.
// Rahasia di Vercel: FIREBASE_SERVICE_ACCOUNT dan SUPABASE_SECRET_KEY
// =========================================================
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { buatDb } from "../../server/basisdata.js";
import { bacaLogin } from "../../server/login.js";
import { hitungAsal, pindahkan, pindahkanSemua } from "../../server/pindahan.js";
import { rahasiaCocok } from "../../server/siap.js";

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ pesan: "Metode tidak didukung" });

  const semua = rahasiaCocok(req.headers.authorization, process.env.JADWAL_SECRET);
  let akun, login;
  try {
    akun = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    if (!semua) login = await bacaLogin((req.headers.authorization || "").replace(/^Bearer /, ""), akun.project_id);
  } catch (err) {
    console.warn("Login ditolak:", err.code || err.name);
    return res.status(401).json({ pesan: "Silakan login ulang" });
  }

  try {
    const db = buatDb();
    // Yang sudah pernah disalin tidak perlu membaca Firestore lagi
    if (!semua && (await db.baca("pengguna", { id: "eq." + login.uid, dipindahkan: "not.is.null", select: "id" })).length > 0) {
      return res.status(200).json({ disalin: false });
    }
    if (getApps().length === 0) initializeApp({ credential: cert(akun) });
    if (semua) {
      const jumlah = await pindahkanSemua(getFirestore(), db);
      return res.status(jumlah.gagal > 0 ? 500 : 200).json({ ...jumlah, asal: await hitungAsal(getFirestore()) });
    }
    const hasil = await pindahkan(getFirestore(), db, login.uid, login.terverifikasi);
    if (hasil === null) return res.status(403).json({ pesan: "Verifikasi emailmu dulu" });
    return res.status(200).json({ disalin: hasil });
  } catch (err) {
    console.error("Pindahan gagal:", err.message);
    return res.status(500).json({ pesan: "Data lama belum bisa disalin, coba lagi nanti" });
  }
}
