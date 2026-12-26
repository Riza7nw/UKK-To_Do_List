// =========================================================
// obrolan.js — mengobrol dengan asisten AI, dan yang diminta langsung dicatat
// Alurnya: pesan → /api/asisten → daftar aksi → app.js / keuangan.js yang menyimpannya → kartu hasil.
// Kartu hasil selalu ditulis dari data yang benar-benar tersimpan, bukan dari kata-kata AI.
// Ringkasan tugas dan uang ikut dikirim ke AI hanya jika pengguna mengizinkannya (users/{uid}.asistenLihatData).
// Riwayatnya ada di profil pengguna, users/{uid}.riwayatObrolan, berisi pesan-pesan terakhir:
//   { waktu, dari: "aku" | "asisten", teks, lampiran: [nama] }   (isi lampirannya di simpan-lampiran.js)
//   { waktu, dari: "kartu", judul, rincian, gagal, daftar, keadaan, sebutan }
// =========================================================
import { CARA_BATAL, bangunkanAsisten, siapkanMikrofon, tanyaBisaBatal } from "./asisten.js";
import { buatElemen, formatWaktuDekat, kunciTanggal, pecahTautan, tanyaYakin } from "./bantu.js";
import { db } from "./firebase.js";
import { gerakBalasan, gerakBatal, gerakKartu, gerakMenunggu, gerakPotongan, gerakRiwayat, gerakTerkirim, geserHalus } from "./gerak-obrolan.js";
import { buatLampiran, siapkanLampiran } from "./lampiran.js";
import { sedangDisensor, siapkanSensor, tutupiNominal } from "./sensor.js";
import { ambilLampiran, simpanLampiran, sisakanLampiran } from "./simpan-lampiran.js";
import { bacakan, diam, izinkanSuara, siapkanSuara } from "./suara.js";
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
const lampiran = siapkanLampiran({
  tombol: document.getElementById("btnLampirkan"),
  input: document.getElementById("berkasObrolan"),
  wadah: document.getElementById("lampiranObrolan"),
  kotak: form.querySelector(".kotak-tulis"),
  kabari: (pesan) => { kotak.status.textContent = pesan; }
});
// "Yang nomor 2 jelasin lagi": lampiran terakhir dikirim lagi, karena AI tidak mengingatnya
const MERUJUK = /\b(nomor|no\.? ?\d|soal\w*|foto\w*|gambar\w*|dokumen\w*|file\w*|pdf\w*|lampiran\w*|halaman|materi\w*)\b/i;
const BUKAN_MERUJUK = /\b(tugas|catat|hapus|ubah|ingat\w*|besok|lusa)\b/i;
let lampiranTerakhir = [];

