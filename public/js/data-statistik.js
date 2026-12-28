// =========================================================
// data-statistik.js — data untuk panel Statistik
// Tampilannya komponen React di komponen/PanelStatistik.jsx. File ini hanya mendengarkan database, harga aset,
// dan tombol sensor, lalu memberi tahu panel setiap ada yang berubah.
// =========================================================
import { kunciTanggal } from "./bantu.js";
import { db } from "./basisdata.js";
import { hitungKekayaan } from "./aset.js";
import { hargaTerakhir, muatHarga, saatHargaBerubah } from "./harga.js";
import { koleksiUang } from "./dompet.js";
import { rupiahLayar, sedangDisensor, siapkanSensor } from "./sensor.js";
import { bukaHalaman, tampilkanToast } from "./umum.js";
import { doc, onSnapshot } from "./basisdata.js";

let tugas = [];
let transaksi = [];      // semuanya, karena statistik tahunan melihat beberapa tahun ke belakang
let kantong = [];
let kategori = [];       // buatan pengguna
let aset;                // users/{uid}.aset
let siap = false;        // tugas atau transaksi sudah termuat
let potret = null;       // semua data saat ini. Selalu objek baru, supaya React tahu ada yang berubah
const pendengar = new Set();

// aksi(potret) dijalankan sekarang jika datanya sudah ada, lalu setiap ada perubahan. Hasilnya fungsi untuk berhenti.
export function pantauStatistik(aksi) {
  pendengar.add(aksi);
  if (potret !== null) aksi(potret);
  return () => pendengar.delete(aksi);
}

function umumkan() {
  if (!siap) return;
  potret = {
    tugas, transaksi, kantong, kategori, aset,
    harga: hargaTerakhir().harga,
    disensor: sedangDisensor(),
    rupiah: rupiahLayar,
    hariIni: kunciTanggal(new Date())
  };
  pendengar.forEach((aksi) => aksi(potret));
}

bukaHalaman((user) => {
  onSnapshot(koleksiUang(user.uid, "tasks"), (snap) => {
    tugas = snap.docs.map((d) => {
      const t = d.data({ serverTimestamps: "estimate" });
      const waktu = t.selesaiPada || t.updatedAt;   // tugas lama belum punya selesaiPada
      return { ...t, waktuSelesai: t.selesai && waktu ? new Date(waktu.toMillis()) : null };
    });
    siap = true;
    umumkan();
  }, gagalMuat);

  onSnapshot(koleksiUang(user.uid, "kantong"), (snap) => {
    kantong = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    umumkan();
  }, gagalMuat);

  onSnapshot(koleksiUang(user.uid, "kategori"), (snap) => {
    kategori = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    umumkan();
  }, gagalMuat);

  onSnapshot(doc(db, "users", user.uid), (snap) => {
    aset = snap.data()?.aset;
    if (hitungKekayaan([], aset, {}).aset.length > 0) muatHarga();
    umumkan();
  }, gagalMuat);
  saatHargaBerubah(umumkan);

  onSnapshot(koleksiUang(user.uid, "transaksi"), (snap) => {
    transaksi = snap.docs.map((x) => x.data());
    siap = true;
    umumkan();
  }, gagalMuat);
});

function gagalMuat(err) {
  tampilkanToast("Gagal memuat data: " + err.message, true);
}

// Aplikasi dibuka lagi setelah berganti hari → hitung ulang
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && potret !== null && potret.hariIni !== kunciTanggal(new Date())) umumkan();
});

siapkanSensor(umumkan);
