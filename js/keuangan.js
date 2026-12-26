// =========================================================
// keuangan.js — logika panel Keuangan (dashboard.html#keuangan)
// Fitur: kantong uang, uang masuk / keluar / pindah, riwayat, modal tugas
// =========================================================
import { adaDokumen, db } from "./firebase.js";
import { bisaDibuka, buatElemen, cocokKata, cocokkanKantong, formatTanggal, isiPilihanKantong, kunciTanggal, rapikanKolomUang, tanyaYakin, waktuCatat } from "./bantu.js";
import { bacaFilePindahan, bacaPersen, bacaRupiah, butuhModal, formatRupiah, pengaruh, periksaBatas, ringkasBulan } from "./uang.js";
import { siapkanAsisten } from "./asisten.js";
import { daftarkanAksi, daftarkanData } from "./obrolan.js";
import { rupiahLayar, sedangDisensor, siapkanSensor } from "./sensor.js";
import { PERIODE, bacaPeriode, belanjaPeriode } from "./minggu.js";
import { DAFTAR_ASET, SATU_UNIT, formatUnit, kodeAset, pengaruhAset } from "./aset.js";
import { gambarKekayaan, kekayaan, siapkanKekayaan, terimaProfil, unitDimiliki } from "./kekayaan.js";
import { buangTransaksi, gantiTransaksi, kabariBatas, koleksiUang, tulisTransaksi } from "./dompet.js";
import { bukaHalaman, tampilkanKonfirmasi, tampilkanToast, tungguJikaOnline } from "./umum.js";
import {
  doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ambil = (id) => document.getElementById(id);
const formUang     = ambil("formUang");
const inputJumlah  = ambil("jumlah");
const inputDari    = ambil("dariKantong");
const inputKe      = ambil("keKantong");
const inputTanggal = ambil("tanggal");
const inputCatatan = ambil("catatan");
const formKantong  = ambil("formKantong");
const inputNama    = ambil("namaKantong");
const inputIkon    = ambil("ikonKantong");
const inputTarget  = ambil("targetKantong");
const inputSaldo   = ambil("saldoAwal");
const filterRiwayat = ambil("filterRiwayat");
const inputCari     = ambil("cariRiwayat");
const dialogUang    = ambil("dialogUang");
const dialogKantong = ambil("dialogKantong");

const PER_HALAMAN = 5;   // jumlah catatan per halaman riwayat
const PER_MUAT = 200;   // jumlah transaksi yang diambil sekali muat

let user = null;
let kantong = [];
let transaksi = [];
let tugas = [];
let kantongTerbuka = null;       // kantong yang tombol Edit dan Hapus-nya sedang tampil
let editCatatan = null;          // catatan riwayat yang sedang diedit, null = catatan baru
let kantongTermuat = false;
let editKantong = null;          // null = kantong baru, berisi id = sedang diedit
let batasBelanja = 0;           // 0 = tanpa batas
let batasPeriode = "mingguan";   // harian, mingguan, bulanan, atau tahunan
let batasPersen = 80;            // mulai diperingatkan saat terpakai sekian persen
let batasRiwayat = PER_MUAT;
let halaman = 1;                 // halaman riwayat yang sedang dibuka
let berhentiRiwayat = null;      // penghenti onSnapshot riwayat yang lama

// =========================================================
// 1. MUAT DATA
// =========================================================
bukaHalaman((u) => {
  user = u;
  siapkanKekayaan(user.uid, simpan);
  onSnapshot(koleksiUang(user.uid, "kantong"), (snap) => {
    kantong = bacaDokumen(snap).sort((a, b) => a.dibuat - b.dibuat);
    kantongTermuat = true;
    render();
  }, gagalMuat);
  onSnapshot(koleksiUang(user.uid, "tasks"), (snap) => {
    tugas = bacaDokumen(snap);
    render();
  }, gagalMuat);
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    const profil = snap.data() || {};
    batasBelanja = profil.batasMingguan || 0;
    batasPeriode = bacaPeriode(profil.batasPeriode);
    batasPersen = bacaPersen(profil.batasPersen);
    gambarBatas();
    terimaProfil(profil);
  }, gagalMuat);
  muatRiwayat();
  siapkanAsisten(user, "uang", "Catat", isiDariAsisten);
});

function muatRiwayat() {
  if (berhentiRiwayat !== null) berhentiRiwayat();
  const urutan = query(koleksiUang(user.uid, "transaksi"), orderBy("tanggal", "desc"), limit(batasRiwayat));
  berhentiRiwayat = onSnapshot(urutan, (snap) => {
    transaksi = bacaDokumen(snap).sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat);
    render();
  }, gagalMuat);
}

function bacaDokumen(snap) {
  return snap.docs.map((d) => {
    const data = d.data({ serverTimestamps: "estimate" });
    return { ...data, id: d.id, dibuat: data.createdAt ? data.createdAt.toMillis() : Date.now() };
  });
}

function gagalMuat(err) {
  tampilkanToast("Gagal memuat data: " + err.message, true);
}

const idKantong = () => kantong.map((k) => k.id);
const cariKantong = (id) => kantong.find((k) => k.id === id);

function namaKantong(id) {
  if (kodeAset(id) !== null) return DAFTAR_ASET[kodeAset(id)].nama;
  const k = cariKantong(id);
  return k ? k.ikon + " " + k.nama : "(kantong dihapus)";
}

// =========================================================
// 2. CATAT UANG
// =========================================================
rapikanKolomUang(inputJumlah);
rapikanKolomUang(inputTarget);
rapikanKolomUang(inputSaldo);
inputTanggal.value = kunciTanggal(new Date());

ambil("btnBukaCatat").addEventListener("click", () => {
  if (kantong.length === 0) {
    bukaFormKantong(null);
    tampilkanToast("Buat kantong dulu, tempat uangmu dicatat");
    return;
  }
  bukaFormUang(null);
});

// t = catatan yang diedit, atau null untuk catatan baru
function bukaFormUang(t) {
  editCatatan = t;
  if (t !== null) {
    formUang.elements.jenis.value = t.jenis;
    aturFormUang();
    inputJumlah.value  = t.jumlah.toLocaleString("id-ID");
    inputCatatan.value = t.catatan;
    inputTanggal.value = t.tanggal;
    inputDari.value    = t.kantong;
    inputKe.value      = t.keKantong || "";
  }
  ambil("judulUang").textContent = t === null ? "Catat Uang" : "Edit Catatan";
  ambil("btnCatat").textContent = t === null ? "Catat" : "Simpan";
  ambil("formAsistenUang").classList.toggle("tersembunyi", t !== null);
  dialogUang.showModal();
  dialogUang.scrollTop = 0;
}

dialogUang.addEventListener("close", () => {
  if (editCatatan === null) return;
  editCatatan = null;   // isian catatan lama tidak terbawa ke catatan baru
  formUang.reset();
  aturFormUang();
  inputTanggal.value = kunciTanggal(new Date());
});
ambil("btnBatalUang").addEventListener("click", () => dialogUang.close());

const ambilJenis = () => formUang.elements.jenis.value;

formUang.addEventListener("change", (e) => {
  if (e.target.name === "jenis") aturFormUang();
});

function aturFormUang() {
  const jenis = ambilJenis();
  ambil("barisKe").classList.toggle("tersembunyi", jenis !== "pindah");
  ambil("labelDari").textContent = { masuk: "Masuk ke kantong", keluar: "Dari kantong", pindah: "Dari kantong" }[jenis];
}

