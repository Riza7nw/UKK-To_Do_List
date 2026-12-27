// =========================================================
// obrolan.js — mengobrol dengan asisten AI, dan yang diminta langsung dicatat.
// Di sini hanya data dan aturannya. Yang menggambar komponen/ObrolanAsisten.jsx.
// Alurnya: pesan → /api/asisten → daftar aksi → app.js / keuangan.js yang menyimpannya → kartu hasil.
// Kartu hasil selalu ditulis dari data yang benar-benar tersimpan, bukan dari kata-kata AI.
// Ringkasan tugas dan uang ikut dikirim ke AI hanya jika pengguna mengizinkannya (users/{uid}.asistenLihatData).
// Riwayatnya ada di profil pengguna, users/{uid}.riwayatObrolan, berisi pesan-pesan terakhir:
//   { waktu, dari: "aku" | "asisten", teks, lampiran: [nama] }   (isi lampirannya di simpan-lampiran.js)
//   { waktu, dari: "kartu", judul, rincian, gagal, daftar, keadaan, sebutan }
// =========================================================
import { CARA_BATAL, bangunkanAsisten, siapkanMikrofon, tanyaBisaBatal } from "./asisten.js";
import { formatWaktuDekat, kunciTanggal, pecahTautan, tanyaYakin } from "./bantu.js";
import { db } from "./firebase.js";
import { siapkanLampiran } from "./lampiran.js";
import { buatPenghubung } from "./penghubung.js";
import { siapkanSensor, tutupiNominal } from "./sensor.js";
import { ambilLampiran, simpanLampiran, sisakanLampiran } from "./simpan-lampiran.js";
import { bacakan, diam, izinkanSuara, siapkanSuara } from "./suara.js";
import { bukaHalaman } from "./umum.js";
import { doc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export { sedangDisensor, tutupiNominal } from "./sensor.js";
export { diam } from "./suara.js";

const { umumkan, pantau, bukaFormulir, formulirDiminta } = buatPenghubung();
export { pantau, bukaFormulir, formulirDiminta };

// Isi kotak tulis, status, dan tombol kirim diatur langsung di elemennya, karena dipakai bersama asisten.js
const dialog = document.getElementById("dialogObrolan");
const kotak  = {
  ucapan: document.getElementById("ucapanObrolan"),
  btnBicara: document.getElementById("btnBicaraObrolan"),
  status: document.getElementById("statusObrolan")
};
const btnKirim = document.getElementById("btnKirim");
export const kabari = (pesan) => { kotak.status.textContent = pesan; };
export const hapusKabar = (pesan) => { if (kotak.status.textContent === pesan) kabari(""); };   // kecuali sudah diganti pesan lain
export const lampiran = siapkanLampiran({ berubah: umumkan, kabari });   // yang dipilih tetapi belum dikirim
// "Yang nomor 2 jelasin lagi": lampiran terakhir dikirim lagi, karena AI tidak mengingatnya
const MERUJUK = /\b(nomor|no\.? ?\d|soal\w*|foto\w*|gambar\w*|dokumen\w*|file\w*|pdf\w*|lampiran\w*|halaman|materi\w*)\b/i;
const BUKAN_MERUJUK = /\b(tugas|catat|hapus|ubah|ingat\w*|besok|lusa)\b/i;
let lampiranTerakhir = [];

const MAKS_DIKIRIM = 30;    // pesan terakhir yang dikirim sebagai konteks
const SISA_DIKABARI = 5;    // sisa jatah ditampilkan mulai angka ini
const LAMA_KELUAR = 200;    // ms, sama dengan gerakBatal di komponen/gerakObrolan.js
const MAKS_RIWAYAT = 100;   // pesan dan kartu yang disimpan
const penangan = {};        // nama aksi → fungsi yang mengerjakannya
let user = null;
let riwayat = [];
let termuat = false;        // riwayat lama sudah dibaca, jadi aman ditulis ulang
let tergambar = null;       // riwayat yang sedang tampil di layar
let bisaDihapus = false;    // tombol "Hapus riwayat" ditampilkan
let sibuk = false;          // pesan sedang dijawab atau dikerjakan
let izin;                   // true / false = jawaban pengguna, undefined = belum ditanya

// ---------------- Yang tampil di layar ----------------
// Berurutan dari atas ke bawah. Butir yang berubah selalu diganti objek baru, supaya React hanya menggambar yang itu.
//   { nomor, jenis: "gelembung", dari, teks, gerak, keluar, ditulis, potongan: [teks] }
//   { nomor, jenis: "kartu", judul, rincian, gagal, daftar, keadaan, kunci, pilihan, batalkan, mati, versi }
//   { nomor, jenis: "lampiran", daftar } · { nomor, jenis: "tanggal", teks } · { nomor, jenis: "cepat", pilihan }
//   { nomor, jenis: "menunggu" } · { nomor, jenis: "izin" }
let butir = [];
let nomorTerakhir = 0;
let cara = {};   // cara menampilkan perubahan berikutnya: { halus, gulir: "bawah" | "baca" | "ikuti", nomor }

export const isiLayar = () => ({ butir, bisaDihapus });

// Dibaca sekali, tepat saat perubahannya ditampilkan
export function ambilCara() {
  const hasil = cara;
  cara = {};
  return hasil;
}

// halus = isi yang lama meluncur ke tempat barunya. gulir: "bawah" = ke ujung bawah, "baca" = ke awal butir "nomor"
// jika terlalu panjang, "ikuti" = ke bawah hanya jika memang sedang di bawah.
function tampilkan({ halus = false, gulir, nomor } = {}) {
  cara.halus ||= halus;
  if (gulir && !(gulir === "ikuti" && cara.gulir)) Object.assign(cara, { gulir, nomor });
  umumkan();
}

function tambah(jenis, isi = {}) {
  butir = [...butir, { nomor: ++nomorTerakhir, jenis, ...isi }];
  return nomorTerakhir;
}
const ambil = (nomor) => butir.find((b) => b.nomor === nomor);
const ubah = (nomor, isi) => { butir = butir.map((b) => (b.nomor === nomor ? { ...b, ...isi } : b)); };
const buang = (...nomor) => { butir = butir.filter((b) => !nomor.includes(b.nomor)); };
const buangJenis = (jenis) => { butir = butir.filter((b) => b.jenis !== jenis); };

// Diisi app.js dan keuangan.js. Tiap fungsi menerima isi aksi dan mengembalikan kartu:
// { judul, rincian, gagal, daftar: [{ teks, rincian }], pilihan: [{ teks, pilih() }], batalkan() }
// Hanya judul yang wajib. pilih() mengembalikan kartu pengganti.
export function daftarkanAksi(aksi) {
  Object.assign(penangan, aksi);
}

// Diisi app.js dan keuangan.js: fungsi yang mengembalikan ringkasan datanya sebagai teks
const sumberData = [];
export function daftarkanData(ringkas) {
  sumberData.push(ringkas);
}

export const izinData = () => izin === true;
export function aturIzinData(nilai) {
  izin = nilai;
  buangJenis("izin");
  tampilkan({ halus: true });
  setDoc(doc(db, "users", user.uid), { asistenLihatData: nilai }, { merge: true }).catch((err) => console.warn("Izin data:", err));
}

function dataUntukAsisten() {
  if (!izin) return "";
  return sumberData.map((ringkas) => {
    try {
      return ringkas();
    } catch (err) {
      console.warn("Ringkasan data:", err);
      return "";
    }
  }).filter(Boolean).join("\n\n");
}

// Ditanyakan sekali. Tidak masuk riwayat, supaya tidak ikut dibaca AI.
function tanyaIzin() {
  if (!termuat || izin !== undefined || butir.some((b) => b.jenis === "izin")) return;
  tambah("izin");
  tampilkan({ gulir: "bawah" });
}

export function jawabIzin(nilai) {
  aturIzinData(nilai);
  kabari(nilai ? "Sip! Coba tanya \"kerjain yang mana dulu?\"" : "Oke, datamu tidak dikirim");
}

daftarkanAksi({
  hapusObrolan: async () => tanyaYakin("Hapus riwayat chat?", "Tugas dan catatan uangmu tidak ikut terhapus.", [], "Ya, hapus", async () => {
    riwayat = [];
    lampiranTerakhir = [];
    gambarRiwayat();
    return { judul: "Riwayat chat dihapus" };
  })
});

bukaHalaman((u) => {
  user = u;
  // Hanya diganti jika isinya memang berbeda (misal dari perangkat lain), supaya tombol di kartu tidak hilang
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    const data = snap.data();
    if (!data && snap.metadata?.fromCache) return;   // perangkat baru: tunggu jawaban server
    izin = (data || {}).asistenLihatData;
    const tersimpan = (data || {}).riwayatObrolan || [];
    if (!termuat) {
      termuat = true;
      if (riwayat.length > 0) {   // sudah mengobrol sebelum riwayat lama datang: gabungkan
        riwayat = tersimpan.concat(riwayat).slice(-MAKS_RIWAYAT);
        simpanRiwayat();
        return;
      }
    }
    if (izin !== undefined && butir.some((b) => b.jenis === "izin")) {   // sudah dijawab di perangkat lain
      buangJenis("izin");
      tampilkan();
    }
    if (sibuk || tandai(tersimpan) === tandai(riwayat)) {
      if (dialog.open && !sibuk) tanyaIzin();
      return;
    }
    riwayat = tersimpan;
    if (dialog.open) gambarRiwayat();
  }, (err) => console.warn("Riwayat obrolan tidak termuat:", err));
});

