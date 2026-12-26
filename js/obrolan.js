// =========================================================
// obrolan.js — mengobrol dengan asisten AI, dan yang diminta langsung dicatat
// Alurnya: pesan → /api/asisten → daftar aksi → app.js / keuangan.js yang menyimpannya → kartu hasil.
// Kartu hasil selalu ditulis dari data yang benar-benar tersimpan, bukan dari kata-kata AI.
// Nama kantong, saldo, dan daftar tugas tidak pernah dikirim ke AI.
// Riwayatnya ada di profil pengguna, users/{uid}.riwayatObrolan, berisi pesan-pesan terakhir:
//   { waktu, dari: "aku" | "asisten", teks }
//   { waktu, dari: "kartu", judul, rincian, gagal, daftar, keadaan, sebutan }
// =========================================================
import { CARA_BATAL, bangunkanAsisten, siapkanMikrofon, tanyaBisaBatal } from "./asisten.js";
import { buatElemen, formatWaktuDekat, kunciTanggal, tanyaYakin } from "./bantu.js";
import { db } from "./firebase.js";
import { gerakBalasan, gerakBatal, gerakKartu, gerakMenunggu, gerakRiwayat, gerakTerkirim, geserHalus } from "./gerak-obrolan.js";
import { siapkanSensor, tutupiNominal } from "./sensor.js";
import { bukaHalaman } from "./umum.js";
import { doc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const dialog = document.getElementById("dialogObrolan");
const isi    = document.getElementById("isiObrolan");
const form   = document.getElementById("formObrolan");
const kotak  = {
  ucapan: document.getElementById("ucapanObrolan"),
  btnBicara: document.getElementById("btnBicaraObrolan"),
  status: document.getElementById("statusObrolan")
};
const btnKirim = document.getElementById("btnKirim");
const btnHapus = document.getElementById("btnHapusObrolan");

const MAKS_DIKIRIM = 30;    // pesan terakhir yang dikirim sebagai konteks
const SISA_DIKABARI = 5;    // sisa jatah ditampilkan mulai angka ini
const MAKS_RIWAYAT = 100;   // pesan dan kartu yang disimpan
const penangan = {};        // nama aksi → fungsi yang mengerjakannya
let user = null;
let riwayat = [];
let termuat = false;        // riwayat lama sudah dibaca, jadi aman ditulis ulang
let tergambar = null;       // riwayat yang sedang tampil di layar
let sibuk = false;          // pesan sedang dijawab atau dikerjakan
let menunggu = null;        // gelembung titik-titik selama jawaban ditunggu

// Diisi app.js dan keuangan.js. Tiap fungsi menerima isi aksi dan mengembalikan kartu:
// { judul, rincian, gagal, daftar: [{ teks, rincian }], pilihan: [{ teks, pilih() }], batalkan() }
// Hanya judul yang wajib. pilih() mengembalikan kartu pengganti.
export function daftarkanAksi(aksi) {
  Object.assign(penangan, aksi);
}

daftarkanAksi({
  hapusObrolan: async () => tanyaYakin("Hapus riwayat chat?", "Tugas dan catatan uangmu tidak ikut terhapus.", [], "Ya, hapus", async () => {
    riwayat = [];
    gambarRiwayat();
    return { judul: "Riwayat chat dihapus" };
  })
});

bukaHalaman((u) => {
  user = u;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    kirim();
  });
  siapkanMikrofon(kotak, "Sudah benar? Ketuk tombol panah.");

  // Hanya diganti jika isinya memang berbeda (misal dari perangkat lain), supaya tombol di kartu tidak hilang
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    const data = snap.data();
    if (!data && snap.metadata?.fromCache) return;   // perangkat baru: tunggu jawaban server
    const tersimpan = (data || {}).riwayatObrolan || [];
    if (!termuat) {
      termuat = true;
      if (riwayat.length > 0) {   // sudah mengobrol sebelum riwayat lama datang: gabungkan
        riwayat = tersimpan.concat(riwayat).slice(-MAKS_RIWAYAT);
        simpanRiwayat();
        return;
      }
    }
    if (sibuk || tandai(tersimpan) === tandai(riwayat)) return;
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

function simpanRiwayat() {
  btnHapus.classList.toggle("tersembunyi", riwayat.length === 0);
  if (!termuat) return;   // disimpan nanti, saat riwayat lama sudah datang
  // Saat offline janjinya baru selesai setelah tersambung, jadi tidak ditunggu
  setDoc(doc(db, "users", user.uid), { riwayatObrolan: JSON.parse(JSON.stringify(riwayat)) }, { merge: true })
    .catch((err) => {
      console.warn("Riwayat obrolan:", err);
      kotak.status.textContent = "Riwayat chat belum tersimpan";
    });
}

function gambarRiwayat() {
  tergambar = riwayat;
  isi.replaceChildren();
  btnHapus.classList.toggle("tersembunyi", riwayat.length === 0);
  if (riwayat.length === 0) {
    tambahGelembung("asisten", "Halo! Cerita saja, nanti aku yang catat. Misalnya:\n"
      + "• besok les jam 4 sore\n• tadi beli bensin 20 ribu\n• les diundur jadi jam 5\n• buat kantong Tabungan");
    return;
  }
  let tanggal = "";
  riwayat.forEach((r) => {
    const hari = kunciTanggal(new Date(r.waktu));
    if (hari !== tanggal) {
      tanggal = hari;
      tambahTeks(isi, "p", "tanggal-obrolan", formatWaktuDekat({ deadline: hari }, new Date()));
    }
    if (r.dari === "kartu") gambarKartu(buatWadah(), r);
    else tambahGelembung(r.dari, r.teks);
  });
  keBawah();
}

// Percakapan tiga hari terakhir, dalam bentuk yang dibaca AI. Tanggalnya ikut, karena "besok" kemarin adalah hari ini.
function konteks() {
  const batas = new Date();
  batas.setDate(batas.getDate() - 2);
  const mulai = kunciTanggal(batas);
  return riwayat.map((r) => ({ ...r, tanggal: kunciTanggal(new Date(r.waktu)) }))
    .filter((r) => r.tanggal >= mulai).slice(-MAKS_DIKIRIM)
    .map((r) => (r.dari === "kartu" ? { dari: "asisten", teks: "[" + r.keadaan + "] " + r.sebutan, tanggal: r.tanggal }
      : { dari: r.dari, teks: r.teks, tanggal: r.tanggal }));
}

// Ketuk dua kali supaya tidak terhapus tanpa sengaja
let batalHapus;
btnHapus.addEventListener("click", () => {
  clearTimeout(batalHapus);
  if (btnHapus.dataset.yakin !== "ya") {
    btnHapus.dataset.yakin = "ya";
    btnHapus.textContent = "Yakin hapus?";
    batalHapus = setTimeout(tenangkanHapus, 4000);
    return;
  }
  tenangkanHapus();
  if (sibuk) return;   // jawaban masih ditunggu
  riwayat = [];
  simpanRiwayat();
  gambarRiwayat();
});

function tenangkanHapus() {
  btnHapus.dataset.yakin = "";
  btnHapus.textContent = "Hapus riwayat";
}

// ---------------- Buka & tutup ----------------
document.getElementById("btnObrolan").addEventListener("click", () => {
  if (tergambar !== riwayat) gambarRiwayat();
  dialog.showModal();
  bangunkanAsisten();
  aturTinggi();
  keBawah();
  gerakRiwayat(isi);
  if (matchMedia("(hover: hover)").matches) kotak.ucapan.focus();   // di HP, keyboard jangan langsung muncul
});
document.getElementById("btnTutupObrolan").addEventListener("click", () => dialog.close());

// Keyboard iPhone menutupi bagian bawah halaman tanpa mengecilkannya, jadi tingginya diikuti sendiri
function aturTinggi() {
  if (!dialog.open || !window.visualViewport) return;
  dialog.style.setProperty("--layar-tinggi", visualViewport.height + "px");
  dialog.style.setProperty("--layar-atas", visualViewport.offsetTop + "px");
}
window.visualViewport?.addEventListener("resize", () => { aturTinggi(); keBawah(); });
window.visualViewport?.addEventListener("scroll", aturTinggi);

function keBawah() {
  isi.scrollTop = isi.scrollHeight;
}

// ---------------- Mengirim ----------------
kotak.ucapan.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  form.requestSubmit();
});