// Isi form dari hasil asisten AI. Belum dicatat, pengguna memeriksanya dulu.
function isiDariAsisten(t) {
  formUang.elements.jenis.value = t.jenis;
  aturFormUang();
  inputJumlah.value  = t.jumlah.toLocaleString("id-ID");
  inputCatatan.value = t.catatan;
  inputTanggal.value = t.tanggal;
  inputDari.value    = cocokkanKantong(t.kantong, kantong);
  inputKe.value      = t.keKantong === "" ? "" : cocokkanKantong(t.keKantong, kantong);

  if (kantong.length === 0) return "Buat kantong dulu.";
  const lengkap = inputDari.value !== "" && (t.jenis !== "pindah" || inputKe.value !== "");
  return lengkap ? "" : "Pilih juga kantongnya.";
}

formUang.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = {
    jenis: ambilJenis(),
    jumlah: bacaRupiah(inputJumlah.value),
    kantong: inputDari.value,
    tanggal: inputTanggal.value || kunciTanggal(new Date()),
    catatan: inputCatatan.value.trim()
  };
  if (t.jenis === "pindah") t.keKantong = inputKe.value;

  const lama = editCatatan;
  const salah = periksaTransaksi(t, lama);
  if (salah !== null) {
    tampilkanToast(salah, true);
    return;
  }
  if (lama !== null) {
    if (await simpan((batch) => gantiTransaksi(batch, user.uid, lama.id, lama, t, idKantong()))) {
      dialogUang.close();
      tampilkanToast("Catatan diperbarui ✏️");
    }
    return;
  }

  const peringatan = peringatanBatas(t);   // dihitung sebelum catatannya masuk ke daftar
  const tombol = ambil("btnCatat");
  tombol.disabled = true;
  const berhasil = await simpan((batch) => tulisTransaksi(batch, user.uid, null, t, idKantong()));
  tombol.disabled = false;
  if (!berhasil) return;

  inputJumlah.value = "";
  inputCatatan.value = "";
  dialogUang.close();
  halaman = 1;   // supaya catatan baru terlihat
  gambarRiwayat();
  tampilkanToast({ masuk: "Uang masuk", keluar: "Uang keluar", pindah: "Pindah kantong" }[t.jenis] + " dicatat ✅" + peringatan);
  if (peringatan !== "") kabariBatas(user);   // notifikasi layar kunci, di semua perangkat
});

// ---------------- Lewat obrolan asisten (kartunya digambar obrolan.js) ----------------
daftarkanAksi({
  uang: catatLewatObrolan, lihatUang: lihatUang, ubahUang: ubahLewatObrolan, hapusUang: hapusLewatObrolan,
  buatKantong: buatKantongLewatObrolan, ubahKantong: ubahKantongLewatObrolan, hapusKantong: hapusKantongLewatObrolan,
  batas: aturBatasLewatObrolan, banyakUang: hapusBanyakLewatObrolan
});

// Ringkasan untuk asisten, dikirim hanya jika pengguna mengizinkannya. Jumlahnya dihitung di sini supaya tidak salah hitung.
daftarkanData(() => {
  if (kantong.length === 0) return "Uang: belum ada kantong";
  const { aset } = kekayaan();
  const namaKantong = (id) => kantong.find((k) => k.id === id)?.nama || "?";
  const total = ["hari_ini", "minggu_ini", "bulan_ini"].map((rentang) => {
    const { mulai, sampai } = batasRentang(rentang);
    const jumlah = (jenis) => formatRupiah(transaksi.filter((t) => t.jenis === jenis && !t.saldoAwal && t.tanggal >= mulai && t.tanggal <= sampai).reduce((n, t) => n + t.jumlah, 0));
    return NAMA_RENTANG[rentang] + " keluar " + jumlah("keluar") + " masuk " + jumlah("masuk") + (belumLengkap(mulai) ? " (belum semua catatan terhitung)" : "");
  });
  const belanja = batasBelanja > 0 && belanjaIni();
  return ["Saldo: " + kantong.map((k) => k.nama + " " + formatRupiah(k.saldo) + (k.target ? " (target " + formatRupiah(k.target) + ")" : "")).join("; "),
    "Uang: " + total.join("; "),
    belanja && "Batas belanja " + batasPeriode + " " + formatRupiah(batasBelanja) + ", terpakai " + formatRupiah(belanja.keluar) + ", sampai " + belanja.sampai,
    aset.length > 0 && "Aset: " + aset.map((a) => a.nama + " " + formatUnit(a.unit) + " " + DAFTAR_ASET[a.kode].satuan + (a.nilai === null ? "" : " senilai " + formatRupiah(a.nilai))).join("; "),
    "Catatan uang terbaru:", ...transaksi.slice(0, 15).map((t) => "- " + t.tanggal + " " + t.jenis + " " + formatRupiah(t.jumlah) + " " + namaCatatan(t).slice(0, 60) + " (" + namaKantong(t.kantong) + ")")
  ].filter(Boolean).join("\n");
});

// dari & ke = kantong yang sudah dipilih pengguna lewat tombol
async function catatLewatObrolan(u, dari = cocokkanKantong(u.kantong, kantong), ke = u.keKantong === "" ? "" : cocokkanKantong(u.keKantong, kantong)) {
  const uangnya = formatRupiah(u.jumlah) + (u.catatan ? " (" + u.catatan + ")" : "");
  if (kantong.length === 0) return { gagal: true, judul: "Belum dicatat", rincian: "Belum ada kantong. Coba bilang \"buat kantong Dompet\", lalu catat lagi." };
  const tanya = (kalimat, daftar, pilih) => ({
    judul: uangnya + " " + kalimat, pilihan: daftar.map((k) => ({ teks: k.ikon + " " + k.nama, pilih: () => pilih(k.id) }))
  });
  if (dari === "") return tanya(u.jenis === "masuk" ? "masuk ke kantong mana?" : "dari kantong mana?", kantong, (id) => catatLewatObrolan(u, id, ke));
  const lainnya = kantong.filter((k) => k.id !== dari);
  if (u.jenis === "pindah" && lainnya.length === 0) return { gagal: true, judul: "Belum dicatat", rincian: "Kantongmu baru satu, jadi belum bisa dipindah." };
  if (u.jenis === "pindah" && (ke === "" || ke === dari)) return tanya("pindah ke kantong mana?", lainnya, (id) => catatLewatObrolan(u, dari, id));

  const t = { jenis: u.jenis, jumlah: u.jumlah, kantong: dari, tanggal: u.tanggal, catatan: u.catatan };
  if (t.jenis === "pindah") t.keKantong = ke;
  const salah = periksaTransaksi(t);
  if (salah !== null) return { gagal: true, judul: "Belum dicatat: " + uangnya, rincian: salah };

  const peringatan = peringatanBatas(t);   // dihitung sebelum catatannya masuk ke daftar
  const ref = doc(koleksiUang(user.uid, "transaksi"));
  await tulis((batch) => tulisTransaksi(batch, user.uid, ref.id, t, idKantong()));
  halaman = 1;
  gambarRiwayat();
  if (peringatan !== "") kabariBatas(user);

  const tempat = { masuk: "Masuk ke ", keluar: "Keluar dari ", pindah: "Pindah dari " }[t.jenis] + cariKantong(dari).nama
    + (t.jenis === "pindah" ? " ke " + cariKantong(ke).nama : "");
  return {
    judul: "✅ " + (t.catatan ? t.catatan + " " : "") + formatRupiah(t.jumlah),
    rincian: tempat + " · " + formatTanggal(t.tanggal) + peringatan,
    batalkan: async () => {
      // Sudah dihapus dari Riwayat → jangan mengembalikan uangnya dua kali
      if (await adaDokumen(ref)) await tulis((batch) => buangTransaksi(batch, user.uid, ref.id, t, idKantong()));
    }
  };
}

