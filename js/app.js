// =========================================================
// app.js — logika halaman Dashboard (dashboard.html)
// Fitur: cek login, logout, tambah/lihat/edit/hapus tugas,
//        status tugas, subtugas, sampah, cari, filter, urutkan, statistik,
//        paginasi, papan Kanban, kalender, pengingat,
//        tugas berulang, animasi
// =========================================================
import { auth, db, hapusSalinanLokal, tungguTerkirim } from "./firebase.js";
import { buatElemen, formatTanggal, kunciTanggal } from "./bantu.js";
import { gambarKalender, jumlahDiBulan } from "./kalender.js";
import { berulang, buatPenerus, teksUlang } from "./ulang.js";
import { aturLencana, matikanPengingat, siapkanPengingat } from "./pengingat.js";
import {
  onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection, doc, getDoc, onSnapshot, runTransaction,
  updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ---------------- Ambil elemen HTML ----------------
const formTugas      = document.getElementById("formTugas");
const inputJudul     = document.getElementById("judul");
const inputDeskripsi = document.getElementById("deskripsi");
const inputPrioritas = document.getElementById("prioritas");
const inputKategori  = document.getElementById("kategori");
const inputDeadline  = document.getElementById("deadline");
const inputUlang     = document.getElementById("ulang");
const judulForm      = document.getElementById("judulForm");
const btnSimpan      = document.getElementById("btnSimpan");
const btnBatal       = document.getElementById("btnBatal");

const inputCari      = document.getElementById("inputCari");
const filterStatus   = document.getElementById("filterStatus");
const filterKategori = document.getElementById("filterKategori");
const urutkan        = document.getElementById("urutkan");
const daftarTugas    = document.getElementById("daftarTugas");
const infoJumlah     = document.getElementById("infoJumlah");
const paginasi       = document.getElementById("paginasi");

// ---------------- Pengaturan ----------------
const PER_HALAMAN = 5;                                    // jumlah tugas per halaman
const NILAI_PRIORITAS = { tinggi: 1, sedang: 2, rendah: 3 }; // angka kecil = lebih penting

// ---------------- Variabel global ----------------
let hariIni = kunciTanggal(new Date());   // tanggal hari ini, format YYYY-MM-DD
let user = null;        // user yang sedang login
let semuaTugas = [];    // semua tugas milik user (dari Firestore)
let editId = null;      // null = mode tambah, berisi id = mode edit
let halaman = 1;        // halaman daftar yang sedang dibuka
let tampilan = "daftar"; // "daftar", "papan" (Kanban), atau "kalender"
let pertamaMuat = true; // true sampai data pertama datang (belum perlu animasi)
let langkahTerbuka = {}; // tugas yang daftar langkahnya dibuka, contoh: { "0003": true }
let ketikanLangkah = {}; // tulisan yang belum disimpan di kolom "Tambah langkah"
let animasiAktif = {};  // animasi yang sedang berjalan, contoh: { "0003": { kelas: "baru", mulai: 1730000000000 } }

// Saat offline, Firestore menyimpan perubahan di perangkat dan baru mengirimnya setelah
// tersambung lagi. Janjinya tidak selesai sampai saat itu, jadi tidak perlu ditunggu.
function tungguJikaOnline(janji) {
  if (navigator.onLine) return janji;
  janji.catch((err) => tampilkanToast("Gagal mengirim perubahan: " + err.message, true));
  return Promise.resolve();
}

function ubahDokumen(ref, data) {
  return tungguJikaOnline(updateDoc(ref, data));
}

function hapusDokumen(ref) {
  return tungguJikaOnline(deleteDoc(ref));
}

// Pita "Sedang offline" di atas daftar
function tampilkanStatusInternet() {
  document.getElementById("pitaOffline").classList.toggle("tersembunyi", navigator.onLine);
}
window.addEventListener("online", tampilkanStatusInternet);
window.addEventListener("online", () => lanjutkanTugasBerulang());
window.addEventListener("offline", tampilkanStatusInternet);
tampilkanStatusInternet();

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
onAuthStateChanged(auth, (u) => {
  if (u === null) {
    // belum login → kembali ke halaman login
    window.location.href = "index.html";
    return;
  }

  user = u;
  document.body.classList.remove("memuat");   // tampilkan isi halaman
  tampilkanNama();
  muatTugas();
  siapkanPengingat(user.uid, tampilkanToast);
});

async function tampilkanNama() {
  let nama = user.email;          // cadangan jika profil tidak ditemukan
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (snap.exists()) {
      nama = snap.data().nama;
    }
  } catch (err) {
    // offline dan profil belum pernah tersimpan di perangkat → pakai email
  }

  document.getElementById("sapaan").textContent = salamWaktu() + ", " + nama;
}