async function kirim() {
  const teks = kotak.ucapan.value.trim();
  if (teks === "" || sibuk || btnKirim.disabled) return;

  sibuk = true;
  kotak.status.textContent = CARA_BATAL;
  aturPilihan(() => false);   // jangan dipilih selagi menunggu, supaya tidak tercatat dua kali
  let pesanku;
  geserHalus(isi, () => {
    if (riwayat.length === 0) isi.replaceChildren();   // sapaannya diganti percakapan
    kotak.ucapan.value = "";
    pesanku = tambahGelembung("aku", teks);
    menunggu = tambahMenunggu();
  });
  gerakTerkirim(pesanku, btnKirim);
  gerakMenunggu(menunggu);
  const entriku = catat({ dari: "aku", teks: teks });

  const jawaban = await tanyaBisaBatal(btnKirim, user, { jenis: "obrolan", pesan: konteks() });
  // "dari dompet" menghasilkan catatan lengkap, jadi pertanyaan kantongnya tidak berlaku lagi.
  // Pertanyaan yang belum terjawab tetap bisa dipilih walau sudah membahas hal lain.
  const pengganti = jawaban.gagal ? [] : jawaban.obrolan.aksi.map(kunciAksi);
  aturPilihan((kunci) => !pengganti.includes(kunci));

  if (jawaban.gagal) {
    riwayat.splice(riwayat.indexOf(entriku), 1);   // belum terjawab: kembalikan ke kotak supaya bisa dikirim lagi
    gerakBatal(pesanku, () => geserHalus(isi, () => {
      pesanku.remove();
      buangMenunggu();
    }));
    if (kotak.ucapan.value === "") kotak.ucapan.value = teks;
    kotak.status.textContent = jawaban.gagal;
    sibuk = false;
    return;
  }
  btnKirim.disabled = true;   // hasilnya sedang disimpan. Mulai di sini dibatalkan lewat tombol di kartunya.
  if (kotak.status.textContent === CARA_BATAL) kotak.status.textContent = "";

  for (const aksi of jawaban.obrolan.aksi) await kerjakan(aksi);   // berurutan, karena saldo saling memengaruhi
  if (jawaban.obrolan.balasan !== "") {
    let gelembung;
    geserHalus(isi, () => {
      buangMenunggu();
      gelembung = tambahGelembung("asisten", jawaban.obrolan.balasan);
      // Balasan panjang dibaca dari awal, bukan dari ujungnya
      if (gelembung.offsetHeight > isi.clientHeight) isi.scrollTop += gelembung.getBoundingClientRect().top - isi.getBoundingClientRect().top;
    });
    gerakBalasan(gelembung);
    catat({ dari: "asisten", teks: jawaban.obrolan.balasan });
  }
  buangMenunggu();   // jawaban kosong
  if (jawaban.sisa <= SISA_DIKABARI) kotak.status.textContent = "Sisa " + jawaban.sisa + " pesan untuk hari ini";
  simpanRiwayat();
  sibuk = false;
  btnKirim.disabled = false;
}

