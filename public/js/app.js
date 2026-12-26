// =========================================================
// app.js — logika panel Tugas (dashboard.html)
// Fitur: tambah/lihat/edit/hapus tugas,
//        status tugas, subtugas, sampah, cari, filter, urutkan, statistik,
//        paginasi, papan Kanban, kalender,
//        tugas berulang, modal dari kantong uang, animasi
// =========================================================
import { db, tungguTerkirim } from "./firebase.js";
import {
  bandingkanWaktu, buatElemen, cocokKata, cocokkanKantong, formatJam, formatTanggal, formatWaktuDekat, isiPilihanKantong, kunciTanggal, rapikanKolomUang, sudahLewat, tanyaYakin } from "./bantu.js";
import { gambarKalender, jumlahDiBulan } from "./kalender.js";
import { berulang, buatPenerus, teksUlang } from "./ulang.js";
import { aturLencana } from "./pengingat.js";
import { bacaRupiah, formatRupiah, hitungKekurangan } from "./uang.js";
import { rupiahLayar, siapkanSensor } from "./sensor.js";
import { siapkanAsisten } from "./asisten.js";
import { daftarkanAksi, daftarkanData } from "./obrolan.js";
import { bukaFokus, siapkanFokus } from "./fokus.js";
import { buangTransaksi, kabariBatas, koleksiUang, tulisTransaksi } from "./dompet.js";
import { bukaHalaman, tampilkanKonfirmasi, tampilkanToast, tungguJikaOnline } from "./umum.js";
import {
  collection, doc, getDoc, onSnapshot, runTransaction,
  setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ---------------- Ambil elemen HTML ----------------
const formTugas      = document.getElementById("formTugas");
const inputJudul     = document.getElementById("judul");
const inputDeskripsi = document.getElementById("deskripsi");
const inputPrioritas = document.getElementById("prioritas");
const inputKategori  = document.getElementById("kategori");
const inputDeadline  = document.getElementById("deadline");
const inputJam       = document.getElementById("jam");
const inputUlang     = document.getElementById("ulang");
const inputModal     = document.getElementById("modalUang");
const inputKantong   = document.getElementById("modalKantong");
const judulForm      = document.getElementById("judulForm");
const btnSimpan      = document.getElementById("btnSimpan");
const btnBatal       = document.getElementById("btnBatal");
const dialogTugas    = document.getElementById("dialogTugas");
const detailLain     = document.getElementById("detailLain");

const inputCari      = document.getElementById("inputCari");
const filterStatus   = document.getElementById("filterStatus");
const filterKategori = document.getElementById("filterKategori");
const urutkan        = document.getElementById("urutkan");
const daftarTugas    = document.getElementById("daftarTugas");
const infoJumlah     = document.getElementById("infoJumlah");
const paginasi       = document.getElementById("paginasi");

// ---------------- Pengaturan ----------------
const PER_HALAMAN = 10;                                   // jumlah tugas per halaman
const NILAI_PRIORITAS = { tinggi: 1, sedang: 2, rendah: 3 }; // angka kecil = lebih penting

// ---------------- Variabel global ----------------
let hariIni = kunciTanggal(new Date());   // tanggal hari ini, format YYYY-MM-DD
let user = null;        // user yang sedang login
let semuaTugas = [];    // semua tugas milik user (dari Firestore)
let kantong = [];       // kantong uang dari halaman Keuangan
let kekurangan = {};    // kekurangan modal tiap tugas, contoh: { "0003": 50000 }
let editId = null;      // null = mode tambah, berisi id = mode edit
let halaman = 1;        // halaman daftar yang sedang dibuka
let tampilan = "daftar"; // "daftar", "papan" (Kanban), atau "kalender"
let pertamaMuat = true; // true sampai data pertama datang (belum perlu animasi)
let kartuTerbuka = null; // id tugas yang rinciannya sedang dibuka
let langkahTerbuka = {}; // tugas yang daftar langkahnya dibuka, contoh: { "0003": true }
let ketikanLangkah = {}; // tulisan yang belum disimpan di kolom "Tambah langkah"
let animasiAktif = {};  // animasi yang sedang berjalan, contoh: { "0003": { kelas: "baru", mulai: 1730000000000 } }

function ubahDokumen(ref, data) {
  return tungguJikaOnline(updateDoc(ref, data));
}

function hapusDokumen(ref) {
  return tungguJikaOnline(deleteDoc(ref));
}

window.addEventListener("online", () => lanjutkanTugasBerulang());

// Lokasi tugas di Firestore: users/{uid}/tasks
function koleksiTugas() {
  return collection(db, "users", user.uid, "tasks");
}

// Lokasi satu tugas: users/{uid}/tasks/{id}
function dokumenTugas(id) {
  return doc(db, "users", user.uid, "tasks", id);
}

// =========================================================
// 1. CEK LOGIN (proteksi halaman)
// =========================================================
bukaHalaman((u) => {
  user = u;
  tampilkanNama();
  muatTugas();
  muatKantong();
  siapkanAsisten(u, "tugas", "Tambah Tugas", isiDariAsisten);
  siapkanFokus(u, aksiFokus);
});

async function tampilkanNama() {
  let nama = user.email;          // cadangan jika profil tidak ditemukan
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    const profil = snap.data();
    nama = profil?.nama || user.displayName || nama;
    if (!profil?.nama) lengkapiProfil(profil);
  } catch (err) {
    // offline dan profil belum pernah tersimpan di perangkat → pakai email
  }

  document.getElementById("sapaan").textContent = salamWaktu() + ", " + nama;
}

// Login pertama: simpan nama dari akun Google atau form Daftar. Tidak ditunggu, dan dicoba lagi
// saat dibuka berikutnya jika gagal.
function lengkapiProfil(profil) {
  const baru = { nama: user.displayName || user.email, email: user.email };
  if (!profil?.createdAt) baru.createdAt = serverTimestamp();
  setDoc(doc(db, "users", user.uid), baru, { merge: true })
    .catch((err) => console.warn("Profil belum tersimpan:", err));
}

// Aplikasi di HP bisa terbuka berhari-hari, jadi "hari ini" diperiksa saat dibuka lagi
document.addEventListener("visibilitychange", () => {
  if (document.hidden || user === null) return;
  hariIni = kunciTanggal(new Date());
  tampilkanNama();
  render();
});

// Salam sesuai jam sekarang (waktuHari ada di tema.js)
function salamWaktu() {
  return "Selamat " + waktuHari(new Date());
}

// =========================================================
// 3. READ — ambil tugas secara realtime
// =========================================================
function muatTugas() {
  onSnapshot(koleksiTugas(), (snapshot) => {
    const tugasLama = semuaTugas;   // disimpan untuk mengetahui apa yang berubah
    semuaTugas = [];

    snapshot.docs.forEach((dokumen) => {
      // "estimate" = pakai waktu perkiraan jika waktu dari server belum datang
      const tugas = dokumen.data({ serverTimestamps: "estimate" });
      tugas.id = dokumen.id;

      // simpan waktu dibuat dalam bentuk angka, untuk mengurutkan
      if (tugas.createdAt) {
        tugas.dibuat = tugas.createdAt.toMillis();
      } else {
        tugas.dibuat = Date.now();
      }

      semuaTugas.push(tugas);
    });

    if (!pertamaMuat) {
      catatAnimasi(tugasLama);
    }
    pertamaMuat = false;

    render();
    lanjutkanTugasBerulang();
  }, (err) => {
    tampilkanToast("Gagal memuat data: " + err.message, true);
  });
}

// Kantong uang, untuk pilihan "Dari kantong" dan peringatan modal kurang
function muatKantong() {
  onSnapshot(koleksiUang(user.uid, "kantong"), (snapshot) => {
    kantong = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
    isiPilihanKantong(inputKantong, kantong, "Pilih kantong");
    document.getElementById("barisModal").classList.toggle("tersembunyi", kantong.length === 0);
    render();
  }, (err) => {
    console.warn("Kantong uang tidak termuat:", err);   // tugas tetap bisa dipakai tanpa kantong
  });
}

const cariKantong = (id) => kantong.find((k) => k.id === id);

// =========================================================
// 4. CREATE & UPDATE — satu form untuk tambah dan edit
// =========================================================
formTugas.addEventListener("submit", async (e) => {
  e.preventDefault();   // cegah halaman reload

  const judul = inputJudul.value.trim();
  if (judul === "") {
    tampilkanToast("Judul tugas wajib diisi", true);
    return;
  }

  // Nomor tugas baru (0001, 0002, ...) harus dibaca dari server
  if (editId === null && !navigator.onLine) {
    tampilkanToast("Butuh internet untuk menambah tugas baru", true);
    return;
  }

  let deadline = inputDeadline.value;
  if (deadline === "") {
    deadline = null;    // deadline kosong disimpan sebagai null
  }
  if (inputUlang.value !== "tidak" && deadline === null) {
    tampilkanToast("Isi deadline pertama untuk tugas berulang", true);
    inputDeadline.focus();
    return;
  }

  if (inputJam.value !== "" && deadline === null) {
    tampilkanToast("Isi tanggal deadline untuk jam ini", true);
    inputDeadline.focus();
    return;
  }

  const modal = bacaRupiah(inputModal.value);
  if (modal > 0 && inputKantong.value === "") {
    tampilkanToast("Pilih kantong untuk modalnya", true);
    detailLain.open = true;
    inputKantong.focus();
    return;
  }

  const data = {
    judul: judul,
    deskripsi: inputDeskripsi.value.trim(),
    prioritas: inputPrioritas.value,
    kategori: inputKategori.value,
    deadline: deadline,
    jam: inputJam.value || null,
    ulang: inputUlang.value,
    modal: modal,
    modalKantong: modal > 0 ? inputKantong.value : null
  };
  const lama = semuaTugas.find((t) => t.id === editId);
  if (deadline !== null && (!lama || lama.deadline !== deadline)) {
    data.ulangTanggal = Number(deadline.slice(8));   // "2027-01-31" → 31
  }

  btnSimpan.disabled = true;
  let pesan = "";
  try {
    if (editId !== null) {
      // UPDATE
      data.updatedAt = serverTimestamp();
      await ubahDokumen(dokumenTugas(editId), data);
      pesan = "Tugas diperbarui ✅";
    } else {
      // CREATE
      await tambahTugasBernomor(data);
      halaman = 1;   // kembali ke halaman 1 agar tugas baru terlihat
      pesan = "Tugas ditambahkan ✅";
    }
    tutupForm();
    tampilkanToast(pesan);   // setelah form ditutup, supaya toast-nya tidak ikut tertutup
  } catch (err) {
    tampilkanToast("Gagal menyimpan: " + err.message, true);
  }
  btnSimpan.disabled = false;
});

// Menambah tugas dengan ID berurutan 0001, 0002, ... (mirip AUTO_INCREMENT).
// runTransaction = baca + tulis dalam satu paket, jadi nomor tidak bisa dobel.
// idAsal (opsional) = tugas berulang yang baru selesai, dan "data" adalah tugas penerusnya.
// Hasilnya id tugas baru, atau null jika tugas asal sudah punya penerus.
async function tambahTugasBernomor(data, idAsal) {
  const userRef = doc(db, "users", user.uid);

  const idBaru = await runTransaction(db, async (tx) => {
    if (idAsal) {
      const asal = await tx.get(dokumenTugas(idAsal));
      const masihPerlu = asal.exists() && asal.data().selesai && !asal.data().penerus;
      if (!masihPerlu) return null;   // misal sudah dibuat dari perangkat lain
    }

    // 1. Baca nomor terakhir dari dokumen user
    const snapUser = await tx.get(userRef);
    let nomorTerakhir = 0;
    if (snapUser.exists() && snapUser.data().nomorTerakhir) {
      nomorTerakhir = snapUser.data().nomorTerakhir;
    }

    // 2. Nomor baru = nomor terakhir + 1
    const nomorBaru = nomorTerakhir + 1;

    // 3. Ubah jadi 4 digit: 1 → "0001"
    const idTugas = String(nomorBaru).padStart(4, "0");

    // 4. Simpan nomor terakhir yang baru ke dokumen user
    tx.set(userRef, { nomorTerakhir: nomorBaru }, { merge: true });

    // 5. Simpan tugas dengan ID "0001"
    data.nomor = nomorBaru;
    data.selesai = false;
    data.dikerjakan = false;
    data.createdAt = serverTimestamp();
    tx.set(dokumenTugas(idTugas), data);
    if (idAsal) {
      tx.set(dokumenTugas(idAsal), { penerus: idTugas }, { merge: true });
    }
    return idTugas;
  });

  // runTransaction hanya menulis ke server. Kabar dari server bisa terlambat, misalnya setelah aplikasi
  // lama di latar belakang, jadi ditulis juga di perangkat supaya tugasnya langsung tampil.
  if (idBaru !== null) {
    const batch = writeBatch(db);
    batch.set(dokumenTugas(idBaru), data, { merge: true });
    if (idAsal) batch.set(dokumenTugas(idAsal), { penerus: idBaru }, { merge: true });
    batch.commit().catch((err) => console.warn("Tugas baru belum tampil di perangkat:", err));

    // Asisten bisa langsung mengubah tugas ini, jadi ditunggu sampai ada di daftar
    for (let i = 0; i < 20 && !cariTugas(idBaru); i++) await new Promise((lanjut) => setTimeout(lanjut, 50));
    if (!cariTugas(idBaru)) semuaTugas = [...semuaTugas, { ...data, id: idBaru, dibuat: Date.now() }];
  }
  return idBaru;
}

