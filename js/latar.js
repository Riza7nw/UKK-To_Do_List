// =========================================================
// latar.js — pemandangan bergerak di belakang halaman (dipakai di semua halaman)
// Isi: langit, awan, pesawat kertas, bukit, sekolah, pohon, bunga, dan kincir angin, ditambah hiasan
// yang berganti menurut waktu (balon udara, layang-layang, burung, kupu-kupu, lampion, kunang-kunang).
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

const GAMBAR_POHON = `
  <svg viewBox="0 0 40 60">
    <path class="pohon-batang" d="M18 34h4v26h-4z"/>
    <path class="pohon-daun" d="M20 2a12 12 0 0 1 12 11 11 11 0 0 1-3 21H11A11 11 0 0 1 8 13 12 12 0 0 1 20 2z"/>
    <path class="pohon-terang" d="M19 6a9 9 0 0 0-8 9 7 7 0 0 0-3 8c5-1 11-8 11-17z"/>
  </svg>`;

const GAMBAR_KINCIR = `
  <svg viewBox="0 0 80 110">
    <path class="kincir-menara" d="M33 40h14l7 70H26z"/>
    <path class="kincir-atap" d="M31 42l9-13 9 13z"/>
    <path class="kincir-pintu" d="M36 96a4 4 0 0 1 8 0v14h-8z"/>
  </svg>
  <svg class="kincir-baling" viewBox="0 0 80 80">
    <path d="M39 40L36 4h8l-3 36zM40 39l36-3v8l-36-3zM41 40l3 36h-8l3-36zM40 41L4 44v-8l36 3z"/>
    <circle cx="40" cy="40" r="4"/>
  </svg>`;

// Warna balon: badan dan garisnya
const gambarBalon = (badan, garis) => `
  <svg viewBox="0 0 60 84">
    <path fill="${badan}" d="M30 2c16 0 27 12 27 27 0 14-14 23-19 33H22C17 52 3 43 3 29 3 14 14 2 30 2z"/>
    <path fill="${garis}" d="M30 2c8 0 13 12 13 27 0 14-6 23-8 33H25c-2-10-8-19-8-33C17 14 22 2 30 2z"/>
    <path fill="none" stroke="#7a5a3a" stroke-width="1.2" d="M23 62l2 10M37 62l-2 10"/>
    <path fill="#a8743f" d="M23 71h14l-1.500 11h-11z"/>
  </svg>`;

const GAMBAR_LAYANG = `
  <svg viewBox="0 0 70 150">
    <path class="layang-tali" d="M30 34C36 80 20 110 4 148"/>
    <path fill="#e23b3b" d="M30 2L10 26 30 34z"/>
    <path fill="#ffcf3f" d="M30 2l22 24-22 8z"/>
    <path fill="#2f7fd1" d="M10 26l20 8v30z"/>
    <path fill="#ffffff" d="M52 26L30 34v30z"/>
    <path fill="none" stroke="#e23b3b" stroke-width="2.500" stroke-linecap="round" d="M30 64c8 6-4 11 4 17s-4 11 3 16"/>
  </svg>`;

const GAMBAR_BURUNG = `<svg viewBox="0 0 30 14"><path d="M1 3c6-2 11 1 14 8C18 4 23 1 29 3c-6 1-10 4-14 10C11 7 7 4 1 3z"/></svg>`;

const GAMBAR_BUNGA = `
  <svg viewBox="0 0 60 26">
    <path class="bunga-tangkai" d="M9 26V11M27 26V7M46 26V13"/>
    <g fill="#ff7aa8"><circle cx="9" cy="6" r="3"/><circle cx="5" cy="9" r="3"/><circle cx="13" cy="9" r="3"/><circle cx="9" cy="12" r="3"/></g>
    <g fill="#ffffff"><circle cx="27" cy="2.500" r="2.500"/><circle cx="23.500" cy="5.500" r="2.500"/><circle cx="30.500" cy="5.500" r="2.500"/><circle cx="27" cy="8.500" r="2.500"/></g>
    <g fill="#ffb03a"><circle cx="46" cy="9" r="3"/><circle cx="42" cy="12" r="3"/><circle cx="50" cy="12" r="3"/><circle cx="46" cy="15" r="3"/></g>
    <g fill="#ffe27a"><circle cx="9" cy="9" r="2"/><circle cx="27" cy="5.500" r="1.800"/><circle cx="46" cy="12" r="2"/></g>
  </svg>`;

