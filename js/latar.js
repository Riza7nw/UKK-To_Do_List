// =========================================================
// latar.js — pemandangan bergerak di belakang halaman (dipakai di semua halaman)
// Isi: langit, awan, pesawat kertas, bukit, sekolah, pohon, bunga, dan kincir angin, ditambah hiasan
// yang berganti menurut waktu (balon udara, layang-layang, burung, kupu-kupu, lampion, kunang-kunang).
// File ini hanya menggambar bentuknya.
// Warna  → style.css bagian 1a dan 1l
// Gerak  → style.css bagian 3
// =========================================================

// Awan disusun dari bola-bola [x, y, jari-jari] yang masing-masing punya cahaya sendiri, dengan tepi
// keemasan dan ukiran ikal seperti batik mega mendung. Tiap awan bentuknya berbeda.
function gambarAwan(nomor, lebar, tinggi, belakang, depan, ikal) {
  const bola = (daftar) => daftar.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
  const ukiran = ikal.map(([x, y, r]) =>
    `<path d="M${x - r} ${y + r * .3}a${r} ${r} 0 1 1 ${r * 1.7} ${r * .4}a${r * .62} ${r * .62} 0 1 1-${r * .55}-${r * 1.02}a${r * .3} ${r * .3} 0 0 1 ${r * .1} ${r * .56}"/>`).join("");
  return `
  <svg viewBox="0 0 ${lebar} ${tinggi}">
    <radialGradient id="awan-isi-${nomor}" cx=".36" cy=".26" r=".82">
      <stop offset="0" style="stop-color: var(--awan-terang)"/><stop offset=".5" style="stop-color: var(--awan)"/><stop offset="1" style="stop-color: var(--awan-bayang)"/>
    </radialGradient>
    <g class="awan-tepi">${bola(belakang)}${bola(depan)}</g>
    <g class="awan-belakang">${bola(belakang)}</g>
    <g fill="url(#awan-isi-${nomor})">${bola(depan)}</g>
    <g class="awan-ikal">${ukiran}</g>
  </svg>`;
}
const GAMBAR_AWAN = [
  gambarAwan(1, 260, 140,
    [[92, 52, 32], [168, 50, 30], [132, 38, 30]],
    [[30, 100, 22], [226, 102, 22], [64, 84, 32], [198, 86, 30], [160, 72, 38], [108, 66, 42], [92, 108, 24], [172, 110, 22], [132, 108, 26]],
    [[106, 64, 19], [164, 76, 15], [62, 88, 13]]),
  gambarAwan(2, 200, 110,
    [[74, 44, 24], [128, 42, 22]],
    [[24, 82, 16], [176, 82, 17], [56, 70, 25], [146, 68, 26], [100, 54, 34], [82, 86, 18], [122, 86, 18]],
    [[99, 54, 16], [147, 70, 12]]),
  gambarAwan(3, 270, 100,
    [[150, 38, 24], [110, 44, 20]],
    [[18, 80, 11], [46, 74, 17], [250, 78, 14], [82, 66, 24], [220, 70, 22], [178, 58, 30], [130, 54, 32], [106, 80, 15], [150, 80, 17], [196, 82, 14]],
    [[128, 54, 15], [180, 61, 13], [82, 69, 10]])
];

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

// ---------- hiasan Galungan, Imlek, dan Ramadan ----------
// Penjor: bambu melengkung dengan janur. Letaknya [kiri %, lebar px]
const PENJOR = [[4, 58], [22, 70], [36.500, 70], [70, 62], [91, 56]];
const GAMBAR_PENJOR = `
  <svg viewBox="0 0 80 170">
    <path fill="none" stroke="#b98a3a" stroke-width="4" stroke-linecap="round" d="M14 168C12 100 10 30 34 12 48 2 62 10 66 26"/>
    <g fill="#f2cf5b"><path d="M13 128l-10 8 10 4zM14 104l12 7-12 6zM13 82L3 90l10 5zM15 60l12 7-12 6zM18 42L7 48l9 6zM27 22l-8-10 14 5zM46 8l4-8 6 9z"/></g>
    <path fill="#5fae5c" d="M14 140l12 4-12 8zM14 116l-10 4 10 6zM15 72l-10 2 10 6zM22 30l12 4-13 5z"/>
    <g class="ayun" transform-origin="66 26"><path stroke="#b98a3a" stroke-width="1.500" d="M66 26v12"/><path fill="#f7e08a" d="M66 36l9 11-9 11-9-11z"/><path fill="#e2574c" d="M66 42l4 5-4 5-4-5z"/><path fill="#f2cf5b" d="M58 56h4l-1 22h-2zM64 58h4l-1 28h-2zM70 56h4l-1 22h-2z"/></g>
    <path fill="#f7e08a" d="M4 146h20v12H4z"/><path fill="#e2574c" d="M2 142h24l-4-7H6z"/>
  </svg>`;
// Gapura candi bentar
const GAMBAR_GAPURA = `
  <svg viewBox="0 0 120 100">
    <g id="sisi-gapura"><path fill="#c96f45" d="M52 100V6l-7 8v8h-6v12h-7v14h-8v16h-8v18h-8v18z"/><path fill="#8d8f96" d="M52 100V88H6v12zM52 70V64H22v6zM52 46v-5H31v5zM52 26v-4H39v4z"/><path fill="#f2cf5b" d="M36 74h9v9h-9zM40 51h6v8h-6z"/></g>
    <use href="#sisi-gapura" transform="translate(120 0) scale(-1 1)"/>
  </svg>`;