// Ubah tampilan form: mode Tambah atau mode Edit
function aturModeForm(modeEdit) {
  judulForm.textContent = modeEdit ? "Edit Tugas" : "Tambah Tugas";
  btnSimpan.textContent = modeEdit ? "Simpan Perubahan" : "+ Tambah Tugas";
  document.getElementById("formAsisten").classList.toggle("tersembunyi", modeEdit);
}

function bukaForm() {
  if (!dialogTugas.open) dialogTugas.showModal();
  // "Detail lainnya" langsung terbuka jika ada isinya
  detailLain.open = inputDeskripsi.value !== "" || inputUlang.value !== "tidak" || inputModal.value !== "";
  dialogTugas.scrollTop = 0;
}

function tutupForm() {
  resetForm();
  dialogTugas.close();
}

document.getElementById("btnTambah").addEventListener("click", bukaForm);
// Ditutup dengan Esc: ketikan tugas baru disimpan, tapi mode edit dibatalkan
dialogTugas.addEventListener("close", () => { if (editId !== null) resetForm(); });

// Isi form dengan data tugas yang mau diedit
function mulaiEdit(id) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (!t) return;

  inputJudul.value     = t.judul;
  inputDeskripsi.value = t.deskripsi;
  inputPrioritas.value = t.prioritas;
  inputKategori.value  = t.kategori;

  if (t.deadline) {
    inputDeadline.value = t.deadline;
  } else {
    inputDeadline.value = "";
  }

  inputJam.value = t.jam || "";
  inputUlang.value = t.ulang || "tidak";
  inputModal.value = t.modal ? t.modal.toLocaleString("id-ID") : "";
  inputKantong.value = cariKantong(t.modalKantong) ? t.modalKantong : "";

  editId = id;
  aturModeForm(true);
  bukaForm();
}

// Isi form dari hasil asisten AI. Belum disimpan, pengguna memeriksanya dulu.
// Hasilnya catatan untuk pengguna, atau "" jika tidak ada yang perlu dilengkapi.
function isiDariAsisten(t) {
  resetForm();
  inputJudul.value     = t.judul;
  inputDeskripsi.value = t.deskripsi;
  inputPrioritas.value = t.prioritas;
  inputKategori.value  = t.kategori;
  inputDeadline.value  = t.deadline || "";
  inputJam.value       = t.jam || "";
  inputUlang.value     = t.ulang;
  bukaForm();   // sekaligus membuka "Detail lainnya" jika terisi
  if (!t.modal) return "";
  if (kantong.length === 0) return "Modalnya belum terisi karena kamu belum punya kantong di Keuangan.";

  detailLain.open = true;
  inputModal.value = t.modal.toLocaleString("id-ID");
  inputKantong.value = cocokkanKantong(t.kantong, kantong);
  return inputKantong.value === "" ? "Pilih juga kantong untuk modalnya." : "";
}

// ---------------- Lewat obrolan asisten (kartunya digambar obrolan.js) ----------------
const MAKS_BARIS_OBROLAN = 6;
daftarkanAksi({
  tugas: catatTugas, selesai: selesaikanLewatObrolan, lihatTugas: lihatTugas, ubahTugas: ubahLewatObrolan,
  hapusTugas: hapusLewatObrolan, statusTugas: gantiStatusLewatObrolan, langkah: ubahLangkahLewatObrolan,
  banyakTugas: banyakLewatObrolan, fokus: fokusLewatObrolan
});

// Ringkasan untuk asisten, dikirim hanya jika pengguna mengizinkannya (lihat obrolan.js)
const MAKS_DATA_TUGAS = 40;
daftarkanData(() => {
  const waktu = (t) => (t.deadline ? t.deadline + (t.jam ? " jam " + t.jam : "") : "tanpa tanggal");
  const aktif = tugasAktif().sort(bandingkanWaktu);
  const selesai = semuaTugas.filter((t) => t.selesai && !diSampah(t)).sort(bandingkanWaktu).slice(-5);
  const baris = aktif.slice(0, MAKS_DATA_TUGAS).map((t) => "- " + [
    t.judul, waktu(t), "prioritas " + t.prioritas, t.kategori, cekTerlambat(t) && "TERLAMBAT", sedangDikerjakan(t) && "sedang dikerjakan",
    berulang(t) && "berulang " + t.ulang, t.modal > 0 && "butuh " + formatRupiah(t.modal), t.deskripsi && "catatan: " + t.deskripsi.slice(0, 80),
    (t.subtugas || []).length > 0 && "langkah: " + t.subtugas.slice(0, 12).map((s) => (s.selesai ? "[x] " : "[ ] ") + s.teks + (s.jam ? " jam " + s.jam : "")).join("; ")
  ].filter(Boolean).join(" | "));
  return ["Tugas belum selesai (" + aktif.length + (aktif.length > MAKS_DATA_TUGAS ? ", ini yang terdekat" : "") + "):", ...baris,
    ...(selesai.length > 0 ? ["Sudah selesai: " + selesai.map((t) => t.judul + " (" + waktu(t) + ")").join("; ")] : [])].join("\n");
});

// idKantong = kantong modal yang dipilih pengguna, "" = tanpa modal
async function catatTugas(t, idKantong) {
  if (!navigator.onLine) return { gagal: true, judul: "Belum dicatat", rincian: "Butuh internet untuk menambah tugas baru." };
  if (idKantong === undefined) idKantong = t.modal > 0 ? cocokkanKantong(t.kantong, kantong) : "";
  if (t.modal > 0 && idKantong === "" && kantong.length > 0) {
    return {
      judul: "Modal " + formatRupiah(t.modal) + " untuk \"" + t.judul + "\" dari kantong mana?",
      pilihan: [...kantong.map((k) => ({ teks: k.ikon + " " + k.nama, pilih: () => catatTugas(t, k.id) })),
        { teks: "Tanpa modal", pilih: () => catatTugas({ ...t, modal: 0 }) }]
    };
  }

  const modal = idKantong === "" ? 0 : t.modal;
  const data = {
    judul: t.judul, deskripsi: t.deskripsi, prioritas: t.prioritas, kategori: t.kategori,
    deadline: t.deadline, jam: t.jam, ulang: t.ulang, modal: modal, modalKantong: modal > 0 ? idKantong : null
  };
  if (t.deadline !== null) data.ulangTanggal = Number(t.deadline.slice(8));
  const langkah = langkahDariAsisten(t);
  if (langkah.length > 0) data.subtugas = langkah;
  const id = await tambahTugasBernomor(data);
  halaman = 1;

  const rincian = [t.deadline ? formatWaktuDekat(t, new Date()) : "Tanpa tanggal"];
  if (berulang(t)) rincian.push(teksUlang(t));
  if (t.prioritas !== "sedang") rincian.push("Prioritas " + t.prioritas);
  if (langkah.length > 0) rincian.push(langkah.length + " langkah");
  if (modal > 0) rincian.push("Modal " + formatRupiah(modal) + " dari " + cariKantong(idKantong).nama);
  else if (t.modal > 0) rincian.push("Modalnya belum dicatat karena belum ada kantong");
  return {
    judul: "✅ " + t.judul,
    rincian: rincian.join(" · "),
    daftar: langkah.map(barisLangkah),
    batalkan: () => ubahDokumen(dokumenTugas(id), { dihapus: true, dihapusPada: serverTimestamp() })
  };
}

// Tugas dicari di sini dari kata yang disebut, karena AI tidak melihat daftar tugas
// kerja(id) dijalankan untuk tugas yang cocok. Jika ada beberapa, pengguna memilihnya dulu.
function pilihTugas(judul, daftar, tanya, kerja) {
  const cocok = daftar.filter((t) => cocokKata(judul, t.judul));
  const persis = cocok.filter((t) => t.judul.toLowerCase() === judul.toLowerCase());
  const hasil = persis.length === 1 ? persis : cocok.sort(bandingkanWaktu);

  if (hasil.length === 0) return { gagal: true, judul: "Tugas \"" + judul + "\" tidak ditemukan", rincian: "Coba sebut judulnya seperti di daftar." };
  if (hasil.length === 1) return kerja(hasil[0].id);
  return {
    judul: tanya,
    pilihan: hasil.slice(0, MAKS_BARIS_OBROLAN).map((t) => ({
      teks: t.judul + (t.deadline ? " (" + formatWaktuDekat(t, new Date()) + ")" : ""), pilih: () => kerja(t.id)
    }))
  };
}

const tugasAktif = () => semuaTugas.filter((t) => !t.selesai && !diSampah(t));
const cariTugas = (id) => semuaTugas.find((t) => t.id === id);
const TIDAK_ADA = { gagal: true, judul: "Tugas ini sudah berubah atau dihapus" };

// Yang disebut bukan tugas, melainkan langkah di dalam tugas → tugas pemiliknya. null = bukan langkah.
function pemilikLangkah(judul) {
  const aktif = tugasAktif().sort(bandingkanWaktu);
  if (aktif.some((t) => cocokKata(judul, t.judul))) return null;
  return aktif.find((t) => (t.subtugas || []).some((s) => cocokKata(judul, s.teks))) || null;
}

async function selesaikanLewatObrolan({ judul }) {
  const pemilik = pemilikLangkah(judul);
  if (pemilik) return ubahLangkahLewatObrolan({ judul: pemilik.judul, langkah: [judul], lakukan: "selesai" });
  return pilihTugas(judul, tugasAktif(), "Yang mana yang selesai?", tandaiLewatObrolan);
}

async function ubahLewatObrolan({ judul, ubah }) {
  const pemilik = ubah.jam ? pemilikLangkah(judul) : null;
  if (pemilik) {
    const langkah = pemilik.subtugas.filter((s) => cocokKata(judul, s.teks)).map((s) => s.teks);
    return ubahLangkahLewatObrolan({ judul: pemilik.judul, langkah, jamLangkah: langkah.map(() => ubah.jam) });
  }
  const aktif = tugasAktif();
  const daftar = aktif.some((t) => cocokKata(judul, t.judul)) ? aktif : semuaTugas.filter((t) => !diSampah(t));
  return pilihTugas(judul, daftar, "Yang mana yang diubah?", (id) => simpanUbahan(id, ubah));
}

function geserTanggal(tanggal, hari) {
  const d = new Date(tanggal + "T12:00:00");
  d.setDate(d.getDate() + hari);
  return kunciTanggal(d);
}