// Aplikasi di HP bisa terbuka berhari-hari, jadi "hari ini" diperiksa saat dibuka lagi
document.addEventListener("visibilitychange", () => {
  const sekarang = kunciTanggal(new Date());
  if (document.hidden || user === null || sekarang === hariIni) return;
  hariIni = sekarang;
  tampilkanNama();
  render();
});

// Salam sesuai jam sekarang
function salamWaktu() {
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 11)  return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}

// =========================================================
// 2. LOGOUT
// =========================================================
document.getElementById("btnLogout").addEventListener("click", () => {
  tampilkanKonfirmasi("Keluar dari TugasKu?", "Kamu bisa masuk lagi kapan saja.", async () => {
    try {
      const batasWaktu = new Promise((lanjut) => setTimeout(lanjut, 3000));   // jaringan jelek → tetap keluar
      await Promise.race([matikanPengingat(user.uid), batasWaktu]);
    } catch (err) {
      console.warn("Pengingat belum terhapus dari server:", err);
    }
    await hapusSalinanLokal();   // sebelum signOut, karena setelah itu halaman langsung berpindah
    await signOut(auth);
    window.location.href = "index.html";
  });
});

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

  const data = {
    judul: judul,
    deskripsi: inputDeskripsi.value.trim(),
    prioritas: inputPrioritas.value,
    kategori: inputKategori.value,
    deadline: deadline,
    ulang: inputUlang.value
  };
  const lama = semuaTugas.find((t) => t.id === editId);
  if (deadline !== null && (!lama || lama.deadline !== deadline)) {
    data.ulangTanggal = Number(deadline.slice(8));   // "2027-01-31" → 31
  }

  btnSimpan.disabled = true;
  try {
    if (editId !== null) {
      // UPDATE
      data.updatedAt = serverTimestamp();
      await ubahDokumen(dokumenTugas(editId), data);
      tampilkanToast("Tugas berhasil diperbarui ✏️");
    } else {
      // CREATE
      await tambahTugasBernomor(data);
      halaman = 1;   // kembali ke halaman 1 agar tugas baru terlihat
      tampilkanToast("Tugas berhasil ditambahkan ✅");
    }
    resetForm();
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

  return runTransaction(db, async (tx) => {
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
}

// Ubah tampilan form: mode Tambah atau mode Edit
function aturModeForm(modeEdit) {
  if (modeEdit) {
    judulForm.textContent = "Edit Tugas";
    btnSimpan.textContent = "Simpan Perubahan";
    btnBatal.classList.remove("tersembunyi");
  } else {
    judulForm.textContent = "Tambah Tugas";
    btnSimpan.textContent = "+ Tambah Tugas";
    btnBatal.classList.add("tersembunyi");
  }
}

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

  inputUlang.value = t.ulang || "tidak";

  editId = id;
  aturModeForm(true);
  inputJudul.focus();
  formTugas.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Kosongkan form dan kembali ke mode Tambah
function resetForm() {
  formTugas.reset();
  editId = null;
  aturModeForm(false);
}

btnBatal.addEventListener("click", resetForm);

// =========================================================
// 5. DELETE — dengan Sampah (soft delete)
// Tombol "Hapus"           → hanya ditandai dihapus: true, data MASIH ADA di Firestore
// Tombol "Pulihkan"        → dihapus: false, tugas kembali ke daftar
// Tombol "Hapus Permanen"  → deleteDoc, data BENAR-BENAR HILANG dari Firestore
// =========================================================
// ---------------- Jendela konfirmasi ----------------
// Cara kerja: tampilkanKonfirmasi(judul, pesan, aksi)
//   → jendela muncul dengan tombol Batal & Konfirmasi
//   → klik Konfirmasi: jalankan "aksi"
//   → klik Batal / area gelap / tombol Esc: jendela ditutup, tidak terjadi apa-apa
const modal           = document.getElementById("modal");
const modalJudul      = document.getElementById("modalJudul");
const modalPesan      = document.getElementById("modalPesan");
const modalBatal      = document.getElementById("modalBatal");
const modalKonfirmasi = document.getElementById("modalKonfirmasi");

let aksiKonfirmasi = null;   // fungsi yang dijalankan jika klik Konfirmasi

function tampilkanKonfirmasi(judul, pesan, aksi) {
  modalJudul.textContent = judul;
  modalPesan.textContent = pesan;
  aksiKonfirmasi = aksi;
  modal.classList.remove("tersembunyi");
  modalBatal.focus();   // fokus ke Batal supaya tidak terhapus tanpa sengaja
}

function tutupKonfirmasi() {
  modal.classList.add("tersembunyi");
  aksiKonfirmasi = null;
}

modalBatal.addEventListener("click", tutupKonfirmasi);

modalKonfirmasi.addEventListener("click", () => {
  const aksi = aksiKonfirmasi;
  tutupKonfirmasi();
  if (aksi !== null) {
    aksi();
  }
});

// klik area gelap di luar kotak → tutup
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    tutupKonfirmasi();
  }
});