// ---------------- Riwayat ----------------
const tandai = (daftar) => daftar.map((r) => r.waktu + (r.keadaan || "")).join();

function catat(entri) {
  entri.waktu = Date.now();
  riwayat.push(entri);
  if (riwayat.length > MAKS_RIWAYAT) riwayat.shift();
  return entri;
}

const kunciLampiran = (entri) => user.uid + "/" + entri.waktu;

function simpanRiwayat() {
  bisaDihapus = riwayat.length > 0;
  umumkan();
  if (!termuat) return;   // disimpan nanti, saat riwayat lama sudah datang
  sisakanLampiran(user.uid, riwayat.filter((r) => r.lampiran).map(kunciLampiran));
  // Saat offline janjinya baru selesai setelah tersambung, jadi tidak ditunggu
  setDoc(doc(db, "users", user.uid), { riwayatObrolan: JSON.parse(JSON.stringify(riwayat)) }, { merge: true })
    .catch((err) => {
      console.warn("Riwayat obrolan:", err);
      kabari("Riwayat chat belum tersimpan");
    });
}

function gambarRiwayat() {
  tergambar = riwayat;
  butir = [];
  bisaDihapus = riwayat.length > 0;
  if (riwayat.length === 0) {
    tambah("gelembung", { dari: "asisten", teks: "Halo! Cerita saja, nanti aku yang catat. Misalnya:\n"
      + "• besok les jam 4 sore\n• tadi beli bensin 20 ribu\n• les diundur jadi jam 5\n• buat kantong Tabungan" });
  }
  let tanggal = "";
  riwayat.forEach((r) => {
    const hari = kunciTanggal(new Date(r.waktu));
    if (hari !== tanggal) {
      tanggal = hari;
      tambah("tanggal", { teks: formatWaktuDekat({ deadline: hari }, new Date()) });
    }
    if (r.dari === "kartu") tambah("kartu", r);
    else {
      if (r.lampiran) lengkapiLampiran(tambah("lampiran", { daftar: r.lampiran.map((nama) => ({ nama })) }), kunciLampiran(r));
      tambah("gelembung", { dari: r.dari, teks: r.teks });
    }
  });
  tanyaIzin();
  tampilkan({ gulir: "bawah" });
}

