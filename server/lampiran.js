// =========================================================
// _lampiran.js — memeriksa foto dan dokumen yang dikirim ke obrolan asisten.
// Di server lampiran hanya diteruskan ke AI, tidak disimpan. Salinannya ada di perangkat pengirim (public/js/simpan-lampiran.js).
// =========================================================
import { inflateSync } from "node:zlib";

const MAKS_LAMPIRAN = 4;
const MAKS_UKURAN = 4200000;   // huruf base64 semuanya. Vercel menolak kiriman di atas 4,5 MB
const MAKS_TEKS = 20000;       // huruf per dokumen
const MAKS_HALAMAN = 20;       // tiap halaman PDF dibayar seperti satu gambar
const MAKS_BONGKAR = 40;       // bagian PDF yang dibuka untuk menghitung halamannya. Lebih dari ini ditolak, supaya server tidak dibuat sibuk
const AWALAN = { "image/jpeg": "/9j/", "image/png": "iVBORw0KGgo", "image/webp": "UklGR" };

// Hasilnya { isi: [bagian pesan untuk AI] } atau { pesan: alasan ditolak }
export function bacaLampiran(daftar) {
  if (daftar === undefined) return { isi: [] };
  if (!Array.isArray(daftar) || daftar.length > MAKS_LAMPIRAN) return { pesan: "Paling banyak " + MAKS_LAMPIRAN + " lampiran" };
  let ukuran = 0;
  const isi = [];
  for (const l of daftar) {
    const nama = String(l?.nama ?? "").replace(/[\r\n"]+/g, " ").slice(0, 60);
    if (l?.jenis === "teks" && typeof l.teks === "string" && l.teks.trim() !== "") {
      isi.push({ type: "text", text: "LAMPIRAN \"" + nama + "\":\n" + l.teks.slice(0, MAKS_TEKS) + "\n(akhir lampiran)" });
      continue;
    }
    if (typeof l?.data !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(l.data)) return { pesan: "Lampirannya tidak bisa dibaca" };
    ukuran += l.data.length;
    if (ukuran > MAKS_UKURAN) return { pesan: "Lampirannya terlalu besar" };
    if (l.jenis === "gambar" && Object.hasOwn(AWALAN, l.tipe) && l.data.startsWith(AWALAN[l.tipe])) {
      isi.push({ type: "image", source: { type: "base64", media_type: l.tipe, data: l.data } });
    } else if (l.jenis === "pdf" && l.data.startsWith("JVBERi")) {
      if (hitungHalaman(Buffer.from(l.data, "base64")) > MAKS_HALAMAN) return { pesan: "PDF-nya paling banyak " + MAKS_HALAMAN + " halaman" };
      isi.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: l.data } });
    } else return { pesan: "Lampirannya tidak bisa dibaca" };
  }
  return { isi };
}

// Daftar halamannya bisa tertulis langsung, atau di dalam bagian PDF yang dipadatkan
export function hitungHalaman(pdf) {
  const HALAMAN = /\/Type\s*\/Page(?![a-z])/gi;
  const teks = pdf.toString("latin1");
  let banyak = (teks.match(HALAMAN) || []).length;
  let dibongkar = 0;
  for (const cocok of teks.matchAll(/\/ObjStm[\s\S]{0,300}?stream\r?\n/g)) {
    if (++dibongkar > MAKS_BONGKAR) return Infinity;
    const mulai = cocok.index + cocok[0].length;
    const akhir = teks.indexOf("endstream", mulai);
    try {
      banyak += (inflateSync(pdf.subarray(mulai, akhir), { maxOutputLength: 5000000 }).toString("latin1").match(HALAMAN) || []).length;
    } catch (err) { /* bagian yang rusak dilewati */ }
  }
  return banyak;
}
