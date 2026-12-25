// =========================================================
// dompet.js — menyimpan transaksi ke Firestore
// Lokasi: users/{uid}/kantong/{id}    { nama, ikon, target, saldo, createdAt }
//         users/{uid}/transaksi/{id}  { jenis, jumlah, kantong, keKantong, tanggal, catatan, tugas, createdAt }
//         users/{uid}.aset            lihat aset.js
// Transaksi dan saldo kantong selalu ditulis dalam satu batch: berhasil semua atau gagal semua.
// =========================================================
import { db } from "./firebase.js";
import { pengaruh } from "./uang.js";
import { pengaruhAset } from "./aset.js";
import {
  collection, doc, increment, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export function koleksiUang(uid, nama) {
  return collection(db, "users", uid, nama);
}

// idKantong = kantong yang masih ada. Kantong yang sudah dihapus dilewati,
// karena mengubah dokumen yang tidak ada membuat seluruh batch gagal.
function ubahSaldo(batch, uid, t, arah, idKantong) {
  for (const [id, jumlah] of Object.entries(pengaruh(t))) {
    if (idKantong.includes(id)) {
      batch.update(doc(koleksiUang(uid, "kantong"), id), { saldo: increment(arah * jumlah) });
    }
  }
  const a = pengaruhAset(t);
  if (a !== null) {
    batch.set(doc(db, "users", uid), { aset: { [a.kode]: { unit: increment(arah * a.unit), modal: increment(arah * a.modal) } } }, { merge: true });
  }
}

export function tulisTransaksi(batch, uid, id, t, idKantong) {
  const koleksi = koleksiUang(uid, "transaksi");
  const ref = id ? doc(koleksi, id) : doc(koleksi);   // tanpa id → dibuatkan otomatis
  // Saat offline, waktu server baru terisi ketika tersambung lagi, jadi dipakai jam perangkat
  const createdAt = navigator.onLine ? serverTimestamp() : new Date();
  batch.set(ref, { keKantong: null, catatan: "", tugas: null, ...t, createdAt });
  ubahSaldo(batch, uid, t, 1, idKantong);
}

export function buangTransaksi(batch, uid, id, t, idKantong) {
  batch.delete(doc(koleksiUang(uid, "transaksi"), id));
  ubahSaldo(batch, uid, t, -1, idKantong);
}

// Ubah isi satu catatan: pengaruh yang lama dibatalkan, yang baru diterapkan
export function gantiTransaksi(batch, uid, id, lama, baru, idKantong) {
  batch.update(doc(koleksiUang(uid, "transaksi"), id), { keKantong: null, ...baru });
  ubahSaldo(batch, uid, lama, -1, idKantong);
  ubahSaldo(batch, uid, baru, 1, idKantong);
}

// Minta server memeriksa batas belanja mingguan dan mengirim notifikasi jika perlu.
// Jika gagal atau offline, pengingat pagi yang mengirimnya.
export async function kabariBatas(user) {
  if (!navigator.onLine) return;
  try {
    await fetch("/api/pengingat-batas", { method: "POST", headers: { Authorization: "Bearer " + await user.getIdToken() } });
  } catch (err) {
    console.warn("Notifikasi batas:", err);
  }
}
