// =========================================================
// kalender.js — tampilan Kalender (dipanggil render() di app.js)
// File ini hanya menggambar. Semua perubahan data diserahkan ke app.js lewat "aksi":
//   aksi.buatKartu(t)              → kartu tugas lengkap
//   aksi.pindahDeadline(id, tgl)   → simpan deadline baru (null = tanpa deadline)
//   aksi.tambahDiTanggal(tgl)      → buka form dengan deadline terisi
//   aksi.edit(id)                  → buka form edit
//   aksi.gambarUlang()             → render ulang
// =========================================================
import { bandingkanWaktu, buatElemen, formatJam, kunciTanggal, sudahLewat } from "./bantu.js";
import { hariBesar, liburLengkap } from "./libur.js";

const NAMA_HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MAKS_PER_KOTAK = 3;   // tugas yang ditulis di satu kotak tanggal, sisanya "+2 lagi"

const sekarang = new Date();
let bulanTampil = new Date(sekarang.getFullYear(), sekarang.getMonth(), 1);
let tanggalDipilih = kunciTanggal(sekarang);
let arahGeser = "";         // "maju" / "mundur": animasi sekali saat bulan berganti

export function gambarKalender(wadah, list, aksi) {
  list = [...list].sort((a, b) => a.selesai - b.selesai || bandingkanWaktu(a, b));   // jam lebih awal di atas
  // Kelompokkan tugas per tanggal: { "2026-12-24": [tugas, tugas] }
  const perTanggal = {};
  const tanpaDeadline = [];
  list.forEach((t) => {
    if (!t.deadline) {
      if (!t.selesai) tanpaDeadline.push(t);
      return;
    }
    if (!perTanggal[t.deadline]) perTanggal[t.deadline] = [];
    perTanggal[t.deadline].push(t);
  });

  wadah.appendChild(buatKepala(aksi));
  wadah.appendChild(buatKisi(perTanggal, aksi));
  const keterangan = buatKeteranganLibur();
  if (keterangan !== null) wadah.appendChild(keterangan);
  if (tanpaDeadline.length > 0) {
    wadah.appendChild(buatRakTanpaDeadline(tanpaDeadline, aksi));
  }
  wadah.appendChild(buatPanelHari(perTanggal[tanggalDipilih] || [], aksi));
  arahGeser = "";
}

// Berapa tugas berdeadline di bulan yang sedang tampil
export function jumlahDiBulan(list) {
  const awalan = kunciTanggal(bulanTampil).slice(0, 7);   // "2026-12"
  return list.filter((t) => t.deadline && t.deadline.startsWith(awalan)).length;
}

// ---------------- Kepala: ‹ Desember 2026 › Hari ini ----------------
function buatKepala(aksi) {
  const kepala = buatElemen("div", "kal-kepala", "");
  const namaBulan = bulanTampil.toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  const judul = buatElemen("h3", "", namaBulan);
  judul.setAttribute("aria-live", "polite");

  kepala.appendChild(judul);
  kepala.appendChild(buatTombolBulan("‹", "Bulan sebelumnya", -1, aksi));
  kepala.appendChild(buatTombolBulan("›", "Bulan berikutnya", 1, aksi));

  const btnHariIni = buatElemen("button", "btn-kecil btn-edit", "Hari ini");
  btnHariIni.type = "button";
  btnHariIni.dataset.fokus = "kal-hari-ini";
  btnHariIni.addEventListener("click", () => {
    const kini = new Date();
    bukaBulan(new Date(kini.getFullYear(), kini.getMonth(), 1));
    tanggalDipilih = kunciTanggal(kini);
    aksi.gambarUlang();
  });
  kepala.appendChild(btnHariIni);
  return kepala;
}

function buatTombolBulan(teks, keterangan, geser, aksi) {
  const tombol = buatElemen("button", "kal-geser", teks);
  tombol.type = "button";
  tombol.dataset.fokus = "kal-geser" + geser;
  tombol.setAttribute("aria-label", keterangan);
  tombol.addEventListener("click", () => {
    bukaBulan(new Date(bulanTampil.getFullYear(), bulanTampil.getMonth() + geser, 1));
    aksi.gambarUlang();
  });
  return tombol;
}