// Tali di antara dua tiang, dengan 5 hiasan yang berayun
const gambarTali = (isi) => `
  <svg viewBox="0 0 260 120">
    <path fill="none" stroke="#8a5f3c" stroke-width="4" stroke-linecap="round" d="M6 118V8M254 118V8"/>
    <path fill="none" stroke="#8a5f3c" stroke-width="1.500" d="M6 10Q130 50 254 10"/>
    ${[1, 2, 3, 4, 5].map((n) => {
      const t = n / 6;
      return `<g transform="translate(${6 + 248 * t} ${10 + 80 * t * (1 - t)})"><g class="ayun" style="animation-delay:-${n * 0.6}s">${isi[n % isi.length]}</g></g>`;
    }).join("")}
  </svg>`;
const LAMPION_MERAH = `<path stroke="#8a5f3c" d="M0 0v7"/><path fill="#ffcf4a" d="M-7 7H7v4H-7zM-7 33H7v4H-7z"/><ellipse fill="#e0322f" cx="0" cy="22" rx="17" ry="12.500"/><path fill="none" stroke="#ff8a6b" stroke-width="1.500" d="M0 10v24M-8 12q-5 10 0 20M8 12q5 10 0 20"/><path stroke="#ffcf4a" stroke-width="2" d="M-3 37v9M0 37v12M3 37v9"/>`;
const LENTERA = `<path stroke="#8a5f3c" d="M0 0v8"/><path fill="#d9a13a" d="M-7 14L0 7l7 7zM-9 38H9v4H-9z"/><path class="lentera-kaca" fill="#ffe08a" d="M-8 14H8l4 12-4 12H-8l-4-12z"/><path fill="none" stroke="#d9a13a" stroke-width="1.800" d="M-8 14H8l4 12-4 12H-8l-4-12zM0 14v24M-12 26h24"/>`;
const SABIT = `<path stroke="#8a5f3c" d="M0 0v10"/><path fill="#ffd45e" d="M6 12a13 13 0 1 0 6 19A11 11 0 0 1 6 12z"/><path fill="#ffd45e" d="M9 17l1.500 3.500 3.500.300-2.700 2.400.900 3.600L9 25l-3.200 1.800.900-3.600L4 20.800l3.500-.300z"/>`;

const GAMBAR_BARONGSAI = `
  <svg viewBox="0 0 130 90">
    <g fill="#ffcf4a"><path d="M22 60h10v22H22zM40 60h10v22H40zM72 60h10v22H72zM88 60h10v22H88z"/></g>
    <path fill="#8c1f1d" d="M20 80h15v6H20zM38 80h15v6H38zM70 80h15v6H70zM86 80h15v6H86z"/>
    <path fill="#e0322f" d="M8 52C8 28 30 26 52 32s34-6 42 6v26c-10 6-20-2-30 2s-22 4-32 0-24 4-24-14z"/>
    <path fill="none" stroke="#ffcf4a" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 8" d="M14 63c18 8 30 0 44 3s24-4 36-1"/>
    <path fill="none" stroke="#ffe9b0" stroke-width="3" stroke-dasharray="6 6" d="M14 42c16-12 34 0 50-2"/>
    <path fill="#ffcf4a" d="M10 48C0 44-1 32 6 26c0 8 6 8 10 12z"/>
    <g class="kepala-barongsai">
      <path fill="#ffe9b0" d="M74 26c2-16 38-20 46-2 6 14 2 32-8 38s-30 6-36-6-4-18-2-30z"/>
      <path fill="#e0322f" d="M76 24c4-15 36-18 43-1-8 6-14-2-22 2s-14 5-21-1z"/><path fill="#ffcf4a" d="M94 12l5-11 5 11z"/>
      <path fill="#ffcf4a" d="M74 22l-8-9 14 2zM119 20l9-8-4 13z"/>
      <circle fill="#fff" cx="90" cy="34" r="7"/><circle fill="#fff" cx="110" cy="33" r="7"/><circle fill="#26211f" cx="91.500" cy="35" r="3.500"/><circle fill="#26211f" cx="111.500" cy="34" r="3.500"/>
      <circle fill="#e0322f" cx="101" cy="42" r="4"/><path fill="#8c1f1d" d="M84 49c10 4 24 4 33-1-1 12-10 15-17 15s-15-4-16-14z"/><path fill="#fff" d="M88 50h24l-3 4H92z"/>
      <path fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 7" d="M80 62c12 10 30 8 38-4"/>
    </g>
  </svg>`;

const GAMBAR_MASJID = `
  <svg viewBox="0 0 170 130">
    <path class="masjid-kubah" d="M132 40l9-16 9 16zM40 66c-2-24 20-26 33-42 13 16 35 18 33 42z"/>
    <path fill="none" stroke="#e0ab3e" stroke-width="2.500" stroke-linecap="round" d="M73 24v-6M141 24v-6"/>
    <path fill="#e0ab3e" d="M75 6a7 7 0 1 0 4 10 6 6 0 0 1-4-10zM142.500 8.500a5 5 0 1 0 3 7 4.300 4.300 0 0 1-3-7z"/>
    <path class="sekolah-dinding" d="M134 40h14v90h-14zM22 72h102v58H22zM36 64h74v10H36z"/>
    <path class="masjid-kubah" d="M130 62h22v5h-22zM18 70h110v5H18z"/>
    <path class="sekolah-jendela" d="M32 116V96q7-12 14 0v20zM100 116V96q7-12 14 0v20zM138 52q3-5 6 0v7h-6z"/>
    <path class="masjid-kubah" d="M56 130V98q17-26 34 0v32z"/><path class="sekolah-jendela" d="M62 130v-30q11-17 22 0v30z"/>
  </svg>`;
const GAMBAR_BEDUG = `
  <svg viewBox="0 0 70 60">
    <path fill="none" stroke="#7a5236" stroke-width="4" stroke-linecap="round" d="M14 58l6-20M56 58l-6-20M10 58h50"/>
    <path fill="#a8623a" d="M16 10h38c6 8 6 22 0 30H16z"/><path stroke="#7a3f22" stroke-width="2" d="M26 10v30M36 10v30M46 10v30"/>
    <ellipse fill="#f3dfb8" stroke="#7a3f22" stroke-width="2.500" cx="16" cy="25" rx="8" ry="15.500"/>
  </svg>`;

