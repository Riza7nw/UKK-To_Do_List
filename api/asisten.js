// =========================================================
// /api/asisten — mengubah kalimat menjadi isi form tugas atau catatan uang, dan melayani obrolan asisten.
// Kunci AI hanya ada di server, tidak pernah dikirim ke browser.
//
// Rahasia di Vercel → Settings → Environment Variables:
//   FABLEAI_API_KEY           kunci dari fableaiapi.com
//   FIREBASE_SERVICE_ACCOUNT  sama dengan yang dipakai api/pengingat.js
// =========================================================
import Anthropic from "@anthropic-ai/sdk";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  MAKS_UCAPAN, bacaJawaban, bacaJawabanUang, bacaObrolan, obrolanJanggal, pakaiJatah, rapikanPercakapan,
  mintaPanduan, perluLengkap, susunPerintah, susunPerintahObrolan, susunPerintahUang
} from "./_asisten.js";
import { bacaLogin } from "./_login.js";
import { tanggalWIB } from "./_susun.js";

const KEMAMPUAN = {
  tugas: { perintah: susunPerintah, baca: bacaJawaban },
  uang: { perintah: susunPerintahUang, baca: bacaJawabanUang },
  obrolan: { perintah: susunPerintahObrolan, baca: bacaObrolan }
};

export default async function handler(req, res) {
  // Dipanggil saat chat dibuka, supaya server sudah bangun ketika pesan pertama dikirim
  if (req.method === "GET") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ pesan: "Metode tidak didukung" });

  const akunServer = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (getApps().length === 0) initializeApp({ credential: cert(akunServer) });

  const mulai = Date.now();
  let uid, terverifikasi;
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    ({ uid, terverifikasi } = await bacaLogin(token, akunServer.project_id));
  } catch (err) {
    console.warn("Login ditolak:", err.code || err.name);
    return res.status(401).json({ pesan: "Silakan login ulang" });
  }

  const jenis = Object.hasOwn(KEMAMPUAN, req.body?.jenis) ? req.body.jenis : "tugas";
  const ucapan = jenis === "obrolan" ? rapikanPercakapan(req.body.pesan) : bacaUcapan(req.body?.ucapan);
  if (ucapan === null) {
    return res.status(400).json({ pesan: "Tulis kalimatnya, maksimal " + MAKS_UCAPAN + " huruf" });
  }
  if (!process.env.FABLEAI_API_KEY) return res.status(503).json({ pesan: "Asisten belum diaktifkan" });

  // Sama dengan firestore.rules: akun baru harus verifikasi email, akun lama sudah punya profil
  if (!terverifikasi && !(await getFirestore().doc("users/" + uid).get()).exists) {
    return res.status(403).json({ pesan: "Verifikasi emailmu dulu" });
  }

  const waktu = new Date();
  const sisa = await pakaiJatah(getFirestore(), uid, tanggalWIB(waktu));
  if (sisa === null) return res.status(429).json({ pesan: "Jatah asisten hari ini habis. Coba lagi besok" });

  const siap = Date.now();
  try {
    const kunci = process.env.FABLEAI_API_KEY.trim();
    const hasil = jenis === "obrolan" ? await mengobrol(kunci, ucapan, waktu) : await tanyaAI(kunci, ucapan, waktu, jenis);
    console.log("Asisten", jenis, "| persiapan", siap - mulai, "ms | AI", Date.now() - siap, "ms");
    if (hasil === null) return res.status(422).json({ pesan: "Kalimatnya belum dipahami. Coba tulis lebih jelas" });
    return res.status(200).json({ [jenis]: hasil, sisa: sisa });
  } catch (err) {
    console.error("Asisten gagal:", err.status || "", err.name);   // isi kalimat pengguna sengaja tidak dicatat
    return res.status(502).json({ pesan: "Asisten sedang bermasalah. Coba lagi nanti" });
  }
}

function bacaUcapan(ucapan) {
  const rapi = typeof ucapan === "string" ? ucapan.trim() : "";
  return rapi === "" || rapi.length > MAKS_UCAPAN ? null : rapi;
}

// Jawaban yang janggal ditanyakan sekali lagi
export async function mengobrol(kunci, percakapan, waktu) {
  const mulai = Date.now();
  const pertama = await tanyaAI(kunci, percakapan, waktu, "obrolan");
  if (!obrolanJanggal(pertama, percakapan) || Date.now() - mulai > 8000) return pertama;   // AI sedang lambat
  const kedua = await tanyaAI(kunci, percakapan, waktu, "obrolan", true).catch(() => null);
  return kedua !== null && (pertama === null || kedua.aksi.length >= pertama.aksi.length) ? kedua : pertama;
}

export async function tanyaAI(kunci, ucapan, waktu, jenis = "tugas", lengkap = jenis !== "obrolan" || perluLengkap(ucapan)) {
  const ai = new Anthropic({
    apiKey: kunci, authToken: null, baseURL: "https://api.fableaiapi.com", timeout: 20000, maxRetries: 1
  });
  const jawaban = await ai.messages.create({
    model: "claude-sonnet-5-6",
    max_tokens: jenis === "obrolan" ? 4000 : 1500,
    output_config: { effort: "low" },   // kalimatnya pendek, jadi tidak perlu berpikir lama
    system: KEMAMPUAN[jenis].perintah(waktu, lengkap),
    messages: [{ role: "user", content: ucapan }]
  });
  const teks = jawaban.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  if (!lengkap && mintaPanduan(teks)) return tanyaAI(kunci, ucapan, waktu, jenis, true);
  return KEMAMPUAN[jenis].baca(teks, waktu, ucapan);
}