const kunciAksi = (aksi) => [aksi.aksi, aksi.jumlah || String(aksi.judul || aksi.nama || aksi.cari || aksi.kode || "").toLowerCase(), aksi.lakukan, aksi.yang || aksi.rentang].join(" ");

function aturPilihan(bolehDipilih) {
  isi.querySelectorAll(".kartu-pilihan button").forEach((tombol) => {
    tombol.disabled = !bolehDipilih(tombol.closest(".kartu-obrolan").dataset.kunci);
  });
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
  const wadah = buatWadah();
  wadah.dataset.kunci = kunciAksi(aksi);
  const entri = catat({ dari: "kartu", judul: "", keadaan: "belum dicatat",
                        sebutan: nama + ": " + ([aksi.judul].flat().join(", ") || aksi.catatan || aksi.tentang || aksi.nama || aksi.cari || aksi.kode || [aksi.lakukan, aksi.yang || aksi.rentang].filter(Boolean).join(" ")) + sebutanLangkah(aksi) + sebutanWaktu(aksi) });
  await gambarHasil(wadah, () => penangan[nama](aksi), entri);
}

// ---------------- Kartu hasil ----------------
const MEMILIH = "belum dicatat, pengguna sedang memilih";
const DIBATALKAN = "dibatalkan pengguna";

function buatWadah() {
  const wadah = document.createElement("div");
  wadah.className = "kartu-obrolan";
  isi.appendChild(wadah);
  return wadah;
}