// ---------- hiasan Nyepi, Idulfitri, dan Paskah ----------
const GAMBAR_OGOH = `
  <svg viewBox="0 0 130 150">
    <path fill="none" stroke="#c79a4b" stroke-width="5" stroke-linecap="round" d="M6 132h118M14 142h102M28 126v20M65 126v20M102 126v20"/>
    <g class="ogoh-badan">
      <path fill="#26202b" d="M36 46C20 14 48 2 65 4s46 8 29 44c8 14 6 30 0 38l-8-22H44l-8 22c-6-10-8-26 0-40z"/>
      <path fill="#3f7f6a" d="M42 78c-10 4-24-2-28-18l-8-4 4-6 6 1 2-7 6 2 1 10c4 8 10 10 18 8zM88 78c10 4 24-2 28-18l8-4-4-6-6 1-2-7-6 2-1 10c-4 8-10 10-18 8z"/>
      <path fill="#3f7f6a" d="M42 66h46c8 14 6 30 0 40H42c-6-10-8-26 0-40z"/>
      <path fill="#3f7f6a" d="M44 100h16v28H40zM70 100h16l4 28H70z"/>
      <path fill="#d8433a" d="M38 98h54l4 16-14-4-8 12-9-10-9 10-8-12-14 4z"/><path fill="#f2cf5b" d="M38 94h54v6H38zM46 68q19 16 38 0l3 6q-22 18-44 0z"/>
      <ellipse fill="#4f9a80" cx="65" cy="42" rx="25" ry="24"/>
      <path fill="#f2cf5b" d="M42 26l8-14 7 8 8-14 8 14 7-8 8 14q-23-9-46 0z"/>
      <circle fill="#fff" cx="55" cy="38" r="8"/><circle fill="#fff" cx="75" cy="38" r="8"/><circle fill="#b3201c" cx="55" cy="39" r="3.500"/><circle fill="#b3201c" cx="75" cy="39" r="3.500"/>
      <path fill="none" stroke="#26202b" stroke-width="3" stroke-linecap="round" d="M45 28l14 4M85 28l-14 4"/>
      <path fill="#7d1a18" d="M48 51q17 7 34 0-2 14-17 14T48 51z"/><path fill="#fff" d="M52 53l3 11 4-9zM78 53l-3 11-4-9z"/>
    </g>
  </svg>`;
const GAMBAR_OBOR = `<svg viewBox="0 0 24 80"><path stroke="#a8743f" stroke-width="5" stroke-linecap="round" d="M12 78V32"/><path fill="#7a5236" d="M6 26h12l-2 10H8z"/><g class="nyala-obor"><path fill="#ff8f2e" d="M12 2c2 8 9 10 7 19a7 7 0 0 1-14 0c-1-6 6-9 7-19z"/><path fill="#ffe27a" d="M12 12c1 4 4 6 3 10a3.300 3.300 0 0 1-6 0c-1-3 2-5 3-10z"/></g></svg>`;
const OBOR = [21, 43, 57, 73];   // kiri %

const KETUPAT = `<path stroke="#8a5f3c" d="M0 0v7"/><path fill="#7cc35a" d="M0 6l15 16L0 38-15 22z"/><path fill="none" stroke="#d9efa0" stroke-width="2.500" d="M-5 11.500L10 27M-10 17L5 32.500M5 11.500L-10 27M10 17L-5 32.500"/><path fill="none" stroke="#5a9c3f" stroke-width="2" stroke-linecap="round" d="M-1 38q-6 5-4 12M1 38q6 5 4 12"/>`;

const GAMBAR_SALIB = `
  <svg viewBox="0 0 60 96"><path fill="#8a5a34" d="M26 4h8v20h18v8H34v62h-8V32H8v-8h18z"/><path fill="#a9764a" d="M26 4h3v90h-3z"/><path fill="#ffffff" d="M14 23h5v9q11 15 22 0v-9h5v28l-5-4V38q-11 11-22 0v9l-5 4z"/></svg>`;
const GAMBAR_GEREJA = `
  <svg viewBox="0 0 130 120">
    <path fill="none" stroke="#e0ab3e" stroke-width="3" stroke-linecap="round" d="M36 4v16M30 10h12"/>
    <path class="sekolah-dinding" d="M18 50h36v70H18zM54 78h66v42H54z"/>
    <path class="gereja-atap" d="M36 18l24 34H12zM50 80l12-24h52l12 24z"/>
    <path class="sekolah-jendela" d="M30 74V64a6 6 0 0 1 12 0v10zM64 108V94a6 6 0 0 1 12 0v14zM82 108V94a6 6 0 0 1 12 0v14zM100 108V94a6 6 0 0 1 12 0v14z"/>
    <path class="gereja-atap" d="M27 120V98a9 9 0 0 1 18 0v22z"/>
  </svg>`;
const GAMBAR_LILI = `
  <svg viewBox="0 0 60 60"><path fill="none" stroke="#3f9a5c" stroke-width="3" stroke-linecap="round" d="M18 60V26M32 60V14M46 60V30M18 50q-10-2-12-10M46 52q9-3 10-11"/>
    <g fill="#ffffff" stroke="#e3dccb"><path d="M18 28L8 16l7 1 3-7 3 7 7-1zM32 18L21 5l8 2 3-7 3 7 8-2zM46 32L36 20l7 1 3-7 3 7 7-1z"/></g>
    <g fill="#ffc83d"><circle cx="18" cy="18" r="2"/><circle cx="32" cy="8" r="2"/><circle cx="46" cy="22" r="2"/></g></svg>`;