// tombol Esc → tutup
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.classList.contains("tersembunyi")) {
    tutupKonfirmasi();
  }
});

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

// Tombol "Selesai" pada tugas yang sedang dikerjakan
async function tandaiSelesai(id) {
  const titikAwal = ambilTitikTugas(id);   // dicatat sekarang, sebelum kartunya pindah tempat
  try {
    await ubahDokumen(dokumenTugas(id), {
      selesai: true,
      dikerjakan: false,
      updatedAt: serverTimestamp()
    });
    tampilkanToast("Tugas selesai ✅");
    kirimPesawat(titikAwal);
  } catch (err) {
    tampilkanToast("Gagal menyimpan: " + err.message, true);
  }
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
        tampilkanToast("Selesai ✅ Berikutnya: " + formatTanggal(penerus.deadline) + " 🔁");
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

  const ubahan = { selesai: false, dikerjakan: dikerjakan, updatedAt: serverTimestamp() };
  if (t.penerus && !penerusDipakai) {
    ubahan.penerus = null;   // jika diselesaikan lagi, tugas berikutnya dibuat lagi
  }
  await ubahDokumen(dokumenTugas(id), ubahan);

  if (penerus !== undefined && !penerusDipakai) {
    await hapusDokumen(dokumenTugas(penerus.id));
  }
}

// Cek apakah tugas sedang dikerjakan (tugas lama tanpa field "dikerjakan" dianggap tidak)
function sedangDikerjakan(t) {
  return t.dikerjakan === true && t.selesai === false;
}

// =========================================================
// 6b. SUBTUGAS — langkah kecil di dalam satu tugas
// Disimpan di field "subtugas" pada dokumen tugas, berupa array:
// [ { teks: "Bab 1", selesai: true }, { teks: "Bab 2", selesai: false } ]
// =========================================================

// Ambil salinan daftar langkah (tugas lama belum punya field ini → array kosong)
function ambilSubtugas(id) {
  const t = semuaTugas.find((tugas) => tugas.id === id);
  if (!t || !t.subtugas) return [];
  return t.subtugas.map((s) => ({ teks: s.teks, selesai: s.selesai }));
}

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
  await simpanSubtugas(id, daftar);
}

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

    const label = buatElemen("label", "", "");
    const centang = document.createElement("input");
    centang.type = "checkbox";
    centang.checked = s.selesai;
    centang.disabled = !bisaDiubah;
    centang.dataset.fokus = "centang-" + t.id + "-" + nomor;
    centang.addEventListener("change", () => centangSubtugas(t.id, nomor));
    label.appendChild(centang);
    label.appendChild(buatElemen("span", "", s.teks));
    li.appendChild(label);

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
  hasil.sort(bandingkan);
  return hasil;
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
    selisih = bandingkanDeadline(a, b);
  }

  if (selisih !== 0) {
    return selisih;
  }

  // 4. Jika masih seri → yang dibuat duluan di atas
  return a.dibuat - b.dibuat;
}

