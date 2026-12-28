// =========================================================
// obrolan.js — mengobrol dengan asisten AI, dan yang diminta langsung dicatat.
// Di sini hanya data dan aturannya. Yang menggambar komponen/ObrolanAsisten.jsx.
// Alurnya: pesan → /api/asisten → daftar aksi → app.js / keuangan.js yang menyimpannya → kartu hasil.
// Kartu hasil selalu ditulis dari data yang benar-benar tersimpan, bukan dari kata-kata AI.
// Ringkasan tugas dan uang ikut dikirim ke AI hanya jika pengguna mengizinkannya (users/{uid}.asistenLihatData).
// Tiap percakapan satu dokumen, users/{uid}/obrolan/{id}: { judul, disematkan, diubah, pesan }. Isi pesan:
//   { waktu, dari: "aku" | "asisten", teks, lampiran: [nama] }   (isi lampirannya di simpan-lampiran.js)
//   { waktu, dari: "kartu", judul, rincian, gagal, daftar, keadaan, sebutan }
// =========================================================
import { CARA_BATAL, bangunkanAsisten, siapkanMikrofon, tanyaBisaBatal } from "./asisten.js";
import { formatWaktuDekat, kunciTanggal, pecahTautan } from "./bantu.js";
import { db } from "./basisdata.js";
import { siapkanLampiran } from "./lampiran.js";
import { buatPenghubung } from "./penghubung.js";
import { siapkanSensor, tutupiNominal } from "./sensor.js";
import { judulDari, rapikanJudul } from "./percakapan.js";
import { ambilLampiran, buangLampiran, hapusSemuaLampiran, simpanLampiran } from "./simpan-lampiran.js";
import { bacakan, diam, izinkanSuara, siapkanSuara } from "./suara.js";
import { bukaHalaman } from "./umum.js";
import { collection, deleteDoc, doc, getDoc, onSnapshot, setDoc, updateDoc, writeBatch } from "./basisdata.js";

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
const MAKS_RIWAYAT = 100;   // pesan dan kartu yang disimpan di satu percakapan
const TUNGGU = "Tunggu jawabannya dulu ya";
const penangan = {};        // nama aksi → fungsi yang mengerjakannya
let user = null;
let percakapan = [];        // semua percakapan tanpa isinya: { id, judul, disematkan, diubah }
let idAktif = null;         // percakapan yang sedang dibuka, null = baru dan belum ada isinya
let diubahAktif = 0;
let riwayat = [];           // isi percakapan yang sedang dibuka
let termuat = false;        // daftar percakapan sudah dibaca
let otomatis = true;        // pengguna belum memilih atau memulai percakapan, jadi yang terakhir hari ini dibukakan
let pembukaan = 0;          // naik setiap berpindah, supaya isi yang terlambat datang diabaikan
const sesi = new Map();     // id → tampilan yang ditinggalkan, supaya tombol Batalkan di kartunya masih ada
let tergambar = null;       // riwayat yang sedang tampil di layar
let sibuk = false;          // pesan sedang dijawab atau dikerjakan
let izinTermuat = false;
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

export const isiLayar = () => ({ butir, percakapan, idAktif });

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
  if (!izinTermuat || izin !== undefined || butir.some((b) => b.jenis === "izin")) return;
  tambah("izin");
  tampilkan({ gulir: "bawah" });
}

export function jawabIzin(nilai) {
  aturIzinData(nilai);
  kabari(nilai ? "Sip! Coba tanya \"kerjain yang mana dulu?\"" : "Oke, datamu tidak dikirim");
}

daftarkanAksi({
  hapusObrolan: async () => ({
    judul: "Hapus percakapan yang mana?", rincian: "Tugas dan catatan uangmu tidak ikut terhapus.",
    pilihan: [
      { teks: "Yang ini saja", pilih: async () => { await hapusPercakapan(idAktif); return { judul: "Percakapan dihapus" }; } },
      ...(percakapan.length > 1 ? [{ teks: "Semua percakapan", pilih: async () => { await hapusSemua(); return { judul: "Semua percakapan dihapus" }; } }] : []),
      { teks: "Jangan", pilih: async () => ({ judul: "Tidak jadi. Tidak ada yang berubah" }) }
    ]
  })
});