const LILI = [[21, 40], [45, 34], [79, 38]];   // [kiri %, lebar px]
const GAMBAR_KELINCI = `
  <svg viewBox="0 0 60 62"><path fill="#fff" d="M34 26C28 8 32 0 36 2s6 12 5 22zM43 25c0-16 5-22 9-20s1 14-4 23z"/><path fill="#ffc4d2" d="M36 22c-2-8-2-14 0-14s3 7 3 14zM45 23c1-8 3-12 4-11s-1 8-2 13z"/>
    <circle fill="#fff" cx="8" cy="46" r="6"/><ellipse fill="#fff" cx="24" cy="45" rx="18" ry="15"/><circle fill="#fff" cx="42" cy="34" r="12"/><ellipse fill="#f1f1f1" cx="18" cy="56" rx="11" ry="5"/><ellipse fill="#fff" cx="38" cy="58" rx="7" ry="4"/>
    <circle fill="#2b2b33" cx="46" cy="32" r="2"/><circle fill="#ff8fa8" cx="53" cy="36" r="2"/></svg>`;
const GAMBAR_TELUR = `
  <svg viewBox="0 0 96 34">
    <g><path fill="#ff8fa8" d="M14 4c8 0 12 12 12 19a12 10 0 0 1-24 0C2 16 6 4 14 4z"/><path fill="none" stroke="#fff" stroke-width="2.500" d="M3 20l4-4 4 4 4-4 4 4 4-4 3 3"/></g>
    <path fill="#7cc8ff" d="M48 4c8 0 12 12 12 19a12 10 0 0 1-24 0c0-7 4-19 12-19z"/><g fill="#fff"><circle cx="43" cy="16" r="2.200"/><circle cx="52" cy="13" r="2.200"/><circle cx="48" cy="23" r="2.200"/><circle cx="56" cy="23" r="2.200"/></g>
    <path fill="#ffd45e" d="M82 4c8 0 12 12 12 19a12 10 0 0 1-24 0c0-7 4-19 12-19z"/><path stroke="#b07cf0" stroke-width="3" d="M72 15h20M70 23h24"/>
  </svg>`;

// ---------- hiasan April sampai Juni (kelas "hias" = tersembunyi kecuali pada temanya) ----------
const GAMBAR_KEBAYA = `
  <svg viewBox="0 0 80 130">
    <path fill="#7a4a2a" d="M26 74h28l5 52H21z"/><path fill="none" stroke="#d9a86a" stroke-width="2.500" stroke-dasharray="3 4" d="M28 84h25M27 94h28M25 104h31M24 114h33"/>
    <path fill="#e0567f" d="M40 40c12 0 18 6 20 16l3 24-9 2-1-6H27l-1 6-9-2 3-24c2-10 8-16 20-16z"/><path fill="#ffd9e4" d="M36 40h8l-4 34z"/>
    <path fill="#f0c49c" d="M35 34h10v8l-5 5-5-5z"/><circle fill="#f0c49c" cx="40" cy="25" r="12"/>
    <path fill="#2b2024" d="M27 26c-1-20 27-20 26 0-3-7-8-10-13-10s-10 3-13 10z"/><circle fill="#2b2024" cx="54" cy="19" r="7"/><circle fill="#fff" cx="56" cy="13" r="3"/>
    <circle fill="#2b2024" cx="36" cy="26" r="1.500"/><circle fill="#2b2024" cx="44" cy="26" r="1.500"/><path fill="none" stroke="#b5483f" stroke-width="1.500" stroke-linecap="round" d="M37 31q3 2.500 6 0"/>
    <path fill="#fffdf4" d="M22 60l18 5 18-5v17l-18 5-18-5z"/><path fill="none" stroke="#3f8fd9" stroke-width="2" d="M40 65v17M22 77l18 5 18-5"/><circle fill="#f0c49c" cx="22" cy="72" r="4"/><circle fill="#f0c49c" cx="58" cy="72" r="4"/>
  </svg>`;
const GAMBAR_PEKERJA = `
  <svg viewBox="0 0 80 130">
    <path fill="#33507a" d="M28 82h24l3 44H43l-3-28-3 28H25z"/><path fill="#ff8f2e" d="M40 42c13 0 19 6 20 16l2 22-8 2-1 6H27l-1-6-8-2 2-22c1-10 7-16 20-16z"/>
    <path fill="#ffe27a" d="M30 44h5v44h-5zM45 44h5v44h-5zM27 66h26v5H27z"/>
    <path fill="#d9a077" d="M35 36h10v8H35z"/><circle fill="#d9a077" cx="40" cy="27" r="11.500"/><path fill="#ffcf3f" d="M26 24C27 6 53 6 54 24l4 3H22z"/><path fill="#e8ad1f" d="M37 10h6v13h-6z"/>
    <circle fill="#2b2024" cx="36" cy="30" r="1.500"/><circle fill="#2b2024" cx="44" cy="30" r="1.500"/><path fill="none" stroke="#7a3f2a" stroke-width="1.500" stroke-linecap="round" d="M37 34q3 2.500 6 0"/>
    <path fill="none" stroke="#8b98a8" stroke-width="5" stroke-linecap="round" d="M62 84V52"/><path fill="#8b98a8" d="M54 50a9 9 0 0 1 5-9v8h6v-8a9 9 0 0 1 5 9 8 8 0 0 1-16 0z"/><circle fill="#d9a077" cx="62" cy="80" r="4.500"/>
  </svg>`;