// Jalankan kerja(), lalu tampilkan dan catat hasilnya
async function gambarHasil(wadah, kerja, entri) {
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

  const baru = wadah.childElementCount === 0;
  geserHalus(isi, () => {
    buangMenunggu();
    gambarKartu(wadah, entri, kartu.pilihan);
    if (kartu.pilihan) wadah.appendChild(buatPilihan(wadah, kartu.pilihan, entri));
    if (kartu.batalkan) wadah.appendChild(buatTombolBatal(wadah, kartu.batalkan, entri));
    keBawah();
  });
  gerakKartu(wadah, baru);
}

// bisaDipilih = tombol pilihannya masih ada. Di kartu lama tombolnya sudah tidak ada.
function gambarKartu(wadah, entri, bisaDipilih) {
  wadah.replaceChildren();
  wadah.classList.toggle("gagal", entri.gagal);
  wadah.classList.toggle("dibatalkan", entri.keadaan === DIBATALKAN);
  tambahTeks(wadah, "strong", "", entri.judul);
  if (entri.rincian) tambahTeks(wadah, "p", "", entri.rincian);
  if (entri.daftar.length > 0) {
    const daftar = document.createElement("ul");
    entri.daftar.forEach((baris) => {
      const butir = document.createElement("li");
      tambahTeks(butir, "span", "", baris.teks);
      if (baris.rincian) tambahTeks(butir, "small", "", baris.rincian);
      daftar.appendChild(butir);
    });
    wadah.appendChild(daftar);
  }
  if (entri.keadaan === DIBATALKAN) tambahTeks(wadah, "p", "", "Dibatalkan");
  if (entri.keadaan === MEMILIH && !bisaDipilih) tambahTeks(wadah, "p", "", "Belum dipilih");
}

function buatPilihan(wadah, pilihan, entri) {
  const baris = document.createElement("div");
  baris.className = "kartu-pilihan";
  pilihan.forEach((p) => {
    const tombol = buatElemen("button", "btn-kecil btn-edit", p.teks);
    tombol.type = "button";
    tombol.addEventListener("click", async () => {
      baris.querySelectorAll("button").forEach((b) => { b.disabled = true; });   // cukup sekali
      await gambarHasil(wadah, p.pilih, entri);
      simpanRiwayat();
    });
    baris.appendChild(tombol);
  });
  return baris;
}

function buatTombolBatal(wadah, batalkan, entri) {
  const tombol = buatElemen("button", "btn-kecil btn-edit", "Batalkan");
  tombol.type = "button";
  tombol.addEventListener("click", async () => {
    tombol.disabled = true;
    try {
      await batalkan();
      entri.keadaan = DIBATALKAN;
      geserHalus(isi, () => gambarKartu(wadah, entri));
      gerakKartu(wadah, false);
      simpanRiwayat();
    } catch (err) {
      console.warn("Obrolan:", err);
      tombol.disabled = false;
      kotak.status.textContent = "Belum bisa dibatalkan. Coba lagi";
    }
  });
  return tombol;
}

function tambahGelembung(kelas, teks) {
  const gelembung = tambahTeks(isi, "p", "gelembung " + kelas, teks);
  keBawah();
  return gelembung;
}

// Tiga titik yang bernapas, tetap terbaca "Sebentar" oleh pembaca layar
function tambahMenunggu() {
  const gelembung = buatElemen("p", "gelembung asisten menunggu", "");
  gelembung.append(buatElemen("span", "khusus-pembaca", "Sebentar…"), ...[1, 2, 3].map(() => document.createElement("i")));
  isi.appendChild(gelembung);
  keBawah();
  return gelembung;
}

function buangMenunggu() {
  menunggu?.remove();
  menunggu = null;
}

// Teks aslinya disimpan di elemen, supaya nominalnya bisa ditutup dan dibuka lagi
function tambahTeks(induk, tag, kelas, teks) {
  const elemen = buatElemen(tag, kelas, tutupiNominal(teks));
  elemen.dataset.asli = teks;
  induk.appendChild(elemen);
  return elemen;
}

siapkanSensor(() => {
  isi.querySelectorAll("[data-asli]").forEach((el) => { el.textContent = tutupiNominal(el.dataset.asli); });
});
