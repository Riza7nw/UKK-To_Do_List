// =========================================================
// /api/asisten — mengubah kalimat menjadi isi form tugas atau catatan uang, dan melayani obrolan asisten.
// Kunci AI hanya ada di server, tidak pernah dikirim ke browser.
//
// Rahasia di Vercel → Settings → Environment Variables:
//   FABLEAI_API_KEY           kunci dari fableaiapi.com
//   FIREBASE_SERVICE_ACCOUNT  untuk memeriksa login
//   SUPABASE_SECRET_KEY       kunci rahasia database
// =========================================================
import Anthropic from "@anthropic-ai/sdk";
import {
  MAKS_PESAN, MAKS_UCAPAN, amankanLampiran, bacaData, bacaJawaban, bacaJawabanUang, bacaObrolan, balasanSementara, banyakPembaruan, buangPikiran, cadanganToken, catatPemakaian, obrolanJanggal, pakaiJatah, rapikanPercakapan,
  PURA_PURA, SEKARANG, lengkapiJam, merujuk, mintaPanduan, mintaSaran, perluLengkap, susunPerintah, susunPerintahObrolan, susunPerintahUang
} from "../../server/asisten.js";
import { buatDb } from "../../server/basisdata.js";
import { cariBerita, kataBerita, susunBahanBerita, susunPerintahBerita, tambahSumber } from "../../server/berita.js";
import { bacaLampiran } from "../../server/lampiran.js";
import { bacaLogin } from "../../server/login.js";
import { tanggalWIB } from "../../server/susun.js";

// Foto dan dokumen ikut dikirim di badan permintaan. Vercel menolak yang di atas 4,5 MB.
export const config = { api: { bodyParser: { sizeLimit: "4.5mb" } }, maxDuration: 300 };

const BATAS_LAMPIRAN = 100000;   // ms, membaca foto dan mengerjakan soalnya lebih lama
const BATAS_WAKTU = 70000;   // ms, sedikit lebih singkat dari kesabaran browser (js/asisten.js)

const KEMAMPUAN = {
  tugas: { perintah: susunPerintah, baca: bacaJawaban },
  uang: { perintah: susunPerintahUang, baca: bacaJawabanUang },
  obrolan: { perintah: susunPerintahObrolan, baca: bacaObrolan }
};

export default async function handler(req, res) {
  // Dipanggil saat chat dibuka, supaya server sudah bangun ketika pesan pertama dikirim
  // X-Fitur = jumlah fitur terbaru yang diketahui asisten, untuk memeriksa hasil tayang
  if (req.method === "GET") return res.status(204).setHeader("X-Fitur", banyakPembaruan()).end();
  if (req.method !== "POST") return res.status(405).json({ pesan: "Metode tidak didukung" });

  const akunServer = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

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
    return res.status(400).json({ pesan: "Tulis kalimatnya, maksimal " + (jenis === "obrolan" ? MAKS_PESAN : MAKS_UCAPAN) + " huruf" });
  }
  const lampiran = bacaLampiran(jenis === "obrolan" ? req.body.lampiran : undefined);
  if (lampiran.pesan) return res.status(400).json({ pesan: lampiran.pesan });
  if (!process.env.FABLEAI_API_KEY) return res.status(503).json({ pesan: "Asisten belum diaktifkan" });

  // Sama dengan supabase/001_awal.sql: akun baru harus verifikasi email, akun lama sudah punya profil
  const db = buatDb();
  if (!terverifikasi && (await db.baca("pengguna", { id: "eq." + uid, select: "id" })).length === 0) {
    return res.status(403).json({ pesan: "Verifikasi emailmu dulu" });
  }

  const waktu = new Date();
  const hari = tanggalWIB(waktu);
  const cadangan = cadanganToken(lampiran.isi.length > 0);
  const sisa = await pakaiJatah(db, uid, hari, cadangan);
  if (sisa === null) return res.status(429).json({ pesan: "Jatah asisten hari ini habis. Coba lagi besok" });

  const siap = Date.now();
  const { token, gagal } = await jawab(res, { jenis, ucapan, waktu, sisa, kunci: process.env.FABLEAI_API_KEY.trim(),
    data: jenis === "obrolan" ? bacaData(req.body.data) : "", alir: jenis === "obrolan" && req.body.alir === true, lampiran: lampiran.isi });
  console.log("Asisten", jenis, "| persiapan", siap - mulai, "ms | AI", Date.now() - siap, "ms | token", token);
  await catatPemakaian(db, uid, hari, token, gagal, cadangan).catch((err) => console.warn("Pemakaian tidak tercatat:", err.name));
  res.end();
}