// ubah = isian yang berubah saja. idKantong = kantong modal yang dipilih pengguna lewat tombol.
async function simpanUbahan(id, ubah, idKantong) {
  const t = cariTugas(id);
  if (!t || diSampah(t)) return TIDAK_ADA;
  const { kosongkan = [], geserHari, kantong: namaKantong, ...baru } = ubah;
  if (t.selesai && (baru.modal || namaKantong || kosongkan.includes("modal"))) {
    return { gagal: true, judul: "Modalnya belum diubah", rincian: "\"" + t.judul + "\" sudah selesai. Bilang \"" + t.judul + " belum selesai\" dulu." };
  }
  const sekarang = new Date();
  kosongkan.forEach((nama) => { baru[nama] = { deskripsi: "", deadline: null, jam: null, modal: 0 }[nama]; });
  if (geserHari) baru.deadline = geserTanggal(t.deadline || kunciTanggal(sekarang), geserHari);

  // Jam dan pengulangan membutuhkan tanggal
  if (!{ ...t, ...baru }.deadline) {
    if (baru.jam || (baru.ulang && baru.ulang !== "tidak")) {
      baru.deadline = kunciTanggal(sekarang);
      if (sudahLewat({ ...t, ...baru }, sekarang)) baru.deadline = geserTanggal(baru.deadline, 1);
    } else if (t.deadline) {
      Object.assign(baru, { jam: null, ulang: "tidak" });
    }
  }
  if (baru.deadline && baru.deadline !== t.deadline) baru.ulangTanggal = Number(baru.deadline.slice(8));

  const modal = baru.modal ?? t.modal ?? 0;
  if (baru.modal === 0) baru.modalKantong = null;
  if (modal > 0 && (baru.modal || namaKantong)) {
    if (kantong.length === 0) return { gagal: true, judul: "Belum diubah", rincian: "Buat kantong dulu untuk modalnya." };
    if (idKantong === undefined) idKantong = !namaKantong && cariKantong(t.modalKantong) ? t.modalKantong : cocokkanKantong(namaKantong || "", kantong);
    if (idKantong === "") {
      return {
        judul: "Modal " + formatRupiah(modal) + " untuk \"" + t.judul + "\" dari kantong mana?",
        pilihan: kantong.map((k) => ({ teks: k.ikon + " " + k.nama, pilih: () => simpanUbahan(id, ubah, k.id) }))
      };
    }
    baru.modalKantong = idKantong;
  }
  if (Object.keys(baru).length === 0) return { gagal: true, judul: "Tidak ada yang diubah", rincian: "\"" + t.judul + "\" belum punya modal." };

  const lama = Object.fromEntries(Object.keys(baru).map((nama) => [nama, t[nama] ?? null]));
  await ubahDokumen(dokumenTugas(id), { ...baru, updatedAt: serverTimestamp() });

  const jadi = { ...t, ...baru };
  const rincian = [jadi.deadline ? formatWaktuDekat(jadi, sekarang) : "Tanpa tanggal"];
  if (baru.judul) rincian.unshift("Sebelumnya \"" + t.judul + "\"");
  if (baru.prioritas) rincian.push("Prioritas " + baru.prioritas);
  if (baru.kategori) rincian.push("Kategori " + baru.kategori);
  if (baru.ulang) rincian.push(berulang(jadi) ? teksUlang(jadi) : "Tidak berulang");
  if ("deskripsi" in baru) rincian.push(baru.deskripsi === "" ? "Deskripsi dihapus" : baru.deskripsi);
  if (baru.modal === 0) rincian.push("Tanpa modal");
  else if (baru.modalKantong) rincian.push("Modal " + formatRupiah(modal) + " dari " + cariKantong(baru.modalKantong).nama);
  return {
    judul: "✏️ " + jadi.judul,
    rincian: rincian.join(" · "),
    batalkan: () => ubahDokumen(dokumenTugas(id), { ...lama, updatedAt: serverTimestamp() })
  };
}

// Dipindahkan ke Sampah, jadi masih bisa dipulihkan
async function hapusLewatObrolan({ judul, permanen }) {
  if (permanen) {
    const sampah = semuaTugas.filter(diSampah);
    const asal = sampah.some((t) => cocokKata(judul, t.judul)) ? sampah : semuaTugas;
    return pilihTugas(judul, asal, "Yang mana yang dihapus permanen?", async (id) => tanyaBanyak("buang", [cariTugas(id)]));
  }
  const pemilik = pemilikLangkah(judul);
  if (pemilik) return ubahLangkahLewatObrolan({ judul: pemilik.judul, langkah: [judul], lakukan: "hapus" });
  const aktif = tugasAktif();
  const daftar = aktif.some((t) => cocokKata(judul, t.judul)) ? aktif : semuaTugas.filter((t) => t.selesai && !diSampah(t));
  return pilihTugas(judul, daftar, "Yang mana yang dihapus?", async (id) => {
    const t = cariTugas(id);
    if (!t || diSampah(t)) return TIDAK_ADA;
    await pindahSampah(id, true);
    return { judul: "🗑️ " + t.judul, rincian: "Dipindahkan ke Sampah", batalkan: () => pindahSampah(id, false) };
  });
}

function pindahSampah(id, dihapus) {
  return ubahDokumen(dokumenTugas(id), { dihapus: dihapus, dihapusPada: dihapus ? serverTimestamp() : null });
}

async function gantiStatusLewatObrolan({ judul, status }) {
  const kerjakan = (id, dikerjakan) => ubahDokumen(dokumenTugas(id), { dikerjakan: dikerjakan, updatedAt: serverTimestamp() });
  if (status === "pulihkan") {
    return pilihTugas(judul, semuaTugas.filter(diSampah), "Yang mana yang dipulihkan?", async (id) => {
      const t = cariTugas(id);
      if (!t || !diSampah(t)) return TIDAK_ADA;
      await pindahSampah(id, false);
      return { judul: "♻️ " + t.judul, rincian: "Dipulihkan dari Sampah", batalkan: () => pindahSampah(id, true) };
    });
  }
  if (status === "dikerjakan") {
    return pilihTugas(judul, tugasAktif(), "Yang mana yang dikerjakan?", async (id) => {
      const t = cariTugas(id);
      if (!t || t.selesai || diSampah(t)) return TIDAK_ADA;
      if (sedangDikerjakan(t)) return { judul: "⏳ " + t.judul, rincian: "Memang sedang dikerjakan" };
      await kerjakan(id, true);
      return { judul: "⏳ " + t.judul, rincian: "Sedang dikerjakan", batalkan: () => kerjakan(id, false) };
    });
  }
  const bisa = semuaTugas.filter((t) => !diSampah(t) && (t.selesai || sedangDikerjakan(t)));
  return pilihTugas(judul, bisa, "Yang mana yang belum selesai?", async (id) => {
    const t = cariTugas(id);
    if (!t || diSampah(t)) return TIDAK_ADA;
    if (!t.selesai) await kerjakan(id, false);
    else await bukaLagi(id, false);
    return {
      judul: "↩️ " + t.judul,
      rincian: "Kembali menjadi belum selesai",
      batalkan: async () => {
        const kini = cariTugas(id);
        if (!t.selesai) await kerjakan(id, true);
        else if (kini && !kini.selesai) await simpanSelesai(kini);
      }
    };
  });
}

// ---------------- Banyak tugas sekaligus. Selalu ditanyakan dulu, karena AI bisa salah menangkap maksudnya ----------------
function saringTugas(yang) {
  const sekarang = new Date();
  const hari = (selisih) => geserTanggal(kunciTanggal(sekarang), selisih);
  return {
    semua: () => true,
    belum_selesai: (t) => !t.selesai,
    selesai: (t) => t.selesai,
    dikerjakan: sedangDikerjakan,
    terlambat: cekTerlambat,
    hari_ini: (t) => t.deadline === hari(0),
    besok: (t) => t.deadline === hari(1),
    minggu_ini: (t) => Boolean(t.deadline) && t.deadline >= hari(0) && t.deadline <= hari((7 - sekarang.getDay()) % 7),   // sampai Minggu
    tanpa_tanggal: (t) => !t.deadline,
    sampah: diSampah
  }[yang];
}

const YANG_BISA = {
  hapus: (t) => !diSampah(t),
  buang: () => true,
  pulihkan: diSampah,
  selesai: (t) => !diSampah(t) && !t.selesai,
  belum: (t) => !diSampah(t) && (t.selesai || sedangDikerjakan(t)),
  geser: (t) => !diSampah(t) && !t.selesai
};

async function banyakLewatObrolan({ lakukan, yang, kategori, judul, ...ubah }) {
  if (judul) {   // tugas tertentu yang disebut satu per satu
    const disebut = (t) => judul.some((x) => x.toLowerCase() === t.judul.toLowerCase());
    const mirip = (t) => judul.some((x) => cocokKata(x, t.judul));
    const bisa = semuaTugas.filter(YANG_BISA[lakukan]);
    const kena = bisa.some(disebut) ? bisa.filter(disebut) : bisa.filter(mirip);
    const pemilik = kena.length === 0 && ["selesai", "belum", "hapus"].includes(lakukan) ? pemilikLangkah(judul[0]) : null;
    if (pemilik) return ubahLangkahLewatObrolan({ judul: pemilik.judul, langkah: judul, lakukan });
    if (kena.length === 0) return { gagal: true, judul: "Tugasnya tidak ditemukan", rincian: judul.join(", ") };
    return tanyaBanyak(lakukan, kena.sort(bandingkanWaktu), ubah);
  }
  const cocok = saringTugas(yang);
  const hasil = semuaTugas.filter((t) => YANG_BISA[lakukan](t) && cocok(t) && (!kategori || t.kategori === kategori)
    && (lakukan !== "buang" || yang === "semua" || diSampah(t) === (yang === "sampah")));
  if (hasil.length === 0) return { gagal: true, judul: yang === "sampah" || lakukan === "pulihkan" ? "Sampahnya sudah kosong" : "Tidak ada tugas yang cocok" };
  return tanyaBanyak(lakukan, hasil.sort(bandingkanWaktu), ubah);
}

function tanyaBanyak(lakukan, daftar, ubah = {}) {
  let tertahan = 0;
  if (lakukan === "selesai") {
    const siap = daftar.filter((t) => sisaLangkah(t).length === 0);
    tertahan = daftar.length - siap.length;
    if (siap.length === 0) return { gagal: true, judul: "Belum bisa diselesaikan", rincian: "Semuanya masih punya langkah yang belum dicentang." };
    daftar = siap;
  }
  const n = daftar.length + " tugas";
  const modal = daftar.reduce((jumlah, t) => jumlah + (t.modal > 0 && cariKantong(t.modalKantong) ? t.modal : 0), 0);
  const [judul, rincian] = {
    hapus: ["Hapus " + n + "?", "Masuk ke Sampah dan masih bisa dipulihkan."],
    buang: ["Hapus permanen " + n + "?", "Hilang selamanya dan TIDAK BISA dikembalikan."],
    pulihkan: ["Pulihkan " + n + "?", ""],
    selesai: ["Tandai " + n + " selesai?", [modal > 0 ? "Modal " + formatRupiah(modal) + " ikut dicatat keluar." : "",
      tertahan > 0 ? tertahan + " tugas dilewati karena langkahnya belum beres." : ""].filter(Boolean).join(" ")],
    belum: ["Kembalikan " + n + " menjadi belum selesai?", ""],
    geser: ["Pindahkan " + n + "?", ubah.deadline ? "Ke " + formatTanggal(ubah.deadline) : Math.abs(ubah.geserHari) + " hari " + (ubah.geserHari > 0 ? "lebih lambat" : "lebih awal")]
  }[lakukan];
  const baris = daftar.slice(0, MAKS_BARIS_OBROLAN).map((t) => ({
    teks: t.judul, rincian: t.selesai ? "Selesai" : t.deadline ? formatWaktuDekat(t, new Date()) : "Tanpa tanggal"
  }));
  if (daftar.length > baris.length) baris.push({ teks: "dan " + (daftar.length - baris.length) + " lainnya" });
  const ya = { hapus: "Ya, hapus", buang: "Ya, hapus permanen", pulihkan: "Ya, pulihkan" }[lakukan] || "Ya";
  return tanyaYakin(judul, rincian, baris, ya, () => kerjakanBanyak(lakukan, daftar.map((t) => t.id), ubah));
}

