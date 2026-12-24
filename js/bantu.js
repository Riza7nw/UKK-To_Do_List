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

// Isi dropdown dengan daftar kantong, tanpa menghilangkan pilihan yang sedang dipakai
export function isiPilihanKantong(select, kantong, teksKosong) {
  const dipilih = select.value;
  select.innerHTML = "";
  select.appendChild(new Option(teksKosong, ""));
  kantong.forEach((k) => select.appendChild(new Option(k.ikon + " " + k.nama, k.id)));
  if (kantong.some((k) => k.id === dipilih)) select.value = dipilih;
}

// Kolom uang: beri titik ribuan selagi mengetik, "150000" → "150.000"
export function rapikanKolomUang(input) {
  input.addEventListener("input", () => {
    const angka = input.value.replace(/\D/g, "").slice(0, 13);
    input.value = angka === "" ? "" : Number(angka).toLocaleString("id-ID");
  });
}