// Tanya AI lalu kirim jawabannya. Hasilnya { token, gagal }, dan res.end() dipanggil oleh pemanggilnya.
// alir = jawabannya dikirim sedikit demi sedikit, satu objek JSON per baris:
//   { potong } tambahan balasan, { ulang } balasan tadi diganti (dengan "mencari" jika beritanya sedang dicari, "berpikir" jika AI sedang menimbang), lalu { obrolan, sisa } atau { pesan } di akhir
export async function jawab(res, { jenis, ucapan, waktu, sisa, kunci, data, alir, lampiran = [] }) {
  const pemutus = new AbortController();
  res.on("close", () => { if (!res.writableEnded) pemutus.abort(); });   // pengguna membatalkan: AI ikut berhenti, jadi tidak terus dibayar
  const opsi = { data, lampiran, pemakaian: { token: 0 }, sinyal: AbortSignal.any([pemutus.signal, AbortSignal.timeout(lampiran.length > 0 ? BATAS_LAMPIRAN : BATAS_WAKTU)]) };
  const kirim = (isi) => { if (!pemutus.signal.aborted) res.write(JSON.stringify(isi) + "\n"); };
  const akhiri = (status, isi) => {
    if (!alir) res.statusCode = status;
    if (!alir) res.setHeader("Content-Type", "application/json; charset=utf-8");
    kirim(isi);
  };
  if (alir) {
    res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
    let terkirim = "";
    let berpikir = false;
    opsi.saatTeks = (teks) => {
      if (!berpikir && /"pikir"\s*:\s*"[^"]/.test(teks)) {   // supaya pengguna tahu jawabannya sedang dihitung, bukan macet
        berpikir = true;
        kirim({ ulang: true, berpikir: true });
        terkirim = "";
      }
      opsi.saatBalasan(balasanSementara(teks));
    };
    opsi.saatMencari = () => {
      kirim({ ulang: true, mencari: true });
      terkirim = "";
    };
    opsi.saatBalasan = (balasan) => {
      if (balasan === terkirim) return;
      if (!balasan.startsWith(terkirim)) {   // pertanyaannya diulang
        kirim({ ulang: true });
        terkirim = "";
      }
      if (balasan !== "") kirim({ potong: balasan.slice(terkirim.length) });
      terkirim = balasan;
    };
  }

  let gagal = false;
  try {
    const hasil = jenis === "obrolan" ? await carikan(kunci, ucapan, waktu, await mengobrol(kunci, ucapan, waktu, opsi), opsi) : await tanyaAI(kunci, ucapan, waktu, jenis, true, opsi);
    if (hasil === null) akhiri(422, { pesan: "Kalimatnya belum dipahami. Coba tulis lebih jelas" });
    else akhiri(200, { [jenis]: hasil, sisa: sisa });
  } catch (err) {
    gagal = !pemutus.signal.aborted;
    console.error("Asisten", gagal ? "gagal:" : "dibatalkan", err.status || "", err.name);   // isi kalimat pengguna sengaja tidak dicatat
    akhiri(502, { pesan: "Asisten sedang bermasalah. Coba lagi nanti" });
  }
  return { token: opsi.pemakaian.token, gagal };
}

function bacaUcapan(ucapan) {
  const rapi = typeof ucapan === "string" ? ucapan.trim() : "";
  return rapi === "" || rapi.length > MAKS_UCAPAN ? null : rapi;
}