const MAKS_DIKIRIM = 30;    // pesan terakhir yang dikirim sebagai konteks
const SISA_DIKABARI = 5;    // sisa jatah ditampilkan mulai angka ini
const MAKS_RIWAYAT = 100;   // pesan dan kartu yang disimpan
const penangan = {};        // nama aksi → fungsi yang mengerjakannya
let user = null;
let riwayat = [];
let termuat = false;        // riwayat lama sudah dibaca, jadi aman ditulis ulang
let tergambar = null;       // riwayat yang sedang tampil di layar
let sibuk = false;          // pesan sedang dijawab atau dikerjakan
let izin;                   // true / false = jawaban pengguna, undefined = belum ditanya
let menunggu = null;        // gelembung titik-titik selama jawaban ditunggu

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
  isi.querySelector(".kartu-izin")?.remove();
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
  if (!termuat || izin !== undefined || isi.querySelector(".kartu-izin")) return;
  const wadah = buatWadah();
  wadah.classList.add("kartu-izin");
  tambahTeks(wadah, "strong", "", "Boleh asisten melihat datamu?");
  tambahTeks(wadah, "p", "", "Supaya bisa memberi saran, ringkasan tugas dan uangmu ikut dikirim ke layanan AI setiap kamu mengirim pesan. Bisa diubah kapan saja, cukup bilang \"jangan lihat dataku\".");
  const baris = document.createElement("div");
  baris.className = "kartu-pilihan";
  [["Boleh", true], ["Jangan", false]].forEach(([teks, nilai]) => {
    const tombol = buatElemen("button", "btn-kecil btn-edit", teks);
    tombol.type = "button";
    tombol.addEventListener("click", () => geserHalus(isi, () => {
      aturIzinData(nilai);
      kotak.status.textContent = nilai ? "Sip! Coba tanya \"kerjain yang mana dulu?\"" : "Oke, datamu tidak dikirim";
    }));
    baris.appendChild(tombol);
  });
  wadah.appendChild(baris);
  keBawah();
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
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    kirim();
  });
  siapkanMikrofon(kotak, "Sudah benar? Ketuk tombol panah.");
  kotak.btnBicara.addEventListener("click", diam);   // jangan sampai suaranya sendiri yang terdengar
  siapkanSuara(document.getElementById("btnSuaraObrolan"), (pesan) => { kotak.status.textContent = pesan; });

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
    if (izin !== undefined) isi.querySelector(".kartu-izin")?.remove();   // sudah dijawab di perangkat lain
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
  btnHapus.classList.toggle("tersembunyi", riwayat.length === 0);
  if (!termuat) return;   // disimpan nanti, saat riwayat lama sudah datang
  sisakanLampiran(user.uid, riwayat.filter((r) => r.lampiran).map(kunciLampiran));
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
    tanyaIzin();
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
    else {
      if (r.lampiran) lengkapiLampiran(tambahLampiran(r.lampiran.map((nama) => ({ nama }))), kunciLampiran(r));
      tambahGelembung(r.dari, r.teks);
    }
  });
  tanyaIzin();
  keBawah();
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
dialog.addEventListener("close", diam);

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
  if (lampiran.sibuk()) return;   // fotonya masih disiapkan
  const dilampirkan = lampiran.ambil();
  const teks = kotak.ucapan.value.trim() || (dilampirkan.length > 0 ? "Tolong bantu yang ini" : "");
  if (teks === "" || sibuk || btnKirim.disabled) return;

  sibuk = true;
  izinkanSuara();
  buangPilihanCepat();
  kotak.status.textContent = CARA_BATAL;
  aturPilihan(() => false);   // jangan dipilih selagi menunggu, supaya tidak tercatat dua kali
  let pesanku, lampiranku;
  geserHalus(isi, () => {
    if (riwayat.length === 0) isi.replaceChildren();   // sapaannya diganti percakapan
    kotak.ucapan.value = "";
    lampiran.ganti([]);
    lampiranku = tambahLampiran(dilampirkan);
    pesanku = tambahGelembung("aku", teks);
    menunggu = tambahMenunggu();
  });
  gerakTerkirim(pesanku, btnKirim);
  gerakMenunggu(menunggu);
  const entriku = catat({ dari: "aku", teks: teks, ...(dilampirkan.length > 0 && { lampiran: dilampirkan.map((l) => l.nama.slice(-40)) }) });
  const dikirim = dilampirkan.length > 0 ? dilampirkan : MERUJUK.test(teks) && !BUKAN_MERUJUK.test(teks) ? lampiranTerakhir : [];

  const jawaban = await tanyaBisaBatal(btnKirim, user, { jenis: "obrolan", pesan: konteks(), data: dataUntukAsisten(), alir: true, lampiran: dikirim.map(({ pratinjau, ...l }) => l) }, {
    potong: tambahPotongan,
    ulang: (mencari) => {
      mengalir?.remove();
      mengalir = null;
      if (mencari) kotak.status.textContent = MENCARI;
    }
  });
  // "dari dompet" menghasilkan catatan lengkap, jadi pertanyaan kantongnya tidak berlaku lagi.
  // Pertanyaan yang belum terjawab tetap bisa dipilih walau sudah membahas hal lain.
  const pengganti = jawaban.gagal ? [] : jawaban.obrolan.aksi.map(kunciAksi);
  aturPilihan((kunci) => !pengganti.includes(kunci));

  if (jawaban.gagal) {
    riwayat.splice(riwayat.indexOf(entriku), 1);   // belum terjawab: kembalikan ke kotak supaya bisa dikirim lagi
    gerakBatal(pesanku, () => geserHalus(isi, () => {
      pesanku.remove();
      lampiranku?.remove();
      mengalir?.remove();
      mengalir = null;
      buangMenunggu();
    }));
    if (kotak.ucapan.value === "") kotak.ucapan.value = teks;
    if (dilampirkan.length > 0 && lampiran.ambil().length === 0) lampiran.ganti(dilampirkan);
    kotak.status.textContent = jawaban.gagal;
    sibuk = false;
    return;
  }
  if (dilampirkan.length > 0) {
    lampiranTerakhir = dilampirkan;
    simpanLampiran(kunciLampiran(entriku), dilampirkan);
  }
  btnKirim.disabled = true;   // hasilnya sedang disimpan. Mulai di sini dibatalkan lewat tombol di kartunya.
  if ([CARA_BATAL, MENCARI].includes(kotak.status.textContent)) kotak.status.textContent = "";

  const { balasan, pilihan = [] } = jawaban.obrolan;
  if (mengalir && balasan === "") {   // kata-katanya diganti kartu hasil
    mengalir.remove();
    mengalir = null;
  }
  for (const aksi of jawaban.obrolan.aksi) await kerjakan(aksi);   // berurutan, karena saldo saling memengaruhi
  if (mengalir) {   // sudah tampil selagi ditulis, tinggal dipastikan sama dengan jawaban akhirnya
    if (mengalir.dataset.asli !== balasan || balasan.includes("://") || jawaban.obrolan.aksi.length > 0) {
      mengalir.dataset.asli = balasan;
      tulis(mengalir);
      isi.appendChild(mengalir);
    }
    pasangSalin(mengalir);
    mengalir = null;
    catat({ dari: "asisten", teks: balasan });
  } else if (balasan !== "") {
    let gelembung;
    geserHalus(isi, () => {
      buangMenunggu();
      gelembung = tambahGelembung("asisten", balasan);
      // Balasan panjang dibaca dari awal, bukan dari ujungnya
      if (gelembung.offsetHeight > isi.clientHeight) isi.scrollTop += gelembung.getBoundingClientRect().top - isi.getBoundingClientRect().top;
    });
    gerakBalasan(gelembung);
    catat({ dari: "asisten", teks: balasan });
  }
  bacakan(tanpaAlamat(balasan));
  tambahPilihanCepat(pilihan);
  buangMenunggu();   // jawaban kosong
  if (jawaban.sisa <= SISA_DIKABARI) kotak.status.textContent = "Sisa " + jawaban.sisa + " pesan untuk hari ini";
  simpanRiwayat();
  sibuk = false;
  btnKirim.disabled = false;
}

