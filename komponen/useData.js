// Penghubung komponen React dengan data di public/js (app.js, keuangan.js, dan obrolan.js)
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { rapikanIsiUang } from "../public/js/bantu.js";

export const useTugas = () => useModul("/js/app.js");
export const useKeuangan = () => useModul("/js/keuangan.js");
export const useObrolan = () => useModul("/js/obrolan.js");

// Isi modulnya, atau null selama belum termuat. Komponennya digambar ulang setiap datanya berubah.
function useModul(alamat) {
  const [keadaan, setKeadaan] = useState({ modul: null });
  useEffect(() => {
    let berhenti = null;
    let dilepas = false;
    import(/* turbopackIgnore: true */ alamat).then((modul) => {
      if (dilepas) return;
      const perbarui = () => setKeadaan({ modul });
      berhenti = modul.pantau(perbarui);
      perbarui();
    });
    return () => {
      dilepas = true;
      berhenti?.();
    };
  }, [alamat]);
  return keadaan.modul;
}

// Jalankan buka(isi) setiap bukaFormulir(nama, isi) dipanggil
export function useDiminta(modul, nama, buka) {
  const terakhir = useRef(0);
  useLayoutEffect(() => {
    const diminta = modul?.formulirDiminta();
    if (!diminta || diminta.nama !== nama || diminta.nomor === terakhir.current) return;
    terakhir.current = diminta.nomor;
    buka(diminta.isi);
  });
}

// Tampilkan dialog dari paling atas
export function tampilkanDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

export const saatKetikUang = (e) => rapikanIsiUang(e.currentTarget);
export const tulisAngka = (jumlah) => (jumlah ? jumlah.toLocaleString("id-ID") : "");

// Judul kartu atau baris yang diketuk untuk membuka rinciannya. kunci dipakai untuk mengenali elemennya.
export function bisaDibuka(kunci, aksi) {
  return {
    className: "bisa-dibuka",
    tabIndex: 0,
    role: "button",
    "data-fokus": kunci,
    onClick: aksi,
    onKeyDown: (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      aksi();
    }
  };
}