const MAKS_PILIHAN = 6;
const tanyaKantong = (kalimat, daftar, pilih) => ({
  judul: kalimat, pilihan: daftar.map((k) => ({ teks: k.ikon + " " + k.nama, pilih: () => pilih(k.id) }))
});
const BELUM_ADA_KANTONG = { gagal: true, judul: "Belum ada kantong", rincian: "Coba bilang \"buat kantong Dompet\"." };

// Cari catatan dari kata kunci dan jumlahnya. Tanpa keduanya = yang terakhir dicatat.
function pilihCatatan({ cari, jumlah }, tanya, kerja) {
  const terbaru = [...transaksi].sort((a, b) => b.dibuat - a.dibuat);
  const cocok = cari === "" && jumlah === 0 ? terbaru.slice(0, 1) : terbaru.filter((t) =>
    (jumlah === 0 || t.jumlah === jumlah) && (cari === "" || cocokKata(cari, namaCatatan(t)) || cocokKata(cari, namaCatatan(t) + " " + tempatCatatan(t))));
  if (cocok.length === 0) return { gagal: true, judul: "Catatan uangnya tidak ditemukan", rincian: "Coba sebut catatan atau jumlahnya seperti di Riwayat." };
  if (cocok.length === 1) return kerja(cocok[0].id);
  return {
    judul: tanya,
    pilihan: cocok.slice(0, MAKS_PILIHAN).map((t) => ({
      teks: namaCatatan(t) + " " + rupiahLayar(t.jumlah) + " (" + formatTanggal(t.tanggal) + ")", pilih: () => kerja(t.id)
    }))
  };
}

const CATATAN_HILANG = { gagal: true, judul: "Catatan ini sudah dihapus" };

async function ubahLewatObrolan({ cari, jumlah, ubah }) {
  return pilihCatatan({ cari, jumlah }, "Catatan mana yang diubah?", (id) => simpanUbahan(id, ubah));
}

// pilihan = kantong yang sudah dipilih pengguna lewat tombol: { kantong, keKantong }
async function simpanUbahan(id, ubah, pilihan = {}) {
  const t = transaksi.find((x) => x.id === id);
  if (!t) return CATATAN_HILANG;
  if (!bisaDiedit(t)) return { gagal: true, judul: "Catatan ini tidak bisa diedit", rincian: "Hapus dulu, lalu catat ulang." };

  const baru = { jenis: t.jenis, jumlah: t.jumlah, kantong: t.kantong, keKantong: t.keKantong || null, tanggal: t.tanggal, catatan: t.catatan,
                 ...ubah, ...pilihan };
  for (const kolom of ["kantong", "keKantong"]) {
    if (ubah[kolom] && !pilihan[kolom]) baru[kolom] = cocokkanKantong(ubah[kolom], kantong);
    if (kolom === "keKantong" && baru.jenis !== "pindah") baru.keKantong = null;
    else if (!baru[kolom]) {
      return tanyaKantong(kolom === "kantong" ? "Kantongnya yang mana?" : "Pindah ke kantong mana?",
        kantong.filter((k) => kolom === "kantong" || k.id !== baru.kantong), (idBaru) => simpanUbahan(id, ubah, { ...pilihan, [kolom]: idBaru }));
    }
  }
  const salah = periksaTransaksi(baru, t);
  if (salah !== null) return { gagal: true, judul: "Belum diubah", rincian: salah };

  const lama = Object.fromEntries(Object.keys(baru).map((kolom) => [kolom, t[kolom] ?? null]));
  await tulis((batch) => gantiTransaksi(batch, user.uid, id, t, baru, idKantong()));
  if (baru.jenis === "keluar") kabariBatas(user);
  return {
    judul: "✏️ " + namaCatatan(baru) + " " + formatRupiah(baru.jumlah),
    rincian: tempatCatatan(baru) + " · " + formatTanggal(baru.tanggal) + (baru.jumlah === t.jumlah ? "" : " · Sebelumnya " + formatRupiah(t.jumlah)),
    batalkan: async () => {
      const kini = transaksi.find((x) => x.id === id);
      if (kini) await tulis((batch) => gantiTransaksi(batch, user.uid, id, kini, lama, idKantong()));
    }
  };
}

async function hapusLewatObrolan(dicari) {
  return pilihCatatan(dicari, "Catatan mana yang dihapus?", async (id) => {
    const t = transaksi.find((x) => x.id === id);
    if (!t) return CATATAN_HILANG;
    if (sudahDijual(t)) return { gagal: true, judul: "Belum dihapus", rincian: "Sebagian sudah dijual. Hapus dulu catatan jualnya." };
    await tulis((batch) => tulisHapus(batch, t));
    return {
      judul: "🗑️ " + namaCatatan(t) + " " + formatRupiah(t.jumlah),
      rincian: "Dihapus dari " + tempatCatatan(t) + " · Saldo dihitung ulang",
      batalkan: () => kembalikanCatatan(t)
    };
  });
}

// ---------------- Banyak catatan sekaligus. Selalu ditanyakan dulu ----------------
const NAMA_RENTANG = { hari_ini: "hari ini", kemarin: "kemarin", minggu_ini: "minggu ini", bulan_ini: "bulan ini", tahun_ini: "tahun ini", semua: "" };

function batasRentang(rentang) {
  const kini = new Date();
  if (rentang === "semua") return { mulai: "", sampai: "9999" };
  if (rentang === "kemarin") {
    const hari = kunciTanggal(new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() - 1));
    return { mulai: hari, sampai: hari };
  }
  return belanjaPeriode({ hari_ini: "harian", minggu_ini: "mingguan", bulan_ini: "bulanan", tahun_ini: "tahunan" }[rentang], [], kini);
}

// Riwayat dimuat sebagian. true = masih ada catatan lebih lama yang belum termuat di rentang ini
const belumLengkap = (mulai) => transaksi.length >= batasRiwayat && transaksi[transaksi.length - 1].tanggal >= mulai;

async function hapusBanyakLewatObrolan({ rentang, jenis, cari }) {
  const { mulai, sampai } = batasRentang(rentang);
  const daftar = transaksi.filter((t) => t.tanggal >= mulai && t.tanggal <= sampai && (jenis === "" || t.jenis === jenis)
    && (cari === "" || cocokKata(cari, namaCatatan(t) + " " + tempatCatatan(t))));
  if (daftar.length === 0) return { gagal: true, judul: "Tidak ada catatan uang yang cocok" };

  const baris = daftar.slice(0, MAKS_PILIHAN).map((t) => ({ teks: namaCatatan(t) + " " + formatRupiah(t.jumlah), rincian: formatTanggal(t.tanggal) }));
  if (daftar.length > baris.length) baris.push({ teks: "dan " + (daftar.length - baris.length) + " lainnya" });
  const lagi = belumLengkap(mulai) ? " Ini baru " + transaksi.length + " catatan terbaru. Ulangi untuk yang lebih lama." : "";
  return tanyaYakin(("Hapus " + daftar.length + " catatan uang " + NAMA_RENTANG[rentang]).trim() + "?", "Saldo kantong dihitung ulang seolah catatan ini tidak pernah ada." + lagi,
    baris, "Ya, hapus", () => hapusBanyak(daftar.map((t) => t.id)));
}

