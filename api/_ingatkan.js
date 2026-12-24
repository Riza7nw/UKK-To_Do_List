import { FieldValue } from "firebase-admin/firestore";
import { alamatAman, susunPesan, tanggalWIB } from "./_susun.js";

const MAKS_PERANGKAT = 10;   // per pengguna

// Kirim pengingat ke semua perangkat satu pengguna (dok = dokumen users/{uid}). Hasilnya jumlah yang terkirim.
export async function ingatkan(dok, waktu, kirim) {
  if (Object.keys(dok.data().perangkat || {}).length === 0) {
    await dok.ref.update({ pengingat: false });
    return 0;
  }

  const tugas = await dok.ref.collection("tasks").where("deadline", "<=", tanggalWIB(waktu, 1)).get();
  const pesan = susunPesan(tugas.docs.map((t) => t.data()), waktu);
  if (pesan === null) return 0;
  return kirimKePerangkat(dok, pesan, kirim, 12 * 60 * 60);
}

// berlaku = berapa detik notifikasi masih dicoba dikirim jika HP sedang mati
export async function kirimKePerangkat(dok, pesan, kirim, berlaku) {
  const perangkat = Object.entries(dok.data().perangkat || {}).slice(0, MAKS_PERANGKAT);
  const terkirim = await Promise.all(perangkat.map(async ([id, data]) => {
    if (!alamatAman(data.endpoint)) return 0;
    try {
      await kirim(
        { endpoint: data.endpoint, keys: { p256dh: data.p256dh, auth: data.auth } },
        JSON.stringify(pesan),
        { TTL: berlaku, urgency: "high", timeout: 8000 }
      );
      return 1;
    } catch (err) {
      // 404 / 410 = aplikasi sudah dihapus atau izin dicabut → lupakan perangkat ini
      if (err.statusCode === 404 || err.statusCode === 410) {
        await dok.ref.update({ ["perangkat." + id]: FieldValue.delete() });
      } else {
        console.error("Notifikasi gagal:", err.statusCode || err.message);
      }
      return 0;
    }
  }));
  return terkirim.reduce((a, b) => a + b, 0);
}