// Yang sudah berubah selagi ditanyakan (misalnya dari perangkat lain) dilewati
async function kerjakanBanyak(lakukan, idTugas, ubah) {
  const ada = (ids) => ids.map(cariTugas).filter(Boolean);
  const daftar = ada(idTugas).filter(YANG_BISA[lakukan]);
  if (daftar.length === 0) return TIDAK_ADA;
  const n = daftar.length + " tugas";
  const ids = daftar.map((t) => t.id);
  const sampah = (dihapus) => tulisBanyak(ada(ids), (batch, t) =>
    batch.update(dokumenTugas(t.id), { dihapus: dihapus, dihapusPada: dihapus ? serverTimestamp() : null }));

  if (lakukan === "buang") {
    await tulisBanyak(daftar, (batch, t) => batch.delete(dokumenTugas(t.id)));
    return { judul: "🗑️ " + n + " dihapus permanen" };
  }
  if (lakukan === "hapus" || lakukan === "pulihkan") {
    const dihapus = lakukan === "hapus";
    await sampah(dihapus);
    return { judul: dihapus ? "🗑️ " + n + " dihapus" : "♻️ " + n + " dipulihkan", rincian: dihapus ? "Dipindahkan ke Sampah" : "", batalkan: () => sampah(!dihapus) };
  }
  if (lakukan === "geser") {
    await tulisBanyak(daftar, (batch, t) => {
      const deadline = ubah.deadline || geserTanggal(t.deadline || kunciTanggal(new Date()), ubah.geserHari);
      batch.update(dokumenTugas(t.id), { deadline: deadline, ulangTanggal: Number(deadline.slice(8)), updatedAt: serverTimestamp() });
    });
    return {
      judul: "✏️ " + n + " dipindahkan",
      batalkan: () => tulisBanyak(daftar.filter((t) => cariTugas(t.id)), (batch, t) =>
        batch.update(dokumenTugas(t.id), { deadline: t.deadline || null, ulangTanggal: t.ulangTanggal ?? null, updatedAt: serverTimestamp() }))
    };
  }

  // Selesai dan batal selesai ikut menghitung modal dan tugas berulang, jadi lewat jalan yang biasa
  const selesaikan = (yang) => Promise.all(ada(yang).filter((t) => !t.selesai).map(simpanSelesai));
  const buka = (yang) => Promise.all(ada(yang).filter((t) => t.selesai || sedangDikerjakan(t)).map((t) => bukaLagi(t.id, false)));
  if (lakukan === "selesai") {
    await selesaikan(ids);
    return { judul: "✅ " + n + " selesai", batalkan: () => buka(ids) };
  }
  await buka(ids);
  return { judul: "↩️ " + n + " belum selesai", batalkan: () => selesaikan(daftar.filter((t) => t.selesai).map((t) => t.id)) };
}

// Firestore menerima paling banyak 500 perubahan dalam satu paket
async function tulisBanyak(daftar, isi) {
  for (let i = 0; i < daftar.length; i += 400) {
    const batch = writeBatch(db);
    daftar.slice(i, i + 400).forEach((t) => isi(batch, t));
    await tungguJikaOnline(batch.commit());
  }
}

async function fokusLewatObrolan({ judul, menit }) {
  return pilihTugas(judul, tugasAktif(), "Fokus ke tugas yang mana?", async (id) => {
    const t = cariTugas(id);
    if (!t || t.selesai || diSampah(t)) return TIDAK_ADA;
    return {
      judul: "🎯 Fokus: " + t.judul,
      rincian: menit > 0 ? menit + " menit" : "Lamanya dipilih setelah ini",
      pilihan: [{ teks: "Mulai", pilih: async () => {
        document.getElementById("dialogObrolan").close();
        bukaFokus(t, Math.round(menit * 60));
        return { judul: "🎯 Mode fokus dibuka", rincian: t.judul };
      } }, { teks: "Nanti saja", pilih: async () => ({ judul: "Fokusnya belum dimulai" }) }]
    };
  });
}

// Dari asisten: langkah = ["Mandi", "Makan"], jamLangkah = ["08:00", null]
function langkahDariAsisten({ langkah = [], jamLangkah = [] }) {
  const unik = new Map();
  langkah.forEach((teks, i) => {
    if (!unik.has(teks.toLowerCase())) unik.set(teks.toLowerCase(), { teks, selesai: false, ...(jamLangkah[i] && { jam: jamLangkah[i] }) });
  });
  return [...unik.values()];
}

const barisLangkah = (s) => ({ teks: s.teks, rincian: s.jam ? formatJam(s.jam) : "" });

async function ubahLangkahLewatObrolan({ judul, langkah, jamLangkah, lakukan = "tambah" }) {
  if (lakukan === "tambah" && !tugasAktif().some((t) => cocokKata(judul, t.judul))) {
    const baru = langkahDariAsisten({ langkah, jamLangkah });
    return tanyaYakin("Tugas \"" + judul + "\" belum ada", "Buat baru dengan " + baru.length + " langkah ini?", baru.map(barisLangkah), "Ya, buat",
      () => catatTugas({ judul, deskripsi: "", prioritas: "sedang", kategori: "Lainnya", deadline: null, jam: null, ulang: "tidak", modal: 0, kantong: "", langkah, jamLangkah }));
  }
  return pilihTugas(judul, tugasAktif(), "Langkahnya untuk tugas yang mana?", async (id) => {
    const t = cariTugas(id);
    if (!t || t.selesai || diSampah(t)) return TIDAK_ADA;
    const simpan = (daftar) => ubahDokumen(dokumenTugas(id), { subtugas: daftar, updatedAt: serverTimestamp() });
    const lama = ambilSubtugas(id);
    if (lakukan !== "tambah") {
      const kena = lama.filter((s) => langkah.some((x) => cocokKata(x, s.teks)));
      if (kena.length === 0) return { gagal: true, judul: "Langkahnya tidak ditemukan", rincian: t.judul };
      await simpan(lakukan === "hapus" ? lama.filter((s) => !kena.includes(s))
        : lama.map((s) => (kena.includes(s) ? { ...s, selesai: lakukan === "selesai" } : s)));
      return {
        judul: "✏️ " + t.judul,
        rincian: "Langkah " + { hapus: "dihapus", selesai: "dicentang", belum: "belum selesai lagi" }[lakukan],
        daftar: kena.map(barisLangkah),
        batalkan: () => simpan(lama)
      };
    }
    const diminta = langkahDariAsisten({ langkah, jamLangkah });
    const sama = (a) => (b) => a.teks.toLowerCase() === b.teks.toLowerCase();
    const baru = diminta.filter((s) => !lama.some(sama(s)));
    const gantiJam = diminta.filter((s) => s.jam && lama.some((l) => sama(s)(l) && l.jam !== s.jam));   // langkahnya sudah ada, jamnya baru
    if (baru.length + gantiJam.length === 0) return { judul: t.judul, rincian: "Langkah itu sudah ada" };
    await simpan([...lama.map((l) => ({ ...l, ...(gantiJam.some(sama(l)) && { jam: gantiJam.find(sama(l)).jam }) })), ...baru]);
    return {
      judul: (baru.length > 0 ? "✅ " : "✏️ ") + t.judul,
      rincian: [baru.length > 0 ? baru.length + " langkah ditambahkan" : "", gantiJam.length > 0 ? "Jam " + gantiJam.length + " langkah diganti" : ""].filter(Boolean).join(" · "),
      daftar: [...baru, ...gantiJam].map(barisLangkah),
      batalkan: () => simpan(lama)
    };
  });
}

async function tandaiLewatObrolan(id) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (!t || t.selesai || diSampah(t)) return { gagal: true, judul: "Tugas ini sudah selesai atau dihapus" };
  const sisa = sisaLangkah(t);
  if (sisa.length > 0) {
    return {
      judul: "Masih ada " + sisa.length + " langkah di \"" + t.judul + "\"",
      rincian: "Tugasnya bisa selesai setelah semua langkahnya dicentang.",
      daftar: sisa.map(barisLangkah),
      pilihan: [{ teks: "Centang semua dan selesaikan", pilih: async () => {
        await ubahDokumen(dokumenTugas(id), { subtugas: ambilSubtugas(id).map((s) => ({ ...s, selesai: true })), updatedAt: serverTimestamp() });
        const kini = cariTugas(id);
        if (!kini || kini.selesai || diSampah(kini)) return TIDAK_ADA;
        return hasilSelesai(kini, t.subtugas);
      } }, { teks: "Nanti dulu", pilih: async () => ({ judul: "Belum diselesaikan", rincian: t.judul }) }]
    };
  }
  return hasilSelesai(t);
}

// langkahLama = keadaan langkah sebelum ikut dicentang, untuk tombol Batalkan
async function hasilSelesai(t, langkahLama) {
  const id = t.id;
  const pakaiModal = await simpanSelesai(t);
  return {
    judul: "✅ " + t.judul,
    rincian: "Ditandai selesai" + (pakaiModal ? " · " + formatRupiah(t.modal) + " dicatat keluar" : ""),
    batalkan: async () => {
      if (!semuaTugas.some((tugas) => tugas.id === id && tugas.selesai)) return;
      await bukaLagi(id, false);
      if (langkahLama) await ubahDokumen(dokumenTugas(id), { subtugas: langkahLama });
    }
  };
}

async function lihatTugas({ tentang }) {
  const sekarang = new Date();
  const yang = tentang.replace("tugas_", "");
  const nama = {
    hari_ini: "hari ini", besok: "besok", minggu_ini: "minggu ini", terlambat: "yang terlambat", semua: "yang belum selesai",
    tanpa_tanggal: "tanpa tanggal", selesai: "yang sudah selesai", sampah: "di Sampah", prioritas: "menurut prioritas"
  }[yang];

  const aktif = tugasAktif();
  const asal = { sampah: semuaTugas, selesai: semuaTugas.filter((t) => !diSampah(t)) }[yang] || aktif;
  const urut = yang !== "prioritas" ? bandingkanWaktu : (a, b) => cekTerlambat(b) - cekTerlambat(a)   // terlambat, lalu yang penting, lalu yang dekat
    || NILAI_PRIORITAS[a.prioritas] - NILAI_PRIORITAS[b.prioritas] || bandingkanWaktu(a, b);
  const hasil = asal.filter(saringTugas(yang === "prioritas" ? "semua" : yang)).sort(urut);
  const terlambat = aktif.filter((t) => cekTerlambat(t) && !hasil.includes(t)).length;
  const catatan = [];
  if (hasil.length > MAKS_BARIS_OBROLAN) catatan.push("Menampilkan " + MAKS_BARIS_OBROLAN + " yang " + (yang === "prioritas" ? "teratas." : "terdekat."));
  if (terlambat > 0) catatan.push("Ada " + terlambat + " tugas lain yang terlambat.");
  return {
    judul: hasil.length === 0 ? "Tidak ada tugas " + nama : hasil.length + " tugas " + nama,
    rincian: catatan.join(" "),
    daftar: hasil.slice(0, MAKS_BARIS_OBROLAN).map((t) => ({ teks: t.judul, rincian: (yang === "prioritas" ? t.prioritas[0].toUpperCase() + t.prioritas.slice(1) + " · " : "")
      + (t.deadline ? formatWaktuDekat(t, sekarang) : "Tanpa tanggal") }))
  };
}

// Kosongkan form dan kembali ke mode Tambah
function resetForm() {
  formTugas.reset();
  editId = null;
  aturModeForm(false);
}

btnBatal.addEventListener("click", tutupForm);
rapikanKolomUang(inputModal);

// =========================================================
// 5. DELETE — dengan Sampah (soft delete)
// Tombol "Hapus"           → hanya ditandai dihapus: true, data MASIH ADA di Firestore
// Tombol "Pulihkan"        → dihapus: false, tugas kembali ke daftar
// Tombol "Hapus Permanen"  → deleteDoc, data BENAR-BENAR HILANG dari Firestore
// =========================================================
// Ambil judul tugas untuk ditampilkan di jendela konfirmasi
function ambilJudul(id) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (t) {
    return "\"" + t.judul + "\"";
  }
  return "ini";
}

// ---------------- Hapus → pindah ke sampah ----------------
// Tombol "Hapus": tampilkan konfirmasi dulu
function hapusTugas(id) {
  tampilkanKonfirmasi(
    "Hapus tugas?",
    "Yakin ingin menghapus tugas " + ambilJudul(id) + "? Tugas akan dipindahkan ke Sampah dan masih bisa dipulihkan.",
    () => pindahkanKeSampah(id)
  );
}