async function hapusBanyak(ids) {
  const daftar = transaksi.filter((t) => ids.includes(t.id));
  if (daftar.length === 0) return CATATAN_HILANG;
  // Pembelian aset tidak boleh hilang jika penjualannya masih ada
  const berkurang = {};
  daftar.map(pengaruhAset).filter(Boolean).forEach((a) => { berkurang[a.kode] = (berkurang[a.kode] || 0) + a.unit; });
  if (Object.entries(berkurang).some(([kode, unit]) => unit > unitDimiliki(kode))) {
    return { gagal: true, judul: "Belum dihapus", rincian: "Ada pembelian aset yang sebagian sudah dijual. Hapus juga catatan jualnya." };
  }
  await tulisBertahap(daftar, tulisHapus);
  return {
    judul: "🗑️ " + daftar.length + " catatan uang dihapus",
    rincian: "Saldo dihitung ulang",
    batalkan: () => kembalikanBanyak(daftar)
  };
}

async function kembalikanCatatan(t) {
  if (await adaDokumen(doc(koleksiUang(user.uid, "transaksi"), t.id))) return;
  const a = pengaruhAset(t);
  if (a !== null && -a.unit > unitDimiliki(a.kode)) throw new Error("asetnya sudah tidak cukup");
  if (tugasDibukaLagi(t)) throw new Error("tugasnya sudah dibuka lagi");
  await tulis((batch) => tulisKembali(batch, t));
}

// Yang sudah kembali dilewati, jadi aman dicoba lagi jika sambungannya putus di tengah
async function kembalikanBanyak(semua) {
  const daftar = semua.filter((t) => !transaksi.some((x) => x.id === t.id));
  const bertambah = {};
  daftar.map(pengaruhAset).filter(Boolean).forEach((a) => { bertambah[a.kode] = (bertambah[a.kode] || 0) + a.unit; });
  if (Object.entries(bertambah).some(([kode, unit]) => -unit > unitDimiliki(kode))) throw new Error("asetnya sudah tidak cukup");
  if (daftar.some(tugasDibukaLagi)) throw new Error("ada tugas yang sudah dibuka lagi");
  await tulisBertahap(daftar, tulisKembali);
}

const tugasAsal = (t) => (t.tugas ? tugas.find((x) => x.id === t.tugas) : undefined);
const tugasDibukaLagi = (t) => tugasAsal(t)?.selesai === false;

function tulisKembali(batch, { id, dibuat, ...t }) {
  tulisTransaksi(batch, user.uid, id, t, idKantong());
  if (t.createdAt) batch.update(doc(koleksiUang(user.uid, "transaksi"), id), { createdAt: t.createdAt });   // urutannya di Riwayat tetap
  const asal = tugasAsal(t);
  if (asal) batch.update(doc(koleksiUang(user.uid, "tasks"), asal.id), { modalTercatat: { jumlah: t.jumlah, kantong: t.kantong } });
}

// Satu catatan bisa mengubah enam dokumen, dan satu paket paling banyak 500
async function tulisBertahap(daftar, isi) {
  for (let i = 0; i < daftar.length; i += 80) {
    await tulis((batch) => daftar.slice(i, i + 80).forEach((t) => isi(batch, t)));
  }
}

async function buatKantongLewatObrolan({ nama, ikon, saldo, target }) {
  if (kantong.some((k) => k.nama.toLowerCase() === nama.toLowerCase())) return { gagal: true, judul: "Kantong \"" + nama + "\" sudah ada" };
  const ref = doc(koleksiUang(user.uid, "kantong"));
  const refSaldo = doc(koleksiUang(user.uid, "transaksi"));
  await tulis((batch) => tulisKantongBaru(batch, ref, refSaldo, { nama, ikon, target }, saldo));
  return {
    judul: "✅ Kantong " + ikon + " " + nama,
    rincian: "Saldo " + formatRupiah(saldo) + (target ? " · Target " + formatRupiah(target) : ""),
    batalkan: async () => {
      const k = cariKantong(ref.id);
      if (!k) return;
      if (transaksi.some((t) => t.id !== refSaldo.id && (t.kantong === ref.id || t.keKantong === ref.id))) throw new Error("kantongnya sudah dipakai");
      await tulis((batch) => {
        batch.delete(ref);
        if (saldo > 0) batch.delete(refSaldo);
      });
    }
  };
}

async function ubahKantongLewatObrolan({ nama, ubah }, id = cocokkanKantong(nama, kantong)) {
  if (kantong.length === 0) return BELUM_ADA_KANTONG;
  const k = cariKantong(id);
  if (!k) return tanyaKantong("Kantong mana yang diubah?", kantong, (idBaru) => ubahKantongLewatObrolan({ nama, ubah }, idBaru));
  if (ubah.nama && kantong.some((x) => x.id !== id && x.nama.toLowerCase() === ubah.nama.toLowerCase())) {
    return { gagal: true, judul: "Kantong \"" + ubah.nama + "\" sudah ada" };
  }
  const { saldo = k.saldo, ...isiBaru } = ubah;
  const refKantong = doc(koleksiUang(user.uid, "kantong"), id);
  const lama = Object.fromEntries(Object.keys(isiBaru).map((kolom) => [kolom, k[kolom] ?? null]));
  // Saldo selalu berasal dari catatan, jadi selisihnya dicatat. saldoAwal: tidak dihitung sebagai belanja atau pemasukan
  const selisih = saldo - k.saldo;
  const refSaldo = doc(koleksiUang(user.uid, "transaksi"));
  const penyesuaian = { jenis: selisih > 0 ? "masuk" : "keluar", jumlah: Math.abs(selisih), kantong: id, tanggal: kunciTanggal(new Date()),
                        catatan: "Penyesuaian saldo", saldoAwal: true };
  if (selisih === 0 && Object.keys(isiBaru).length === 0) return { judul: "Saldo " + k.nama + " memang sudah " + formatRupiah(saldo) };
  await tulis((batch) => {
    if (Object.keys(isiBaru).length > 0) batch.update(refKantong, isiBaru);
    if (selisih !== 0) tulisTransaksi(batch, user.uid, refSaldo.id, penyesuaian, idKantong());
  });
  const jadi = { ...k, ...isiBaru };
  return {
    judul: "✏️ " + jadi.ikon + " " + jadi.nama,
    rincian: [ubah.nama ? "Sebelumnya \"" + k.nama + "\"" : "", selisih !== 0 ? "Saldo " + formatRupiah(k.saldo) + " → " + formatRupiah(saldo) : "",
      jadi.target ? "Target " + formatRupiah(jadi.target) : "Tanpa target"].filter(Boolean).join(" · "),
    batalkan: async () => {
      const masihAda = selisih !== 0 && await adaDokumen(refSaldo);
      await tulis((batch) => {
        if (Object.keys(lama).length > 0) batch.update(refKantong, lama);
        if (masihAda) buangTransaksi(batch, user.uid, refSaldo.id, penyesuaian, idKantong());
      });
    }
  };
}

// Kantong tidak punya Sampah, jadi selalu ditanyakan dulu
async function hapusKantongLewatObrolan({ nama, semua }, id = cocokkanKantong(nama, kantong)) {
  if (kantong.length === 0) return BELUM_ADA_KANTONG;
  if (semua) {
    const daftar = [...kantong];
    return tanyaYakin("Hapus semua kantong (" + daftar.length + ")?", "Saldonya hilang dari total uangmu dan kantongnya TIDAK BISA dikembalikan. Riwayat transaksinya tetap ada.",
      daftar.map((k) => ({ teks: k.ikon + " " + k.nama, rincian: formatRupiah(k.saldo) })), "Ya, hapus semua", async () => {
        await tulis((batch) => daftar.filter((k) => cariKantong(k.id)).forEach((k) => batch.delete(doc(koleksiUang(user.uid, "kantong"), k.id))));
        return { judul: "🗑️ " + daftar.length + " kantong dihapus" };
      });
  }
  const k = cariKantong(id);
  if (!k) return tanyaKantong("Kantong mana yang dihapus?", kantong, (idBaru) => hapusKantongLewatObrolan({ nama }, idBaru));
  return {
    judul: "Hapus kantong \"" + k.nama + "\"?",
    rincian: pesanHapusKantong(k),
    pilihan: [{ teks: "Ya, hapus", pilih: async () => {
      await tulis((batch) => batch.delete(doc(koleksiUang(user.uid, "kantong"), id)));
      return { judul: "🗑️ Kantong " + k.nama + " dihapus" };
    } }, { teks: "Jangan", pilih: async () => ({ judul: "Kantong " + k.nama + " tidak jadi dihapus" }) }]
  };
}

