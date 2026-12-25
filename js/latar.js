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
    <path class="salju-atap" d="M0 50l12-16h30l28-20 28 20h30l12 16c-6 3-8-2-13 0s-9 1-13-1-9 2-13-2L70 23 39 47c-5 4-9 0-13 2s-9 2-13 0-8 4-13 1z"/>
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

// ---------- hiasan Natal (tampil saat <html data-musim="natal">, lihat tema.js) ----------
const GAMBAR_CEMARA = `
  <svg viewBox="0 0 60 84">
    <path fill="#7a5236" d="M26 70h8v14h-8z"/>
    <path class="cemara-daun" d="M30 4l15 22h-7l12 19h-8l14 27H4l14-27h-8l12-19h-7z"/>
    <path fill="#ffffff" d="M30 4l8 12c-3 3-5 0-8 2s-5 1-8-2zM15 26h30l-3-4c-5 4-8 0-12 3s-8 1-12-3zM10 45h40l-4-6c-5 5-10 0-16 4s-11 1-16-4z"/>
  </svg>`;

const GAMBAR_POHON_NATAL = `
  <svg viewBox="0 0 80 112">
    <path fill="#7a5236" d="M35 94h10v16H35z"/>
    <path fill="#1f7a4d" d="M40 12l20 28h-9l16 25h-10l18 31H5l18-31H13l16-25h-9z"/>
    <path fill="none" stroke="#ffd45e" stroke-width="2" d="M27 34c8 6 18 6 27-1M21 58c12 8 27 8 39 0M14 84c16 9 37 9 53-1"/>
    <g class="lampu"><circle fill="#ff5a5a" cx="33" cy="37" r="3"/><circle fill="#5ec8ff" cx="50" cy="35" r="3"/><circle fill="#ffb03a" cx="28" cy="62" r="3.400"/><circle fill="#ff5a5a" cx="52" cy="62" r="3.400"/><circle fill="#5ec8ff" cx="22" cy="88" r="3.800"/><circle fill="#ffb03a" cx="46" cy="91" r="3.800"/></g>
    <g class="lampu lampu-2"><circle fill="#ffb03a" cx="42" cy="39" r="3"/><circle fill="#5ec8ff" cx="40" cy="64" r="3.400"/><circle fill="#ff5a5a" cx="34" cy="91" r="3.800"/><circle fill="#ff8ad0" cx="58" cy="87" r="3.800"/><circle fill="#ff8ad0" cx="40" cy="25" r="2.600"/></g>
    <path class="bintang-pohon" fill="#ffd45e" d="M40 0l3.500 8 8.500.800-6.500 5.600 2 8.400L40 18.400l-7.500 4.400 2-8.400L28 8.800 36.500 8z"/>
  </svg>`;

const GAMBAR_KADO = `
  <svg viewBox="0 0 70 34">
    <path fill="#e23b3b" d="M2 12h26v22H2z"/><path fill="#ffd45e" d="M13 12h4v22h-4zM15 12C6 10 6 2 11 3s4 9 4 9 0-8 5-9 4 7-5 9z"/>
    <path fill="#2f7fd1" d="M32 18h18v16H32z"/><path fill="#ffffff" d="M39 18h4v16h-4zM41 18c-8-2-7-8-3-7s3 7 3 7 0-6 4-7 4 5-4 7z"/>
    <path fill="#8a63d2" d="M54 22h14v12H54z"/><path fill="#ffd45e" d="M54 26h14v3H54z"/>
  </svg>`;

const GAMBAR_ORANG_SALJU = `
  <svg viewBox="0 0 60 84">
    <path fill="none" stroke="#7a5236" stroke-width="2.500" stroke-linecap="round" d="M16 46L3 36M44 46l13-12M7 39l-1-6M53 37l5 1"/>
    <g fill="#ffffff" stroke="#c3d8e8" stroke-width="1.200"><circle cx="30" cy="66" r="17"/><circle cx="30" cy="44" r="12.500"/><circle cx="30" cy="26" r="10"/></g>
    <path fill="#2b3a4a" d="M20 17h20v3H20zM23 4h14v13H23z"/><path fill="#e23b3b" d="M23 13h14v3.500H23z"/>
    <g fill="#2b3a4a"><circle cx="26.500" cy="25" r="1.500"/><circle cx="33.500" cy="25" r="1.500"/><circle cx="30" cy="43" r="1.500"/><circle cx="30" cy="49" r="1.500"/><circle cx="30" cy="62" r="1.500"/></g>
    <path fill="#ff8f3a" d="M30 27.500l9 2-9 1.500z"/>
    <path fill="#e23b3b" d="M20.500 33c6 4 13 4 19 0l1 4c-3 2-6 3-8 3l2 11-5 .500-1-11.500c-4 0-7-1-9-3z"/>
  </svg>`;