// Dijalankan setelah klik Konfirmasi
async function pindahkanKeSampah(id) {
  await animasiKeluar(id);
  try {
    await ubahDokumen(dokumenTugas(id), {
      dihapus: true,
      dihapusPada: serverTimestamp()
    });
    if (editId === id) {
      resetForm();   // tugas yang sedang diedit ikut pindah ke sampah
    }
    tampilkanToast("Tugas dipindahkan ke Sampah 🗑️ (bisa dipulihkan)");
  } catch (err) {
    render();   // gagal → munculkan lagi tugas yang tadi menghilang
    tampilkanToast("Gagal menghapus: " + err.message, true);
  }
}

async function pulihkanTugas(id) {
  await animasiKeluar(id);
  try {
    await ubahDokumen(dokumenTugas(id), {
      dihapus: false,
      dihapusPada: null
    });
    tampilkanToast("Tugas berhasil dipulihkan ♻️");
  } catch (err) {
    render();
    tampilkanToast("Gagal memulihkan: " + err.message, true);
  }
}

// ---------------- Hapus permanen (dari sampah) ----------------
// Tombol "Hapus Permanen": tampilkan konfirmasi dulu
function hapusPermanen(id) {
  tampilkanKonfirmasi(
    "Hapus permanen?",
    "Yakin ingin menghapus tugas " + ambilJudul(id) + " secara permanen? Tugas ini akan hilang dari database dan TIDAK BISA dikembalikan.",
    () => hapusPermanenSekarang(id)
  );
}

// Dijalankan setelah klik Konfirmasi
async function hapusPermanenSekarang(id) {
  await animasiKeluar(id);
  try {
    await hapusDokumen(dokumenTugas(id));
    tampilkanToast("Tugas dihapus permanen");
  } catch (err) {
    render();
    tampilkanToast("Gagal menghapus: " + err.message, true);
  }
}

// Cek apakah tugas ada di sampah (tugas lama yang belum punya field "dihapus" dianggap tidak)
function diSampah(t) {
  return t.dihapus === true;
}

// =========================================================
// 6. STATUS TUGAS: Belum → Sedang dikerjakan → Selesai
// =========================================================

// Tombol "Batal selesai": tugas kembali menjadi belum selesai
async function batalSelesai(id) {
  try {
    await bukaLagi(id, false);
  } catch (err) {
    tampilkanToast("Gagal mengubah status: " + err.message, true);
  }
}

// Klik tugas: mulai dikerjakan / batal dikerjakan
async function toggleDikerjakan(id, statusSekarang) {
  try {
    await ubahDokumen(dokumenTugas(id), {
      dikerjakan: !statusSekarang,
      updatedAt: serverTimestamp()
    });

    if (statusSekarang) {
      tampilkanToast("Batal dikerjakan");
    } else {
      tampilkanToast("Tugas sedang dikerjakan ⏳ Klik Selesai jika sudah beres");
    }
  } catch (err) {
    tampilkanToast("Gagal mengubah status: " + err.message, true);
  }
}

// Dipakai mode fokus. Tugasnya bisa saja sudah dihapus atau selesai di perangkat lain.
const aksiFokus = {
  mulai(id) {
    const t = semuaTugas.find((tugas) => tugas.id === id);
    if (t && !t.selesai && !sedangDikerjakan(t)) toggleDikerjakan(id, false);
  },
  selesaikan(id) {
    if (semuaTugas.some((tugas) => tugas.id === id && !diSampah(tugas))) tandaiSelesai(id);
  }
};

// Tombol "Selesai" pada tugas yang sedang dikerjakan
async function tandaiSelesai(id) {
  const titikAwal = ambilTitikTugas(id);   // dicatat sekarang, sebelum kartunya pindah tempat
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (t.selesai) return;   // misal tombolnya diketuk dua kali
  const sisa = sisaLangkah(t).length;
  if (sisa > 0) {
    tampilkanToast("Selesaikan dulu " + sisa + " langkah lagi", true);
    kartuTerbuka = id;   // langkahnya ditunjukkan
    langkahTerbuka[id] = true;
    render();
    return;
  }

  try {
    const pakaiModal = await simpanSelesai(t);
    tampilkanToast(pakaiModal ? "Selesai ✅ " + rupiahLayar(t.modal) + " dicatat keluar" : "Tugas selesai ✅",
      false, () => batalSelesai(id));
    kirimPesawat(titikAwal);
  } catch (err) {
    tampilkanToast("Gagal menyimpan: " + err.message, true);
  }
}

// Hasilnya true jika modalnya ikut dicatat keluar
async function simpanSelesai(t) {
  const ubahan = { selesai: true, dikerjakan: false, selesaiPada: serverTimestamp(), updatedAt: serverTimestamp() };
  const pakaiModal = t.modal > 0 && cariKantong(t.modalKantong) !== undefined;
  const batch = writeBatch(db);
  if (pakaiModal) {
    const catatan = { jenis: "keluar", jumlah: t.modal, kantong: t.modalKantong,
                      tanggal: kunciTanggal(new Date()), catatan: t.judul, tugas: t.id };
    tulisTransaksi(batch, user.uid, "tugas-" + t.id, catatan, [t.modalKantong]);
    ubahan.modalTercatat = { jumlah: t.modal, kantong: t.modalKantong };
  }
  batch.update(dokumenTugas(t.id), ubahan);
  await tungguJikaOnline(batch.commit());
  if (pakaiModal) kabariBatas(user);
  return pakaiModal;
}

// ---------------- Tugas berulang ----------------
// Tugas berulang yang selesai → buat tugas berikutnya. Dipanggil setiap data berubah,
// jadi tugas yang diselesaikan saat offline tetap berlanjut setelah tersambung lagi.
let sedangMelanjutkan = false;
let periksaLagi = false;   // ada perubahan baru selagi yang lama masih diproses

async function lanjutkanTugasBerulang() {
  if (sedangMelanjutkan) {
    periksaLagi = true;
    return;
  }
  if (!navigator.onLine) return;
  const perluPenerus = (t) => t.selesai && berulang(t) && t.deadline && !t.penerus && !diSampah(t);
  if (!semuaTugas.some(perluPenerus)) return;

  sedangMelanjutkan = true;
  try {
    await tungguTerkirim();   // server harus tahu dulu bahwa tugasnya selesai
    for (const t of semuaTugas.filter(perluPenerus)) {
      const penerus = buatPenerus(t, kunciTanggal(new Date()));
      if (await tambahTugasBernomor(penerus, t.id) !== null) {
        tampilkanToast("Selesai ✅ Berikutnya: " + formatTanggal(penerus.deadline) + " 🔁",
          false, () => batalSelesai(t.id));
      }
    }
  } catch (err) {
    tampilkanToast("Tugas berikutnya belum dibuat: " + err.message, true);   // dicoba lagi nanti
  }
  sedangMelanjutkan = false;

  if (periksaLagi) {
    periksaLagi = false;
    lanjutkanTugasBerulang();
  }
}

// Selesainya dibatalkan → tugas berikutnya ikut dibatalkan, kecuali sudah mulai dipakai
async function bukaLagi(id, dikerjakan) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  const penerus = semuaTugas.find((tugas) => tugas.id === t.penerus);
  const penerusDipakai = penerus !== undefined && Boolean(penerus.updatedAt);

  const ubahan = { selesai: false, dikerjakan: dikerjakan, selesaiPada: null, updatedAt: serverTimestamp() };
  if (t.penerus && !penerusDipakai) {
    ubahan.penerus = null;   // jika diselesaikan lagi, tugas berikutnya dibuat lagi
  }

  const batch = writeBatch(db);
  if (t.modalTercatat) {
    const catatan = { jenis: "keluar", ...t.modalTercatat };   // uangnya kembali ke kantong
    buangTransaksi(batch, user.uid, "tugas-" + id, catatan, kantong.map((k) => k.id));
    ubahan.modalTercatat = null;
  }
  batch.update(dokumenTugas(id), ubahan);
  if (penerus !== undefined && !penerusDipakai) {
    batch.delete(dokumenTugas(penerus.id));
  }
  await tungguJikaOnline(batch.commit());
}

// Cek apakah tugas sedang dikerjakan (tugas lama tanpa field "dikerjakan" dianggap tidak)
function sedangDikerjakan(t) {
  return t.dikerjakan === true && t.selesai === false;
}

// =========================================================
// 6b. SUBTUGAS — langkah kecil di dalam satu tugas
// Disimpan di field "subtugas" pada dokumen tugas, berupa array:
// [ { teks: "Bab 1", selesai: true }, { teks: "Bab 2", selesai: false, jam: "15:00", catatan: "Halaman 20" } ]
// jam dan catatan boleh tidak ada
// =========================================================

// Ambil salinan daftar langkah (tugas lama belum punya field ini → array kosong)
function ambilSubtugas(id) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (!t || !t.subtugas) return [];
  return t.subtugas.map((s) => ({ ...s }));
}

// Tugas baru bisa selesai setelah semua langkahnya dicentang
const sisaLangkah = (t) => (t.subtugas || []).filter((s) => !s.selesai);

// Simpan seluruh daftar langkah. Hasilnya true jika berhasil.
async function simpanSubtugas(id, daftar) {
  try {
    await ubahDokumen(dokumenTugas(id), {
      subtugas: daftar,
      updatedAt: serverTimestamp()
    });
    return true;
  } catch (err) {
    tampilkanToast("Gagal menyimpan langkah: " + err.message, true);
    return false;
  }
}

async function tambahSubtugas(id) {
  const teks = (ketikanLangkah[id] || "").trim();
  if (teks === "") return;

  const daftar = ambilSubtugas(id);
  daftar.push({ teks: teks, selesai: false });

  ketikanLangkah[id] = "";              // kosongkan kolomnya
  const berhasil = await simpanSubtugas(id, daftar);
  if (!berhasil) {
    ketikanLangkah[id] = teks;          // gagal → tulisannya dikembalikan
    render();
  }
}

// nomor = urutan langkah di dalam array (mulai dari 0)
async function centangSubtugas(id, nomor) {
  const daftar = ambilSubtugas(id);
  daftar[nomor].selesai = !daftar[nomor].selesai;

  const berhasil = await simpanSubtugas(id, daftar);
  if (!berhasil) {
    render();                           // kembalikan centang ke keadaan semula
  } else if (daftar.every((s) => s.selesai)) {
    tampilkanToast("Semua langkah selesai 🎉 Tugasnya bisa diselesaikan");
  }
}

async function hapusSubtugas(id, nomor) {
  const daftar = ambilSubtugas(id);
  daftar.splice(nomor, 1);              // buang 1 langkah pada urutan ini
  return simpanSubtugas(id, daftar);
}

// ---------------- Kartu detail satu langkah ----------------
const dialogLangkah = document.getElementById("dialogLangkah");
const formLangkah = document.getElementById("formLangkah");
const isianLangkah = { teks: document.getElementById("namaLangkah"), jam: document.getElementById("jamLangkah"), catatan: document.getElementById("catatanLangkah") };
const beresLangkah = document.getElementById("beresLangkah");
let langkahDibuka = null;   // { id, nomor, teks }

function bukaLangkah(id, nomor) {
  const t = cariTugas(id);
  const s = ambilSubtugas(id)[nomor];
  if (!t || !s) return;
  langkahDibuka = { id, nomor, teks: s.teks };
  document.getElementById("tugasLangkah").textContent = "Langkah dari \"" + t.judul + "\"";
  isianLangkah.teks.value = s.teks;
  isianLangkah.jam.value = s.jam || "";
  isianLangkah.catatan.value = s.catatan || "";
  beresLangkah.checked = s.selesai;
  document.getElementById("isiLangkah").disabled = t.selesai || diSampah(t);   // hanya bisa dilihat
  dialogLangkah.showModal();
  dialogLangkah.scrollTop = 0;
}

// Selagi kartunya dibuka, daftarnya bisa berubah dari perangkat lain
function langkahMasihAda() {
  const { id, nomor, teks } = langkahDibuka;
  if (ambilSubtugas(id)[nomor]?.teks === teks) return true;
  dialogLangkah.close();
  tampilkanToast("Langkah ini sudah berubah atau dihapus", true);
  return false;
}