function bukaBulan(bulanBaru) {
  if (bulanBaru > bulanTampil) arahGeser = "maju";
  if (bulanBaru < bulanTampil) arahGeser = "mundur";
  bulanTampil = bulanBaru;
}

// ---------------- Kisi tanggal ----------------
function buatKisi(perTanggal, aksi) {
  const kisi = buatElemen("div", ("kal-kisi " + arahGeser).trim(), "");
  NAMA_HARI.forEach((nama) => kisi.appendChild(buatElemen("div", "kal-nama-hari" + (nama === "Min" ? " merah" : ""), nama)));

  const tahun = bulanTampil.getFullYear();
  const bulan = bulanTampil.getMonth();
  const kosongDiAwal = (bulanTampil.getDay() + 6) % 7;            // Senin = 0, Minggu = 6
  const jumlahHari = new Date(tahun, bulan + 1, 0).getDate();     // hari ke-0 bulan depan = hari terakhir bulan ini
  const jumlahKotak = Math.ceil((kosongDiAwal + jumlahHari) / 7) * 7;

  for (let i = 0; i < jumlahKotak; i++) {
    const tanggal = new Date(tahun, bulan, i - kosongDiAwal + 1);
    const kunci = kunciTanggal(tanggal);
    kisi.appendChild(buatKotak(tanggal, kunci, perTanggal[kunci] || [], tanggal.getMonth() !== bulan, aksi));
  }
  return kisi;
}

function buatKotak(tanggal, kunci, tugas, luarBulan, aksi) {
  const kotak = buatElemen("div", "kal-kotak", "");
  kotak.dataset.tanggal = kunci;
  kotak.classList.toggle("luar", luarBulan);
  kotak.classList.toggle("hari-ini", kunci === kunciTanggal(new Date()));
  kotak.classList.toggle("dipilih", kunci === tanggalDipilih);

  const besar = hariBesar(kunci);
  kotak.classList.toggle("merah", tanggal.getDay() === 0 || besar.some((h) => h.jenis !== "peringatan"));

  // Nomor tanggal = tombol, supaya bisa dipakai dengan keyboard
  const nomor = buatElemen("button", "kal-nomor", tanggal.getDate());
  nomor.type = "button";
  nomor.dataset.fokus = "hari-" + kunci;
  nomor.setAttribute("aria-pressed", kunci === tanggalDipilih);
  nomor.setAttribute("aria-label",
    tanggal.toLocaleDateString("id-ID", { day: "numeric", month: "long" }) + besar.map((h) => ", " + h.nama).join("") + ", " + tugas.length + " tugas");
  kotak.appendChild(nomor);
  besar.forEach((h) => {
    const label = buatElemen("span", "kal-besar " + h.jenis, h.nama);
    label.title = h.nama;
    kotak.appendChild(label);
  });

  tugas.slice(0, MAKS_PER_KOTAK).forEach((t) => kotak.appendChild(buatKeping("span", t)));
  if (tugas.length > MAKS_PER_KOTAK) {
    kotak.appendChild(buatElemen("span", "kal-lagi", "+" + (tugas.length - MAKS_PER_KOTAK) + " lagi"));
  }

  // Klik di mana saja pada kotak (termasuk tombol nomornya) memilih tanggal itu
  kotak.addEventListener("click", () => {
    tanggalDipilih = kunci;
    if (luarBulan) {
      bukaBulan(new Date(tanggal.getFullYear(), tanggal.getMonth(), 1));
    }
    aksi.gambarUlang();
  });
  terimaKeping(kotak, kunci, aksi);
  return kotak;
}