async function aturBatasLewatObrolan({ jumlah = batasBelanja, periode = batasPeriode, persen = batasPersen }) {
  if (jumlah === 0 && batasBelanja === 0) return { gagal: true, judul: "Belum ada batas belanja", rincian: "Sebut jumlahnya, misalnya \"batas belanja 500 ribu per minggu\"." };
  const lama = [batasBelanja, batasPeriode, batasPersen];
  await tulis((batch) => tulisBatas(batch, jumlah, periode, persen));
  periksaBatasBaru(jumlah, periode, persen);
  return {
    judul: jumlah === 0 ? "Batas belanja dihapus" : "✅ Batas belanja " + formatRupiah(jumlah) + " per " + PERIODE[periode].per,
    rincian: jumlah === 0 ? "" : "Diperingatkan mulai terpakai " + persen + "%",
    batalkan: () => tulis((batch) => tulisBatas(batch, ...lama))
  };
}

async function lihatUang({ tentang }) {
  if (tentang === "batas_belanja") {
    if (batasBelanja === 0) return { judul: "Belum ada batas belanja", rincian: "Coba bilang \"batas belanja 500 ribu per minggu\"." };
    return { judul: "Batas belanja " + PERIODE[batasPeriode].ini, rincian: kalimatBatas() };
  }
  if (tentang.startsWith("uang_")) {
    const rentang = tentang.replace("uang_", "");
    const { mulai, sampai } = batasRentang(rentang);
    const daftar = transaksi.filter((t) => t.jenis !== "pindah" && !t.saldoAwal && t.tanggal >= mulai && t.tanggal <= sampai);
    const jumlah = (jenis) => formatRupiah(daftar.filter((t) => t.jenis === jenis).reduce((n, t) => n + t.jumlah, 0));
    return {
      judul: "Keluar " + jumlah("keluar") + ", masuk " + jumlah("masuk") + " " + NAMA_RENTANG[rentang],
      rincian: belumLengkap(mulai) ? "Dihitung dari " + transaksi.length + " catatan terbaru." : daftar.length > MAKS_PILIHAN ? "Menampilkan " + MAKS_PILIHAN + " dari " + daftar.length + " catatan." : "",
      daftar: daftar.slice(0, MAKS_PILIHAN).map((t) => ({ teks: namaCatatan(t), rincian: (t.jenis === "masuk" ? "+" : "−") + formatRupiah(t.jumlah) + " · " + formatTanggal(t.tanggal) }))
    };
  }
  const k = kekayaan();
  if (tentang === "aset") {
    return {
      judul: k.aset.length === 0 ? "Belum ada aset" : "Asetmu",
      daftar: k.aset.map((a) => ({ teks: a.nama, rincian: formatUnit(a.unit) + " " + DAFTAR_ASET[a.kode].satuan + (a.nilai === null ? "" : " · " + formatRupiah(a.nilai)) }))
    };
  }
  if (kantong.length === 0 && k.aset.length === 0) return { ...BELUM_ADA_KANTONG, gagal: false };
  return {
    judul: (k.aset.length === 0 ? "Total uangmu " : k.lengkap ? "Total kekayaanmu " : "Total tanpa aset yang belum ada harganya ") + formatRupiah(k.total),
    daftar: [...kantong.map((x) => ({ teks: x.ikon + " " + x.nama, rincian: formatRupiah(x.saldo) })),
             ...k.aset.map((a) => ({ teks: a.nama, rincian: a.nilai === null ? "Harga belum ada" : formatRupiah(a.nilai) }))]
  };
}

// Hasilnya pesan kesalahan, atau null jika boleh disimpan
// lama = isi sebelum diedit, yang pengaruhnya ke saldo akan dibatalkan dulu
function periksaTransaksi(t, lama = null) {
  if (t.jumlah <= 0) return "Isi jumlah uangnya dulu";
  const dari = cariKantong(t.kantong);
  if (!dari) return "Pilih kantongnya dulu";
  if (t.jenis === "pindah" && !cariKantong(t.keKantong)) return "Pilih kantong tujuannya dulu";
  if (t.jenis === "pindah" && t.kantong === t.keKantong) return "Kantong asal dan tujuan harus berbeda";
  const saldo = dari.saldo - (lama === null ? 0 : pengaruh(lama)[t.kantong] || 0);
  if (t.jenis !== "masuk" && t.jumlah > saldo) return "Saldo " + dari.nama + " hanya " + rupiahLayar(saldo);
  return null;
}

async function tulis(isiBatch) {
  const batch = writeBatch(db);
  isiBatch(batch);
  await tungguJikaOnline(batch.commit());
}

// Jalankan satu paket perubahan. Hasilnya true jika berhasil.
async function simpan(isiBatch) {
  try {
    await tulis(isiBatch);
    return true;
  } catch (err) {
    tampilkanToast("Gagal menyimpan: " + err.message, true);
    return false;
  }
}

// =========================================================
// 3. KANTONG
// =========================================================
ambil("btnKantongBaru").addEventListener("click", () => bukaFormKantong(null));
ambil("btnBatalKantong").addEventListener("click", tutupFormKantong);

function bukaFormKantong(k) {
  formKantong.reset();
  editKantong = k === null ? null : k.id;
  if (k !== null) {
    inputNama.value = k.nama;
    inputIkon.value = k.ikon;
    if (inputIkon.value === "") {            // ikon dari CuanQuest yang tidak ada di daftar
      inputIkon.appendChild(new Option(k.ikon, k.ikon, true, true));
    }
    inputTarget.value = k.target ? k.target.toLocaleString("id-ID") : "";
  }
  ambil("barisSaldoAwal").classList.toggle("tersembunyi", k !== null);
  ambil("judulKantong").textContent = k === null ? "Kantong Baru" : "Edit Kantong";
  dialogKantong.showModal();
}

function tutupFormKantong() {
  dialogKantong.close();
  editKantong = null;
}

formKantong.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {
    nama: inputNama.value.trim(),
    ikon: inputIkon.value,
    target: bacaRupiah(inputTarget.value) || null
  };
  if (data.nama === "") {
    tampilkanToast("Isi nama kantongnya dulu", true);
    return;
  }

  const saldoAwal = bacaRupiah(inputSaldo.value);
  const berhasil = await simpan((batch) => {
    if (editKantong !== null) {
      batch.update(doc(koleksiUang(user.uid, "kantong"), editKantong), data);
      return;
    }
    tulisKantongBaru(batch, doc(koleksiUang(user.uid, "kantong")), doc(koleksiUang(user.uid, "transaksi")), data, saldoAwal);
  });
  if (!berhasil) return;
  const pesan = editKantong === null ? "Kantong dibuat ✅" : "Kantong diperbarui ✏️";
  tutupFormKantong();
  tampilkanToast(pesan);   // setelah form ditutup, supaya toast-nya tidak ikut tertutup
});