// Riwayat hanya menyimpan namanya. Isinya diambil dari perangkat ini, jika pesannya dikirim dari sini.
async function lengkapiLampiran(nomor, kunci) {
  const daftar = await ambilLampiran(kunci);
  if (!daftar) return;
  await Promise.all(daftar.filter((l) => l.pratinjau).map((l) => Object.assign(new Image(), { src: l.pratinjau }).decode().catch(() => {})));   // supaya tingginya langsung pas
  ubah(nomor, { daftar });
  tampilkan({ gulir: "ikuti" });
}

// Percakapan tiga hari terakhir, dalam bentuk yang dibaca AI. Tanggalnya ikut, karena "besok" kemarin adalah hari ini.
// Alamat web panjang dan tidak berguna bagi AI, cukup namanya
const tanpaAlamat = (teks) => pecahTautan(teks.split("\n\nSumber:\n")[0]).map((b) => b.teks ?? b).join("");

function konteks() {
  const batas = new Date();
  batas.setDate(batas.getDate() - 2);
  const mulai = kunciTanggal(batas);
  return riwayat.map((r) => ({ ...r, tanggal: kunciTanggal(new Date(r.waktu)) }))
    .filter((r) => r.tanggal >= mulai).slice(-MAKS_DIKIRIM)
    .map((r) => (r.dari === "kartu" ? { dari: "asisten", teks: "[" + r.keadaan + "] " + r.sebutan, tanggal: r.tanggal }
      : { dari: r.dari, teks: (r.lampiran ? "[lampiran: " + r.lampiran.join(", ") + "] " : "") + tanpaAlamat(r.teks), tanggal: r.tanggal }));
}

