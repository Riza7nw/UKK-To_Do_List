// =========================================================
// obrolan.js — mengobrol dengan asisten AI, dan yang diminta langsung dicatat
// Alurnya: pesan → /api/asisten → daftar aksi → app.js / keuangan.js yang menyimpannya → kartu hasil.
// Kartu hasil selalu ditulis dari data yang benar-benar tersimpan, bukan dari kata-kata AI.
// Nama kantong, saldo, dan daftar tugas tidak pernah dikirim ke AI.
// Percakapan hanya ada selama aplikasi terbuka, tidak disimpan di mana pun.
// =========================================================
import { hubungiAsisten, siapkanMikrofon } from "./asisten.js";
import { buatElemen } from "./bantu.js";
import { siapkanSensor, tutupiNominal } from "./sensor.js";
import { bukaHalaman } from "./umum.js";

const dialog = document.getElementById("dialogObrolan");
const isi    = document.getElementById("isiObrolan");
const form   = document.getElementById("formObrolan");
const kotak  = {
  ucapan: document.getElementById("ucapanObrolan"),
  btnBicara: document.getElementById("btnBicaraObrolan"),
  status: document.getElementById("statusObrolan")
};
const btnKirim = document.getElementById("btnKirim");

const MAKS_DIKIRIM = 10;    // pesan terakhir yang dikirim sebagai konteks
const SISA_DIKABARI = 5;    // sisa jatah ditampilkan mulai angka ini
const penangan = {};        // nama aksi → fungsi yang mengerjakannya
const percakapan = [];      // { dari: "aku" | "asisten", teks }

// Diisi app.js dan keuangan.js. Tiap fungsi menerima isi aksi dan mengembalikan kartu:
// { judul, rincian, gagal, daftar: [{ teks, rincian }], pilihan: [{ teks, pilih() }], batalkan() }
// Hanya judul yang wajib. pilih() mengembalikan kartu pengganti.
export function daftarkanAksi(aksi) {
  Object.assign(penangan, aksi);
}

bukaHalaman((user) => {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    kirim(user);
  });
  siapkanMikrofon(kotak, "Sudah benar? Ketuk kirim.");
});