function tulisKantongBaru(batch, ref, refSaldo, data, saldoAwal) {
  batch.set(ref, { ...data, saldo: 0, createdAt: serverTimestamp() });
  if (saldoAwal === 0) return;
  const t = { jenis: "masuk", jumlah: saldoAwal, kantong: ref.id, tanggal: kunciTanggal(new Date()), catatan: "Saldo awal", saldoAwal: true };
  tulisTransaksi(batch, user.uid, refSaldo.id, t, [ref.id]);
}

function pesanHapusKantong(k) {
  const pesan = "Riwayat transaksinya tetap ada, tapi kantong ini tidak bisa dikembalikan.";
  if (k.saldo === 0) return pesan;
  return "Saldonya masih " + rupiahLayar(k.saldo) + " dan akan hilang dari total uangmu. Pindahkan dulu jika masih dipakai. " + pesan;
}

function hapusKantong(k) {
  tampilkanKonfirmasi("Hapus kantong \"" + k.nama + "\"?", pesanHapusKantong(k), async () => {
    if (await simpan((batch) => batch.delete(doc(koleksiUang(user.uid, "kantong"), k.id)))) {
      tampilkanToast("Kantong dihapus");
      tutupFormKantong();
    }
  });
}

function buatKartuKantong(k) {
  const kartu = buatElemen("article", "kantong", "");
  kartu.appendChild(buatElemen("span", "kantong-ikon", k.ikon));
  const nama = buatElemen("h3", "", k.nama);
  kartu.appendChild(nama);
  kartu.appendChild(buatElemen("strong", k.saldo < 0 ? "minus" : "", rupiahLayar(k.saldo)));

  if (k.target) {
    const persen = Math.min(Math.max(Math.round(k.saldo / k.target * 100), 0), 100);
    const garis = buatElemen("span", "subtugas-garis", "");
    const isi = buatElemen("span", "", "");
    isi.style.width = persen + "%";
    garis.appendChild(isi);
    kartu.appendChild(garis);
    kartu.appendChild(buatElemen("p", "", persen + "% dari " + rupiahLayar(k.target)));
  }

  // Uang yang sudah direncanakan untuk tugas
  const rencana = tugas.filter((t) => butuhModal(t) && t.modalKantong === k.id);
  if (rencana.length > 0) {
    const perlu = rencana.reduce((jumlah, t) => jumlah + t.modal, 0);
    kartu.appendChild(buatElemen("p", "", "Untuk " + rencana.length + " tugas: " + rupiahLayar(perlu)));
    if (perlu > k.saldo) {
      kartu.appendChild(buatElemen("p", "minus", "Kurang " + rupiahLayar(perlu - k.saldo)));
    }
  }

  bisaDibuka(nama, "kantong-" + k.id, kantongTerbuka === k.id, () => {
    kantongTerbuka = kantongTerbuka === k.id ? null : k.id;
    render();
  });
  if (kantongTerbuka !== k.id) return kartu;
  kartu.classList.add("terbuka");

  const aksi = buatElemen("div", "aksi", "");
  const btnEdit = buatElemen("button", "btn-kecil btn-edit", "Edit");
  const btnHapus = buatElemen("button", "btn-kecil btn-hapus", "Hapus");
  btnEdit.setAttribute("aria-label", "Edit kantong " + k.nama);
  btnHapus.setAttribute("aria-label", "Hapus kantong " + k.nama);
  btnEdit.addEventListener("click", () => bukaFormKantong(k));
  btnHapus.addEventListener("click", () => hapusKantong(k));
  aksi.append(btnEdit, btnHapus);
  kartu.appendChild(aksi);
  return kartu;
}

// =========================================================
// 3b. BATAS BELANJA (harian, mingguan, bulanan, atau tahunan)
// Disimpan di users/{uid}: batasMingguan = jumlahnya (namanya dari saat pilihannya baru mingguan),
// batasPeriode = periodenya. Yang dihitung: semua uang keluar, termasuk modal tugas.
// =========================================================
const formBatas = ambil("formBatas");
const inputBatas = ambil("batas");
rapikanKolomUang(inputBatas);

const belanjaIni = () => belanjaPeriode(batasPeriode, catatanPeriode ?? transaksi, new Date());

// Riwayat hanya dimuat sebagian. Jika belum sampai ke awal periode (misalnya tahunan),
// catatan sejak awal periode diambil terpisah supaya hitungannya tetap benar.
let catatanPeriode = null;       // null = riwayat yang dimuat sudah cukup
let periodeDimuat = null;        // awal periode yang sedang diambil
let berhentiPeriode = null;
function lengkapiPeriode() {
  const { mulai } = belanjaPeriode(batasPeriode, [], new Date());
  const kurang = batasBelanja > 0 && transaksi.length >= batasRiwayat && transaksi[transaksi.length - 1].tanggal >= mulai;
  const perlu = kurang ? mulai : null;
  if (perlu === periodeDimuat) return;

  if (berhentiPeriode !== null) berhentiPeriode();
  berhentiPeriode = null;
  catatanPeriode = null;
  periodeDimuat = perlu;
  if (perlu === null) return;
  berhentiPeriode = onSnapshot(query(koleksiUang(user.uid, "transaksi"), where("tanggal", ">=", mulai)), (snap) => {
    catatanPeriode = bacaDokumen(snap);
    gambarBatas();
  }, gagalMuat);
}

// Aplikasi yang terbuka semalaman pindah ke periode baru saat dibuka lagi
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && user !== null) gambarBatas();
});

function gambarBatas() {
  lengkapiPeriode();
  ambil("judulBatas").textContent = "Batas belanja" + (batasBelanja === 0 ? "" : " " + batasPeriode);
  const belanja = belanjaIni();
  ambil("isiBatas").classList.toggle("tersembunyi", batasBelanja === 0);
  if (batasBelanja === 0) return;

  const b = periksaBatas(belanja.keluar, batasBelanja, batasPersen);
  const batang = ambil("batangBatas");
  batang.style.width = b.persen + "%";
  batang.className = "batas-" + b.tingkat;

  ambil("teksBatas").textContent = kalimatBatas();
}

function kalimatBatas() {
  const belanja = belanjaIni();
  const b = periksaBatas(belanja.keluar, batasBelanja, batasPersen);
  const awalan = { aman: "", hampir: "⚠️ Sudah " + b.persen + "%. ", lewat: "🚨 Batas terlewati. " }[b.tingkat];
  const sisa = b.sisa < 0 ? "Lebih " + rupiahLayar(-b.sisa) + "."
    : "Sisa " + rupiahLayar(b.sisa) + (batasPeriode === "harian" ? " untuk hari ini." : " sampai " + formatTanggal(belanja.sampai) + ".");
  return awalan + "Terpakai " + rupiahLayar(belanja.keluar) + " dari " + rupiahLayar(batasBelanja)
    + ". " + sisa;
}

// Tambahan pesan setelah mencatat uang keluar, atau "" jika masih aman
function peringatanBatas(t) {
  const belanja = belanjaIni();
  if (batasBelanja === 0 || t.jenis !== "keluar" || t.tanggal < belanja.mulai || t.tanggal > belanja.sampai) return "";
  const b = periksaBatas(belanja.keluar + t.jumlah, batasBelanja, batasPersen);
  if (b.tingkat === "lewat") return " 🚨 Batas " + PERIODE[batasPeriode].ini + " lewat " + rupiahLayar(-b.sisa);
  if (b.tingkat === "hampir") return " ⚠️ Sisa batas " + PERIODE[batasPeriode].ini + " " + rupiahLayar(b.sisa);
  return "";
}