const RUSA = `<path d="M4 20c2-4 14-5 20-3l6-8 7 1 1 3-6 2-4 9-2 12h-2l-1-11H10L7 37H5l1-12zM31 9l-3-7M30 5l-4-1M34 9l1-7M35 5l4-2" stroke="#8a5a34" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>`;
const GAMBAR_SANTA = `
  <svg viewBox="0 0 170 52">
    <g fill="#8a5a34"><g transform="translate(84 6)">${RUSA}</g><g transform="translate(126 2)">${RUSA}</g></g>
    <circle fill="#ff4d4d" cx="164.500" cy="14" r="2.400"/>
    <path fill="none" stroke="#b98a3a" stroke-width="1.200" d="M56 28C80 20 96 26 108 24S140 18 152 19"/>
    <path fill="#a8743f" d="M8 24C2 12 14 2 24 10c6 5 3 12 0 16z"/>
    <path fill="#c9302f" d="M6 22h20c4 4 14 4 18-4h12c2 12-4 22-16 22H16C8 40 6 32 6 22z"/>
    <path fill="none" stroke="#ffd45e" stroke-width="2.500" stroke-linecap="round" d="M4 47h50c6 0 9-4 8-8M16 40v7M42 40v7"/>
    <path fill="#e23b3b" d="M28 28c0-9 3-13 9-13s9 5 9 13z"/><circle fill="#ffd9bd" cx="38" cy="11" r="5"/>
    <path fill="#ffffff" d="M33.500 12c1 7 8 8 10 1-3 2-7 1-10-1zM32 6h12v3H32z"/><path fill="#e23b3b" d="M33 6c1-6 8-6 10 0z"/><circle fill="#ffffff" cx="32" cy="4" r="2"/>
  </svg>`;

const CEMARA = [[1.500, 40, -6], [13, 50, 0], [18, 34, -2], [59, 32, 4], [64, 46, 0], [94, 48, 0]];   // [kiri %, lebar px, naik px]
// Butir salju: [kiri %, ukuran px, lama jatuh detik, jeda detik]. Angkanya diacak tetap supaya tersebar rata.
const SALJU = Array.from({ length: 34 }, (_, i) => [(i * 37 + 5) % 101, 3 + (i * 7) % 5, 8 + (i * 5) % 8, (i * 3.7) % 16]);