// ---------------- Balasan yang datang sedikit demi sedikit ----------------
const MENCARI = "Mencari berita terbaru… " + CARA_BATAL;
let mengalir = null;   // gelembung balasan yang sedang ditulis

function tambahPotongan(teks) {
  const ikuti = isi.scrollHeight - isi.scrollTop - isi.clientHeight < 60;   // pengguna sedang membaca ke atas? biarkan
  if (!mengalir) {
    geserHalus(isi, () => {
      buangMenunggu();
      mengalir = tambahGelembung("asisten", "");
    });
  }
  mengalir.dataset.asli += teks;
  if (sedangDisensor()) mengalir.textContent = tutupiNominal(mengalir.dataset.asli);   // nominalnya bisa terpotong di tengah
  else {
    const potongan = buatElemen("span", "", teks);
    mengalir.appendChild(potongan);
    gerakPotongan(potongan);
  }
  if (ikuti && mengalir.offsetHeight <= isi.clientHeight) keBawah();   // balasan panjang dibaca dari awal
}

// ---------------- Pilihan jawaban saat asisten bertanya ----------------
function tambahPilihanCepat(pilihan) {
  if (pilihan.length === 0) return;
  const baris = document.createElement("div");
  baris.className = "kartu-pilihan pilihan-cepat";
  pilihan.forEach((teks) => {
    const tombol = tambahTeks(baris, "button", "btn-kecil btn-edit", teks);
    tombol.type = "button";
    tombol.addEventListener("click", () => {
      kotak.ucapan.value = teks;
      kirim();
    });
  });
  isi.appendChild(baris);
  gerakKartu(baris, true);
  keBawah();
}

