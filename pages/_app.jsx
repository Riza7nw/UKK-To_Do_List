import { useEffect } from "react";
import Router from "next/router";

export default function Aplikasi({ Component, pageProps }) {
  // Tombol kembali sudah diurus public/js/panel.js
  useEffect(() => { Router.beforePopState(() => false); }, []);
  return <Component {...pageProps} />;
}