// ---------- hiasan Tahun Baru dan musim hujan ----------
// Kembang api: [kiri %, atas % dari langit, lebar px, warna, jeda detik]
const KEMBANG_API = [[54, 30, 110, "#ffd45e", 0], [63, 8, 120, "#ff7aa8", 0.8], [74, 26, 150, "#6fd3ff", 1.6], [86, 40, 110, "#8ef0a8", 2.4], [93, 14, 100, "#ffb03a", 3.2]];
const gambarKembangApi = (warna) => `
  <svg viewBox="0 0 100 100" stroke="${warna}" fill="${warna}">
    ${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30} 50 50)"><path stroke-width="2" stroke-linecap="round" d="M50 34V14"/><circle stroke="none" cx="50" cy="6" r="2.200"/></g>`).join("")}
  </svg>`;
const WARNA_KONFETI = ["#ff5a5a", "#ffd45e", "#3f8fd9", "#4fc98a", "#b07cf0"];
const KONFETI = Array.from({ length: 28 }, (_, i) => [(i * 41 + 3) % 100, WARNA_KONFETI[i % 5], 7 + (i * 3) % 6, (i * 2.9) % 13]);

// 31 Desember sudah menyambut tahun berikutnya
const tahunDisambut = () => new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0);

const HUJAN = Array.from({ length: 44 }, (_, i) => [(i * 29 + 7) % 106, 12 + (i * 5) % 12, 0.8 + (i % 5) * 0.12, (i * 0.37) % 1.4]);
const GENANGAN = [[9, 92, 0], [35, 120, 0.7], [58, 80, 1.3], [82, 110, 0.4]];   // [kiri %, lebar px, jeda detik]
const GAMBAR_PELANGI = `
  <svg viewBox="0 0 400 205" fill="none" stroke-width="10">
    <path stroke="#f0706a" d="M10 200a190 190 0 0 1 380 0"/><path stroke="#f7b35c" d="M20 200a180 180 0 0 1 360 0"/><path stroke="#f7e07a" d="M30 200a170 170 0 0 1 340 0"/>
    <path stroke="#7fd09a" d="M40 200a160 160 0 0 1 320 0"/><path stroke="#74b6ea" d="M50 200a150 150 0 0 1 300 0"/><path stroke="#a78be0" d="M60 200a140 140 0 0 1 280 0"/>
  </svg>`;
// Katak berteduh di bawah payung
const GAMBAR_KATAK = `
  <svg viewBox="0 0 80 96">
    <path fill="none" stroke="#7a5236" stroke-width="2.500" stroke-linecap="round" d="M52 20v56q0 6-5 5"/>
    <path fill="#e23b3b" d="M20 32C22 10 40 6 52 6s30 6 28 26c-5-5-10-5-14 0-5-6-22-6-28 0-5-5-13-5-18 0z"/>
    <path fill="#ff8a80" d="M38 32c1-14 7-24 14-26 7 2 13 12 14 26-5-6-22-6-28 0z"/>
    <ellipse fill="#4c9e4f" cx="30" cy="80" rx="21" ry="14"/><ellipse fill="#a9d98a" cx="30" cy="85" rx="13" ry="8"/>
    <path fill="#3d8a45" d="M6 92c0-8 10-9 13 0zM41 92c3-9 13-8 13 0z"/><path fill="none" stroke="#4c9e4f" stroke-width="5" stroke-linecap="round" d="M42 78l7-4"/>
    <ellipse fill="#5cb35f" cx="30" cy="63" rx="17" ry="11"/><circle fill="#5cb35f" cx="20" cy="53" r="6.500"/><circle fill="#5cb35f" cx="40" cy="53" r="6.500"/>
    <circle fill="#fff" cx="20" cy="52.500" r="4.200"/><circle fill="#fff" cx="40" cy="52.500" r="4.200"/><circle fill="#1f2d26" cx="21" cy="53" r="2.200"/><circle fill="#1f2d26" cx="39" cy="53" r="2.200"/>
    <path fill="none" stroke="#1f5a33" stroke-width="1.800" stroke-linecap="round" d="M22 66q8 6 16 0"/>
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
    <div class="pelangi">${GAMBAR_PELANGI}</div>
    ${ulangi(KEMBANG_API, ([kiri, atas, lebar, warna, jeda]) =>
      `<div class="kembang-api" style="left:${kiri}%; top:calc(var(--horison) * ${atas / 100}); width:${lebar}px; animation-delay:${(jeda - 4).toFixed(1)}s">${gambarKembangApi(warna)}</div>`)}
    <div class="santa"><div>${GAMBAR_SANTA}</div></div>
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
      ${ulangi(CEMARA, ([kiri, lebar, naik]) =>
        `<div class="cemara" style="left:${kiri}%; width:${lebar}px; bottom:${naik}px">${GAMBAR_CEMARA}</div>`)}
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
      ${ulangi(GENANGAN, ([kiri, lebar, jeda]) =>
        `<div class="genangan" style="left:${kiri}%; width:${lebar}px"><i style="animation-delay:-${jeda}s"></i></div>`)}
      <div class="katak">${GAMBAR_KATAK}</div>
      <div class="angka-tahun">${ulangi([...String(tahunDisambut())], (angka, i) => `<b style="animation-delay:-${i * 0.4}s">${angka}</b>`)}</div>
      <div class="orang-salju">${GAMBAR_ORANG_SALJU}</div>
      <div class="pohon-natal">${GAMBAR_POHON_NATAL}</div>
      <div class="kado">${GAMBAR_KADO}</div>
    </div>
    <div class="hujan">${ulangi(HUJAN, ([kiri, panjang, lama, jeda]) =>
      `<i style="left:${kiri}%; height:${panjang}px; animation-duration:${lama.toFixed(2)}s; animation-delay:-${jeda.toFixed(2)}s"></i>`)}</div>
    <div class="konfeti">${ulangi(KONFETI, ([kiri, warna, lama, jeda]) =>
      `<i style="left:${kiri}%; background:${warna}; animation-duration:${lama}s; animation-delay:-${jeda.toFixed(1)}s"></i>`)}</div>
    <div class="salju">${ulangi(SALJU, ([kiri, besar, lama, jeda]) =>
      `<i style="left:${kiri}%; width:${besar}px; height:${besar}px; animation-duration:${lama}s; animation-delay:-${jeda.toFixed(1)}s"></i>`)}</div>`;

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
