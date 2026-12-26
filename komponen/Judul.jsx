import Head from "next/head";

// Hanya ditulis di server, karena setelah halaman terbuka judulnya diatur public/js/panel.js
export default function Judul({ children }) {
  if (typeof window !== "undefined") return null;
  return (
    <Head>
      <title>{`${children} — TugasKu`}</title>
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    </Head>
  );
}
