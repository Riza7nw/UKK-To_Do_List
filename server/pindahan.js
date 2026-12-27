// Menyalin data satu pengguna dari Firestore (database lama) ke Supabase, sekali saja.
// Data di Firestore tidak diubah dan tidak dihapus.
import { keKolom } from "../public/js/kolom.js";

const PROFIL = ["nama", "email", "created_at", "nomor_terakhir", "batas_mingguan", "batas_periode", "batas_persen", "batas_diingatkan", "aset", "rekor_uang",
  "capaian_level", "asisten_lihat_data", "riwayat_obrolan", "pengingat", "perangkat", "fokus"];

// { selesaiPada: Timestamp } → { selesai_pada: "2026-..." }
export function keBaris(data, id) {
  const baris = id === undefined ? {} : { id };
  for (const [nama, nilai] of Object.entries(data)) {
    baris[keKolom(nama)] = typeof nilai?.toDate === "function" ? nilai.toDate().toISOString() : nilai;
  }
  return baris;
}

// Semua akun yang punya data lama. Yang sudah disalin dilewati, jadi aman dijalankan ulang.
export async function pindahkanSemua(firestore, db) {
  const hasil = { disalin: 0, sudahPernah: 0, gagal: 0 };
  for (const { id } of await firestore.collection("users").listDocuments()) {
    try {
      hasil[await pindahkan(firestore, db, id, true) ? "disalin" : "sudahPernah"]++;
    } catch (err) {
      hasil.gagal++;
      console.error("Satu akun gagal disalin:", err.message);
    }
  }
  return hasil;
}

// Jumlah data di Firestore, untuk dicocokkan dengan isi Supabase
export async function hitungAsal(firestore) {
  const akun = await firestore.collection("users").listDocuments();
  const ambil = async (nama) => (await Promise.all(akun.map((ref) => ref.collection(nama).get()))).flatMap((h) => h.docs.map((d) => d.data()));
  const [tugas, kantong, transaksi] = await Promise.all(["tasks", "kantong", "transaksi"].map(ambil));
  const total = (daftar, nama) => daftar.reduce((n, d) => n + (d[nama] || 0), 0);
  return { akun: akun.length, tugas: tugas.length, selesai: tugas.filter((t) => t.selesai).length, kantong: kantong.length, saldo: total(kantong, "saldo"),
    transaksi: transaksi.length, jumlah: total(transaksi, "jumlah") };
}

// Hasilnya true jika baru disalin, false jika sudah pernah, null jika akun ini belum boleh menyimpan data
export async function pindahkan(firestore, db, uid, terverifikasi) {
  const ref = firestore.collection("users").doc(uid);
  const [profil, ...daftar] = await Promise.all([ref.get(), ...["tasks", "kantong", "transaksi"].map((n) => ref.collection(n).get())]);
  if (!profil.exists && !terverifikasi) return null;

  const isi = keBaris(profil.data() || {});
  const dibuang = Object.keys(isi).filter((k) => !PROFIL.includes(k));
  if (dibuang.length > 0) console.warn("Kolom profil tidak dikenal:", dibuang.join(", "));
  const [tugas, kantong, transaksi] = daftar.map((d) => d.docs.map((x) => keBaris(x.data(), x.id)));
  return db.panggil("pindahkan", {
    uid, profil: Object.fromEntries(Object.entries(isi).filter(([k]) => PROFIL.includes(k))),
    daftar_tugas: tugas, daftar_kantong: kantong, daftar_transaksi: transaksi
  });
}
