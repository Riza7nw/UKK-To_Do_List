// =========================================================
// pengaturan-obrolan.js — mengubah tema, penutup nominal, dan pengingat, membuka halaman,
// serta keluar dari akun lewat obrolan asisten
// =========================================================
import { tanyaYakin } from "./bantu.js";
import { aturIzinData, daftarkanAksi, izinData } from "./obrolan.js";
import { aturSensor, sedangDisensor } from "./sensor.js";
import { keluar } from "./umum.js";

const lonceng = document.getElementById("btnPengingat");
const NAMA_TEMA = { terang: "selalu terang", gelap: "selalu gelap", otomatis: "mengikuti waktu" };

daftarkanAksi({
  pengaturan: aturLewatObrolan, buka: bukaLewatObrolan,
  keluar: async () => tanyaYakin("Keluar dari TugasKu?", "Kamu bisa masuk lagi kapan saja.", [], "Ya, keluar", async () => {
    await keluar();
    return { judul: "Sampai jumpa 👋" };
  })
});

const NAMA_HALAMAN = { tugas: "Tugas", papan: "Papan", kalender: "Kalender", keuangan: "Keuangan", statistik: "Statistik" };
const TOMBOL_HALAMAN = { tugas: "btnDaftar", papan: "btnPapan", kalender: "btnKalender" };

async function bukaLewatObrolan({ halaman }) {
  const tombol = TOMBOL_HALAMAN[halaman];
  location.hash = tombol ? "tugas" : halaman;   // panel.js yang memindahkannya
  if (tombol) document.getElementById(tombol).click();
  document.getElementById("dialogObrolan").close();
  return { judul: "Membuka " + NAMA_HALAMAN[halaman] };
}

// isi = { tema, sensor, pengingat, lihatData }, hanya yang diminta
async function aturLewatObrolan(isi) {
  const hasil = [];
  const kembali = [];
  if (isi.tema !== undefined) {
    const lama = pilihanTema;   // pilihanTema dan pilihTema ada di tema.js
    pilihTema(isi.tema);
    hasil.push("Tema " + NAMA_TEMA[isi.tema]);
    kembali.push(() => pilihTema(lama));
  }
  if (isi.sensor !== undefined) {
    const lama = sedangDisensor();
    aturSensor(isi.sensor);
    hasil.push(isi.sensor ? "Nominal uang disembunyikan" : "Nominal uang ditampilkan");
    kembali.push(() => aturSensor(lama));
  }
  if (isi.lihatData !== undefined) {
    const lama = izinData();
    aturIzinData(isi.lihatData);
    hasil.push(isi.lihatData ? "Asisten boleh melihat tugas dan uangmu" : "Asisten tidak lagi melihat tugas dan uangmu");
    kembali.push(() => aturIzinData(lama));
  }
  if (isi.pengingat !== undefined && isi.pengingat !== pengingatAktif()) {
    // Browser hanya mau menampilkan izin notifikasi setelah ada ketukan
    if (isi.pengingat) {
      return {
        judul: "Aktifkan pengingat di perangkat ini?",
        rincian: hasil.join(" · "),
        pilihan: [{ teks: "🔔 Aktifkan", pilih: () => tekanLonceng(true) }, { teks: "Nanti saja", pilih: async () => ({ judul: "Pengingat belum diaktifkan" }) }]
      };
    }
    const kartu = await tekanLonceng(false);
    if (hasil.length === 0) return kartu;
    hasil.push(kartu.judul);
  } else if (isi.pengingat !== undefined) {
    hasil.push(isi.pengingat ? "Pengingat memang sudah aktif" : "Pengingat memang sudah mati");
  }
  const kartu = { judul: "⚙️ " + hasil.join(", ") };
  if (kembali.length > 0) kartu.batalkan = async () => kembali.forEach((aksi) => aksi());
  return kartu;
}

const pengingatAktif = () => lonceng.getAttribute("aria-pressed") === "true";

// Sama persis dengan mengetuk lonceng, lalu ditunggu sampai selesai
async function tekanLonceng(nyala) {
  lonceng.click();
  while (lonceng.disabled) await new Promise((lanjut) => setTimeout(lanjut, 150));
  if (pengingatAktif() === nyala) return { judul: nyala ? "🔔 Pengingat aktif di perangkat ini" : "🔕 Pengingat dimatikan di perangkat ini" };
  return { gagal: true, judul: nyala ? "Pengingat belum aktif" : "Pengingat belum mati", rincian: "Izinkan notifikasi TugasKu di pengaturan perangkat atau browser, lalu coba lagi." };
}
