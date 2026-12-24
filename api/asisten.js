// =========================================================
// /api/asisten — mengubah satu kalimat menjadi isi form tugas atau catatan uang dengan AI.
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
  MAKS_UCAPAN, bacaJawaban, bacaJawabanUang, pakaiJatah, susunPerintah, susunPerintahUang
} from "./_asisten.js";
import { bacaUid } from "./_login.js";
import { tanggalWIB } from "./_susun.js";

const KEMAMPUAN = {
  tugas: { perintah: susunPerintah, baca: bacaJawaban },
  uang: { perintah: susunPerintahUang, baca: bacaJawabanUang }
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ pesan: "Metode tidak didukung" });

  const akunServer = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (getApps().length === 0) initializeApp({ credential: cert(akunServer) });

  let uid;
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    uid = await bacaUid(token, akunServer.project_id);
  } catch (err) {
    console.warn("Login ditolak:", err.code || err.name);
    return res.status(401).json({ pesan: "Silakan login ulang" });
  }

  const ucapan = typeof req.body?.ucapan === "string" ? req.body.ucapan.trim() : "";
  if (ucapan === "" || ucapan.length > MAKS_UCAPAN) {
    return res.status(400).json({ pesan: "Tulis kalimatnya, maksimal " + MAKS_UCAPAN + " huruf" });
  }
  const jenis = req.body.jenis === "uang" ? "uang" : "tugas";
  if (!process.env.FABLEAI_API_KEY) return res.status(503).json({ pesan: "Asisten belum diaktifkan" });

  const waktu = new Date();
  const sisa = await pakaiJatah(getFirestore(), uid, tanggalWIB(waktu));
  if (sisa === null) return res.status(429).json({ pesan: "Jatah asisten hari ini habis. Coba lagi besok" });

  try {
    const hasil = await tanyaAI(process.env.FABLEAI_API_KEY.trim(), ucapan, waktu, jenis);
    if (hasil === null) return res.status(422).json({ pesan: "Kalimatnya belum dipahami. Coba tulis lebih jelas" });
    return res.status(200).json({ [jenis]: hasil, sisa: sisa });
  } catch (err) {
    console.error("Asisten gagal:", err.status || "", err.name);   // isi kalimat pengguna sengaja tidak dicatat
    return res.status(502).json({ pesan: "Asisten sedang bermasalah. Coba lagi nanti" });
  }
}

export async function tanyaAI(kunci, ucapan, waktu, jenis = "tugas") {
  const ai = new Anthropic({
    apiKey: kunci, authToken: null, baseURL: "https://api.fableaiapi.com", timeout: 20000, maxRetries: 1
  });
  const jawaban = await ai.messages.create({
    model: "claude-sonnet-5-6",
    max_tokens: 1500,
    system: KEMAMPUAN[jenis].perintah(waktu),
    messages: [{ role: "user", content: ucapan }]
  });
  const teks = jawaban.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return KEMAMPUAN[jenis].baca(teks, waktu);
}
