// Notifikasi batas belanja: sekali saat mencapai persen pilihan pengguna, sekali saat terlewati.
// Dipakai api/pengingat-batas.js (langsung setelah mencatat uang) dan api/pengingat.js (cadangan tiap pagi).
import { PERIODE, bacaPeriode, belanjaPeriode } from "../public/js/minggu.js";
import { bacaPersen, formatRupiah, periksaBatas } from "../public/js/uang.js";
import { masih } from "./basisdata.js";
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

// Hasilnya jumlah perangkat yang dikirimi
export async function ingatkanBatas(db, uid, waktu, kirim) {
  const [profil] = await db.baca("pengguna", { id: "eq." + uid });
  if (profil?.pengingat !== true || !(profil.batasMingguan > 0)) return 0;

  const hariIni = new Date(tanggalWIB(waktu) + "T12:00:00");   // tanggal WIB, apa pun zona waktu servernya
  const periode = bacaPeriode(profil.batasPeriode);
  const kosong = belanjaPeriode(periode, [], hariIni);
  const catatan = await db.baca("transaksi", { pengguna: "eq." + uid, tanggal: ["gte." + kosong.mulai, "lte." + kosong.sampai] });
  const ingat = pengingatBatas(profil, belanjaPeriode(periode, catatan, hariIni));
  if (ingat === null) return 0;

  // Tandai dulu, baru kirim: dua panggilan yang bersamaan tidak mengirim dua kali
  const ditandai = await db.ubah("pengguna", {
    id: "eq." + uid, batas_diingatkan: masih(profil.batasDiingatkan), batas_mingguan: masih(profil.batasMingguan), batas_periode: masih(profil.batasPeriode)
  }, { batasDiingatkan: ingat.tanda });
  return ditandai.length === 0 ? 0 : kirimKePerangkat(db, profil, ingat.pesan, kirim, 12 * 60 * 60);
}
