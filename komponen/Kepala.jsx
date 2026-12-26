// Isi <head> yang sama di semua halaman.
const FIREBASE = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
const HURUF = "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";

// dahulukan = file js yang diunduh bersamaan sejak awal, supaya tidak saling menunggu
export default function Kepala({ firebase, dahulukan }) {
  return (
    <head>
      <meta name="theme-color" content="#8fd3f4" suppressHydrationWarning />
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
      {dahulukan.map((f) => <link key={f} rel="modulepreload" href={"/js/" + f + ".js"} />)}
    </head>
  );
}
