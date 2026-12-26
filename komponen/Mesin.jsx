// Menjalankan modul di public/js, yang mengubah halaman langsung tanpa React.
// Di situs yang tayang, halamannya dikirim sebagai HTML jadi (lihat "unstable_runtimeJS" di pages/),
// jadi modulnya cukup ditulis sebagai <script> dan tombol langsung hidup tanpa menunggu React diunduh.
// Saat "npm run dev" React tetap ikut, jadi modulnya menunggu React selesai mencocokkan halaman.
import { useEffect } from "react";

const PENGEMBANGAN = process.env.NODE_ENV === "development";
let sudahJalan = false;

export default function Mesin({ modul }) {
  useEffect(() => {
    if (sudahJalan) return;
    sudahJalan = true;
    const muat = (nama, type) => document.body.appendChild(Object.assign(document.createElement("script"), { type, src: "/js/" + nama + ".js", async: false }));
    ["latar", "pasang"].forEach((nama) => muat(nama, ""));
    modul.forEach((nama) => muat(nama, "module"));
  }, [modul]);

  if (PENGEMBANGAN) return null;
  return (
    <>
      <script src="/js/latar.js" defer />
      <script src="/js/pasang.js" defer />
      {modul.map((nama) => <script key={nama} type="module" src={"/js/" + nama + ".js"} />)}
    </>
  );
}
