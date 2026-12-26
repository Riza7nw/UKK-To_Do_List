// =========================================================
// harga.js — harga kripto, emas, dan kurs mata uang dalam rupiah, dari CoinGecko
// Yang diminta selalu daftar yang sama, jadi aset milik pengguna tidak ikut terkirim.
// Harga terakhir disimpan di perangkat supaya totalnya tetap tampil saat offline.
// =========================================================
import { DAFTAR_ASET, bacaHarga } from "./aset.js";

const ALAMAT = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,ondo-finance,pax-gold&vs_currencies=idr,usd,eur,sgd,myr,jpy,aud,gbp";
const KUNCI = "tugasku-harga";
const UMUR = 10 * 60 * 1000;   // harga lebih dari 10 menit → ambil lagi

let harga = {};
let waktu = 0;                 // kapan harga terakhir diambil
let sedangMemuat = null;
let dibutuhkan = false;
const pendengar = [];

try {
  const lama = JSON.parse(localStorage.getItem(KUNCI));
  if (lama && lama.waktu > 0) ({ harga, waktu } = lama);
  if (Object.keys(DAFTAR_ASET).some((kode) => !harga[kode])) waktu = 0;   // ada aset baru di daftar → ambil lagi
} catch (err) {
  // penyimpanan diblokir atau rusak → ambil dari internet saja
}

export const hargaTerakhir = () => ({ harga, waktu });
export const saatHargaBerubah = (aksi) => pendengar.push(aksi);

// Hanya dipanggil jika pengguna punya aset atau sedang membuka form aset
export function muatHarga() {
  dibutuhkan = true;
  if (sedangMemuat === null && Date.now() - waktu > UMUR) {
    sedangMemuat = ambilHarga().finally(() => { sedangMemuat = null; });
  }
  return sedangMemuat || Promise.resolve();
}

async function ambilHarga() {
  try {
    const jawaban = await fetch(ALAMAT, { signal: AbortSignal.timeout(10000) });
    if (!jawaban.ok) throw new Error("status " + jawaban.status);
    const baru = bacaHarga(await jawaban.json());
    if (Object.keys(baru).length === 0) throw new Error("jawaban kosong");
    harga = { ...harga, ...baru };
    waktu = Date.now();
    try { localStorage.setItem(KUNCI, JSON.stringify({ harga, waktu })); } catch (err) { /* berlaku untuk kunjungan ini saja */ }
  } catch (err) {
    console.info("Harga aset belum bisa diambil:", err.message);   // harga lama tetap dipakai
  }
  pendengar.forEach((aksi) => aksi());
}

const segarkan = () => { if (dibutuhkan && !document.hidden) muatHarga(); };
document.addEventListener("visibilitychange", segarkan);
window.addEventListener("online", segarkan);