// ---------------- Keterangan di bawah kisi, seperti di kalender cetak: "25 Hari Natal" ----------------
function buatKeteranganLibur() {
  const tahun = bulanTampil.getFullYear();
  const bulan = bulanTampil.getMonth();
  const daftar = buatElemen("ul", "kal-keterangan", "");
  daftar.setAttribute("aria-label", "Hari besar bulan ini");

  // Hari berurutan dengan nama yang sama digabung: "21–22 Idul Fitri"
  const baris = [];
  for (let hari = 1; hari <= new Date(tahun, bulan + 1, 0).getDate(); hari++) {
    hariBesar(kunciTanggal(new Date(tahun, bulan, hari))).forEach((h) => {
      const sama = baris.find((b) => b.nama === h.nama && b.sampai === hari - 1);
      if (sama) sama.sampai = hari;
      else baris.push({ ...h, mulai: hari, sampai: hari });
    });
  }
  baris.forEach((b) => {
    const butir = buatElemen("li", b.jenis, "");
    butir.append(buatElemen("b", "", b.mulai === b.sampai ? b.mulai : b.mulai + "–" + b.sampai), " " + b.nama);
    daftar.appendChild(butir);
  });
  if (!liburLengkap(tahun)) daftar.appendChild(buatElemen("li", "", "Daftar libur keagamaan " + tahun + " belum tersedia."));
  return daftar.childElementCount > 0 ? daftar : null;
}

// ---------------- Keping tugas yang bisa diseret ----------------
function buatKeping(tag, t) {
  let status = t.prioritas;
  if (t.selesai) {
    status = "selesai";
  } else if (sudahLewat(t, new Date())) {
    status = "terlambat";
  } else if (t.dikerjakan) {
    status = "dikerjakan";
  }

  const teks = (t.jam ? formatJam(t.jam) + " " : "") + t.judul;
  const keping = buatElemen(tag, "keping " + status, teks);
  keping.title = teks;
  keping.draggable = true;
  keping.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", t.id);
    e.dataTransfer.effectAllowed = "move";
    keping.classList.add("diseret");
  });
  keping.addEventListener("dragend", () => keping.classList.remove("diseret"));
  return keping;
}

// Tempat yang bisa menerima keping: kotak tanggal, atau rak "Tanpa deadline" (tanggal = null)
function terimaKeping(tempat, tanggal, aksi) {
  tempat.addEventListener("dragover", (e) => {
    e.preventDefault();
    tempat.classList.add("sasaran");
  });
  tempat.addEventListener("dragleave", (e) => {
    if (!tempat.contains(e.relatedTarget)) tempat.classList.remove("sasaran");
  });
  tempat.addEventListener("drop", (e) => {
    e.preventDefault();
    tempat.classList.remove("sasaran");
    aksi.pindahDeadline(e.dataTransfer.getData("text/plain"), tanggal);
  });
}

function buatRakTanpaDeadline(tugas, aksi) {
  const rak = buatElemen("section", "kal-rak", "");
  rak.appendChild(buatElemen("h4", "", "Tanpa deadline"));
  tugas.forEach((t) => {
    const keping = buatKeping("button", t);
    keping.type = "button";
    keping.addEventListener("click", () => aksi.edit(t.id));
    rak.appendChild(keping);
  });
  terimaKeping(rak, null, aksi);
  return rak;
}

// ---------------- Tugas pada tanggal yang dipilih ----------------
function buatPanelHari(tugas, aksi) {
  const panel = buatElemen("section", "kal-hari", "");
  const kepala = buatElemen("div", "kal-hari-kepala", "");
  const tanggal = new Date(tanggalDipilih + "T00:00:00");

  kepala.appendChild(buatElemen("h3", "",
    tanggal.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })));

  const btnTambah = buatElemen("button", "btn-kecil btn-edit", "+ Tugas di tanggal ini");
  btnTambah.type = "button";
  btnTambah.addEventListener("click", () => aksi.tambahDiTanggal(tanggalDipilih));
  kepala.appendChild(btnTambah);
  panel.appendChild(kepala);
  hariBesar(tanggalDipilih).forEach((h) => panel.appendChild(buatElemen("p", "kal-besar-hari " + h.jenis, h.nama)));

  if (tugas.length === 0) {
    panel.appendChild(buatElemen("p", "kal-kosong", "Tidak ada deadline di tanggal ini."));
  }
  tugas.forEach((t) => panel.appendChild(aksi.buatKartu(t)));
  return panel;
}
