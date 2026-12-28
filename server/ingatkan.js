import { alamatAman, susunPesan, tanggalWIB } from "./susun.js";

const MAKS_PERANGKAT = 10;   // per pengguna

// Kirim pengingat ke semua perangkat satu pengguna (profil = barisnya di tabel pengguna). Hasilnya jumlah yang terkirim.
export async function ingatkan(db, profil, waktu, kirim) {
  if (Object.keys(profil.perangkat || {}).length === 0) {
    await db.ubah("pengguna", { id: "eq." + profil.id }, { pengingat: false });
    return 0;
  }

  const tugas = await db.baca("tugas", { pengguna: "eq." + profil.id, deadline: "lte." + tanggalWIB(waktu, 1) });
  const utang = await db.baca("utang", { pengguna: "eq." + profil.id, jatuh_tempo: ["gte." + tanggalWIB(waktu, -1), "lte." + tanggalWIB(waktu, 1)] });
  const pesan = susunPesan(tugas, waktu, utang);
  if (pesan === null) return 0;
  return kirimKePerangkat(db, profil, pesan, kirim, 12 * 60 * 60);
}

// berlaku = berapa detik notifikasi masih dicoba dikirim jika HP sedang mati
export async function kirimKePerangkat(db, profil, pesan, kirim, berlaku) {
  const mati = [];
  const perangkat = Object.entries(profil.perangkat || {}).slice(0, MAKS_PERANGKAT);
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
        mati.push(id);
      } else {
        console.error("Notifikasi gagal:", err.statusCode || err.message);
      }
      return 0;
    }
  }));
  if (mati.length > 0) {
    const [terbaru] = await db.baca("pengguna", { id: "eq." + profil.id });   // perangkat lain bisa saja baru mendaftar
    const sisa = Object.fromEntries(Object.entries(terbaru?.perangkat || {}).filter(([id]) => !mati.includes(id)));
    await db.ubah("pengguna", { id: "eq." + profil.id }, { perangkat: sisa });
  }
  return terkirim.reduce((a, b) => a + b, 0);
}