formLangkah.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!langkahMasihAda()) return;
  const { id, nomor } = langkahDibuka;
  const daftar = ambilSubtugas(id);
  const baru = { teks: isianLangkah.teks.value.trim(), selesai: beresLangkah.checked };
  if (baru.teks === "") return isianLangkah.teks.focus();
  if (isianLangkah.jam.value !== "") baru.jam = isianLangkah.jam.value;
  if (isianLangkah.catatan.value.trim() !== "") baru.catatan = isianLangkah.catatan.value.trim();
  daftar[nomor] = baru;
  if (await simpanSubtugas(id, daftar)) dialogLangkah.close();
});

document.getElementById("btnHapusLangkah").addEventListener("click", async () => {
  if (langkahMasihAda() && await hapusSubtugas(langkahDibuka.id, langkahDibuka.nomor)) dialogLangkah.close();
});
document.getElementById("btnTutupLangkah").addEventListener("click", () => dialogLangkah.close());

// Membuat bagian "Langkah" di bawah kartu tugas
function buatBagianSubtugas(t) {
  const daftar = ambilSubtugas(t.id);
  const bisaDiubah = !t.selesai && !diSampah(t);
  const terbuka = langkahTerbuka[t.id] === true;
  const jumlahSelesai = daftar.filter((s) => s.selesai).length;

  const bagian = buatElemen("div", "subtugas", "");
  if (daftar.length === 0 && !bisaDiubah) return bagian;   // tidak ada yang perlu ditampilkan

  // Tombol buka / tutup
  let teksTombol = "+ Langkah";
  if (daftar.length > 0) {
    teksTombol = "Langkah " + jumlahSelesai + "/" + daftar.length;
  }
  const tombol = buatElemen("button", "subtugas-tombol", teksTombol);
  tombol.type = "button";
  tombol.dataset.fokus = "tombol-" + t.id;
  tombol.setAttribute("aria-expanded", terbuka);
  tombol.addEventListener("click", () => {
    langkahTerbuka[t.id] = !terbuka;
    render();
  });
  bagian.appendChild(tombol);

  // Garis progres kecil
  if (daftar.length > 0) {
    const garis = buatElemen("span", "subtugas-garis", "");
    const isiGaris = buatElemen("span", "", "");
    isiGaris.style.width = (jumlahSelesai / daftar.length * 100) + "%";
    garis.appendChild(isiGaris);
    bagian.appendChild(garis);
  }

  if (!terbuka) return bagian;

  // Daftar langkah
  const ul = buatElemen("ul", "", "");
  daftar.forEach((s, nomor) => {
    const li = buatElemen("li", s.selesai ? "beres" : "", "");

    const centang = document.createElement("input");
    centang.type = "checkbox";
    centang.checked = s.selesai;
    centang.disabled = !bisaDiubah;
    centang.dataset.fokus = "centang-" + t.id + "-" + nomor;
    centang.setAttribute("aria-label", s.teks);
    centang.addEventListener("change", () => centangSubtugas(t.id, nomor));
    li.appendChild(centang);

    // Nama langkah: ketuk untuk membuka kartu detailnya
    const detail = buatElemen("button", "subtugas-detail", "");
    detail.type = "button";
    detail.dataset.fokus = "langkah-" + t.id + "-" + nomor;
    detail.appendChild(buatElemen("span", "", s.teks));
    const keterangan = [s.jam ? formatJam(s.jam) : "", s.catatan || ""].filter(Boolean).join(" · ");
    if (keterangan !== "") detail.appendChild(buatElemen("small", "", keterangan));
    detail.addEventListener("click", () => bukaLangkah(t.id, nomor));
    li.appendChild(detail);

    if (bisaDiubah) {
      const btnBuang = buatElemen("button", "subtugas-hapus", "✕");
      btnBuang.type = "button";
      btnBuang.setAttribute("aria-label", "Hapus langkah " + s.teks);
      btnBuang.addEventListener("click", () => hapusSubtugas(t.id, nomor));
      li.appendChild(btnBuang);
    }
    ul.appendChild(li);
  });
  bagian.appendChild(ul);

  // Form tambah langkah
  if (bisaDiubah) {
    const form = buatElemen("form", "subtugas-form", "");
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 100;
    input.placeholder = "Tambah langkah, lalu Enter";
    input.setAttribute("aria-label", "Langkah baru untuk " + t.judul);
    input.value = ketikanLangkah[t.id] || "";
    input.dataset.fokus = "input-" + t.id;
    input.addEventListener("input", () => { ketikanLangkah[t.id] = input.value; });

    form.appendChild(input);
    form.appendChild(buatElemen("button", "btn-kecil btn-edit", "Tambah"));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      input.focus();                    // siap mengetik langkah berikutnya
      tambahSubtugas(t.id);
    });
    bagian.appendChild(form);
  }
  return bagian;
}

// Daftar digambar ulang setiap data berubah, jadi kursor perlu dikembalikan
// ke elemen yang sama (ditandai dengan data-fokus) agar bisa terus mengetik.
function kembalikanFokus(kunci) {
  if (!kunci) return;
  const elemen = daftarTugas.querySelector("[data-fokus=\"" + kunci + "\"]");
  if (elemen !== null) {
    elemen.focus({ preventScroll: true });
  }
}

// =========================================================
// 7. CARI + FILTER + URUTKAN
// =========================================================
function ambilTugasTerfilter() {
  const hasil = semuaTugas.filter(lolosFilter);
  hasil.sort((a, b) => (dikelompokkan() ? kelompok(a) - kelompok(b) : 0) || bandingkan(a, b));
  return hasil;
}

// Daftar yang diurutkan menurut deadline dibagi menjadi kelompok ini
const KELOMPOK = ["Terlambat", "Hari ini", "Berikutnya", "Tanpa deadline", "Selesai"];

function dikelompokkan() {
  return tampilan === "daftar" && urutkan.value === "deadline" && filterStatus.value !== "sampah";
}

function kelompok(t) {
  if (t.selesai) return 4;
  if (cekTerlambat(t)) return 0;
  if (!t.deadline) return 3;
  return t.deadline === hariIni ? 1 : 2;
}

// Di daftar biasa, tugas selesai disimpan di balik tombol "Lihat tugas selesai"
function sembunyikanSelesai() {
  return tampilan === "daftar" && filterStatus.value === "semua" && inputCari.value.trim() === "";
}

// Mengembalikan true jika tugas boleh ditampilkan
function lolosFilter(t) {
  // 1. Cari berdasarkan judul
  const kataCari = inputCari.value.toLowerCase().trim();
  if (!t.judul.toLowerCase().includes(kataCari)) {
    return false;
  }

  // 2. Sampah: jika memilih "Sampah" tampilkan HANYA tugas di sampah,
  //    selain itu tugas di sampah disembunyikan
  if (filterStatus.value === "sampah") {
    return diSampah(t);
  }
  if (diSampah(t)) {
    return false;
  }

  // 3. Filter status
  if (t.selesai && sembunyikanSelesai()) {
    return false;
  }
  if (filterStatus.value === "selesai" && t.selesai === false) {
    return false;
  }
  if (filterStatus.value === "belum" && t.selesai === true) {
    return false;
  }
  if (filterStatus.value === "dikerjakan" && !sedangDikerjakan(t)) {
    return false;
  }

  // 4. Filter kategori
  if (filterKategori.value !== "semua" && t.kategori !== filterKategori.value) {
    return false;
  }

  return true;
}

// Aturan urutan. Hasil negatif = a di atas b, positif = b di atas a.
function bandingkan(a, b) {
  // 1. Tugas belum selesai selalu di atas tugas selesai
  if (a.selesai !== b.selesai) {
    if (a.selesai) {
      return 1;
    } else {
      return -1;
    }
  }

  // 2. Tugas yang sedang dikerjakan di atas tugas lain yang belum selesai
  if (sedangDikerjakan(a) !== sedangDikerjakan(b)) {
    if (sedangDikerjakan(a)) {
      return -1;
    } else {
      return 1;
    }
  }

  // 3. Sesuai pilihan "Urutkan"
  let selisih = 0;
  if (urutkan.value === "terbaru") {
    selisih = b.dibuat - a.dibuat;
  } else if (urutkan.value === "terlama") {
    selisih = a.dibuat - b.dibuat;
  } else if (urutkan.value === "prioritas") {
    selisih = NILAI_PRIORITAS[a.prioritas] - NILAI_PRIORITAS[b.prioritas];
  } else {
    selisih = bandingkanWaktu(a, b);   // deadline terdekat di atas
  }

  if (selisih !== 0) {
    return selisih;
  }

  // 4. Jika masih seri → yang dibuat duluan di atas
  return a.dibuat - b.dibuat;
}

// Setiap cari/filter/urutkan berubah → kembali ke halaman 1 lalu tampilkan ulang
function gantiFilter() {
  halaman = 1;
  render();
}

inputCari.addEventListener("input", gantiFilter);
filterStatus.addEventListener("change", gantiFilter);
filterKategori.addEventListener("change", gantiFilter);
urutkan.addEventListener("change", gantiFilter);

// Tombol "Cari": membuka baris cari & saring. Ditutup lagi = pencarian dan saringan dihapus.
const btnCari = document.getElementById("btnCari");

function aturToolbar(buka) {
  document.getElementById("toolbar").classList.toggle("tersembunyi", !buka);
  btnCari.setAttribute("aria-expanded", buka);
  btnCari.textContent = buka ? "Tutup" : "Cari";
}

btnCari.addEventListener("click", () => {
  const buka = btnCari.getAttribute("aria-expanded") === "false";
  aturToolbar(buka);
  if (buka) {
    inputCari.focus();
  } else {
    hapusFilter();
  }
});

// =========================================================
// 8. STATISTIK
// =========================================================
function hitungStatistik() {
  // Tugas di sampah tidak dihitung
  const tugasAktif = semuaTugas.filter((t) => !diSampah(t));
  const jumlahSampah = semuaTugas.length - tugasAktif.length;

  const total     = tugasAktif.length;
  const selesai   = tugasAktif.filter((t) => t.selesai).length;
  const belum     = total - selesai;
  const terlambat = tugasAktif.filter(cekTerlambat).length;

  // Tampilkan jumlah isi sampah di dropdown, contoh: "🗑 Sampah (3)"
  document.getElementById("opsiSampah").textContent = "🗑 Sampah (" + jumlahSampah + ")";

  jumlahTerlambat = terlambat;

  let persen = 0;
  if (total > 0) {
    persen = Math.round((selesai / total) * 100);
  }

  ubahAngka("persenText", persen, "%");

  aturMatahari(persen);
  aturLencana(tugasAktif.filter((t) => !t.selesai && t.deadline && t.deadline <= hariIni).length);
  document.getElementById("ringkasTeks").textContent = buatRingkasan(total, belum, terlambat);
}

// Kalimat di bawah sapaan
function buatRingkasan(total, belum, terlambat) {
  if (total === 0) return "Belum ada tugas. Tambahkan satu untuk memulai hari.";
  if (belum === 0) return "Semua tugas selesai. Waktunya istirahat.";
  if (terlambat > 0) {
    return belum + " tugas belum selesai, " + terlambat + " di antaranya terlambat.";
  }
  return belum + " tugas belum selesai, tidak ada yang terlambat.";
}

// Letakkan matahari di jalurnya: 0% = kaki bukit, 100% = puncak langit.
// Jalurnya seperempat lingkaran, jadi letaknya dihitung dengan cos dan sin.
function aturMatahari(persen) {
  const sudut = (persen / 100) * (Math.PI / 2);   // 0 sampai 90 derajat
  const jalur = document.getElementById("jalur");
  jalur.style.setProperty("--naik-x", 1 - Math.cos(sudut));
  jalur.style.setProperty("--naik-y", Math.sin(sudut));
  jalur.setAttribute("aria-valuenow", persen);
}

