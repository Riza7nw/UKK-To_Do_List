// Pengingat menjelang jam tugas: 10 menit sebelumnya dan tepat pada jamnya.
// Dijalankan tiap menit oleh api/pengingat-jam.js.
import { formatJam } from "../public/js/bantu.js";
import { kirimKePerangkat } from "./ingatkan.js";

const MENIT = 60 * 1000;
const SEBELUM = 10;     // menit sebelum jam tugas
const TOLERANSI = 5;    // penjadwal bisa terlambat, jadi sampai 5 menit sesudahnya masih dikirim

// Rentang tugas yang perlu dilihat sekarang, dipisah per tanggal (menjelang tengah malam ada dua tanggal)
export function rentangJam(waktu) {
  const awal = tanggalJamWIB(waktu.getTime() - TOLERANSI * MENIT);
  const akhir = tanggalJamWIB(waktu.getTime() + SEBELUM * MENIT);
  if (awal.tanggal === akhir.tanggal) return [{ tanggal: awal.tanggal, dari: awal.jam, sampai: akhir.jam }];
  return [
    { tanggal: awal.tanggal, dari: awal.jam, sampai: "23:59" },
    { tanggal: akhir.tanggal, dari: "00:00", sampai: akhir.jam }
  ];
}

function tanggalJamWIB(ms) {
  const [tanggal, jam] = new Date(ms + 7 * 60 * MENIT).toISOString().split("T");   // WIB = UTC+7, tanpa jam musim panas
  return { tanggal: tanggal, jam: jam.slice(0, 5) };
}

// Pengingat apa yang harus dikirim untuk tugas ini sekarang? null = tidak ada.
// "tanda" disimpan di tugas supaya tidak dikirim dua kali. Jika jamnya diubah, tandanya ikut
// berbeda sehingga jadwal yang baru tetap diingatkan.
export function pengingatJam(t, waktu) {
  if (t.selesai || t.dihapus || !t.deadline || !t.jam) return null;
  const jadwal = t.deadline + " " + t.jam;
  const sisa = Math.ceil((Date.parse(t.deadline + "T" + t.jam + ":00+07:00") - waktu.getTime()) / MENIT);
  if (!(sisa <= SEBELUM && sisa >= -TOLERANSI)) return null;

  const jenis = sisa > 0 ? "awal" : "tepat";
  const terkirim = t.diingatkan || "";
  if (terkirim === jadwal + " " + jenis || terkirim === jadwal + " tepat") return null;

  const modal = t.modal > 0 ? "\nModal Rp" + Number(t.modal).toLocaleString("id-ID") : "";
  return {
    tanda: jadwal + " " + jenis,
    pesan: {
      judul: jenis === "awal" ? sisa + " menit lagi" : "Sekarang waktunya",
      isi: formatJam(t.jam) + " " + String(t.judul).slice(0, 100) + modal
    }
  };
}

// Kirim semua pengingat yang waktunya tiba. Hasilnya { terkirim, gagal }.
export async function ingatkanJam(db, waktu, kirim) {
  const hasilCari = await Promise.all(rentangJam(waktu).map((r) =>
    db.collectionGroup("tasks").where("deadline", "==", r.tanggal)
      .where("jam", ">=", r.dari).where("jam", "<=", r.sampai).get()));
  const tugas = hasilCari.flatMap((h) => h.docs).filter((dok) => pengingatJam(dok.data(), waktu) !== null);

  const hasil = await Promise.allSettled(tugas.map((dok) => ingatkanSatu(db, dok.ref, waktu, kirim)));
  const gagal = hasil.filter((h) => h.status === "rejected");
  gagal.forEach((h) => console.error("Pengingat jam gagal:", h.reason));
  return { terkirim: hasil.reduce((jumlah, h) => jumlah + (h.value || 0), 0), gagal: gagal.length };
}

async function ingatkanSatu(db, ref, waktu, kirim) {
  const pemilik = await ref.parent.parent.get();
  if (!pemilik.exists || pemilik.data().pengingat !== true) return 0;

  // Tandai dulu, baru kirim: dua panggilan yang bersamaan tidak mengirim dua kali
  const ingat = await db.runTransaction(async (tx) => {
    const terbaru = await tx.get(ref);
    const perlu = terbaru.exists ? pengingatJam(terbaru.data(), waktu) : null;
    if (perlu !== null) tx.update(ref, { diingatkan: perlu.tanda });
    return perlu;
  });
  if (ingat === null) return 0;
  // Tag per tugas: pengingat "tepat" menggantikan yang "10 menit lagi", tugas lain tidak tertimpa
  return kirimKePerangkat(pemilik, { ...ingat.pesan, tag: "tugas-" + ref.id }, kirim, 10 * 60);
}
