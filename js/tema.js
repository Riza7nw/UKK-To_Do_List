// =========================================================
// tema.js — mode terang / gelap (dipakai di semua halaman)
// Dimuat di <head> supaya tema terpasang SEBELUM halaman tampil,
// jadi layar tidak berkedip putih saat mode gelap.
// Warna mode gelap diatur di style.css bagian 1l.
// =========================================================

// Baca pilihan yang tersimpan di browser ("terang" / "gelap")
function bacaTema() {
  try {
    const tersimpan = localStorage.getItem("tema");
    if (tersimpan === "terang" || tersimpan === "gelap") {
      return tersimpan;
    }
  } catch (err) {
    // penyimpanan browser diblokir → pakai pengaturan perangkat
  }

  // Belum pernah memilih → ikuti pengaturan perangkat
  if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "gelap";
  }
  return "terang";
}

// Pasang tema ke <html data-tema="..."> dan sesuaikan tombolnya
function pasangTema(tema) {
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]').content = tema === "gelap" ? "#0b1533" : "#8fd3f4";

  const tombol = document.getElementById("btnTema");
  if (tombol === null) return;   // halaman belum selesai dimuat

  if (tema === "gelap") {
    tombol.textContent = "☀️";
    tombol.title = "Ganti ke mode terang";
  } else {
    tombol.textContent = "🌙";
    tombol.title = "Ganti ke mode gelap";
  }
  tombol.setAttribute("aria-label", tombol.title);
}

// Dijalankan saat tombol tema diklik
function gantiTema() {
  let temaBaru = "gelap";
  if (document.documentElement.dataset.tema === "gelap") {
    temaBaru = "terang";
  }

  try {
    localStorage.setItem("tema", temaBaru);
  } catch (err) {
    // tidak bisa disimpan → tema tetap berganti untuk kunjungan ini
  }

  // Perpindahan halus siang ↔ malam, jika browser mendukung
  if (document.startViewTransition) {
    document.startViewTransition(() => pasangTema(temaBaru));
  } else {
    pasangTema(temaBaru);
  }
}

pasangTema(bacaTema());

document.addEventListener("DOMContentLoaded", () => {
  pasangTema(bacaTema());
  document.getElementById("btnTema").addEventListener("click", gantiTema);
});
