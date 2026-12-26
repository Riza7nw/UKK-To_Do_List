// Notifikasi batas belanja: sekali saat mencapai persen pilihan pengguna, sekali saat terlewati.
// Dipakai api/pengingat-batas.js (langsung setelah mencatat uang) dan api/pengingat.js (cadangan tiap pagi).
import { PERIODE, bacaPeriode, belanjaPeriode } from "../public/js/minggu.js";
import { bacaPersen, formatRupiah, periksaBatas } from "../public/js/uang.js";
import { kirimKePerangkat } from "./ingatkan.js";
import { tanggalWIB } from "./susun.js";

// Pengingat apa yang harus dikirim? null = tidak ada.
// "tanda" disimpan di profil supaya tidak dikirim dua kali. Isinya memuat awal periode dan batasnya,
// jadi periode baru atau batas yang diubah bisa diingatkan lagi.
export function pengingatBatas(profil, belanja) {
  const batas = profil.batasMingguan;
  const persen = bacaPersen(profil.batasPersen);
  if (profil.pengingat !== true || !(batas > 0)) return null;
  const { tingkat, sisa, persen: terpakaiPersen } = periksaBatas(belanja.keluar, batas, persen);
  if (tingkat === "aman") return null;

  // Mingguan ditulis tanpa nama periode, sama seperti tanda yang sudah tersimpan
  const periode = bacaPeriode(profil.batasPeriode);
  const dasar = (periode === "mingguan" ? "" : periode + " ") + belanja.mulai + " " + batas + " ";
  const terkirim = profil.batasDiingatkan || "";
  // persen ikut ditandai, jadi setelah diubah bisa diingatkan lagi (80 tanpa angka, seperti tanda yang lama)
  const tanda = dasar + tingkat + (tingkat === "hampir" && persen !== 80 ? " " + persen : "");
  if (terkirim === tanda || terkirim === dasar + "lewat") return null;

  const terpakai = "Terpakai " + formatRupiah(belanja.keluar) + " dari " + formatRupiah(batas) + ". ";
  return {
    tanda: tanda,
    pesan: {
      judul: tingkat === "lewat" ? "Batas belanja terlewati" : "Batas belanja terpakai " + terpakaiPersen + "%",
      isi: terpakai + (sisa < 0 ? "Lebih " + formatRupiah(-sisa) + "." : "Sisa " + formatRupiah(sisa) + " untuk " + PERIODE[periode].ini + "."),
      tag: "batas",
      halaman: "/dashboard.html#keuangan"
    }
  };
}

// ref = dokumen users/{uid}. Hasilnya jumlah perangkat yang dikirimi.
export async function ingatkanBatas(db, ref, waktu, kirim) {
  const profil = await ref.get();
  if (!profil.exists || profil.data().pengingat !== true || !(profil.data().batasMingguan > 0)) return 0;

  const hariIni = new Date(tanggalWIB(waktu) + "T12:00:00");   // tanggal WIB, apa pun zona waktu servernya
  const periode = bacaPeriode(profil.data().batasPeriode);
  const kosong = belanjaPeriode(periode, [], hariIni);
  const catatan = await ref.collection("transaksi")
    .where("tanggal", ">=", kosong.mulai).where("tanggal", "<=", kosong.sampai).get();
  const belanja = belanjaPeriode(periode, catatan.docs.map((d) => d.data()), hariIni);

  // Tandai dulu, baru kirim: dua panggilan yang bersamaan tidak mengirim dua kali
  const ingat = await db.runTransaction(async (tx) => {
    const terbaru = await tx.get(ref);
    const sama = terbaru.exists && bacaPeriode(terbaru.data().batasPeriode) === periode;   // tidak diganti barusan
    const perlu = sama ? pengingatBatas(terbaru.data(), belanja) : null;
    if (perlu !== null) tx.update(ref, { batasDiingatkan: perlu.tanda });
    return perlu;
  });
  return ingat === null ? 0 : kirimKePerangkat(profil, ingat.pesan, kirim, 12 * 60 * 60);
}