bukaHalaman((u) => {
  user = u;
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    const data = snap.data();
    if (!data && snap.metadata?.fromCache) return;   // perangkat baru: tunggu jawaban server
    izinTermuat = true;
    izin = (data || {}).asistenLihatData;
    if (izin !== undefined && butir.some((b) => b.jenis === "izin")) {   // sudah dijawab di perangkat lain
      buangJenis("izin");
      tampilkan();
    }
    if (dialog.open && !sibuk) tanyaIzin();
  }, (err) => console.warn("Izin data tidak termuat:", err));

  onSnapshot(koleksi(), (snap) => {
    percakapan = snap.docs.map((d) => {
      const { judul, disematkan, diubah } = d.data();
      return { id: d.id, judul, disematkan, diubah };
    });
    umumkan();
    if (!termuat) {
      termuat = true;
      if (riwayat.length > 0 && !sibuk) simpanRiwayat();   // sudah mengobrol sebelum daftarnya datang
    }
    if (sibuk) return;
    const terbaru = percakapan.reduce((a, b) => (a && a.diubah > b.diubah ? a : b), null);
    if (otomatis && terbaru && terbaru.id !== idAktif && kunciTanggal(new Date(terbaru.diubah)) === kunciTanggal(new Date())) muatPercakapan(terbaru.id);
    else if (percakapan.some((p) => p.id === idAktif && p.diubah > diubahAktif)) muatPercakapan(idAktif);   // dilanjutkan di perangkat lain
  }, (err) => console.warn("Riwayat obrolan tidak termuat:", err));
});

// ---------------- Berpindah percakapan ----------------
const koleksi = () => collection(db, "users", user.uid, "obrolan");
const dokumen = (id) => doc(db, "users", user.uid, "obrolan", id);

function tinggalkan() {
  if (idAktif !== null && tergambar === riwayat) {
    // gerak dan versi dikosongkan supaya animasinya tidak terulang semua saat dibuka lagi
    sesi.set(idAktif, { riwayat, diubah: diubahAktif, lampiranTerakhir, butir: butir.map((b) => ({ ...b, gerak: undefined, versi: null })) });
  }
  pembukaan++;
}

function pakai(id, isi) {
  idAktif = id;
  riwayat = isi.riwayat;
  diubahAktif = isi.diubah;
  lampiranTerakhir = isi.lampiranTerakhir || [];
  if (isi.butir) {
    butir = isi.butir;
    tergambar = riwayat;
    buangJenis("izin");
    tanyaIzin();
    tampilkan({ gulir: "bawah" });
  } else if (dialog.open) gambarRiwayat();
  else umumkan();
}

// Hasilnya true jika sudah tampil
async function muatPercakapan(id) {
  tinggalkan();
  const urutan = pembukaan;
  const tersimpan = sesi.get(id);
  if (tersimpan && tersimpan.diubah >= (percakapan.find((p) => p.id === id)?.diubah || 0)) {
    pakai(id, tersimpan);
    return true;
  }
  try {
    const data = (await getDoc(dokumen(id))).data();
    if (urutan !== pembukaan) return false;   // sudah berpindah lagi, atau mulai mengirim pesan
    if (!data?.pesan) throw new Error("Percakapannya sudah tidak ada");
    pakai(id, { riwayat: [...data.pesan], diubah: data.diubah });
    return true;
  } catch (err) {
    console.warn("Percakapan:", err);
    if (urutan === pembukaan) kabari(navigator.onLine ? "Percakapan belum bisa dibuka. Coba lagi" : "Butuh internet untuk membuka percakapan ini");
    return false;
  }
}

function bolehPindah() {
  if (sibuk) kabari(TUNGGU);
  else {
    diam();
    kabari("");
    otomatis = false;
  }
  return !sibuk;
}

export async function bukaPercakapan(id) {
  if (!bolehPindah()) return false;
  return id === idAktif || muatPercakapan(id);
}

export function percakapanBaru() {
  if (!bolehPindah()) return false;
  tinggalkan();
  kosongkan();
  return true;
}

function kosongkan() {
  idAktif = null;
  riwayat = [];
  diubahAktif = 0;
  lampiranTerakhir = [];
  gambarRiwayat();
}

// ---------------- Mengatur percakapan ----------------
export const gantiJudul = (id, judul) => updateDoc(dokumen(id), { judul: rapikanJudul(judul) });
export const sematkan = (id, nilai) => updateDoc(dokumen(id), { disematkan: nilai });