function buangPilihanCepat() {
  isi.querySelectorAll(".pilihan-cepat").forEach((baris) => baris.remove());
}

const kunciAksi = (aksi) => [aksi.aksi, aksi.jumlah || String(aksi.judul || aksi.nama || aksi.cari || aksi.kode || "").toLowerCase(), aksi.lakukan, aksi.yang || aksi.rentang].join(" ");

function aturPilihan(bolehDipilih) {
  isi.querySelectorAll(".kartu-obrolan[data-kunci] .kartu-pilihan button").forEach((tombol) => {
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
  bacakan([judul, rincian, ...daftar.slice(0, 5).map((b) => b.teks + (b.rincian ? ", " + b.rincian : ""))].join("\n"));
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

function tambahLampiran(daftar) {
  if (daftar.length === 0) return null;
  const baris = buatElemen("div", "lampiran-terkirim", "");
  baris.append(...daftar.map(buatLampiran));
  isi.appendChild(baris);
  return baris;
}

// Riwayat hanya menyimpan namanya. Isinya diambil dari perangkat ini, jika pesannya dikirim dari sini.
async function lengkapiLampiran(baris, kunci) {
  const daftar = await ambilLampiran(kunci);
  if (!daftar) return;
  const butir = daftar.map(buatLampiran);
  await Promise.all(butir.map((b) => b.querySelector("img")?.decode().catch(() => {})));   // supaya tingginya langsung pas
  const diBawah = isi.scrollHeight - isi.scrollTop - isi.clientHeight < 60;
  baris.replaceChildren(...butir);
  if (diBawah) keBawah();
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
// Tautan dibuka di jendela lain, jadi TugasKu dan chatnya tidak hilang
function tulis(elemen) {
  elemen.replaceChildren(...pecahTautan(elemen.dataset.asli).map((bagian) => {
    if (typeof bagian === "string") return tutupiNominal(bagian);
    const tautan = buatElemen("a", "", bagian.teks);
    tautan.href = bagian.url;
    tautan.target = "_blank";
    tautan.rel = "noopener noreferrer";
    return tautan;
  }));
  if (elemen.classList.contains("gelembung") && elemen.dataset.asli !== "") pasangSalin(elemen);
}

// ---------------- Salin teks ----------------
const IKON_SALIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5.5 15A1.5 1.5 0 0 1 4 13.5v-8A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5" /></svg>';
const IKON_TERSALIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>';

function pasangSalin(gelembung) {
  if (gelembung.querySelector(".btn-salin")) return;
  const tombol = buatElemen("button", "btn-salin", "");
  tombol.type = "button";
  tombol.title = "Salin teks";
  tombol.setAttribute("aria-label", "Salin teks");
  tombol.innerHTML = IKON_SALIN;
  tombol.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(teksSalinan(gelembung.dataset.asli));
      tombol.innerHTML = IKON_TERSALIN;
      kotak.status.textContent = "Teks disalin";
      setTimeout(() => {
        tombol.innerHTML = IKON_SALIN;
        if (kotak.status.textContent === "Teks disalin") kotak.status.textContent = "";
      }, 1600);
    } catch (err) {
      console.warn("Salin:", err);
      kotak.status.textContent = "Belum bisa disalin. Coba lagi";
    }
  });
  gelembung.appendChild(tombol);
}

// Sama seperti yang terlihat, dan alamat tautannya ikut ditulis
const teksSalinan = (teks) => pecahTautan(teks).map((b) => {
  if (typeof b === "string") return tutupiNominal(b);
  return teks.includes("[" + b.teks + "](") ? b.teks + " (" + b.url + ")" : b.url;
}).join("");

function tambahTeks(induk, tag, kelas, teks) {
  const elemen = buatElemen(tag, kelas, "");
  elemen.dataset.asli = teks;
  tulis(elemen);
  induk.appendChild(elemen);
  return elemen;
}

siapkanSensor(() => {
  isi.querySelectorAll("[data-asli]").forEach(tulis);
});
