// Jendela untuk melihat foto dan dokumen dari chat asisten
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useDiminta } from "./useData";

export default function DialogLampiran({ modul }) {
  const dialog = useRef(null);
  const wadah = useRef(null);
  const [dibuka, setDibuka] = useState(null);   // { l, berkas, alamat }

  useDiminta(modul, "lampiran", async (l) => {
    if (l.pratinjau || l.teks || !l.data) {
      setDibuka({ l });
      return;
    }
    const berkas = await (await fetch("data:application/pdf;base64," + l.data)).blob();
    setDibuka({ l, berkas, alamat: URL.createObjectURL(berkas) });
  });

  useLayoutEffect(() => {
    if (dibuka === null) return;
    if (!dialog.current.open) dialog.current.showModal();
    wadah.current.scrollTo(0, 0);
  }, [dibuka]);

  useEffect(() => () => {
    if (dibuka?.alamat) URL.revokeObjectURL(dibuka.alamat);
  }, [dibuka]);

  return (
    <dialog ref={dialog} id="dialogLampiran" className="lembar lihat-lampiran" aria-labelledby="judulLampiran">
      <div className="list-header">
        <h2 id="judulLampiran">{dibuka?.l.nama ?? "Lampiran"}</h2>
        <button type="button" id="btnTutupLampiran" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Tutup</button>
      </div>
      <Isi key={dibuka?.l.nama} wadah={wadah} dibuka={dibuka} />
    </dialog>
  );
}

function Isi({ wadah, dibuka }) {
  const [besar, setBesar] = useState(false);
  useLayoutEffect(() => setBesar(false), [dibuka]);

  // Ketuk fotonya untuk memperbesar bagian itu, ketuk lagi untuk mengembalikannya
  function perbesar(e) {
    const foto = e.currentTarget;
    const lama = foto.getBoundingClientRect();
    flushSync(() => setBesar(!besar));   // ukuran barunya langsung dipakai di bawah
    const baru = foto.getBoundingClientRect();
    wadah.current.scrollTo((e.clientX - lama.left) / lama.width * baru.width - wadah.current.clientWidth / 2,
      (e.clientY - lama.top) / lama.height * baru.height - wadah.current.clientHeight / 2);
  }

  const { l, berkas, alamat } = dibuka ?? {};
  let isi = null;
  if (l?.pratinjau) isi = <img src={l.pratinjau} alt={l.nama} onClick={perbesar} />;
  else if (l?.teks) isi = <p className="teks-lampiran">{l.teks}</p>;
  else if (berkas) isi = <Pdf nama={l.nama} berkas={berkas} alamat={alamat} />;
  else if (l) isi = <p className="riwayat-kosong">Isinya tidak ada di perangkat ini. Lampiran hanya tersimpan di perangkat yang mengirimnya.</p>;
  return <div ref={wadah} id="isiLampiran" className={besar ? "besar" : undefined} tabIndex={0}>{isi}</div>;
}

// Browser HP hanya menampilkan halaman pertama PDF di dalam halaman lain, jadi di sana dibuka terpisah
function Pdf({ nama, berkas, alamat }) {
  if (navigator.pdfViewerEnabled && matchMedia("(hover: hover)").matches) return <iframe src={alamat} title={nama} />;

  // Aplikasi di layar utama tidak punya tab baru, jadi lewat menu berbagi: bisa dilihat atau disimpan
  function bagikan(e) {
    const kiriman = { files: [new File([berkas], nama, { type: "application/pdf" })] };
    if (!matchMedia("(display-mode: standalone)").matches || !navigator.canShare?.(kiriman)) return;
    e.preventDefault();
    navigator.share(kiriman).catch(() => {});   // ditutup tanpa memilih
  }
  return <a className="btn btn-primary btn-block" href={alamat} target="_blank" onClick={bagikan}>Buka PDF</a>;
}