export async function hapusPercakapan(id) {
  const pesan = id === idAktif ? riwayat : await getDoc(dokumen(id)).then((d) => d.data()?.pesan || [], () => []);
  await deleteDoc(dokumen(id));
  sesi.delete(id);
  buangLampiran(pesan.filter((r) => r.lampiran).map(kunciLampiran));
  if (id === idAktif) lupakanAktif();
}

export async function hapusSemua() {
  const batch = writeBatch(db);
  percakapan.forEach((p) => batch.delete(dokumen(p.id)));
  await batch.commit();
  sesi.clear();
  hapusSemuaLampiran();
  lupakanAktif();
}

function lupakanAktif() {
  otomatis = false;
  pembukaan++;
  kosongkan();
}

// ---------------- Riwayat ----------------
function catat(entri) {
  entri.waktu = Date.now();
  riwayat.push(entri);
  if (riwayat.length > MAKS_RIWAYAT) {
    const terlama = riwayat.shift();
    if (terlama.lampiran) buangLampiran([kunciLampiran(terlama)]);
  }
  return entri;
}

const kunciLampiran = (entri) => user.uid + "/" + entri.waktu;

function simpanRiwayat() {
  umumkan();
  if (!termuat || riwayat.length === 0) return;   // belum termuat: disimpan nanti, saat daftarnya sudah datang
  // Dilanjutkan di perangkat lain dan isinya belum sempat terbaca di sini: simpan terpisah, supaya yang di sana tidak tertimpa
  if (percakapan.some((p) => p.id === idAktif && p.diubah > diubahAktif)) idAktif = null;
  const isi = { diubah: diubahAktif = Math.max(Date.now(), diubahAktif + 1), pesan: JSON.parse(JSON.stringify(riwayat)) };
  const sudahAda = percakapan.some((p) => p.id === idAktif);
  idAktif ??= doc(koleksi()).id;
  // Saat jaringan lambat janjinya lama selesai, jadi tidak ditunggu
  (sudahAda ? updateDoc(dokumen(idAktif), isi) : setDoc(dokumen(idAktif), { judul: judulDari(riwayat), disematkan: false, ...isi }))
    .catch((err) => {
      console.warn("Riwayat obrolan:", err);
      kabari("Riwayat chat belum tersimpan");
    });
}

function gambarRiwayat() {
  tergambar = riwayat;
  butir = [];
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

// Alamat web panjang dan tidak berguna bagi AI, cukup namanya
const tanpaAlamat = (teks) => pecahTautan(teks.split("\n\nSumber:\n")[0]).map((b) => b.teks ?? b).join("");

// Pesan-pesan terakhir dalam bentuk yang dibaca AI. Tanggalnya ikut, karena "besok" kemarin adalah hari ini.
function konteks() {
  return riwayat.slice(-MAKS_DIKIRIM).map((r) => ({
    dari: r.dari === "aku" ? "aku" : "asisten", tanggal: kunciTanggal(new Date(r.waktu)),
    teks: r.dari === "kartu" ? "[" + r.keadaan + "] " + r.sebutan : (r.lampiran ? "[lampiran: " + r.lampiran.join(", ") + "] " : "") + tanpaAlamat(r.teks)
  }));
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
  otomatis = false;
  pembukaan++;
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
    ulang: ({ mencari, berpikir }) => {
      buangMengalir();
      tampilkan();
      if (mencari) kabari(MENCARI);
      else if (berpikir) kabari(BERPIKIR);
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
  if ([CARA_BATAL, MENCARI, BERPIKIR].includes(kotak.status.textContent)) kabari("");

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
const BERPIKIR = "Sedang menimbang jawabannya… " + CARA_BATAL;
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

const kunciAksi = (aksi) => [aksi.aksi, aksi.jumlah || String(aksi.judul || aksi.nama || aksi.cari || aksi.kode || aksi.orang || "").toLowerCase(), aksi.lakukan, aksi.yang || aksi.rentang].join(" ");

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
                        sebutan: nama + ": " + ([aksi.judul].flat().join(", ") || aksi.catatan || aksi.tentang || aksi.nama || aksi.cari || aksi.kode || aksi.orang || [aksi.lakukan, aksi.yang || aksi.rentang].filter(Boolean).join(" ")) + sebutanLangkah(aksi) + sebutanWaktu(aksi) });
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