// Letak pohon: [kiri %, lebar px, naik px dari kaki bukit]
const POHON = [[2, 34, 34], [13.5, 42, 40], [17, 30, 38], [62, 28, 44], [65, 38, 40], [94, 40, 40]];
const BUNGA = [[7, 44], [24, 34], [41, 46], [57, 36], [74, 44], [91, 38]];              // [kiri %, lebar px]
const BURUNG = [[0, 0, 26], [34, 14, 20], [30, -16, 18], [66, 28, 16], [64, -28, 15]];   // [x, y, lebar px]
const KUNANG = [[8, -30], [19, -8], [29, -54], [38, 4], [47, -36], [58, -14], [68, -60], [77, 2], [86, -34], [95, -10]];
const LAMPION = [[47, 18, 9], [58, 24, 0], [67, 16, 17], [76, 26, 5], [85, 20, 13], [93, 17, 21]];   // [kiri %, lebar px, jeda detik]

// ulangi(POHON, (isi, nomor) => "<div>...") → satu teks HTML
const ulangi = (daftar, gambar) => daftar.map(gambar).join("");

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
    <div class="bintang-jatuh"></div>
    <div class="bintang-jatuh bintang-jatuh-2"></div>
    <div class="lampion">${ulangi(LAMPION, ([kiri, lebar, jeda]) =>
      `<i style="left:${kiri}%; width:${lebar}px; animation-delay:-${jeda}s"></i>`)}</div>
    <div class="balon balon-1"><div>${gambarBalon("#ef5b5b", "#ffd166")}</div></div>
    <div class="balon balon-2"><div>${gambarBalon("#3f8fd9", "#ffffff")}</div></div>
    <div class="balon balon-3"><div>${gambarBalon("#8a63d2", "#ffb3c7")}</div></div>
    <div class="burung">${ulangi(BURUNG, ([x, y, lebar], i) =>
      `<i style="left:${x}px; top:${y}px; width:${lebar}px; animation-delay:-${i * 0.17}s">${GAMBAR_BURUNG}</i>`)}</div>
    <div class="pesawat-lewat"><div>${GAMBAR_PESAWAT}</div></div>
    <svg class="bukit bukit-jauh" viewBox="0 0 1440 150" preserveAspectRatio="none">
      <path d="M0 62C160 22 300 14 470 52S800 84 980 42 1290 12 1440 48V150H0z"/>
    </svg>
    <svg class="bukit bukit-tengah" viewBox="0 0 1440 150" preserveAspectRatio="none">
      <path d="M0 88C200 58 340 104 560 82S900 46 1110 76 1340 104 1440 74V150H0z"/>
    </svg>
    <div class="hiasan-bukit">
      <div class="kincir">${GAMBAR_KINCIR}</div>
      ${ulangi(POHON, ([kiri, lebar, naik], i) =>
        `<div class="pohon" style="left:${kiri}%; width:${lebar}px; bottom:${naik - 40}px; animation-delay:-${i * 0.9}s">${GAMBAR_POHON}</div>`)}
      <div class="layang">${GAMBAR_LAYANG}</div>
    </div>
    <div class="sekolah">${GAMBAR_SEKOLAH}</div>
    <svg class="bukit bukit-dekat" viewBox="0 0 1440 150" preserveAspectRatio="none">
      <path d="M0 114C240 90 420 132 700 110S1180 90 1440 118V150H0z"/>
    </svg>
    <div class="hiasan-tanah">
      ${ulangi(BUNGA, ([kiri, lebar], i) =>
        `<div class="bunga" style="left:${kiri}%; width:${lebar}px; animation-delay:-${i * 0.6}s">${GAMBAR_BUNGA}</div>`)}
      <div class="kupu kupu-1"><i></i><i></i></div>
      <div class="kupu kupu-2"><i></i><i></i></div>
      ${ulangi(KUNANG, ([kiri, atas], i) =>
        `<i class="kunang" style="left:${kiri}%; top:${atas}px; animation-delay:-${i * 1.3}s, -${i * 0.7}s"></i>`)}
    </div>`;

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