const gambarRoda = (warna) => `<svg viewBox="-50 -50 100 100"><g fill="${warna}">${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45})" d="M-9-48H9l3 16h-24z"/>`).join("")}</g><circle r="25" fill="none" stroke="${warna}" stroke-width="20"/></svg>`;
const GAMBAR_DEREK = `
  <svg viewBox="0 0 150 150"><g fill="none" stroke="#e8a51f" stroke-width="4"><path d="M44 148V26M58 148V26M44 146l14-20-14-20 14-20-14-20 14-20M10 26h132M51 6v20M51 6L12 26M51 6l86 20"/></g><path fill="#8b98a8" d="M8 26h20v16H8z"/>
    <g class="ayun" style="transform-origin:118px 26px"><path stroke="#5b6673" stroke-width="2" d="M118 26v42"/><path fill="#c9603f" d="M102 68h32v14h-32z"/><path stroke="#fff" stroke-width="1.500" d="M102 75h32M113 68v7M124 75v7"/></g></svg>`;
const GAMBAR_BUKU = `
  <svg viewBox="0 0 120 110">
    <path fill="#e2574c" d="M8 90h92v18H8z"/><path fill="#fff" d="M14 94h86v10H14z"/><path fill="#3f8fd9" d="M18 72h88v18H18z"/><path fill="#fff" d="M18 76h82v10H18z"/><path fill="#ffc83d" d="M12 54h84v18H12z"/><path fill="#fff" d="M18 58h78v10H18z"/>
    <path fill="#2b3a55" d="M54 14l42 15-42 15-42-15z"/><path fill="#1d2a40" d="M32 38v11q22 11 44 0V38l-22 8z"/><path fill="none" stroke="#ffc83d" stroke-width="2.500" d="M54 29l34 6v15"/><circle fill="#ffc83d" cx="88" cy="52" r="3.500"/>
  </svg>`;
const GAMBAR_PENSIL = `<svg viewBox="0 0 30 120"><path fill="#ffb03a" d="M5 28h20v74H5z"/><path fill="#ffd27a" d="M12 28h6v74h-6z"/><path fill="#f3dfb8" d="M5 28L15 4l10 24z"/><path fill="#2b2024" d="M11 13l4-9 4 9z"/><path fill="#b9c3cc" d="M5 102h20v6H5z"/><path fill="#ff8fa8" d="M5 108h20v5q-10 8-20 0z"/></svg>`;
const GAMBAR_MERPATI = `<svg viewBox="0 0 70 50"><g fill="#fff" stroke="#cfdbe6"><path d="M4 30c10 2 14-4 24-5s18-9 26-8 8 6 13 9c-7 0-9 2-12 7-6 9-20 12-30 7-6-3-12-5-21-10z"/><path class="sayap-merpati" d="M44 24C40 8 28 2 16 2c2 12 10 22 22 26z"/></g><circle fill="#2b2b33" cx="58" cy="22" r="1.500"/><path fill="none" stroke="#4c9e4f" stroke-width="2" stroke-linecap="round" d="M66 26q3 6-1 11"/></svg>`;
const GAMBAR_KAMBING = `
  <svg viewBox="0 0 80 66"><path fill="#5b4a3f" d="M20 44h5v20h-5zM31 46h5v18h-5zM48 46h5v18h-5zM58 44h5v20h-5z"/>
    <g fill="#fffaf0"><circle cx="22" cy="34" r="12"/><circle cx="34" cy="28" r="13"/><circle cx="48" cy="28" r="13"/><circle cx="56" cy="36" r="11"/><circle cx="40" cy="40" r="13"/><circle cx="28" cy="42" r="9"/></g>
    <g class="kunyah"><ellipse fill="#5b4a3f" cx="66" cy="28" rx="9" ry="11"/><path fill="none" stroke="#c9b48a" stroke-width="4" stroke-linecap="round" d="M61 18q-9-6-12 3"/><path fill="#5b4a3f" d="M58 24l-9 3 8 4z"/><circle fill="#fff" cx="68" cy="25" r="2.500"/><circle fill="#1c1512" cx="68.500" cy="25" r="1.300"/><circle fill="#fffaf0" cx="62" cy="17" r="5"/></g></svg>`;
const GAMBAR_SAPI = `
  <svg viewBox="0 0 110 80"><path fill="#b5713f" d="M20 48h9v30h-9zM36 50h8v28h-8zM64 50h8v28h-8zM76 48h9v30h-9z"/><path fill="#5b3a22" d="M20 73h9v5h-9zM36 73h8v5h-8zM64 73h8v5h-8zM76 73h9v5h-9z"/>
    <path fill="none" stroke="#b5713f" stroke-width="3" stroke-linecap="round" d="M16 30Q4 38 9 54"/><path fill="#c98350" d="M14 34c0-12 14-14 34-14s38 0 40 14-4 22-12 22H28c-10 0-14-10-14-22z"/><path fill="#fff2e0" d="M36 21c10-2 20 2 18 12s-20 8-22 0 0-11 4-12zM28 56h48q-24 8-48 0z"/>
    <g class="kunyah"><path fill="none" stroke="#efe3c8" stroke-width="4" stroke-linecap="round" d="M84 12q-6-6-3-11M100 12q6-6 3-11"/><path fill="#c98350" d="M80 12h24l3 18q-3 16-15 16T77 30zM80 16l-11-2 9 9zM104 16l6-2-5 9z"/><ellipse fill="#ffd2c0" cx="92" cy="38" rx="11" ry="8"/><circle fill="#5b3a22" cx="88" cy="37" r="1.800"/><circle fill="#5b3a22" cx="96" cy="37" r="1.800"/><circle fill="#1c1512" cx="86" cy="22" r="2.200"/><circle fill="#1c1512" cx="98" cy="22" r="2.200"/></g></svg>`;
const STUPA = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-10 0c-2-14 4-16 10-18 6 2 12 4 10 18zM-2-18h4v-9h-4z"/>`;
const GAMBAR_CANDI = `
  <svg viewBox="0 0 200 120"><g class="candi-batu"><path d="M4 104h192v14H4zM20 90h160v14H20zM36 76h128v14H36zM52 62h96v14H52z"/>${STUPA(100, 62, 1.9)}${[62, 78, 122, 138].map((x) => STUPA(x, 62, .62)).join("")}${[44, 156].map((x) => STUPA(x, 76, .62)).join("")}${[28, 172].map((x) => STUPA(x, 90, .62)).join("")}</g>
    <path class="candi-bayang" d="M4 104h192v3H4zM20 90h160v3H20zM36 76h128v3H36zM52 62h96v3H52zM92 118V94q8-10 16 0v24z"/></svg>`;