export function hapusRiwayat() {
  if (sibuk) return;   // jawaban masih ditunggu
  riwayat = [];
  simpanRiwayat();
  gambarRiwayat();
}

// ---------------- Buka ----------------
document.getElementById("btnObrolan").addEventListener("click", () => {
  if (tergambar !== riwayat) gambarRiwayat();
  bukaFormulir("obrolan");
  bangunkanAsisten();
});

// Dijalankan sekali oleh ObrolanAsisten.jsx, setelah React siap
export function siapkanKotak() {
  siapkanMikrofon(kotak, "Sudah benar? Ketuk tombol panah.");
  kotak.btnBicara.addEventListener("click", diam);   // jangan sampai suaranya sendiri yang terdengar
  siapkanSuara(document.getElementById("btnSuaraObrolan"), kabari);
}

// ---------------- Mengirim ----------------
export async function kirim() {
  if (lampiran.sibuk()) return;   // fotonya masih disiapkan
  const dilampirkan = lampiran.ambil();
  const teks = kotak.ucapan.value.trim() || (dilampirkan.length > 0 ? "Tolong bantu yang ini" : "");
  if (teks === "" || sibuk || btnKirim.disabled || !user) return;

  sibuk = true;
  izinkanSuara();
  buangJenis("cepat");
  kabari(CARA_BATAL);
  aturPilihan(() => false);   // jangan dipilih selagi menunggu, supaya tidak tercatat dua kali
  if (riwayat.length === 0) butir = [];   // sapaannya diganti percakapan
  kotak.ucapan.value = "";
  lampiran.ganti([]);
  const lampiranku = dilampirkan.length > 0 ? tambah("lampiran", { daftar: dilampirkan }) : null;
  const pesanku = tambah("gelembung", { dari: "aku", teks, gerak: "terkirim" });
  tambah("menunggu");
  tampilkan({ halus: true, gulir: "bawah" });
  const entriku = catat({ dari: "aku", teks: teks, ...(dilampirkan.length > 0 && { lampiran: dilampirkan.map((l) => l.nama.slice(-40)) }) });
  const dikirim = dilampirkan.length > 0 ? dilampirkan : MERUJUK.test(teks) && !BUKAN_MERUJUK.test(teks) ? lampiranTerakhir : [];

  const jawaban = await tanyaBisaBatal(btnKirim, user, { jenis: "obrolan", pesan: konteks(), data: dataUntukAsisten(), alir: true, lampiran: dikirim.map(({ pratinjau, ...l }) => l) }, {
    potong: tambahPotongan,
    ulang: (mencari) => {
      buangMengalir();
      tampilkan();
      if (mencari) kabari(MENCARI);
    }
  });
  // "dari dompet" menghasilkan catatan lengkap, jadi pertanyaan kantongnya tidak berlaku lagi.
  // Pertanyaan yang belum terjawab tetap bisa dipilih walau sudah membahas hal lain.
  const pengganti = jawaban.gagal ? [] : jawaban.obrolan.aksi.map(kunciAksi);
  aturPilihan((kunci) => !pengganti.includes(kunci));

  if (jawaban.gagal) {
    riwayat.splice(riwayat.indexOf(entriku), 1);   // belum terjawab: kembalikan ke kotak supaya bisa dikirim lagi
    ubah(pesanku, { keluar: true });   // turun lagi ke kotak tulis
    tampilkan();
    setTimeout(() => {
      buang(pesanku, lampiranku);
      buangMengalir();
      buangJenis("menunggu");
      tampilkan({ halus: true });
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : LAMA_KELUAR);
    if (kotak.ucapan.value === "") kotak.ucapan.value = teks;
    if (dilampirkan.length > 0 && lampiran.ambil().length === 0) lampiran.ganti(dilampirkan);
    kabari(jawaban.gagal);
    sibuk = false;
    return;
  }
  if (dilampirkan.length > 0) {
    lampiranTerakhir = dilampirkan;
    simpanLampiran(kunciLampiran(entriku), dilampirkan);
  }
  btnKirim.disabled = true;   // hasilnya sedang disimpan. Mulai di sini dibatalkan lewat tombol di kartunya.
  if ([CARA_BATAL, MENCARI].includes(kotak.status.textContent)) kabari("");

  const { balasan, pilihan = [] } = jawaban.obrolan;
  if (balasan === "") buangMengalir();   // kata-katanya diganti kartu hasil
  for (const aksi of jawaban.obrolan.aksi) await kerjakan(aksi);   // berurutan, karena saldo saling memengaruhi
  buangJenis("menunggu");
  if (mengalir !== null) {   // sudah tampil selagi ditulis, tinggal dipastikan sama dengan jawaban akhirnya
    const tampil = ambil(mengalir);
    if (tampil.teks !== balasan || balasan.includes("://") || jawaban.obrolan.aksi.length > 0) {
      buang(mengalir);
      butir = [...butir, { ...tampil, teks: balasan, potongan: null }];
    }
    ubah(mengalir, { ditulis: false });
    mengalir = null;
    tampilkan();
    catat({ dari: "asisten", teks: balasan });
  } else if (balasan !== "") {
    const nomor = tambah("gelembung", { dari: "asisten", teks: balasan, gerak: "balasan" });
    tampilkan({ halus: true, gulir: "baca", nomor });   // balasan panjang dibaca dari awal, bukan dari ujungnya
    catat({ dari: "asisten", teks: balasan });
  }
  bacakan(tanpaAlamat(balasan));
  if (pilihan.length > 0) {
    tambah("cepat", { pilihan });   // jawaban siap pakai saat asisten bertanya
    tampilkan({ gulir: "bawah" });
  }
  if (jawaban.sisa <= SISA_DIKABARI) kabari("Sisa " + jawaban.sisa + " pesan untuk hari ini");
  simpanRiwayat();
  sibuk = false;
  btnKirim.disabled = false;
}

// ---------------- Balasan yang datang sedikit demi sedikit ----------------
const MENCARI = "Mencari berita terbaru… " + CARA_BATAL;
let mengalir = null;   // nomor gelembung balasan yang sedang ditulis

function tambahPotongan(teks) {
  if (mengalir === null) {
    buangJenis("menunggu");
    mengalir = tambah("gelembung", { dari: "asisten", teks: "", potongan: [], ditulis: true });
    tampilkan({ halus: true, gulir: "bawah" });
  }
  const tampil = ambil(mengalir);
  ubah(mengalir, { teks: tampil.teks + teks, potongan: [...tampil.potongan, teks] });
  tampilkan({ gulir: "ikuti", nomor: mengalir });
}

function buangMengalir() {
  buang(mengalir);
  mengalir = null;
}

export function kirimCepat(teks) {
  kotak.ucapan.value = teks;
  kirim();
}

const kunciAksi = (aksi) => [aksi.aksi, aksi.jumlah || String(aksi.judul || aksi.nama || aksi.cari || aksi.kode || "").toLowerCase(), aksi.lakukan, aksi.yang || aksi.rentang].join(" ");

function aturPilihan(bolehDipilih) {
  butir = butir.map((b) => (b.kunci && b.pilihan ? { ...b, mati: !bolehDipilih(b.kunci) } : b));
}

// Tanggal dan jamnya ikut dikirim ke AI, supaya "terus siangnya jam 1" jatuh di hari yang sama
function sebutanWaktu(aksi) {
  const { deadline, tanggal, jam } = { ...aksi, ...aksi.ubah };
  const hari = deadline || tanggal;
  return hari ? " (" + hari + (jam ? " jam " + jam : "") + ")" : "";
}

// Langkahnya juga, supaya "bikin ulang seperti tadi" bisa diisi lengkap
function sebutanLangkah({ langkah = [], jamLangkah = [] }) {
  if (langkah.length === 0) return "";
  return ", langkahnya: " + langkah.map((teks, i) => teks + (jamLangkah[i] ? " jam " + jamLangkah[i] : "")).join("; ");
}

async function kerjakan(aksi) {
  const nama = aksi.aksi === "lihat" ? (aksi.tentang.startsWith("tugas") ? "lihatTugas" : "lihatUang") : aksi.aksi;
  const nomor = tambah("kartu", { kunci: kunciAksi(aksi), versi: 0 });   // belum terlihat sampai ada hasilnya
  const entri = catat({ dari: "kartu", judul: "", keadaan: "belum dicatat",
                        sebutan: nama + ": " + ([aksi.judul].flat().join(", ") || aksi.catatan || aksi.tentang || aksi.nama || aksi.cari || aksi.kode || [aksi.lakukan, aksi.yang || aksi.rentang].filter(Boolean).join(" ")) + sebutanLangkah(aksi) + sebutanWaktu(aksi) });
  await gambarHasil(nomor, () => penangan[nama](aksi), entri);
}

// ---------------- Kartu hasil ----------------
export const MEMILIH = "belum dicatat, pengguna sedang memilih";
export const DIBATALKAN = "dibatalkan pengguna";

// Jalankan kerja(), lalu tampilkan dan catat hasilnya
async function gambarHasil(nomor, kerja, entri) {
  let kartu;
  try {
    kartu = await kerja();
  } catch (err) {
    console.warn("Obrolan:", err);
    kartu = { gagal: true, judul: "Belum tersimpan", rincian: "Ada gangguan. Coba kirim lagi." };
  }

  const { judul, rincian = "", gagal = false, daftar = [] } = kartu;
  let keadaan = gagal ? "belum dicatat" : "sudah ditampilkan";
  if (kartu.batalkan) keadaan = "sudah dicatat";
  else if (kartu.pilihan) keadaan = MEMILIH;
  Object.assign(entri, { judul, rincian, gagal, daftar, keadaan });

  buangJenis("menunggu");
  ubah(nomor, { judul, rincian, gagal, daftar, keadaan, pilihan: kartu.pilihan, batalkan: kartu.batalkan, entri, mati: false, versi: ambil(nomor)?.versi + 1 });
  tampilkan({ halus: true, gulir: "bawah" });
  bacakan([judul, rincian, ...daftar.slice(0, 5).map((b) => b.teks + (b.rincian ? ", " + b.rincian : ""))].join("\n"));
}

export async function pilihDiKartu({ nomor, entri }, pilihan) {
  ubah(nomor, { mati: true });   // cukup sekali
  tampilkan();
  await gambarHasil(nomor, pilihan.pilih, entri);
  simpanRiwayat();
}

export async function batalkanKartu({ nomor, entri, batalkan, versi }) {
  ubah(nomor, { mati: true });
  tampilkan();
  try {
    await batalkan();
    entri.keadaan = DIBATALKAN;
    ubah(nomor, { keadaan: DIBATALKAN, batalkan: null, versi: versi + 1 });
    tampilkan({ halus: true });
    simpanRiwayat();
  } catch (err) {
    console.warn("Obrolan:", err);
    ubah(nomor, { mati: false });
    tampilkan();
    kabari("Belum bisa dibatalkan. Coba lagi");
  }
}

// Sama seperti yang terlihat, dan alamat tautannya ikut ditulis
export const teksSalinan = (teks) => pecahTautan(teks).map((b) => {
  if (typeof b === "string") return tutupiNominal(b);
  return teks.includes("[" + b.teks + "](") ? b.teks + " (" + b.url + ")" : b.url;
}).join("");

siapkanSensor(umumkan);