// Deadline terdekat di atas, tugas tanpa deadline paling bawah
function bandingkanDeadline(a, b) {
  let deadlineA = a.deadline;
  let deadlineB = b.deadline;
  if (!deadlineA) deadlineA = "9999-12-31";
  if (!deadlineB) deadlineB = "9999-12-31";
  return deadlineA.localeCompare(deadlineB);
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

  let persen = 0;
  if (total > 0) {
    persen = Math.round((selesai / total) * 100);
  }

  ubahAngka("statTotal", total, "");
  ubahAngka("statSelesai", selesai, "");
  ubahAngka("statBelum", belum, "");
  ubahAngka("statTerlambat", terlambat, "");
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

// Terlambat = belum selesai, punya deadline, dan deadline sudah lewat
function cekTerlambat(t) {
  if (t.selesai) return false;
  if (!t.deadline) return false;
  return t.deadline < hariIni;
}

// =========================================================
// 9. TAMPILKAN DAFTAR TUGAS + PAGINASI
// =========================================================
function render() {
  hitungStatistik();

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

  infoJumlah.textContent = "Menampilkan " + (awal + 1) + "–" + (awal + potongan.length)
                         + " dari " + list.length + " tugas";

  for (let i = 0; i < potongan.length; i++) {
    daftarTugas.appendChild(buatItemTugas(potongan[i]));
  }
  geserDariPosisiLama(posisiLama);
  kembalikanFokus(fokusLama);

  if (totalHalaman > 1) {
    buatPaginasi(totalHalaman);
  }
}

// ---------------- 9a. Tampilan daftar kosong ----------------
// Ada tiga keadaan: sampah kosong, belum punya tugas, dan filter tidak cocok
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
      "Tulis tugas pertama", () => {
        inputJudul.focus();
        formTugas.scrollIntoView({ behavior: "smooth", block: "center" });
      });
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
  inputJudul.focus();
  formTugas.scrollIntoView({ behavior: "smooth", block: "center" });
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
  document.querySelector(".grid-utama").classList.toggle("mode-lebar", pilihan !== "daftar");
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

  // Kotak centang: HANYA penanda status, tidak bisa diklik.
  // Tercentang otomatis setelah tombol "Selesai" diklik.
  let tandaCentang = "";
  let keterangan = "Belum selesai";
  if (t.selesai) {
    tandaCentang = "✓";
    keterangan = "Selesai";
  } else if (sedangDikerjakan(t)) {
    keterangan = "Sedang dikerjakan";
  }
  const cek = buatElemen("span", "cek", tandaCentang);
  cek.title = keterangan;
  cek.setAttribute("role", "img");
  cek.setAttribute("aria-label", keterangan);

  // Isi: judul & deskripsi
  const isi = buatElemen("div", "tugas-isi", "");
  isi.appendChild(buatElemen("h3", "", t.judul));
  if (t.deskripsi) {
    isi.appendChild(buatElemen("p", "desk", t.deskripsi));
  }

  // Tugas yang belum selesai (dan tidak di sampah) bisa diklik untuk mulai/batal dikerjakan
  if (!t.selesai && !diSampah(t)) {
    isi.classList.add("bisa-diklik");
    isi.tabIndex = 0;                         // bisa dipilih dengan tombol Tab
    isi.setAttribute("role", "button");
    if (sedangDikerjakan(t)) {
      isi.title = "Klik untuk batal mengerjakan";
    } else {
      isi.title = "Klik untuk mulai mengerjakan";
    }

    isi.addEventListener("click", () => toggleDikerjakan(t.id, sedangDikerjakan(t)));
    isi.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        toggleDikerjakan(t.id, sedangDikerjakan(t));
      }
    });
  }

  // Badge
  const badges = buatElemen("div", "badges", "");
  if (sedangDikerjakan(t)) {
    badges.appendChild(buatBadge("⏳ Sedang dikerjakan", "progres"));
  }
  if (cekTerlambat(t)) {
    badges.appendChild(buatBadge("⚠ Terlambat", "merah"));
  } else if (!t.selesai && t.deadline === hariIni) {
    badges.appendChild(buatBadge("⏰ Hari ini", "kuning"));
  }
  badges.appendChild(buatBadge("Prioritas " + t.prioritas, t.prioritas));
  badges.appendChild(buatBadge(t.kategori, "abu"));
  if (t.deadline) {
    badges.appendChild(buatBadge("📅 " + formatTanggal(t.deadline), "abu"));
  }
  if (berulang(t) && t.deadline) {
    badges.appendChild(buatBadge("🔁 " + teksUlang(t), "abu"));
  }
  if (t.selesai) {
    badges.appendChild(buatBadge("Selesai", "hijau"));
  }
  isi.appendChild(badges);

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
    // Tugas yang sedang dikerjakan: ada tombol "Selesai"
    if (sedangDikerjakan(t)) {
      const btnSelesai = buatElemen("button", "btn-kecil btn-selesai", "Selesai");
      btnSelesai.addEventListener("click", () => tandaiSelesai(t.id));
      aksi.appendChild(btnSelesai);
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

  // Gabungkan semua bagian ke dalam kartu
  item.appendChild(cek);
  item.appendChild(isi);
  item.appendChild(aksi);
  item.appendChild(buatBagianSubtugas(t));
  return item;
}

function buatBadge(teks, kelas) {
  return buatElemen("span", "badge " + kelas, teks);
}

// =========================================================
// 10. NOTIFIKASI (toast)
// =========================================================
let timerToast;

function tampilkanToast(teks, error = false) {
  const toast = document.getElementById("toast");
  toast.textContent = teks;

  if (error) {
    toast.className = "toast tampil error";
  } else {
    toast.className = "toast tampil";
  }

  clearTimeout(timerToast);   // hentikan timer toast sebelumnya
  timerToast = setTimeout(() => {
    toast.classList.remove("tampil");
  }, 2500);
}
