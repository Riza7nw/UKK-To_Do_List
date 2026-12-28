// =========================================================
// percakapan.js — judul dan urutan daftar percakapan di chat asisten (tanpa halaman, supaya mudah diuji)
// percakapan = { id, judul, disematkan, diubah: jam terakhir mengobrol dalam ms }
// =========================================================
import { kunciTanggal } from "./bantu.js";

export const MAKS_JUDUL = 80;
const JUDUL_OTOMATIS = 48;

// Judulnya dari pesan pertama pengguna, dipotong di akhir kata
export function judulDari(riwayat) {
  const pesan = riwayat.find((r) => r.dari === "aku");
  const teks = rapikanJudul(pesan?.teks || "");
  if (teks === "") return "Percakapan baru";
  if (teks.length <= JUDUL_OTOMATIS) return teks;
  const potongan = teks.slice(0, JUDUL_OTOMATIS);
  return (potongan.includes(" ") ? potongan.slice(0, potongan.lastIndexOf(" ")) : potongan) + "…";
}

export function rapikanJudul(teks) {
  const rapi = teks.replace(/\s+/g, " ").trim().slice(0, MAKS_JUDUL).trim();
  return rapi.charAt(0).toUpperCase() + rapi.slice(1);
}

function namaKelompok(p, sekarang) {
  if (p.disematkan) return "Disematkan";
  const hari = Math.round((Date.parse(kunciTanggal(sekarang)) - Date.parse(kunciTanggal(new Date(p.diubah)))) / 86400000);
  if (hari <= 0) return "Hari ini";
  if (hari === 1) return "Kemarin";
  if (hari <= 7) return "7 hari terakhir";
  return new Date(p.diubah).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

// [{ nama: "Hari ini", isi: [percakapan] }], yang disematkan paling atas lalu yang terbaru
export function kelompokkan(daftar, sekarang, dicari = "") {
  const kata = dicari.toLowerCase().split(/\s+/).filter(Boolean);
  const hasil = [];
  daftar.filter((p) => kata.every((k) => p.judul.toLowerCase().includes(k)))
    .sort((a, b) => Number(b.disematkan) - Number(a.disematkan) || b.diubah - a.diubah)
    .forEach((p) => {
      const nama = namaKelompok(p, sekarang);
      if (hasil.at(-1)?.nama !== nama) hasil.push({ nama, isi: [] });
      hasil.at(-1).isi.push(p);
    });
  return hasil;
}