// ---------------- Buka & tutup ----------------
document.getElementById("btnObrolan").addEventListener("click", () => {
  if (isi.childElementCount === 0) {
    tambahGelembung("asisten", "Halo! Cerita saja, nanti aku yang catat. Misalnya:\n"
      + "• besok les jam 4 sore\n• tadi beli bensin 20 ribu\n• tugasku hari ini apa?");
  }
  dialog.showModal();
  aturTinggi();
  keBawah();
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

async function kirim(user) {
  const teks = kotak.ucapan.value.trim();
  if (teks === "" || btnKirim.disabled) return;

  btnKirim.disabled = true;
  kotak.status.textContent = "";
  aturPilihan(() => false);   // jangan dipilih selagi menunggu, supaya tidak tercatat dua kali
  const pesanku = tambahGelembung("aku", teks);
  percakapan.push({ dari: "aku", teks: teks });
  kotak.ucapan.value = "";
  const menunggu = tambahGelembung("asisten menunggu", "Sebentar…");

  const jawaban = await hubungiAsisten(user, { jenis: "obrolan", pesan: percakapan.slice(-MAKS_DIKIRIM) });
  menunggu.remove();
  // "dari dompet" menghasilkan catatan lengkap, jadi pertanyaan kantongnya tidak berlaku lagi.
  // Pertanyaan yang belum terjawab tetap bisa dipilih walau sudah membahas hal lain.
  const pengganti = jawaban.gagal ? [] : jawaban.obrolan.aksi.map(kunciAksi);
  aturPilihan((kunci) => !pengganti.includes(kunci));

  if (jawaban.gagal) {
    percakapan.pop();   // belum terjawab: kembalikan ke kotak supaya bisa dikirim lagi
    pesanku.remove();
    if (kotak.ucapan.value === "") kotak.ucapan.value = teks;
    kotak.status.textContent = jawaban.gagal;
    btnKirim.disabled = false;
    return;
  }

  for (const aksi of jawaban.obrolan.aksi) await kerjakan(aksi);   // berurutan, karena saldo saling memengaruhi
  if (jawaban.obrolan.balasan !== "") {
    tambahGelembung("asisten", jawaban.obrolan.balasan);
    percakapan.push({ dari: "asisten", teks: jawaban.obrolan.balasan });
  }
  if (jawaban.sisa <= SISA_DIKABARI) kotak.status.textContent = "Sisa " + jawaban.sisa + " pesan untuk hari ini";
  btnKirim.disabled = false;
}

const kunciAksi = (aksi) => [aksi.aksi, aksi.jumlah || (aksi.judul || "").toLowerCase()].join(" ");

function aturPilihan(bolehDipilih) {
  isi.querySelectorAll(".kartu-pilihan button").forEach((tombol) => {
    tombol.disabled = !bolehDipilih(tombol.closest(".kartu-obrolan").dataset.kunci);
  });
}

async function kerjakan(aksi) {
  const nama = aksi.aksi === "lihat" ? (aksi.tentang.startsWith("tugas") ? "lihatTugas" : "lihatUang") : aksi.aksi;
  const wadah = document.createElement("div");
  wadah.className = "kartu-obrolan";
  wadah.dataset.kunci = kunciAksi(aksi);
  isi.appendChild(wadah);

  const catatan = { dari: "asisten", teks: "" };   // yang dibaca AI di pesan berikutnya
  percakapan.push(catatan);
  const sebutan = " " + nama + ": " + (aksi.judul || aksi.catatan || aksi.tentang || "");
  const ingat = (keadaan) => { catatan.teks = "[" + keadaan + "]" + sebutan; };
  await gambarHasil(wadah, () => penangan[nama](aksi), ingat);
}

// ---------------- Kartu hasil ----------------
async function gambarHasil(wadah, kerja, ingat) {
  let kartu;
  try {
    kartu = await kerja();
  } catch (err) {
    console.warn("Obrolan:", err);
    kartu = { gagal: true, judul: "Belum tersimpan", rincian: "Ada gangguan. Coba kirim lagi." };
  }

  wadah.replaceChildren();
  wadah.classList.toggle("gagal", Boolean(kartu.gagal));
  tambahTeks(wadah, "strong", "", kartu.judul);
  if (kartu.rincian) tambahTeks(wadah, "p", "", kartu.rincian);
  if (kartu.daftar) {
    const daftar = document.createElement("ul");
    kartu.daftar.forEach((baris) => {
      const butir = document.createElement("li");
      tambahTeks(butir, "span", "", baris.teks);
      if (baris.rincian) tambahTeks(butir, "small", "", baris.rincian);
      daftar.appendChild(butir);
    });
    wadah.appendChild(daftar);
  }
  if (kartu.pilihan) wadah.appendChild(buatPilihan(wadah, kartu.pilihan, ingat));
  if (kartu.batalkan) wadah.appendChild(buatTombolBatal(wadah, kartu.batalkan, ingat));

  if (kartu.batalkan) ingat("sudah dicatat");
  else if (kartu.pilihan) ingat("belum dicatat, pengguna sedang memilih");
  else ingat(kartu.gagal ? "belum dicatat" : "sudah ditampilkan");
  keBawah();
}

function buatPilihan(wadah, pilihan, ingat) {
  const baris = document.createElement("div");
  baris.className = "kartu-pilihan";
  pilihan.forEach((p) => {
    const tombol = buatElemen("button", "btn-kecil btn-edit", p.teks);
    tombol.type = "button";
    tombol.addEventListener("click", () => {
      baris.querySelectorAll("button").forEach((b) => { b.disabled = true; });   // cukup sekali
      gambarHasil(wadah, p.pilih, ingat);
    });
    baris.appendChild(tombol);
  });
  return baris;
}

function buatTombolBatal(wadah, batalkan, ingat) {
  const tombol = buatElemen("button", "btn-kecil btn-edit", "Batalkan");
  tombol.type = "button";
  tombol.addEventListener("click", async () => {
    tombol.disabled = true;
    try {
      await batalkan();
      wadah.classList.add("dibatalkan");
      tombol.replaceWith(buatElemen("p", "", "Dibatalkan"));
      ingat("dibatalkan pengguna");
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

function tambahTeks(induk, tag, kelas, teks) {
  const elemen = buatElemen(tag, kelas, teks);
  induk.appendChild(elemen);
  return elemen;
}

// Nominal disensor setelah kartunya terlanjur tampil → tutupi juga yang di sini
siapkanSensor(() => {
  isi.querySelectorAll(".kartu-obrolan :is(strong, p, span, small)").forEach((el) => { el.textContent = tutupiNominal(el.textContent); });
});