// Jawaban yang janggal ditanyakan sekali lagi, begitu juga jika sambungannya putus di tengah jalan
export async function mengobrol(kunci, percakapan, waktu, opsi = {}) {
  if (opsi.lampiran?.length > 0) return amankanLampiran(await tanyaAI(kunci, percakapan, waktu, "obrolan", false, opsi) ?? await tanyaAI(kunci, percakapan, waktu, "obrolan", false, opsi));
  const berita = kataBerita(percakapan);
  if (berita !== null) return { balasan: "", aksi: [{ aksi: "cari", kata: berita }] };   // sudah jelas, tidak perlu ditanyakan ke AI

  const mulai = Date.now();
  const tanya = (lengkap) => tanyaAI(kunci, percakapan, waktu, "obrolan", lengkap, opsi);
  const pertama = await tanya().catch((err) => {
    if (opsi.sinyal?.aborted || err.status < 500 || Date.now() - mulai > 15000) throw err;
    return tanya();
  });
  if (!obrolanJanggal(pertama, percakapan, Boolean(opsi.data)) || Date.now() - mulai > 20000) return pertama;   // AI sedang lambat
  const kedua = await tanya(true).catch(() => null);
  return kedua !== null && (pertama === null || kedua.aksi.length >= pertama.aksi.length) ? kedua : pertama;
}

const BATAS_RANGKUM = 18000;   // ms

