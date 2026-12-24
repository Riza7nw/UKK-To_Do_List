// Notifikasi batas belanja mingguan: sekali saat hampir habis (80%), sekali saat terlewati.
// Dipakai api/pengingat-batas.js (langsung setelah mencatat uang) dan api/pengingat.js (cadangan tiap pagi).
import { ringkasMinggu } from "../js/minggu.js";
import { formatRupiah, periksaBatas } from "../js/uang.js";
import { kirimKePerangkat } from "./_ingatkan.js";
import { tanggalWIB } from "./_susun.js";

// Pengingat apa yang harus dikirim? null = tidak ada.
// "tanda" disimpan di profil supaya tidak dikirim dua kali. Isinya memuat minggu dan batasnya,
// jadi minggu baru atau batas yang diubah bisa diingatkan lagi.
export function pengingatBatas(profil, minggu) {
  const batas = profil.batasMingguan;
  if (profil.pengingat !== true || !(batas > 0)) return null;
  const { tingkat, sisa } = periksaBatas(minggu.keluar, batas);
  if (tingkat === "aman") return null;

  const dasar = minggu.mulai + " " + batas + " ";
  const terkirim = profil.batasDiingatkan || "";
  if (terkirim === dasar + tingkat || terkirim === dasar + "lewat") return null;

  const terpakai = "Terpakai " + formatRupiah(minggu.keluar) + " dari " + formatRupiah(batas) + ". ";
  return {
    tanda: dasar + tingkat,
    pesan: {
      judul: tingkat === "lewat" ? "Batas belanja terlewati" : "Batas belanja hampir habis",
      isi: terpakai + (sisa < 0 ? "Lebih " + formatRupiah(-sisa) + "." : "Sisa " + formatRupiah(sisa) + " untuk minggu ini."),
      tag: "batas",
      halaman: "/keuangan.html"
    }
  };
}

// ref = dokumen users/{uid}. Hasilnya jumlah perangkat yang dikirimi.
export async function ingatkanBatas(db, ref, waktu, kirim) {
  const profil = await ref.get();
  if (!profil.exists || profil.data().pengingat !== true || !(profil.data().batasMingguan > 0)) return 0;

  const hariIni = new Date(tanggalWIB(waktu) + "T12:00:00");   // tanggal WIB, apa pun zona waktu servernya
  const [kosong] = ringkasMinggu([], [], hariIni, 1);
  const catatan = await ref.collection("transaksi")
    .where("tanggal", ">=", kosong.mulai).where("tanggal", "<=", kosong.sampai).get();
  const [minggu] = ringkasMinggu([], catatan.docs.map((d) => d.data()), hariIni, 1);

  // Tandai dulu, baru kirim: dua panggilan yang bersamaan tidak mengirim dua kali
  const ingat = await db.runTransaction(async (tx) => {
    const terbaru = await tx.get(ref);
    const perlu = terbaru.exists ? pengingatBatas(terbaru.data(), minggu) : null;
    if (perlu !== null) tx.update(ref, { batasDiingatkan: perlu.tanda });
    return perlu;
  });
  return ingat === null ? 0 : kirimKePerangkat(profil, ingat.pesan, kirim, 12 * 60 * 60);
}