function bukaFormBatas(buka) {
  formBatas.classList.toggle("tersembunyi", !buka);
  ambil("btnUbahBatas").setAttribute("aria-expanded", buka);
  if (buka) {
    inputBatas.value = batasBelanja ? batasBelanja.toLocaleString("id-ID") : "";
    ambil("batasPersen").value = batasPersen;
    formBatas.elements.periode.value = batasPeriode;
    tulisLabelBatas();
    inputBatas.focus();
  }
}
function tulisLabelBatas() {
  ambil("labelBatas").textContent = "Batas uang keluar per " + PERIODE[formBatas.elements.periode.value].per + " (Rp)";
}
formBatas.addEventListener("change", tulisLabelBatas);
ambil("btnUbahBatas").addEventListener("click", () => bukaFormBatas(formBatas.classList.contains("tersembunyi")));
ambil("btnBatalBatas").addEventListener("click", () => bukaFormBatas(false));

formBatas.addEventListener("submit", async (e) => {
  e.preventDefault();
  const batas = bacaRupiah(inputBatas.value);
  const persen = bacaPersen(ambil("batasPersen").value);
  const periode = formBatas.elements.periode.value;
  const berhasil = await simpan((batch) => tulisBatas(batch, batas, periode, persen));
  if (!berhasil) return;
  bukaFormBatas(false);
  tampilkanToast(batas === 0 ? "Batas belanja dihapus" : "Batas belanja disimpan ✅");
  periksaBatasBaru(batas, periode, persen);
});

function tulisBatas(batch, batas, periode, persen) {
  batch.set(doc(db, "users", user.uid), { batasMingguan: batas, batasPeriode: periode, batasPersen: persen }, { merge: true });
}

// Batas baru bisa saja sudah hampir habis atau terlewati
function periksaBatasBaru(batas, periode, persen) {
  if (batas > 0 && periksaBatas(belanjaPeriode(periode, catatanPeriode ?? transaksi, new Date()).keluar, batas, persen).tingkat !== "aman") kabariBatas(user);
}

// =========================================================
// 4. RIWAYAT
// =========================================================
filterRiwayat.addEventListener("change", () => {
  halaman = 1;
  gambarRiwayat();
});
inputCari.addEventListener("input", () => {
  halaman = 1;
  gambarRiwayat();
});
ambil("btnCariRiwayat").addEventListener("click", () => {
  const buka = inputCari.classList.contains("tersembunyi");
  inputCari.classList.toggle("tersembunyi", !buka);
  ambil("btnCariRiwayat").setAttribute("aria-expanded", buka);
  if (buka) {
    inputCari.focus();
  } else if (inputCari.value !== "") {
    inputCari.value = "";
    gambarRiwayat();
  }
});

// Pilihan riwayat: semua, menurut jenis, satu kantong, atau satu aset
function isiFilterRiwayat() {
  const aset = kekayaan().aset.map((a) => ({ id: "aset:" + a.kode, ikon: a.ikon, nama: a.nama }));
  const jenis = [["masuk", "Uang masuk"], ["keluar", "Uang keluar"], ["pindah", "Pindah"]];
  isiPilihanKantong(filterRiwayat, [...jenis.map(([id, nama]) => ({ id: "jenis:" + id, ikon: "", nama })), ...kantong, ...aset], "Semua catatan");
}

const cocokFilter = (t, pilihan, cari) =>
  (pilihan === "" || pilihan === "jenis:" + t.jenis || t.kantong === pilihan || t.keKantong === pilihan)
  && (cari === "" || (t.catatan + " " + namaKantong(t.kantong)).toLowerCase().includes(cari));

ambil("btnLebihBaru").addEventListener("click", () => gantiHalaman(-1));
ambil("btnLebihLama").addEventListener("click", () => gantiHalaman(1));

function gantiHalaman(langkah) {
  halaman += langkah;
  gambarRiwayat();
  ambil("kartuRiwayat").scrollIntoView();   // mulai membaca dari atas lagi
}

ambil("btnMuatLagi").addEventListener("click", () => {
  batasRiwayat += PER_MUAT;
  muatRiwayat();
});

function gambarRiwayat() {
  const wadah = ambil("riwayat");
  wadah.innerHTML = "";
  const pilihan = filterRiwayat.value;
  const cari = inputCari.value.trim().toLowerCase();
  const list = transaksi.filter((t) => cocokFilter(t, pilihan, cari));

  const totalHalaman = Math.max(1, Math.ceil(list.length / PER_HALAMAN));
  halaman = Math.min(halaman, totalHalaman);   // misal setelah catatan terakhir di halaman dihapus
  ambil("paginasiRiwayat").classList.toggle("tersembunyi", totalHalaman === 1);
  ambil("infoHalaman").textContent = "Halaman " + halaman + " dari " + totalHalaman;
  ambil("btnLebihBaru").disabled = halaman === 1;
  ambil("btnLebihLama").disabled = halaman === totalHalaman;
  // Catatan yang lebih lama dari yang sudah diambil: ditawarkan di halaman terakhir saja
  ambil("btnMuatLagi").classList.toggle("tersembunyi", transaksi.length < batasRiwayat || halaman < totalHalaman);

  if (list.length === 0) {
    wadah.appendChild(buatElemen("p", "riwayat-kosong", transaksi.length === 0 ? "Belum ada catatan uang." : "Tidak ada catatan yang cocok."));
    return;
  }

  let tanggalTerakhir = "";
  const awal = (halaman - 1) * PER_HALAMAN;
  list.slice(awal, awal + PER_HALAMAN).forEach((t) => {
    if (t.tanggal !== tanggalTerakhir) {
      wadah.appendChild(buatElemen("h3", "riwayat-tanggal", formatTanggal(t.tanggal)));
      tanggalTerakhir = t.tanggal;
    }
    wadah.appendChild(buatBarisRiwayat(t, pilihan));
  });
}

const NAMA_JENIS = { masuk: "Uang masuk", keluar: "Uang keluar", pindah: "Pindah kantong" };
const namaCatatan = (t) => t.catatan || NAMA_JENIS[t.jenis];

// Tulisan dan warna jumlahnya. Pindah kantong tidak mengubah total,
// jadi tandanya hanya muncul saat melihat satu kantong.
function isiJumlah(elemen, t, idPilihan) {
  const perubahan = pengaruh(t)[t.jenis === "pindah" ? idPilihan : t.kantong] || 0;
  elemen.textContent = (perubahan > 0 ? "+" : perubahan < 0 ? "−" : "") + rupiahLayar(t.jumlah);
  elemen.className = "transaksi-jumlah " + (perubahan > 0 ? "masuk" : perubahan < 0 ? "keluar" : "");
}

function buatBarisRiwayat(t, idPilihan) {
  const baris = buatElemen("div", "transaksi", "");
  const teks = buatElemen("div", "", "");
  teks.appendChild(buatElemen("strong", "", namaCatatan(t)));
  teks.appendChild(buatElemen("small", "", tempatCatatan(t)));
  const jumlah = buatElemen("span", "", "");
  isiJumlah(jumlah, t, idPilihan);
  baris.append(teks, jumlah);

  const buka = () => bukaCatatan(t, idPilihan);
  bisaDibuka(teks, "catatan-" + t.id, false, buka);
  teks.removeAttribute("aria-expanded");
  teks.setAttribute("aria-haspopup", "dialog");
  jumlah.addEventListener("click", buka);
  return baris;
}

const tempatCatatan = (t) => t.jenis === "pindah" ? namaKantong(t.kantong) + " → " + namaKantong(t.keKantong) : namaKantong(t.kantong);

