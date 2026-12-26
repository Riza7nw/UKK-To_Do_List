// =========================================================
// _susun.js — menyusun isi pengingat (tanpa database, supaya mudah diuji)
// Nama file diawali "_" agar tidak menjadi alamat publik di Vercel.
// =========================================================

import { bandingkanWaktu, formatJam } from "../public/js/bantu.js";

// Tanggal di Indonesia (WIB) dalam format field deadline: "2026-12-24"
export function tanggalWIB(waktu, tambahHari = 0) {
  const geser = new Date(waktu.getTime() + tambahHari * 24 * 60 * 60 * 1000);
  return geser.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

// Hasilnya null jika tidak ada yang perlu diingatkan hari ini
export function susunPesan(tugas, waktu) {
  const kemarin = tanggalWIB(waktu, -1);
  const hariIni = tanggalWIB(waktu);
  const besok = tanggalWIB(waktu, 1);

  const aktif = tugas.filter((t) => t.deadline && !t.selesai && !t.dihapus);
  const untukHariIni = aktif.filter((t) => t.deadline === hariIni);
  const untukBesok = aktif.filter((t) => t.deadline === besok);
  const terlambat = aktif.filter((t) => t.deadline < hariIni);

  // Tugas terlambat hanya memicu pengingat sehari setelah deadline-nya, supaya tidak
  // muncul terus setiap pagi. Jumlahnya tetap disebut bila ada pengingat lain.
  const baruTerlambat = terlambat.some((t) => t.deadline === kemarin);
  if (untukHariIni.length === 0 && untukBesok.length === 0 && !baruTerlambat) return null;

  const baris = [];
  if (untukHariIni.length > 0) baris.push("Hari ini: " + daftarJudul(untukHariIni));
  if (untukBesok.length > 0) baris.push("Besok: " + daftarJudul(untukBesok));
  if (terlambat.length > 0) baris.push("Terlambat: " + terlambat.length + " tugas");

  let judul = terlambat.length + " tugas terlambat";
  if (untukHariIni.length > 0) {
    judul = untukHariIni.length + " deadline hari ini";
  } else if (untukBesok.length > 0) {
    judul = untukBesok.length + " deadline besok";
  }

  return { judul: judul, isi: baris.join("\n"), lencana: untukHariIni.length + terlambat.length };
}

// "15.00 Meeting (modal Rp150.000), Latihan soal, +2 lagi"
function daftarJudul(tugas) {
  const judul = [...tugas].sort(bandingkanWaktu).slice(0, 2).map((t) => {
    const jam = t.jam ? formatJam(String(t.jam)) + " " : "";
    const modal = t.modal > 0 ? " (modal Rp" + Number(t.modal).toLocaleString("id-ID") + ")" : "";
    return jam + String(t.judul).slice(0, 60) + modal;
  });
  if (tugas.length > 2) judul.push("+" + (tugas.length - 2) + " lagi");
  return judul.join(", ");
}

// Alamat kirim berasal dari data pengguna. Hanya layanan notifikasi resmi yang diterima,
// supaya server tidak bisa disuruh menghubungi alamat lain.
const LAYANAN_RESMI = ["push.apple.com", "fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com"];

export function alamatAman(endpoint) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:"
        && LAYANAN_RESMI.some((host) => url.hostname === host || url.hostname.endsWith("." + host));
  } catch {
    return false;
  }
}
