// Rangka <html> semua halaman.
import { Html, Head, Main, NextScript } from "next/document";

const FIREBASE = "/pustaka/0197519f37/firebase-";
const HURUF = "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";

// File js yang diunduh bersamaan sejak awal, supaya tidak saling menunggu
const MASUK = { kelas: "auth-page", firebase: ["app", "auth"], js: ["akun", "bantu", "sambutan", "auth"], jalankan: ["auth"] };
// Kelas "memuat" dilepas public/js/umum.js setelah loginnya diperiksa
const APLIKASI = {
  kelas: "memuat",
  firebase: ["app", "auth"],
  js: ["akun", "basisdata", "kolom", "siaran", "umum", "penghubung", "app", "keuangan", "kekayaan", "aset", "harga", "data-statistik", "bantu", "uang", "dompet", "utang", "kategori", "tujuan", "sensor", "asisten",
    "suara", "obrolan", "percakapan", "lampiran", "simpan-lampiran", "pengaturan-obrolan", "pengingat", "kunci-notifikasi", "dering", "libur", "ulang", "ringkasan", "minggu", "fokus"],
  jalankan: ["panel", "app", "keuangan", "pengaturan-obrolan", "data-statistik"]
};
const RANGKA = { "/": MASUK, "/register": MASUK, "/dashboard": APLIKASI };

export default function Rangka({ __NEXT_DATA__ }) {
  const { kelas, firebase = [], js = [], jalankan = [] } = RANGKA[__NEXT_DATA__.page] || {};
  return (
    <Html lang="id">
      <Head>
        <meta name="theme-color" content="#8fd3f4" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="TugasKu" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/ikon/ikon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/ikon/ikon-180.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="/css/style.css" />
        {/* tema.js dijalankan sebelum halaman tampil, supaya layar tidak berkedip putih saat malam */}
        <script src="/js/tema.js" />
        {/* Hurufnya tidak menahan halaman tampil */}
        <script dangerouslySetInnerHTML={{ __html: `document.head.appendChild(Object.assign(document.createElement("link"),{rel:"stylesheet",href:${JSON.stringify(HURUF)}}))` }} />
        {firebase.map((f) => <link key={f} rel="modulepreload" href={FIREBASE + f + ".js"} />)}
        {js.map((f) => <link key={f} rel="modulepreload" href={"/js/" + f + ".js"} />)}
        {/* Dijalankan berurutan setelah isi halaman terbaca. Ditulis di sini supaya mendahului berkas React. */}
        <script src="/js/latar.js" defer />
        <script src="/js/pasang.js" defer />
        {jalankan.map((f) => <script key={f} type="module" src={"/js/" + f + ".js"} />)}
      </Head>
      <body className={kelas}>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
