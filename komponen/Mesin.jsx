"use client";
// Menjalankan modul lama di public/js setelah React selesai memasang halaman.
// Modul itu mengubah halaman langsung, jadi React tidak boleh masih mencocokkan isinya.
// Setiap panel yang sudah menjadi komponen React dihapus dari daftar modulnya.
import { useEffect } from "react";

let sudahJalan = false;   // mode pengembangan menjalankan useEffect dua kali

export default function Mesin({ modul }) {
  useEffect(() => {
    if (sudahJalan) return;
    sudahJalan = true;
    const muat = (nama, type = "") => {
      const skrip = document.createElement("script");
      skrip.type = type;
      skrip.src = "/js/" + nama + ".js";
      skrip.async = false;   // tetap berurutan
      document.body.appendChild(skrip);
    };
    muat("latar");
    muat("pasang");
    modul.forEach((nama) => muat(nama, "module"));
  }, [modul]);
  return null;
}