// Angka berjalan dari nilai lama ke nilai baru, contoh: 25% → 50%
function ubahAngka(id, nilaiBaru, akhiran) {
  const elemen = document.getElementById(id);
  const nilaiLama = Number(elemen.dataset.nilai || 0);
  if (elemen.dataset.nilai === String(nilaiBaru)) return;   // tidak berubah
  elemen.dataset.nilai = nilaiBaru;

  // tab tidak terlihat atau animasi dimatikan → langsung tulis angkanya
  if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    elemen.textContent = nilaiBaru + akhiran;
    return;
  }

  const LAMA = 700;   // milidetik
  const mulai = performance.now();

  function langkah(sekarang) {
    if (elemen.dataset.nilai !== String(nilaiBaru)) return;   // sudah ada nilai yang lebih baru
    const bagian = Math.min((sekarang - mulai) / LAMA, 1);    // 0 = mulai, 1 = selesai
    elemen.textContent = Math.round(nilaiLama + (nilaiBaru - nilaiLama) * bagian) + akhiran;
    if (bagian < 1) {
      requestAnimationFrame(langkah);
    }
  }
  requestAnimationFrame(langkah);
}

// Terlambat = belum selesai, punya deadline, dan deadline (beserta jamnya) sudah lewat
function cekTerlambat(t) {
  if (t.selesai) return false;
  return sudahLewat(t, new Date());
}

// Tugas yang punya jam bisa menjadi terlambat selagi halaman terbuka → periksa tiap menit
let jumlahTerlambat = 0;
setInterval(() => {
  const jumlah = semuaTugas.filter((t) => cekTerlambat(t) && !diSampah(t)).length;
  if (!document.hidden && jumlah !== jumlahTerlambat) render();
}, 60 * 1000);

// =========================================================
// 9. TAMPILKAN DAFTAR TUGAS + PAGINASI
// =========================================================
function render() {
  hitungStatistik();
  kekurangan = hitungKekurangan(semuaTugas, kantong);

  const list = ambilTugasTerfilter();
  const fokusLama = document.activeElement.dataset.fokus;   // elemen yang sedang dipakai
  const posisiLama = catatPosisi();   // letak kartu sebelum daftar digambar ulang
  const diSampahSekarang = filterStatus.value === "sampah";   // Sampah selalu memakai tampilan daftar
  const pakaiPapan = tampilan === "papan" && !diSampahSekarang && list.length > 0;
  const pakaiKalender = tampilan === "kalender" && !diSampahSekarang;
  daftarTugas.innerHTML = "";
  daftarTugas.classList.toggle("papan", pakaiPapan);
  paginasi.innerHTML = "";

  // Tampilan kalender (tetap digambar walau kosong, supaya bisa menambah tugas dari tanggal)
  if (pakaiKalender) {
    infoJumlah.textContent = jumlahDiBulan(list) + " deadline bulan ini";
    gambarKalender(daftarTugas, list, aksiKalender);
    geserDariPosisiLama(posisiLama);
    kembalikanFokus(fokusLama);
    return;
  }

  // Jika tidak ada tugas yang bisa ditampilkan
  if (list.length === 0) {
    infoJumlah.textContent = "0 tugas";
    daftarTugas.appendChild(pilihTampilanKosong());
    tambahTombolSelesai();
    return;
  }

  // Tampilan papan
  if (pakaiPapan) {
    infoJumlah.textContent = list.length + " tugas";
    gambarPapan(list);
    geserDariPosisiLama(posisiLama);
    kembalikanFokus(fokusLama);
    return;
  }

  // Paginasi: hitung jumlah halaman
  const totalHalaman = Math.ceil(list.length / PER_HALAMAN);   // 12 tugas → 3 halaman
  if (halaman > totalHalaman) {
    halaman = totalHalaman;   // misal setelah tugas terakhir di halaman dihapus
  }

  // Ambil tugas untuk halaman ini saja
  const awal = (halaman - 1) * PER_HALAMAN;                // hal 1 → 0, hal 2 → 5, hal 3 → 10
  const potongan = list.slice(awal, awal + PER_HALAMAN);

  infoJumlah.textContent = list.length + " tugas";

  let kelompokTerakhir = null;
  potongan.forEach((t) => {
    if (dikelompokkan() && kelompok(t) !== kelompokTerakhir) {
      kelompokTerakhir = kelompok(t);
      daftarTugas.appendChild(buatElemen("h3", "kelompok kelompok-" + kelompokTerakhir, KELOMPOK[kelompokTerakhir]));
    }
    daftarTugas.appendChild(buatItemTugas(t));
  });
  tambahTombolSelesai();
  geserDariPosisiLama(posisiLama);
  kembalikanFokus(fokusLama);

  if (totalHalaman > 1) {
    buatPaginasi(totalHalaman);
  }
}

function tambahTombolSelesai() {
  const jumlah = semuaTugas.filter((t) => t.selesai && !diSampah(t)).length;
  if (jumlah === 0 || !sembunyikanSelesai()) return;
  const tombol = buatElemen("button", "btn-kecil btn-edit lihat-selesai", "Lihat " + jumlah + " tugas selesai");
  tombol.addEventListener("click", () => {
    filterStatus.value = "selesai";
    aturToolbar(true);
    gantiFilter();
  });
  daftarTugas.appendChild(tombol);
}

// ---------------- 9a. Tampilan daftar kosong ----------------
// Ada empat keadaan: sampah kosong, belum punya tugas, semua selesai, dan filter tidak cocok
function pilihTampilanKosong() {
  const jumlahSampah = semuaTugas.filter(diSampah).length;
  const jumlahAktif  = semuaTugas.length - jumlahSampah;

  if (filterStatus.value === "sampah" && jumlahSampah === 0) {
    return buatTampilanKosong("gambarSampahKosong", "Sampah kosong",
      "Tugas yang kamu hapus akan tersimpan di sini dan bisa dipulihkan.", "", null);
  }

  if (filterStatus.value !== "sampah" && jumlahAktif === 0) {
    return buatTampilanKosong("gambarBelumAda", "Belum ada tugas",
      "Catat satu tugas dulu, sekecil apa pun. Sisanya akan menyusul.",
      "Tulis tugas pertama", bukaForm);
  }

  if (sembunyikanSelesai() && filterKategori.value === "semua") {
    return buatTampilanKosong("gambarBelumAda", "Semua tugas selesai",
      "Tidak ada yang perlu dikerjakan sekarang.", "", null);
  }

  return buatTampilanKosong("gambarTidakCocok", "Tidak ada yang cocok",
    "Coba kata lain, atau hapus pencarian dan filter yang sedang dipakai.",
    "Hapus filter", hapusFilter);
}

// Menyusun ilustrasi + judul + pesan + tombol (tombol dilewati jika aksi = null)
function buatTampilanKosong(idGambar, judul, pesan, teksTombol, aksi) {
  const kotak = buatElemen("div", "kosong", "");
  const gambar = document.getElementById(idGambar);
  kotak.appendChild(gambar.content.cloneNode(true));   // salin isi <template>
  kotak.appendChild(buatElemen("h3", "", judul));
  kotak.appendChild(buatElemen("p", "", pesan));

  if (aksi !== null) {
    const tombol = buatElemen("button", "btn btn-ghost", teksTombol);
    tombol.addEventListener("click", aksi);
    kotak.appendChild(tombol);
  }
  return kotak;
}

// Kembalikan pencarian dan filter ke keadaan awal
function hapusFilter() {
  inputCari.value = "";
  filterStatus.value = "semua";
  filterKategori.value = "semua";
  gantiFilter();
}

// ---------------- 9c. Papan Kanban ----------------
const KOLOM = [
  { status: "belum",      judul: "Belum" },
  { status: "dikerjakan", judul: "Dikerjakan" },
  { status: "selesai",    judul: "Selesai" }
];

// Status tugas dalam satu kata, sesuai nama kolom
function statusTugas(t) {
  if (t.selesai) return "selesai";
  if (sedangDikerjakan(t)) return "dikerjakan";
  return "belum";
}

function gambarPapan(list) {
  KOLOM.forEach((k) => {
    const isiKolom = list.filter((t) => statusTugas(t) === k.status);

    const kolom = buatElemen("section", "kolom kolom-" + k.status, "");
    kolom.setAttribute("aria-label", k.judul);
    const kepala = buatElemen("div", "kolom-judul", k.judul);
    kepala.appendChild(buatElemen("span", "", isiKolom.length));
    kolom.appendChild(kepala);

    isiKolom.forEach((t) => {
      const kartu = buatItemTugas(t);
      kartu.draggable = true;
      kartu.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", t.id);   // titipkan ID tugas yang diseret
        e.dataTransfer.effectAllowed = "move";
        kartu.classList.add("diseret");
      });
      kartu.addEventListener("dragend", () => kartu.classList.remove("diseret"));
      kolom.appendChild(kartu);
    });

    if (isiKolom.length === 0) {
      kolom.appendChild(buatElemen("p", "kolom-kosong", "Seret tugas ke sini"));
    }

    // preventDefault = memberi tahu browser bahwa kolom ini boleh menerima kartu
    kolom.addEventListener("dragover", (e) => {
      e.preventDefault();
      kolom.classList.add("sasaran");
    });
    kolom.addEventListener("dragleave", (e) => {
      if (!kolom.contains(e.relatedTarget)) {
        kolom.classList.remove("sasaran");
      }
    });
    kolom.addEventListener("drop", (e) => {
      e.preventDefault();
      kolom.classList.remove("sasaran");
      pindahStatus(e.dataTransfer.getData("text/plain"), k.status);
    });

    daftarTugas.appendChild(kolom);
  });
}

// Kartu dijatuhkan ke kolom → simpan status barunya
async function pindahStatus(id, statusBaru) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (!t || statusTugas(t) === statusBaru) return;   // bukan tugas, atau kolomnya sama

  if (statusBaru === "selesai") {
    tandaiSelesai(id);
    return;
  }

  try {
    await bukaLagi(id, statusBaru === "dikerjakan");
  } catch (err) {
    tampilkanToast("Gagal memindahkan tugas: " + err.message, true);
  }
}

// ---------------- 9d. Kalender (digambar oleh kalender.js) ----------------
const aksiKalender = {
  buatKartu: buatItemTugas,
  edit: mulaiEdit,
  gambarUlang: render,
  pindahDeadline: pindahDeadline,
  tambahDiTanggal: tambahDiTanggal
};

// Tugas dijatuhkan ke tanggal lain. tanggal = null → deadline dihapus
async function pindahDeadline(id, tanggal) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (!t || (t.deadline || null) === tanggal) return;   // bukan tugas, atau tanggalnya sama
  if (tanggal === null && berulang(t)) {
    tampilkanToast("Tugas berulang harus punya deadline", true);
    return;
  }

  const ubahan = { deadline: tanggal, updatedAt: serverTimestamp() };
  if (tanggal !== null) {
    ubahan.ulangTanggal = Number(tanggal.slice(8));
  } else {
    ubahan.jam = null;   // jam tanpa tanggal tidak ada artinya
  }
  try {
    await ubahDokumen(dokumenTugas(id), ubahan);
    if (tanggal === null) {
      tampilkanToast("Deadline dihapus");
    } else {
      tampilkanToast("Deadline dipindah ke " + formatTanggal(tanggal));
    }
  } catch (err) {
    tampilkanToast("Gagal memindahkan deadline: " + err.message, true);
  }
}

function tambahDiTanggal(tanggal) {
  resetForm();
  inputDeadline.value = tanggal;
  bukaForm();
}

// ---------------- 9e. Pilihan tampilan: Daftar | Papan | Kalender ----------------
const TOMBOL_TAMPILAN = {
  daftar: document.getElementById("btnDaftar"),
  papan: document.getElementById("btnPapan"),
  kalender: document.getElementById("btnKalender")
};

// Ganti tampilan dan ingat pilihannya di browser
function pasangTampilan(pilihan) {
  tampilan = pilihan;
  for (const nama in TOMBOL_TAMPILAN) {
    TOMBOL_TAMPILAN[nama].setAttribute("aria-pressed", nama === pilihan);
  }
  document.querySelector(".pilih-tampilan").style.setProperty("--pilihan", Object.keys(TOMBOL_TAMPILAN).indexOf(pilihan));
  try {
    localStorage.setItem("tampilan", pilihan);
  } catch (err) {
    // tidak bisa disimpan → tetap berganti untuk kunjungan ini
  }
}

for (const nama in TOMBOL_TAMPILAN) {
  TOMBOL_TAMPILAN[nama].addEventListener("click", () => {
    pasangTampilan(nama);
    render();
  });
}

