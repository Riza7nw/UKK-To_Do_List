// =========================================================
// ringkasan.js — ringkasan tugas dan uangnya untuk asisten AI (tanpa halaman, supaya mudah diuji)
// Yang bisa dihitung pasti (nama hari, total saldo, sisa uang) dihitung di sini, supaya AI tidak menebak.
// =========================================================
import { bandingkanWaktu, diSampah, kunciTanggal, sedangDikerjakan, sudahLewat } from "./bantu.js";
import { berulang } from "./ulang.js";
import { formatRupiah } from "./uang.js";

const MAKS_TUGAS = 40;

// "2026-12-29" → "2026-12-29 (besok, Selasa)"
export function sebutHari(tanggal, sekarang) {
  const hari = new Date(tanggal + "T00:00:00Z").toLocaleDateString("id-ID", { weekday: "long", timeZone: "UTC" });
  const selisih = Math.round((Date.parse(tanggal) - Date.parse(kunciTanggal(sekarang))) / (24 * 60 * 60 * 1000));
  const dekat = { "-1": "kemarin", 0: "hari ini", 1: "besok", 2: "lusa" }[selisih] || (selisih < 0 ? -selisih + " hari lalu" : selisih + " hari lagi");
  return tanggal + " (" + dekat + ", " + hari + ")";
}

export function ringkasTugas(semuaTugas, kantong, sekarang) {
  const waktu = (t) => (t.deadline ? sebutHari(t.deadline, sekarang) + (t.jam ? " jam " + t.jam : "") : "tanpa tanggal");
  const aktif = semuaTugas.filter((t) => !t.selesai && !diSampah(t)).sort(bandingkanWaktu);
  const selesai = semuaTugas.filter((t) => t.selesai && !diSampah(t)).sort(bandingkanWaktu).slice(-5);
  const baris = aktif.slice(0, MAKS_TUGAS).map((t) => "- " + [
    t.judul, waktu(t), "prioritas " + t.prioritas, t.kategori, sudahLewat(t, sekarang) && "TERLAMBAT", sedangDikerjakan(t) && "sedang dikerjakan",
    berulang(t) && "berulang " + t.ulang, t.modal > 0 && "butuh " + formatRupiah(t.modal), t.deskripsi && "catatan: " + t.deskripsi.slice(0, 80),
    (t.subtugas || []).length > 0 && "langkah: " + t.subtugas.slice(0, 12).map((s) => (s.selesai ? "[x] " : "[ ] ") + s.teks + (s.jam ? " jam " + s.jam : "")).join("; ")
  ].filter(Boolean).join(" | "));

  const jumlah = (daftar, nama) => daftar.reduce((n, x) => n + (x[nama] || 0), 0);
  const saldo = jumlah(kantong, "saldo"), butuh = jumlah(aktif, "modal");
  return ["Tugas belum selesai (" + aktif.length + (aktif.length > MAKS_TUGAS ? ", ini yang terdekat" : "") + "):", ...baris,
    selesai.length > 0 && "Sudah selesai: " + selesai.map((t) => t.judul + " (" + (t.deadline || "tanpa tanggal") + ")").join("; "),
    kantong.length > 0 && "Total saldo semua kantong " + formatRupiah(saldo) + "; dibutuhkan semua tugas di atas " + formatRupiah(butuh)
      + "; uang bebas setelah kebutuhan itu " + (saldo < butuh ? "tidak ada, kurang " + formatRupiah(butuh - saldo) : formatRupiah(saldo - butuh))
  ].filter(Boolean).join("\n");
}
