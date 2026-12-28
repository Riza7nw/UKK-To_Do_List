// =========================================================
// ulang.js — hitungan tugas berulang (tanpa halaman & database, supaya mudah diuji)
// Field pada tugas: ulang        "tidak" | "harian" | "harikerja" | "mingguan" | "bulanan"
//                   ulangTanggal tanggal asli untuk bulanan (31 tetap diingat walau lewat Februari)
//                   penerus      id tugas berikutnya, diisi setelah tugas ini selesai
// =========================================================
import { kunciTanggal, sudahLewat } from "./bantu.js";

export function berulang(t) {
  return Boolean(t.ulang) && t.ulang !== "tidak";
}

// Teks untuk badge, contoh: "Tiap Senin", "Tiap tanggal 1"
export function teksUlang(t) {
  if (t.ulang === "harian") return "Tiap hari";
  if (t.ulang === "harikerja") return "Senin–Jumat";
  if (t.ulang === "mingguan") return "Tiap " + keTanggal(t.deadline).toLocaleDateString("id-ID", { weekday: "long" });
  return "Tiap tanggal " + tanggalAsli(t);
}

// Deadline berikutnya: setelah deadline sekarang, dan tidak di masa lalu.
// Contoh: tugas harian yang telat 3 hari langsung lanjut ke hari ini.
export function deadlineBerikutnya(t, hariIni) {
  let langkah = 1;
  let berikut = majukan(t, langkah);
  while (berikut < hariIni) {
    langkah++;
    berikut = majukan(t, langkah);
  }
  return berikut;
}

// Deadline setelah maju sekian kali
function majukan(t, langkah) {
  const tanggal = keTanggal(t.deadline);

  if (t.ulang === "bulanan") {
    tanggal.setDate(1);
    tanggal.setMonth(tanggal.getMonth() + langkah);
    const hariTerakhir = new Date(tanggal.getFullYear(), tanggal.getMonth() + 1, 0).getDate();
    tanggal.setDate(Math.min(tanggalAsli(t), hariTerakhir));   // 31 → 28 di Februari
  } else if (t.ulang === "mingguan") {
    tanggal.setDate(tanggal.getDate() + 7 * langkah);
  } else if (t.ulang === "harikerja") {
    for (let i = 0; i < langkah; i++) {
      do {
        tanggal.setDate(tanggal.getDate() + 1);
      } while (tanggal.getDay() === 0 || tanggal.getDay() === 6);   // lewati Minggu & Sabtu
    }
  } else {
    tanggal.setDate(tanggal.getDate() + langkah);
  }
  return kunciTanggal(tanggal);
}

// Tanggal baru untuk tugas yang terlambat: hari ini, atau besok jika jamnya sudah lewat.
// Yang berulang tiap minggu atau Senin–Jumat tetap di harinya sendiri.
export function jadwalUlang(t, sekarang) {
  const deadline = kunciTanggal(sekarang);
  const besok = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate() + 1);
  const paling = sudahLewat({ deadline, jam: t.jam }, sekarang) ? kunciTanggal(besok) : deadline;
  return ["mingguan", "harikerja"].includes(t.ulang) ? deadlineBerikutnya(t, paling) : paling;
}

// Berapa kali berturut-turut tugas berulang selesai tepat waktu sebelum tugas ini, tanpa ada yang terlewat.
// sebelum = Map dari id penerus ke tugas yang digantikannya, waktuSelesai(t) = Date atau null
export function hitungRuntutan(t, sebelum, waktuSelesai) {
  let jumlah = 0;
  for (let ini = t, lalu; (lalu = sebelum.get(ini.id)) && jumlah < 1000; ini = lalu) {
    const waktu = waktuSelesai(lalu);
    const terlewat = ini.deadline > deadlineBerikutnya(lalu, lalu.deadline);
    if (!lalu.selesai || waktu === null || sudahLewat(lalu, waktu) || terlewat) break;
    jumlah++;
  }
  return jumlah;
}

// Isi tugas berikutnya: sama, tapi deadline baru dan semua langkah belum dicentang
export function buatPenerus(t, hariIni) {
  return {
    judul: t.judul,
    deskripsi: t.deskripsi || "",
    prioritas: t.prioritas,
    kategori: t.kategori,
    deadline: deadlineBerikutnya(t, hariIni),
    jam: t.jam || null,
    ulang: t.ulang,
    ulangTanggal: tanggalAsli(t),
    modal: t.modal || 0,
    modalKantong: t.modalKantong || null,
    subtugas: (t.subtugas || []).map((s) => ({ ...s, selesai: false }))
  };
}

function tanggalAsli(t) {
  return t.ulangTanggal || keTanggal(t.deadline).getDate();
}

function keTanggal(kunci) {
  return new Date(kunci + "T00:00:00");
}
