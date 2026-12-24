// =========================================================
// bantu.js — fungsi kecil yang dipakai app.js dan kalender.js
// =========================================================

// Membuat elemen HTML beserta class dan teksnya.
// Memakai textContent agar aman dari XSS (kode <script> tampil sebagai teks biasa).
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

// Date → "2026-11-20" (sama dengan format field deadline)
export function kunciTanggal(tanggal) {
  return tanggal.toLocaleDateString("en-CA");
}