// Jika AI meminta pencarian, beritanya diambil di sini lalu dirangkum AI.
// Isi internet tidak dipercaya, jadi rangkumannya hanya boleh menjadi balasan, tidak pernah menjadi aksi.
export async function carikan(kunci, percakapan, waktu, hasil, opsi = {}) {
  const cari = hasil?.aksi.find((a) => a.aksi === "cari");
  if (!cari) return hasil;
  const aksi = hasil.aksi.filter((a) => a.aksi !== "cari");
  opsi.saatMencari?.();
  const temuan = await cariBerita(cari.kata, waktu, opsi.sinyal);
  if (temuan.berita.length === 0 && temuan.harga === "") return { balasan: "Beritanya belum bisa diambil. Coba lagi sebentar lagi ya.", aksi };
  const rangkum = () => mintaTeks(kunci, {
    max_tokens: 2000,
    output_config: { effort: "low" },
    system: susunPerintahBerita(waktu),
    messages: [{ role: "user", content: susunBahanBerita(percakapan, cari.kata, temuan) }]
  }, { ...opsi, sinyal: AbortSignal.any([opsi.sinyal, AbortSignal.timeout(BATAS_RANGKUM)].filter(Boolean)), saatTeks: opsi.saatBalasan });
  const teks = await rangkum().catch((err) => {
    if (opsi.sinyal?.aborted) throw err;
    console.warn("Rangkuman berita:", err.name);
    return "";
  });
  if (teks.trim() === "" || PURA_PURA.test(teks)) {   // AI macet: judul beritanya tetap berguna
    return { balasan: tambahSumber(temuan.harga === "" ? "Ini berita yang kutemukan:" : "Harga sekarang: " + temuan.harga + ".", temuan.berita), aksi };
  }
  return { balasan: tambahSumber(teks.replace(/\*\*|^#+ /gm, ""), temuan.berita), aksi };
}

// Tanpa ini AI kadang menulis pertimbangannya sebagai kalimat biasa, lalu harus ditanya ulang
const INGATKAN_BENTUK = '\n\n(Balas hanya satu objek JSON, langsung diawali {. Pertimbanganmu ditulis di dalam "pikir", bukan di luar JSON.)';

// opsi = { data: ringkasan tugas dan uang, sinyal: untuk membatalkan, saatTeks(teks sejauh ini), pemakaian: { token } }
export async function tanyaAI(kunci, ucapan, waktu, jenis = "tugas", lengkap = jenis !== "obrolan" || perluLengkap(ucapan), opsi = {}) {
  const { data = "", lampiran = [] } = opsi;
  const adaLampiran = lampiran.length > 0;
  const perintah = KEMAMPUAN[jenis].perintah(waktu, lengkap, data !== "", undefined, adaLampiran);
  const isi = (data === "" ? "" : "DATA PENGGUNA:\n" + data + "\n\n") + ucapan + (jenis === "obrolan" ? INGATKAN_BENTUK : "");
  const teks = buangPikiran(await mintaTeks(kunci, {
    max_tokens: adaLampiran ? 12000 : jenis === "obrolan" ? 8000 : 2000,
    // Mengisi form dari satu kalimat tidak perlu berpikir lama. Obrolan perlu, dan paling lama untuk saran, hitungan, soal, dan rujukan seperti "kayak kemarin".
    output_config: { effort: jenis !== "obrolan" ? "low" : adaLampiran || mintaSaran(ucapan) || merujuk(ucapan) ? "high" : "medium" },
    system: ingatkan(perintah),
    messages: [{ role: "user", content: adaLampiran ? [...lampiran, { type: "text", text: isi }] : isi }]
  }, opsi));
  if (!lengkap && !adaLampiran && mintaPanduan(teks)) return tanyaAI(kunci, ucapan, waktu, jenis, true, opsi);
  const hasil = KEMAMPUAN[jenis].baca(teks, waktu, ucapan);
  return jenis === "obrolan" ? lengkapiJam(hasil, ucapan, data, waktu) : hasil;
}

// Bagian perintah yang selalu sama ditandai supaya diingat AI selama beberapa menit
function ingatkan(perintah) {
  const batas = perintah.indexOf(SEKARANG);
  if (batas < 0) return perintah;
  return [{ type: "text", text: perintah.slice(0, batas), cache_control: { type: "ephemeral" } }, { type: "text", text: perintah.slice(batas) }];
}

function kiraToken({ system, messages: [{ content }] }) {
  const bagian = typeof content === "string" ? [{ text: content }] : content;
  return Math.round(bagian.reduce((n, b) => n + (b.text?.length ?? 20000), JSON.stringify(system).length) / 3.5);
}

// AI tidak menentu: biasanya mulai menjawab dalam 1 sampai 2 detik, tetapi kadang macet belasan detik, juga di tengah tulisan.
// Jika diam terlalu lama, pertanyaan yang sama dikirim sekali lagi. Yang lebih dulu selesai dipakai, yang lain dihentikan.
const TELAT = 3000;   // ms tanpa kata baru

export function mintaTeks(kunci, permintaan, opsi, telat = TELAT, minta = mintaSekali) {
  if (typeof permintaan.messages[0].content !== "string") return minta(kunci, permintaan, opsi);   // lampiran memang lama dibaca
  const pemutus = new AbortController();
  const sinyal = AbortSignal.any([opsi.sinyal, pemutus.signal].filter(Boolean));
  return new Promise((selesai, batal) => {
    let jam, berjalan = 0, cadangan = false, terpanjang = 0;
    const akhiri = (cara, isi) => {
      cara(isi);
      clearTimeout(jam);
      pemutus.abort();
    };
    const awasi = () => {
      clearTimeout(jam);
      if (!cadangan && !pemutus.signal.aborted) jam = setTimeout(() => { cadangan = true; jalankan(); }, telat);
    };
    const jalankan = () => {
      berjalan++;
      minta(kunci, permintaan, {
        ...opsi, sinyal,
        saatTeks: (teks) => {
          awasi();
          if (pemutus.signal.aborted || teks.length <= terpanjang) return;   // yang ditampilkan selalu yang paling jauh
          terpanjang = teks.length;
          opsi.saatTeks?.(teks);
        }
      }).then((teks) => akhiri(selesai, teks), (err) => { if (--berjalan === 0) akhiri(batal, err); });
    };
    jalankan();
    awasi();
  });
}

async function mintaSekali(kunci, permintaan, { sinyal, saatTeks, pemakaian = { token: 0 } }) {
  const ai = new Anthropic({
    apiKey: kunci, authToken: null, baseURL: "https://api.fableaiapi.com", timeout: typeof permintaan.messages[0].content === "string" ? 45000 : 60000, maxRetries: 2   // server AI yang penuh dicoba lagi otomatis
  });
  const aliran = ai.messages.stream({ model: "claude-sonnet-5-6", ...permintaan }, { signal: sinyal });
  if (saatTeks) aliran.on("text", (potongan, teks) => saatTeks(teks));
  const jawaban = await aliran.finalMessage().catch((err) => {
    pemakaian.token += kiraToken(permintaan);   // dibatalkan atau gagal: dikira-kira dari panjangnya
    throw err;
  });
  const { input_tokens, output_tokens, cache_read_input_tokens, cache_creation_input_tokens } = jawaban.usage;
  pemakaian.token += input_tokens + output_tokens + (cache_read_input_tokens || 0) + (cache_creation_input_tokens || 0);
  return jawaban.content.filter((b) => b.type === "text").map((b) => b.text).join("");
}
