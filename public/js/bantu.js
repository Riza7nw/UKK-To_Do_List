// =========================================================
// bantu.js — fungsi kecil yang dipakai app.js dan kalender.js
// =========================================================

// Akun yang dibuat sejak waktu ini harus memverifikasi email. Akun sebelumnya tetap bisa dipakai seperti biasa.
const MULAI_VERIFIKASI = Date.parse("2026-12-25T22:00:00+07:00");

export function perluVerifikasi(user) {
  return !user.emailVerified && Date.parse(user.metadata.creationTime) >= MULAI_VERIFIKASI;
}

// Halaman ini dibuka di browser bawaan aplikasi lain (Instagram, Facebook, TikTok, dll)?
export function dalamAplikasiLain(userAgent) {
  return /; wv\)|FBAN|FBAV|Instagram|Line\/|MicroMessenger|musical_ly|BytedanceWebview|TikTok/i.test(userAgent);
}

// Membuat elemen HTML beserta class dan teksnya.
// Memakai textContent agar aman dari XSS (kode <script> tampil sebagai teks biasa).
// Memisahkan tautan dari tulisan: "[Kompas](https://…)" atau "https://…" → { teks, url }, sisanya tetap teks
export function pecahTautan(teks) {
  const bagian = [];
  let akhir = 0;
  for (const cocok of teks.matchAll(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>"()[\]]+/g)) {
    const url = cocok[2] || cocok[0].replace(/[.,;:!?]+$/, "");   // titik di akhir kalimat bukan bagian alamat
    if (!URL.canParse(url)) continue;
    if (cocok.index > akhir) bagian.push(teks.slice(akhir, cocok.index));
    bagian.push({ teks: cocok[1] || new URL(url).hostname.replace(/^www\./, ""), url });
    akhir = cocok.index + (cocok[2] ? cocok[0].length : url.length);
  }
  if (akhir < teks.length) bagian.push(teks.slice(akhir));
  return bagian;
}

export function buatElemen(tag, kelas, teks) {
  const elemen = document.createElement(tag);
  elemen.className = kelas;
  elemen.textContent = teks;
  return elemen;
}

// "2026-11-20" → "20 Nov 2026"
export function formatTanggal(tgl) {
  const tanggal = new Date(tgl + "T00:00:00");
  return tanggal.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

// Kapan satu catatan uang ditulis, sampai detiknya: ["Pukul", "14.05.32"].
// Jika ditulis di hari lain dari tanggal catatannya: ["Dicatat", "25 Des 2026, 14.05.32"].
export function waktuCatat(tanggal, dibuat) {
  const waktu = new Date(dibuat);
  const jam = waktu.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const hari = kunciTanggal(waktu);
  return hari === tanggal ? ["Pukul", jam] : ["Dicatat", formatTanggal(hari) + ", " + jam];
}

// Date → "2026-11-20" (sama dengan format field deadline)
export function kunciTanggal(tanggal) {
  return tanggal.toLocaleDateString("en-CA");
}

// Isi dropdown dengan daftar kantong, tanpa menghilangkan pilihan yang sedang dipakai
export function isiPilihanKantong(select, kantong, teksKosong) {
  const dipilih = select.value;
  select.innerHTML = "";
  select.appendChild(new Option(teksKosong, ""));
  kantong.forEach((k) => select.appendChild(new Option(k.ikon + " " + k.nama, k.id)));
  if (kantong.some((k) => k.id === dipilih)) select.value = dipilih;
}

// Id kantong dari nama yang disebut ke asisten. Dicocokkan di sini supaya daftar kantong tidak
// perlu dikirim ke AI. Tidak disebut dan kantongnya cuma satu → kantong itu. "" = harus dipilih sendiri.
export function cocokkanKantong(nama, kantong) {
  if (nama === "") return kantong.length === 1 ? kantong[0].id : "";
  const cocok = kantong.find((k) => k.nama.toLowerCase() === nama.toLowerCase());
  return cocok ? cocok.id : "";
}

// Judul atau catatan yang dimaksud pengguna: semua kata yang disebut ada di sana, atau sebaliknya
export function cocokKata(dicari, isi) {
  const kata = (teks) => teks.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const a = kata(dicari), b = kata(isi);
  return a.length > 0 && b.length > 0 && (a.every((k) => b.includes(k)) || b.every((k) => a.includes(k)));
}

// Kolom uang: beri titik ribuan selagi mengetik, "150000" → "150.000"
export function rapikanKolomUang(input) {
  input.addEventListener("input", () => rapikanIsiUang(input));
}

export function rapikanIsiUang(input) {
  const angka = input.value.replace(/\D/g, "").slice(0, 13);
  input.value = angka === "" ? "" : Number(angka).toLocaleString("id-ID");
}

// Kartu atau baris yang diketuk untuk menampilkan tombolnya. kunci dipakai untuk mengembalikan fokus.
export function bisaDibuka(elemen, kunci, terbuka, aksi) {
  elemen.classList.add("bisa-dibuka");
  elemen.tabIndex = 0;
  elemen.dataset.fokus = kunci;
  elemen.setAttribute("role", "button");
  elemen.setAttribute("aria-expanded", terbuka);
  const jalankan = () => {
    aksi();
    const baru = document.querySelector("[data-fokus=\"" + kunci + "\"]");   // sudah digambar ulang
    if (baru !== null) baru.focus({ preventScroll: true });
  };
  elemen.addEventListener("click", jalankan);
  elemen.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    jalankan();
  });
}

// ---------------- Waktu tugas: field deadline "2026-11-20" dan jam "15:00" (boleh kosong) ----------------

// "15:00" → "15.00"
export function formatJam(jam) {
  return jam.replace(":", ".");
}

// Urutan waktu: yang lebih dulu di atas. Tanpa jam = akhir hari, tanpa deadline = paling bawah.
export function bandingkanWaktu(a, b) {
  const kunci = (t) => (t.deadline || "9999-12-31") + " " + (t.jam || "99:99");
  return kunci(a).localeCompare(kunci(b));
}

// Deadline (dan jamnya, jika ada) sudah lewat?
export function sudahLewat(t, sekarang) {
  if (!t.deadline) return false;
  const hariIni = kunciTanggal(sekarang);
  if (t.deadline !== hariIni || !t.jam) return t.deadline < hariIni;
  return t.jam < sekarang.toTimeString().slice(0, 5);   // "14:30"
}

// Tanggal dekat dalam kata sehari-hari: "Kemarin", "Hari ini", "Besok", "Sabtu", atau "2 Jan 2027"
export function formatWaktuDekat(t, sekarang) {
  const hari = Math.round((new Date(t.deadline + "T12:00:00") - new Date(kunciTanggal(sekarang) + "T12:00:00")) / 86400000);
  let teks = { "-1": "Kemarin", 0: "Hari ini", 1: "Besok" }[hari];
  if (!teks && hari > 1 && hari < 7) {
    teks = new Date(t.deadline + "T12:00:00").toLocaleDateString("id-ID", { weekday: "long" });
  }
  return (teks || formatTanggal(t.deadline)) + (t.jam ? ", " + formatJam(t.jam) : "");
}

// Kartu obrolan yang meminta persetujuan dulu. kerja() mengembalikan kartu hasilnya.
export const tanyaYakin = (judul, rincian, daftar, teksYa, kerja) => ({
  judul, rincian, daftar,
  pilihan: [{ teks: teksYa, pilih: kerja }, { teks: "Jangan", pilih: async () => ({ judul: "Tidak jadi. Tidak ada yang berubah" }) }]
});