const GAMBAR_TERATAI = `
  <svg viewBox="0 0 90 46"><ellipse fill="#7fc4d8" opacity=".85" cx="45" cy="36" rx="44" ry="9"/><path fill="#3f9a5c" d="M6 35a13 4.500 0 1 1 26 0zM60 38a12 4 0 1 1 24 0z"/>
    <g fill="#ff9fc0"><path d="M45 34C30 30 24 20 24 12c10 2 18 10 21 22zM45 34c15-4 21-14 21-22-10 2-18 10-21 22z"/><path fill="#ffc4d8" d="M45 34C36 26 34 14 36 6c7 5 10 16 9 28zM45 34c9-8 11-20 9-28-7 5-10 16-9 28z"/><path fill="#ffe0ea" d="M45 34c-7-10-6-22 0-32 6 10 7 22 0 32z"/></g></svg>`;
const UMBUL = `<path fill="#e23b3b" d="M-17-2H17L8 14H-8z"/><path fill="#fff" d="M-8 14H8L0 30z"/>`;
const GAMBAR_BENDERA = `<svg viewBox="0 0 70 130"><path stroke="#8a6a4a" stroke-width="4" stroke-linecap="round" d="M8 128V6"/><circle fill="#ffcf4a" cx="8" cy="5" r="4"/><g class="kibar"><path fill="#e23b3b" d="M10 10q14-6 28 0t28 0v18q-14 6-28 0t-28 0z"/><path fill="#fff" d="M10 28q14-6 28 0t28 0v18q-14 6-28 0t-28 0z"/></g></svg>`;
const BENDERA = [24, 31, 38];   // kiri %
const hias = (kelas, gambar) => `<div class="hias ${kelas}">${gambar}</div>`;

// ---------- hiasan Agustus sampai Desember, dan Isra Mikraj ----------
const CELANA = (warna) => `<path fill="${warna}" d="M28 82h24l3 44H43l-3-28-3 28H25z"/>`;
const SARUNG = (warna, garis) => `<path fill="${warna}" d="M26 82h28l4 44H22z"/><path fill="none" stroke="${garis}" stroke-width="2" d="M25 94h30M24 106h32M23 118h34M34 84l-2 42M46 84l2 42"/>`;
const RAMBUT = `<path fill="#2b2024" d="M27.500 28C24 8 56 8 52.500 28c-3-7-7-9.500-12.500-9.500S30.500 21 27.500 28z"/>`;
const PECI = `<path fill="#1f1f27" d="M28 23l2-12q10-4 20 0l2 12q-12-4-24 0z"/>`;
const JILBAB = (warna) => `<path fill="${warna}" fill-rule="evenodd" d="M40 12c11 0 16 8 16 18 0 8 4 14 6 20-8 7-36 7-44 0 2-6 6-12 6-20 0-10 5-18 16-18zM40 19c-6 0-9.500 4-9.500 9.500S34 38 40 38s9.500-4 9.500-9.500S46 19 40 19z"/>`;
const IKAT_KEPALA = `${RAMBUT}<path fill="#e23b3b" d="M28 19q12-4 24 0v3.500q-12-4-24 0z"/><path fill="#fff" d="M28 22.500q12-4 24 0V26q-12-4-24 0z"/>`;
// satu orang: bawahan, warna baju, penutup kepala, lalu benda yang dibawa
const orang = (bawahan, baju, kepala, benda = "") => `
  <svg viewBox="0 0 80 130">${bawahan}<path fill="${baju}" d="M40 42c13 0 19 6 20 16l2 22-8 2-1 6H27l-1-6-8-2 2-22c1-10 7-16 20-16z"/>
    <circle fill="#e3b08a" cx="22" cy="82" r="4.500"/><circle fill="#e3b08a" cx="58" cy="82" r="4.500"/><path fill="#e3b08a" d="M35 36h10v8q-5 5-10 0z"/><circle fill="#e3b08a" cx="40" cy="27" r="11.500"/>
    <circle fill="#2b2024" cx="36" cy="28" r="1.500"/><circle fill="#2b2024" cx="44" cy="28" r="1.500"/><path fill="none" stroke="#9c4a35" stroke-width="1.500" stroke-linecap="round" d="M37 32.500q3 2.500 6 0"/>${kepala}${benda}</svg>`;
const KITAB = `<path fill="#2f8a5b" d="M24 62l16 4 16-4v17l-16 4-16-4z"/><path fill="none" stroke="#ffd45e" stroke-width="1.800" d="M40 66v17M28 67l8 2M52 67l-8 2"/>`;
const BAMBU = `<path stroke="#d8b45c" stroke-width="4.500" d="M62 128V20"/><path fill="#d8b45c" d="M59.700 21L62 4l2.300 17z"/><path stroke="#a8843a" stroke-width="1.500" d="M59 44h6M59 68h6M59 94h6"/>`;
const PEMUDA = [orang(CELANA("#33507a"), "#e2574c", IKAT_KEPALA), orang(SARUNG("#7a4a2a", "#d9a86a"), "#ffc83d", RAMBUT), orang(CELANA("#3b3b4a"), "#3f9fd9", PECI)];
const GAMBAR_PINANG = `
  <svg viewBox="0 0 90 170"><path fill="#a87a4a" d="M41 24h8l3 144H38z"/><path fill="none" stroke="#d8433a" stroke-width="3.500" d="M23 32a22 7 0 1 0 44 0 22 7 0 1 0-44 0"/><path stroke="#7a5236" stroke-width="2" d="M45 10v28M24 32h42"/>
    <g class="kibar"><path fill="#e23b3b" d="M46 2h20v7H46z"/><path fill="#fff" d="M46 9h20v7H46z"/></g>
    <path stroke="#8a8a8a" d="M25 34v9M37 38v8M54 38v8M65 34v9"/><path fill="#3f8fd9" d="M19 43h12v13H19z"/><path fill="#ffc83d" d="M32 46h10v11H32z"/><path fill="#7cc35a" d="M49 46h11v14H49z"/><path fill="#ff8fa8" d="M60 43h11v12H60z"/>
    <g class="memanjat"><path fill="none" stroke="#e3b08a" stroke-width="6" stroke-linecap="round" d="M36 100l10-12M54 101l-8-9M36 122l10 6M54 122l-8 10"/><path fill="#e23b3b" d="M34 97h22l-2 18H36z"/><path fill="#fff" d="M35 113h20l1 11H34z"/><circle fill="#e3b08a" cx="45" cy="88" r="8.500"/><path fill="#2b2024" d="M36.500 88C35 74 55 74 53.500 88c-5-5-12-5-17 0z"/></g></svg>`;
