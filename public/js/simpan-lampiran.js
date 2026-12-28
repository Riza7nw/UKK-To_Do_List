// =========================================================
// simpan-lampiran.js — salinan foto dan dokumen yang dikirim ke asisten, supaya masih bisa dibuka
// setelah aplikasi ditutup. Hanya ada di perangkat ini (IndexedDB), tidak dikirim ke database TugasKu.
// kunci = "uid/waktu pesannya", isinya semua lampiran di pesan itu.
// =========================================================
const NAMA = "lampiran";

function bukaTempat() {
  return new Promise((selesai, gagal) => {
    const minta = indexedDB.open("tugasku-lampiran", 1);
    minta.onupgradeneeded = () => minta.result.createObjectStore(NAMA);
    minta.onsuccess = () => selesai(minta.result);
    minta.onerror = () => gagal(minta.error);
  });
}

async function kerjakan(cara, aksi) {
  const tempat = await bukaTempat();
  try {
    return await new Promise((selesai, gagal) => {
      const transaksi = tempat.transaction(NAMA, cara);
      const hasil = aksi(transaksi.objectStore(NAMA));
      transaksi.oncomplete = () => selesai(hasil?.result);
      transaksi.onerror = transaksi.onabort = () => gagal(transaksi.error);
    });
  } finally {
    tempat.close();
  }
}

// Penyimpanan bisa penuh atau diblokir. Chatnya tetap jalan, hanya fotonya tidak ada lagi nanti.
const cobaSaja = (janji) => janji.catch((err) => console.warn("Salinan lampiran:", err));

const MAKS_PESAN = 100;   // pesan berlampiran yang disimpan di perangkat ini

export function simpanLampiran(kunci, daftar) {
  const isi = daftar.map(({ data, ...l }) => (l.pratinjau ? l : { ...l, data }));   // data foto sama dengan pratinjaunya
  const milik = kunci.slice(0, kunci.lastIndexOf("/") + 1);
  return cobaSaja(kerjakan("readwrite", (tempat) => {
    tempat.put(isi, kunci);
    const semua = tempat.getAllKeys();
    semua.onsuccess = () => semua.result.filter((k) => k.startsWith(milik)).sort().slice(0, -MAKS_PESAN).forEach((k) => tempat.delete(k));   // yang terlama
  }));
}

// Hasilnya undefined jika tidak ada di perangkat ini
export const ambilLampiran = (kunci) => cobaSaja(kerjakan("readonly", (tempat) => tempat.get(kunci)));

// Buang lampiran dari pesan yang dihapus
export const buangLampiran = (daftarKunci) => cobaSaja(kerjakan("readwrite", (tempat) => daftarKunci.forEach((kunci) => tempat.delete(kunci))));

// Saat logout, supaya tidak tertinggal di perangkat yang dipakai bersama
export const hapusSemuaLampiran = () => cobaSaja(kerjakan("readwrite", (tempat) => tempat.clear()));