// Catatan aset dan modal tugas terikat dengan data lain, jadi hanya bisa dihapus lalu dicatat ulang
function bisaDiedit(t) {
  return pengaruhAset(t) === null && !t.tugas && Boolean(cariKantong(t.kantong)) && (t.jenis !== "pindah" || Boolean(cariKantong(t.keKantong)));
}

// ---------------- Kartu rincian satu catatan ----------------
const dialogCatatan = ambil("dialogCatatan");
ambil("btnTutupCatatan").addEventListener("click", () => dialogCatatan.close());

function bukaCatatan(t, idPilihan) {
  isiJumlah(ambil("jumlahCatatan"), t, idPilihan);
  ambil("jumlahCatatan").classList.add("rincian-jumlah");
  ambil("namaCatatan").textContent = namaCatatan(t);

  const daftar = ambil("rincianCatatan");
  daftar.innerHTML = "";
  isiRincian(t).forEach(([label, isi]) => {
    const baris = buatElemen("div", "", "");
    baris.append(buatElemen("dt", "", label), buatElemen("dd", "", isi));
    daftar.appendChild(baris);
  });

  const aksi = ambil("aksiCatatan");
  aksi.innerHTML = "";
  if (bisaDiedit(t)) {
    const btnEdit = buatElemen("button", "btn-kecil btn-edit", "Edit");
    btnEdit.addEventListener("click", () => {
      dialogCatatan.close();
      bukaFormUang(t);
    });
    aksi.appendChild(btnEdit);
  }
  const btnHapus = buatElemen("button", "btn-kecil btn-hapus", "Hapus");
  btnHapus.addEventListener("click", () => {
    dialogCatatan.close();   // jendela konfirmasi ada di belakang dialog
    tampilkanKonfirmasi("Hapus catatan ini?", rupiahLayar(t.jumlah) + " di " + tempatCatatan(t) + ". Saldo kantong akan dihitung ulang.", () => hapusCatatan(t));
  });
  aksi.appendChild(btnHapus);

  dialogCatatan.showModal();
  dialogCatatan.scrollTop = 0;
}

// Isi kartu rincian: [label, isi]. Yang tidak dimiliki catatan ini tidak ditampilkan.
function isiRincian(t) {
  const aset = pengaruhAset(t);
  const jenis = aset !== null ? (aset.unit < 0 ? "Jual aset" : "Tambah aset") : t.saldoAwal ? (t.catatan === "Penyesuaian saldo" ? t.catatan : "Saldo awal") : NAMA_JENIS[t.jenis];
  const isi = [["Jenis", jenis]];
  if (t.jenis === "pindah") isi.push(["Dari", namaKantong(t.kantong)], ["Ke", namaKantong(t.keKantong)]);
  else isi.push([aset === null ? "Kantong" : "Aset", namaKantong(t.kantong)]);

  if (aset !== null && aset.unit !== 0) {
    const unit = Math.abs(aset.unit);
    const satuan = DAFTAR_ASET[aset.kode].satuan;
    isi.push(["Banyaknya", sedangDisensor() ? "•••••" : formatUnit(unit) + " " + satuan]);
    isi.push(["Harga per " + satuan, rupiahLayar(Math.round(t.jumlah / unit * SATU_UNIT))]);
    if (aset.unit < 0) {
      const untung = t.jumlah + aset.modal;   // modal aset yang dijual bernilai minus
      isi.push(["Modal", rupiahLayar(-aset.modal)], [untung < 0 ? "Rugi" : "Untung", rupiahLayar(Math.abs(untung))]);
    }
  }
  if (t.tugas) {
    const asal = tugas.find((x) => x.id === t.tugas);
    isi.push(["Untuk tugas", asal ? asal.judul : "(tugas dihapus)"]);
  }
  const hari = new Date(t.tanggal + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long" });
  isi.push(["Tanggal", hari + ", " + formatTanggal(t.tanggal)]);
  if (t.createdAt) isi.push(waktuCatat(t.tanggal, t.dibuat));
  return isi;
}

// Pembelian aset yang sebagian sudah dijual tidak bisa dihapus
function sudahDijual(t) {
  const a = pengaruhAset(t);
  return a !== null && a.unit > unitDimiliki(a.kode);
}

function tulisHapus(batch, t) {
  buangTransaksi(batch, user.uid, t.id, t, idKantong());
  if (t.tugas && tugas.some((x) => x.id === t.tugas)) {   // supaya "Batal selesai" tidak mengembalikan uangnya dua kali
    batch.update(doc(koleksiUang(user.uid, "tasks"), t.tugas), { modalTercatat: null });
  }
}

async function hapusCatatan(t) {
  if (sudahDijual(t)) {
    tampilkanToast("Sebagian sudah dijual. Hapus dulu catatan jualnya.", true);
    return;
  }
  if (await simpan((batch) => tulisHapus(batch, t))) tampilkanToast("Catatan dihapus");
}

// =========================================================
// 5. PINDAHAN DARI CUANQUEST
// =========================================================
const PER_BATCH = 400;   // batas Firestore 500 perubahan per batch

ambil("filePindahan").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = bacaFilePindahan(await file.text());
    e.target.value = "";   // supaya file yang sama bisa dipilih lagi
    if (!navigator.onLine) throw new Error("Butuh internet untuk memindahkan data");
    if (data.kantong.some((k) => cariKantong(k.id))) throw new Error("Data ini sudah pernah dipindahkan");

    const rincian = data.kantong.map((k) => k.nama + " " + rupiahLayar(k.saldo)).join(", ");
    tampilkanKonfirmasi("Pindahkan data ini?", data.transaksi.length + " catatan. Saldo: " + rincian + ".", () => pindahkanData(data));
  } catch (err) {
    e.target.value = "";
    tampilkanToast(err.message, true);
  }
});

// Kantong ditulis paling akhir: jika terputus di tengah, pemindahan bisa diulang dengan aman
// karena catatan dengan id yang sama hanya ditimpa.
async function pindahkanData(data) {
  for (let i = 0; i < data.transaksi.length; i += PER_BATCH) {
    const berhasil = await simpan((batch) => data.transaksi.slice(i, i + PER_BATCH).forEach(({ id, ...t }) => {
      batch.set(doc(koleksiUang(user.uid, "transaksi"), id), { ...t, createdAt: serverTimestamp() });
    }));
    if (!berhasil) return;
  }
  const berhasil = await simpan((batch) => data.kantong.forEach(({ id, ...k }) => {
    batch.set(doc(koleksiUang(user.uid, "kantong"), id), { ...k, createdAt: serverTimestamp() });
  }));
  if (berhasil) tampilkanToast(data.transaksi.length + " catatan dipindahkan ✅");
}

// =========================================================
// 6. TAMPILKAN SEMUANYA
// =========================================================
function render() {
  const bulanIni = ringkasBulan(transaksi, kunciTanggal(new Date()).slice(0, 7));
  gambarKekayaan(kantong, kantongTermuat);
  ambil("ringkasUang").textContent = "Bulan ini masuk " + rupiahLayar(bulanIni.masuk) + ", keluar " + rupiahLayar(bulanIni.keluar) + ".";

  const wadah = ambil("daftarKantong");
  wadah.innerHTML = "";
  kantong.forEach((k) => wadah.appendChild(buatKartuKantong(k)));
  ambil("kantongKosong").classList.toggle("tersembunyi", kantong.length > 0);
  ambil("pindahan").classList.toggle("tersembunyi", kantong.length > 0);   // hanya untuk yang baru mulai

  isiPilihanKantong(inputDari, kantong, "Pilih kantong");
  isiPilihanKantong(inputKe, kantong, "Pilih kantong");
  isiFilterRiwayat();
  gambarRiwayat();
  gambarBatas();
}

siapkanSensor(render);