const GAMBAR_TUGU = `
  <svg viewBox="0 0 120 170"><path class="tugu-batu" d="M53 24q7-16 14 0l9 116H44zM30 140h60v10H30zM16 150h88v16H16z"/><path class="tugu-bayang" d="M60 14q4 2 7 10l9 116H60zM30 140h60v3H30zM16 150h88v3H16z"/><path fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.500" d="M55 34l-6 104M60 20v118M65 34l6 104"/>
    <path fill="#e2574c" d="M34 150c-7-8 2-12 4-6 3-6 11-1 4 6zM78 150c-7-8 2-12 4-6 3-6 11-1 4 6z"/></svg>`;
const GAMBAR_PAPAN = `
  <svg viewBox="0 0 130 120"><path stroke="#a8743f" stroke-width="5" stroke-linecap="round" d="M30 80L18 116M100 80l12 36"/><path fill="#a8743f" d="M4 6h122v80H4z"/><path fill="#2f6b55" d="M10 12h110v68H10z"/>
    <g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 44l8-22 8 22M23 37h10M46 22v22h6a5 5 0 0 0 0-11 5 5 0 0 0 0-11zM80 25a11 11 0 1 0 0 16M18 59l4-3v13M29 62h8M33 58v8M42 59l4-3v13M54 60h8M54 65h8"/><path stroke="#ffd45e" d="M76 56c5-6 12 0 6 6l-6 6-6-6c-6-6 1-12 6-6z"/></g><path fill="#fff" d="M92 82h14v4H92z"/></svg>`;
