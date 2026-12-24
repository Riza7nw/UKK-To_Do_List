// =========================================================
// latar.js — pemandangan bergerak di belakang halaman (dipakai di semua halaman)
// Isi: langit, bintang (mode gelap), awan, pesawat kertas, bukit, dan sekolah.
// File ini hanya menggambar bentuknya.
// Warna  → style.css bagian 1a dan 1l
// Gerak  → style.css bagian 3
// =========================================================

// Bentuk awan dipakai tiga kali dengan ukuran dan kecepatan berbeda
const GAMBAR_AWAN = `
  <svg viewBox="0 0 160 60">
    <path d="M24 60a20 20 0 0 1 2-40 30 30 0 0 1 56-8 24 24 0 0 1 40 14 17 17 0 0 1 14 34z"/>
  </svg>`;

const GAMBAR_PESAWAT = `
  <svg viewBox="0 0 48 40">
    <path class="pesawat-sayap" d="M2 18L46 2 30 38 20 24z"/>
    <path class="pesawat-lipatan" d="M46 2L20 24l-2 12 7-8z"/>
  </svg>`;

const GAMBAR_SEKOLAH = `
  <svg viewBox="0 0 170 92">
    <path class="sekolah-tiang" d="M152 92V8"/>
    <g class="bendera">
      <path fill="#e23b3b" d="M130 9h22v8h-22z"/>
      <path fill="#ffffff" d="M130 17h22v8h-22z"/>
    </g>
    <path class="sekolah-dinding" d="M6 48h128v44H6z"/>
    <path class="sekolah-atap" d="M0 50l12-16h116l12 16z"/>
    <path class="sekolah-dinding" d="M48 36h44v56H48z"/>
    <path class="sekolah-atap" d="M42 38l28-24 28 24z"/>
    <path class="sekolah-jendela" d="M16 60h11v13H16zM32 60h11v13H32zM97 60h11v13H97zM113 60h11v13h-11zM63 44h14v11H63z"/>
    <path class="sekolah-atap" d="M61 66h18v26H61z"/>
  </svg>`;

// Letak bintang: [kiri %, atas px, ukuran px]
const BINTANG = [
  [4, 120, 3], [11, 40, 2], [17, 190, 2], [24, 84, 3], [31, 28, 2], [38, 150, 2], [44, 62, 3],
  [51, 24, 2], [57, 120, 2], [63, 50, 3], [70, 160, 2], [76, 30, 2], [83, 96, 3], [90, 46, 2], [96, 140, 2]
];

function gambarLatar() {
  const latar = document.createElement("div");
  latar.className = "pemandangan";
  latar.setAttribute("aria-hidden", "true");   // hiasan, dilewati pembaca layar

  let bintang = "";
  BINTANG.forEach((b, i) => {
    bintang += `<i style="left:${b[0]}%; top:${b[1]}px; width:${b[2]}px; height:${b[2]}px; animation-delay:-${i * 0.7}s"></i>`;
  });

  // Isinya teks tetap dari file ini (bukan masukan pengguna), jadi aman memakai innerHTML
  latar.innerHTML = `
    <div class="langit"></div>
    <div class="bintang">${bintang}</div>
    <div class="awan awan-1">${GAMBAR_AWAN}</div>
    <div class="awan awan-2">${GAMBAR_AWAN}</div>
    <div class="awan awan-3">${GAMBAR_AWAN}</div>
    <div class="pesawat-lewat"><div>${GAMBAR_PESAWAT}</div></div>
    <svg class="bukit bukit-jauh" viewBox="0 0 1440 150" preserveAspectRatio="none">
      <path d="M0 62C160 22 300 14 470 52S800 84 980 42 1290 12 1440 48V150H0z"/>
    </svg>
    <svg class="bukit bukit-tengah" viewBox="0 0 1440 150" preserveAspectRatio="none">
      <path d="M0 88C200 58 340 104 560 82S900 46 1110 76 1340 104 1440 74V150H0z"/>
    </svg>
    <div class="sekolah">${GAMBAR_SEKOLAH}</div>
    <svg class="bukit bukit-dekat" viewBox="0 0 1440 150" preserveAspectRatio="none">
      <path d="M0 114C240 90 420 132 700 110S1180 90 1440 118V150H0z"/>
    </svg>`;

  document.body.prepend(latar);

  // Halaman login & daftar: matahari hiasan yang terbit saat halaman dibuka
  if (document.body.classList.contains("auth-page")) {
    const matahari = document.createElement("div");
    matahari.className = "matahari matahari-terbit";
    latar.appendChild(matahari);
  }

  // Pemandangan bergeser sedikit mengikuti kursor. Bukit dekat bergeser lebih jauh
  // daripada bukit yang jauh, sehingga terasa punya kedalaman.
  window.addEventListener("pointermove", (e) => {
    const geser = (e.clientX / window.innerWidth - 0.5) * 2;   // -1 (kiri) sampai 1 (kanan)
    latar.style.setProperty("--geser", geser.toFixed(3));
  });
}

// Pesawat kertas terbang dari satu titik ke titik lain (dipanggil app.js saat tugas selesai).
// awal & tujuan = { x, y } dalam piksel layar. sampai = fungsi yang dijalankan saat tiba.
function terbangkanPesawat(awal, tujuan, sampai) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const pesawat = document.createElement("div");
  pesawat.className = "pesawat-terbang";
  pesawat.innerHTML = GAMBAR_PESAWAT;
  document.body.appendChild(pesawat);

  // titik tengah: menukik sedikit dulu, supaya jalurnya melengkung
  const tengah = { x: awal.x + (tujuan.x - awal.x) * 0.45, y: awal.y + 26 };

  const gerak = pesawat.animate([
    { transform: `translate(${awal.x}px, ${awal.y}px) rotate(20deg) scale(.4)`, opacity: 0 },
    { transform: `translate(${awal.x + 30}px, ${awal.y + 6}px) rotate(24deg) scale(1)`, opacity: 1, offset: 0.15 },
    { transform: `translate(${tengah.x}px, ${tengah.y}px) rotate(4deg) scale(1.1)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${tujuan.x}px, ${tujuan.y}px) rotate(-38deg) scale(.35)`, opacity: 0.9 }
  ], { duration: 1300, easing: "ease-in-out" });

  gerak.onfinish = () => {
    pesawat.remove();
    sampai();
  };
}

gambarLatar();