let tampilanTersimpan = null;
try {
  tampilanTersimpan = localStorage.getItem("tampilan");
} catch (err) {
  // penyimpanan browser diblokir → pakai tampilan daftar
}
pasangTampilan(tampilanTersimpan in TOMBOL_TAMPILAN ? tampilanTersimpan : "daftar");

// ---------------- 9b. Animasi ----------------
const LAMA_ANIMASI = 700;   // milidetik, sama dengan animasi terlama di style.css bagian 10

// Bandingkan data lama dan baru untuk tahu tugas mana yang perlu dianimasikan
function catatAnimasi(tugasLama) {
  semuaTugas.forEach((t) => {
    const lama = tugasLama.find((x) => x.id === t.id);
    let kelas = "";

    if (!lama) {
      kelas = "baru";                               // baru ditambahkan
    } else if (diSampah(lama) && !diSampah(t)) {
      kelas = "baru";                               // baru dipulihkan
    } else if (!lama.selesai && t.selesai) {
      kelas = "baru-selesai";                       // baru diselesaikan
    }

    if (kelas !== "") {
      animasiAktif[t.id] = { kelas: kelas, mulai: Date.now() };
    }
  });
}

// Pasang animasi ke kartu. Jika daftar digambar ulang saat animasi masih berjalan,
// --mundur membuat animasi lanjut dari posisi terakhir, bukan mulai dari awal.
function pasangAnimasi(item, id) {
  const animasi = animasiAktif[id];
  if (!animasi) return;

  const berjalan = Date.now() - animasi.mulai;
  if (berjalan >= LAMA_ANIMASI) {
    delete animasiAktif[id];   // sudah selesai
    return;
  }
  item.classList.add(animasi.kelas);
  item.style.setProperty("--mundur", "-" + berjalan + "ms");
}

// Kartu menyusut dan menghilang. Data baru diubah setelah animasinya selesai.
function animasiKeluar(id) {
  const kartu = daftarTugas.querySelector("[data-id=\"" + id + "\"]");
  if (kartu === null) return Promise.resolve();

  kartu.style.height = kartu.offsetHeight + "px";   // tinggi awal, supaya bisa menyusut ke 0
  kartu.getBoundingClientRect();                    // paksa browser memakai tinggi awal dulu
  kartu.classList.add("keluar");
  return new Promise((lanjut) => setTimeout(lanjut, 300));
}

// Titik tengah sebuah elemen di layar
function titikTengah(elemen) {
  const kotak = elemen.getBoundingClientRect();
  return { x: kotak.left + kotak.width / 2, y: kotak.top + kotak.height / 2 };
}

// Titik kotak status pada kartu tugas (tempat pesawat kertas lepas landas)
function ambilTitikTugas(id) {
  const kotakStatus = daftarTugas.querySelector("[data-id=\"" + id + "\"] .cek");
  if (kotakStatus === null) return null;
  return titikTengah(kotakStatus);
}

// Tugas selesai → pesawat kertas terbang ke matahari, lalu matahari berdenyut
function kirimPesawat(titikAwal) {
  if (titikAwal === null) return;

  const matahari = document.getElementById("matahari");
  terbangkanPesawat(titikAwal, titikTengah(matahari), () => {   // fungsi dari latar.js
    matahari.classList.add("berdenyut");
    setTimeout(() => matahari.classList.remove("berdenyut"), 700);
  });
}

// Catat letak setiap kartu (dihitung dari pojok kiri atas daftar)
function catatPosisi() {
  const posisi = {};
  const wadah = daftarTugas.getBoundingClientRect();
  daftarTugas.querySelectorAll(".tugas").forEach((kartu) => {
    const kotak = kartu.getBoundingClientRect();
    posisi[kartu.dataset.id] = { x: kotak.left - wadah.left, y: kotak.top - wadah.top };
  });
  return posisi;
}

// Kartu yang berpindah urutan bergeser halus dari letak lama ke letak baru
function geserDariPosisiLama(posisiLama) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const posisiBaru = catatPosisi();
  daftarTugas.querySelectorAll(".tugas").forEach((kartu) => {
    const id = kartu.dataset.id;
    if (posisiLama[id] === undefined || kartu.classList.contains("baru")) return;

    const x = posisiLama[id].x - posisiBaru[id].x;
    const y = posisiLama[id].y - posisiBaru[id].y;
    if (Math.abs(x) < 1 && Math.abs(y) < 1) return;   // tidak berpindah

    kartu.animate(
      [{ transform: "translate(" + x + "px, " + y + "px)" }, { transform: "none" }],
      { duration: 350, easing: "cubic-bezier(.2, .8, .3, 1)" }
    );
  });
}

// Tombol: « Sebelumnya | 1 2 3 | Berikutnya »
function buatPaginasi(totalHalaman) {
  // tombol Sebelumnya (nonaktif di halaman 1)
  paginasi.appendChild(buatTombolHalaman("« Sebelumnya", halaman - 1, halaman === 1));

  // tombol nomor halaman
  for (let i = 1; i <= totalHalaman; i++) {
    const tombol = buatTombolHalaman(i, i, false);
    if (i === halaman) {
      tombol.classList.add("aktif");
    }
    paginasi.appendChild(tombol);
  }

  // tombol Berikutnya (nonaktif di halaman terakhir)
  paginasi.appendChild(buatTombolHalaman("Berikutnya »", halaman + 1, halaman === totalHalaman));
}

function buatTombolHalaman(teks, tujuan, nonaktif) {
  const tombol = buatElemen("button", "btn-halaman", teks);
  tombol.disabled = nonaktif;
  tombol.addEventListener("click", () => {
    halaman = tujuan;
    render();
    daftarTugas.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  return tombol;
}

// Membuat satu kartu tugas
function buatItemTugas(t) {
  // Kartu
  let kelasKartu = "tugas prioritas-" + t.prioritas;
  if (t.selesai) {
    kelasKartu = kelasKartu + " selesai";
  }
  if (diSampah(t)) {
    kelasKartu = kelasKartu + " dihapus";
  }
  if (sedangDikerjakan(t)) {
    kelasKartu = kelasKartu + " dikerjakan";
  }
  const item = buatElemen("div", kelasKartu, "");
  item.dataset.id = t.id;        // dipakai untuk mencari kartu ini saat animasi
  pasangAnimasi(item, t.id);

  // Kotak centang: ketuk untuk menyelesaikan, ketuk lagi untuk membatalkan
  const cek = buatElemen("button", "cek", t.selesai ? "✓" : "");
  cek.type = "button";
  cek.dataset.fokus = "cek-" + t.id;
  cek.setAttribute("aria-label", (t.selesai ? "Batal selesai: " : "Tandai selesai: ") + t.judul);
  cek.addEventListener("click", () => (t.selesai ? batalSelesai(t.id) : tandaiSelesai(t.id)));

  // Isi: judul dan keterangan singkat. Ketuk untuk membuka rinciannya.
  const terbuka = kartuTerbuka === t.id || diSampah(t);
  const isi = buatElemen("div", "tugas-isi", "");
  isi.appendChild(buatElemen("h3", "", t.judul));
  if (!diSampah(t)) {
    const bukaTutup = () => {
      kartuTerbuka = terbuka ? null : t.id;
      render();
    };
    isi.classList.add("bisa-diklik");
    isi.tabIndex = 0;                         // bisa dipilih dengan tombol Tab
    isi.dataset.fokus = "kartu-" + t.id;
    isi.setAttribute("role", "button");
    isi.setAttribute("aria-expanded", terbuka);
    isi.addEventListener("click", bukaTutup);
    isi.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      bukaTutup();
    });
  }
  if (terbuka && t.deskripsi) {
    isi.appendChild(buatElemen("p", "desk", t.deskripsi));
  }

  // Keterangan yang selalu terlihat: hanya yang penting
  const badges = buatElemen("div", "badges", "");
  const terlambat = cekTerlambat(t);
  if (sedangDikerjakan(t)) {
    badges.appendChild(buatBadge("Sedang dikerjakan", "progres"));
  }
  if (t.deadline) {
    const waktu = formatWaktuDekat(t, new Date());
    // di daftar berkelompok, "Terlambat" sudah tertulis di judul kelompoknya
    badges.appendChild(buatBadge((terlambat && !dikelompokkan() ? "Terlambat: " : "") + waktu, terlambat ? "lewat" : ""));
  }
  if (t.prioritas === "tinggi" && !t.selesai) {
    badges.appendChild(buatBadge("Prioritas tinggi", "tinggi"));
  }
  if (kekurangan[t.id]) {
    badges.appendChild(buatBadge("Modal kurang " + rupiahLayar(kekurangan[t.id]), "merah"));
  }
  const langkah = ambilSubtugas(t.id);
  if (langkah.length > 0 && !terbuka) {
    badges.appendChild(buatBadge("Langkah " + langkah.filter((l) => l.selesai).length + "/" + langkah.length, ""));
  }

  // Sisanya hanya saat kartunya dibuka
  if (terbuka) {
    if (t.prioritas !== "tinggi" || t.selesai) {
      badges.appendChild(buatBadge("Prioritas " + t.prioritas, t.prioritas));
    }
    badges.appendChild(buatBadge(t.kategori, ""));
    // tanggal lengkap, jika di atas baru tertulis "Besok" atau nama hari
    if (t.deadline && !formatWaktuDekat(t, new Date()).startsWith(formatTanggal(t.deadline))) {
      badges.appendChild(buatBadge("📅 " + formatTanggal(t.deadline), ""));
    }
    if (t.modal > 0) {
      const k = cariKantong(t.modalKantong);
      badges.appendChild(buatBadge("💰 " + rupiahLayar(t.modal) + (k ? " dari " + k.nama : ""), ""));
    }
    if (berulang(t) && t.deadline) {
      badges.appendChild(buatBadge("🔁 " + teksUlang(t), ""));
    }
  }
  if (badges.children.length > 0) isi.appendChild(badges);

  item.appendChild(cek);
  item.appendChild(isi);
  if (!terbuka) return item;
  item.classList.add("terbuka");

  // Tombol aksi
  const aksi = buatElemen("div", "aksi", "");

  if (diSampah(t)) {
    // Di sampah: Pulihkan & Hapus Permanen
    const btnPulihkan = buatElemen("button", "btn-kecil btn-pulihkan", "Pulihkan");
    btnPulihkan.addEventListener("click", () => pulihkanTugas(t.id));

    const btnPermanen = buatElemen("button", "btn-kecil btn-hapus", "Hapus Permanen");
    btnPermanen.addEventListener("click", () => hapusPermanen(t.id));

    aksi.appendChild(btnPulihkan);
    aksi.appendChild(btnPermanen);
  } else {
    if (!t.selesai) {
      const btnMulai = buatElemen("button", "btn-kecil btn-edit", sedangDikerjakan(t) ? "Berhenti" : "Mulai");
      btnMulai.addEventListener("click", () => toggleDikerjakan(t.id, sedangDikerjakan(t)));
      aksi.appendChild(btnMulai);

      const btnFokus = buatElemen("button", "btn-kecil btn-edit", "Fokus");
      btnFokus.setAttribute("aria-label", "Mode fokus untuk " + t.judul);
      btnFokus.addEventListener("click", () => bukaFokus(t));
      aksi.appendChild(btnFokus);
    }

    // Tugas yang sudah selesai: bisa dibatalkan jika salah tandai
    if (t.selesai) {
      const btnBatalSelesai = buatElemen("button", "btn-kecil btn-batal-selesai", "Batal selesai");
      btnBatalSelesai.addEventListener("click", () => batalSelesai(t.id));
      aksi.appendChild(btnBatalSelesai);
    }

    // Tugas biasa: Edit & Hapus (pindah ke sampah)
    const btnEdit = buatElemen("button", "btn-kecil btn-edit", "Edit");
    btnEdit.addEventListener("click", () => mulaiEdit(t.id));

    const btnHapus = buatElemen("button", "btn-kecil btn-hapus", "Hapus");
    btnHapus.addEventListener("click", () => hapusTugas(t.id));

    aksi.appendChild(btnEdit);
    aksi.appendChild(btnHapus);
  }

  item.appendChild(buatBagianSubtugas(t));
  item.appendChild(aksi);
  return item;
}

function buatBadge(teks, kelas) {
  return buatElemen("span", "badge " + kelas, teks);
}

siapkanSensor(render);