const GAMBAR_HATI = `<svg viewBox="0 0 30 28"><path fill="#ff6f91" d="M15 27C-6 13 4-4 15 6c11-10 21 7 0 21z"/></svg>`;
const HATI = [[27, 0], [30, 1.4], [33, 2.7]];   // [kiri %, jeda detik]
// kembang telur maulid: telur dan bunga kertas pada batang pisang
const GAMBAR_KEMBANG = `
  <svg viewBox="0 0 110 140"><g stroke="#c9a15a" stroke-width="2.500">${[-60, -36, -12, 12, 36, 60].map((s) => `<path d="M55 92L${55 + s * .75} ${30 + Math.abs(s) * .5}"/>`).join("")}</g>
    ${[-60, -36, -12, 12, 36, 60].map((s, i) => { const x = 55 + s * .75, y = 30 + Math.abs(s) * .5; return `<circle fill="${["#ff6f91", "#ffc83d", "#3fb6a8"][i % 3]}" cx="${x}" cy="${y}" r="10"/><ellipse fill="#fff6e6" cx="${x}" cy="${y - 1}" rx="4.500" ry="6"/>`; }).join("")}
    <path fill="#9fc46a" d="M40 78h30l4 46H36z"/><path fill="#83ab52" d="M50 78h7v46h-7z"/><path fill="#c9603f" d="M28 118h54l-6 20H34z"/></svg>`;
const BINTANG_KECIL = "M0-9l2.600 6L9-2.500 4 1.700 5.600 8.500 0 5l-5.600 3.500L-4 1.700-9-2.500l6.400-.500z";
// Isra Mikraj: jejak bintang menuju bulan sabit
const GAMBAR_JEJAK = `
  <svg viewBox="0 0 320 210"><path fill="none" stroke="#ffd45e" stroke-opacity=".5" stroke-width="2" stroke-dasharray="2 9" stroke-linecap="round" d="M20 200Q150 170 262 60"/>
    ${[[20, 200, .7], [78, 180, .8], [130, 156, 1], [178, 129, 1.150], [222, 98, 1.350]].map(([x, y, k], i) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="jejak-bintang" style="animation-delay:${i * 0.4}s" fill="#ffc83d" d="${BINTANG_KECIL}"/></g>`).join("")}
    <path fill="#ffc83d" d="M296 62a34 34 0 1 1-26-49 28 28 0 1 0 26 49z"/></svg>`;

const KELOPAK = Array.from({ length: 22 }, (_, i) => [(i * 43 + 9) % 100, 9 + (i * 5) % 7, (i * 3.1) % 15]);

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
    <div class="awan awan-1">${GAMBAR_AWAN[0]}</div>
    <div class="awan awan-2">${GAMBAR_AWAN[1]}</div>
    <div class="awan awan-3">${GAMBAR_AWAN[2]}</div>
    <div class="bintang-jatuh"></div>
    <div class="bintang-jatuh bintang-jatuh-2"></div>
    <div class="lampion">${ulangi(LAMPION, ([kiri, lebar, jeda]) =>
      `<i style="left:${kiri}%; width:${lebar}px; animation-delay:-${jeda}s"></i>`)}</div>
    <div class="balon balon-1"><div>${gambarBalon("#ef5b5b", "#ffd166")}</div></div>
    <div class="balon balon-2"><div>${gambarBalon("#3f8fd9", "#ffffff")}</div></div>
    <div class="balon balon-3"><div>${gambarBalon("#8a63d2", "#ffb3c7")}</div></div>
    <div class="burung">${ulangi(BURUNG, ([x, y, lebar], i) =>
      `<i style="left:${x}px; top:${y}px; width:${lebar}px; animation-delay:-${i * 0.17}s">${GAMBAR_BURUNG}</i>`)}</div>
    <div class="hias cahaya"></div>
    ${hias("jejak", GAMBAR_JEJAK)}
    ${hias("merpati", GAMBAR_MERPATI)}${hias("merpati merpati-2", GAMBAR_MERPATI)}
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
      <div class="hias layang-2">${GAMBAR_LAYANG}</div>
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
      ${ulangi(PENJOR, ([kiri, lebar], i) =>
        `<div class="penjor" style="left:${kiri}%; width:${lebar}px; animation-delay:-${i * 0.8}s">${GAMBAR_PENJOR}</div>`)}
      <div class="gapura">${GAMBAR_GAPURA}</div>
      <div class="tali tali-imlek">${gambarTali([LAMPION_MERAH])}</div>
      <div class="tali tali-ramadan">${gambarTali([LENTERA, SABIT])}</div>
      <div class="barongsai">${GAMBAR_BARONGSAI}</div>
      <div class="ogoh">${GAMBAR_OGOH}</div>
      ${ulangi(OBOR, (kiri, i) => `<div class="obor" style="left:${kiri}%">${GAMBAR_OBOR.replace('"nyala-obor"', `"nyala-obor" style="animation-delay:-${i * 0.23}s"`)}</div>`)}
      <div class="tali tali-lebaran">${gambarTali([KETUPAT])}</div>
      <div class="salib">${GAMBAR_SALIB}</div>
      <div class="gereja">${GAMBAR_GEREJA}</div>
      ${ulangi(LILI, ([kiri, lebar], i) =>
        `<div class="lili" style="left:${kiri}%; width:${lebar}px; animation-delay:-${i * 0.9}s">${GAMBAR_LILI}</div>`)}
      <div class="telur">${GAMBAR_TELUR}</div>
      <div class="kelinci"><div>${GAMBAR_KELINCI}</div></div>
      ${hias("kebaya", GAMBAR_KEBAYA)}${hias("derek", GAMBAR_DEREK)}${hias("roda", gambarRoda("#7d8b99"))}${hias("roda roda-2", gambarRoda("#e8a51f"))}${hias("pekerja", GAMBAR_PEKERJA)}
      ${hias("buku", GAMBAR_BUKU)}${hias("pensil", GAMBAR_PENSIL)}
      ${hias("sapi", GAMBAR_SAPI)}${hias("kambing", GAMBAR_KAMBING)}${hias("kambing kambing-2", GAMBAR_KAMBING)}
      ${hias("candi", GAMBAR_CANDI)}${hias("teratai", GAMBAR_TERATAI)}${hias("teratai teratai-2", GAMBAR_TERATAI)}
      ${ulangi(BENDERA, (kiri) => `<div class="hias tiang-bendera" style="left:${kiri}%">${GAMBAR_BENDERA}</div>`)}
      ${hias("orang santri", orang(SARUNG("#3f7f6a", "#d9efa0"), "#ffffff", PECI, KITAB))}${hias("orang santri o2", orang(SARUNG("#6a5aa8", "#8f7fd0"), "#8f7fd0", JILBAB("#ffffff"), KITAB))}
      ${ulangi(PEMUDA, (gambar, i) => hias(`orang pemuda o${i + 1}`, gambar))}
      ${hias("orang pejuang", orang(CELANA("#6b5a3a"), "#b59a63", IKAT_KEPALA, BAMBU))}${hias("orang pejuang o2", orang(CELANA("#4f5a3a"), "#7f8f5a", PECI, BAMBU))}
      ${hias("tugu", GAMBAR_TUGU)}${hias("pinang", GAMBAR_PINANG)}${hias("kembang", GAMBAR_KEMBANG)}
      ${hias("papan-tulis", GAMBAR_PAPAN)}${hias("orang guru", orang(CELANA("#3b3b4a"), "#4f8fc9", RAMBUT, `<path fill="#e2574c" d="M38 46h4l2 20-4 6-4-6z"/><path stroke="#a8743f" stroke-width="2.500" stroke-linecap="round" d="M58 82l20-34"/>`))}
      ${hias("orang ibu", orang(SARUNG("#7a4a2a", "#d9a86a"), "#e0567f", JILBAB("#ffc4d8")))}${hias("orang ibu anak", orang(CELANA("#33507a"), "#ffc83d", RAMBUT))}
      ${ulangi(HATI, ([kiri, jeda]) => `<div class="hias hati" style="left:${kiri}%; animation-delay:${jeda}s">${GAMBAR_HATI}</div>`)}
      <div class="hias tali tali-umbul">${gambarTali([UMBUL])}</div>
      <div class="masjid">${GAMBAR_MASJID}</div>
      <div class="bedug">${GAMBAR_BEDUG}</div>
      <div class="orang-salju">${GAMBAR_ORANG_SALJU}</div>
      <div class="pohon-natal">${GAMBAR_POHON_NATAL}</div>
      <div class="kado">${GAMBAR_KADO}</div>
    </div>
    <div class="hujan">${ulangi(HUJAN, ([kiri, panjang, lama, jeda]) =>
      `<i style="left:${kiri}%; height:${panjang}px; animation-duration:${lama.toFixed(2)}s; animation-delay:-${jeda.toFixed(2)}s"></i>`)}</div>
    <div class="konfeti">${ulangi(KONFETI, ([kiri, warna, lama, jeda]) =>
      `<i style="left:${kiri}%; background:${warna}; animation-duration:${lama}s; animation-delay:-${jeda.toFixed(1)}s"></i>`)}</div>
    <div class="kelopak">${ulangi(KELOPAK, ([kiri, lama, jeda]) =>
      `<i style="left:${kiri}%; animation-duration:${lama}s; animation-delay:-${jeda.toFixed(1)}s"></i>`)}</div>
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
