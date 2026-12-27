// Percakapan di chat asisten: gelembung, kartu hasil, lampiran, dan pilihan jawaban.
// Butirnya dari isiLayar() di public/js/obrolan.js, satu butir menjadi satu elemen.
import { Component, createRef, Fragment, memo, useLayoutEffect, useRef, useState } from "react";
import { pecahTautan } from "../public/js/bantu.js";
import { catatLetak, gerakBalasan, gerakBatal, gerakKartu, gerakMenunggu, gerakPotongan, gerakTerkirim, geserHalus, potongKata, tenang } from "./gerakObrolan";

const DEKAT_BAWAH = 60;   // px, dianggap masih mengikuti percakapan

// Class, karena hanya getSnapshotBeforeUpdate yang bisa membaca letak lama tepat sebelum isinya berubah
export default class IsiObrolan extends Component {
  isi = createRef();

  getSnapshotBeforeUpdate() {
    const isi = this.isi.current;
    const cara = this.props.modul?.ambilCara() ?? {};
    return { ...cara, lama: cara.halus ? catatLetak(isi) : null, diBawah: isi.scrollHeight - isi.scrollTop - isi.clientHeight < DEKAT_BAWAH };
  }

  componentDidUpdate(_, __, { gulir, nomor, lama, diBawah }) {
    const isi = this.isi.current;
    const tujuan = isi.children[this.props.butir.findIndex((b) => b.nomor === nomor)];
    const kepanjangan = tujuan?.offsetHeight > isi.clientHeight;
    if (gulir === "bawah" || gulir === "baca" || (gulir === "ikuti" && diBawah && !kepanjangan)) isi.scrollTop = isi.scrollHeight;
    if (gulir === "baca" && kepanjangan) isi.scrollTop += tujuan.getBoundingClientRect().top - isi.getBoundingClientRect().top;
    if (lama) geserHalus(isi, lama);
  }

  render() {
    const { butir, modul, ditutup } = this.props;
    return (
      <div ref={this.isi} id="isiObrolan" className="isi-obrolan" role="log" aria-label="Percakapan" tabIndex={0}>
        {butir.map((b) => <Butir key={b.nomor} b={b} modul={modul} ditutup={ditutup} />)}
      </div>
    );
  }
}

// ditutup = nominal uang sedang disembunyikan. Tidak dibaca di sini, tetapi butirnya harus digambar ulang saat berubah.
const Butir = memo(function Butir({ b, modul }) {
  const Jenis = JENIS[b.jenis];
  return <Jenis b={b} modul={modul} />;
});

const JENIS = {
  gelembung: Gelembung,
  kartu: Kartu,
  lampiran: ({ b, modul }) => <div className="lampiran-terkirim">{b.daftar.map((l, i) => <Lampiran key={i} l={l} modul={modul} />)}</div>,
  tanggal: ({ b }) => <p className="tanggal-obrolan">{b.teks}</p>,
  cepat: PilihanCepat,
  menunggu: Menunggu,
  izin: Izin
};

// ---------------- Gelembung ----------------
const GERAK = { terkirim: (el) => gerakTerkirim(el, document.getElementById("btnKirim")), balasan: gerakBalasan };

function Gelembung({ b, modul }) {
  const elemen = useRef(null);
  const [perKata] = useState(() => b.gerak === "balasan" && !tenang());
  useLayoutEffect(() => { GERAK[b.gerak]?.(elemen.current); }, [b.gerak]);
  useLayoutEffect(() => { if (b.keluar) gerakBatal(elemen.current); }, [b.keluar]);

  let tulisan = <Tulisan teks={b.teks} modul={modul} perKata={perKata} />;
  if (b.potongan) {
    // Selagi ditulis, nominalnya bisa terpotong di tengah. Jadi saat disembunyikan ditulis utuh.
    tulisan = modul.sedangDisensor() ? modul.tutupiNominal(b.teks) : b.potongan.map((teks, i) => <Potongan key={i} teks={teks} />);
  }
  return (
    <p ref={elemen} className={"gelembung " + b.dari}>
      {tulisan}
      {b.teks !== "" && !b.ditulis && <Salin teks={b.teks} modul={modul} />}
    </p>
  );
}

function Potongan({ teks }) {
  const elemen = useRef(null);
  useLayoutEffect(() => gerakPotongan(elemen.current), []);
  return <span ref={elemen}>{teks}</span>;
}

// Tautan dibuka di jendela lain, jadi TugasKu dan chatnya tidak hilang
function Tulisan({ teks, modul, perKata = false }) {
  const bagian = pecahTautan(teks).map((b) => (typeof b === "string" ? modul.tutupiNominal(b) : b));
  return (perKata ? potongKata(bagian) : bagian).map((b, i) => {
    if (typeof b === "string") return perKata ? <span key={i}>{b}</span> : b;
    return <a key={i} href={b.url} target="_blank" rel="noopener noreferrer">{b.teks}</a>;
  });
}

// Tiga titik yang bernapas, tetap terbaca "Sebentar" oleh pembaca layar
function Menunggu() {
  const elemen = useRef(null);
  useLayoutEffect(() => gerakMenunggu(elemen.current), []);
  return <p ref={elemen} className="gelembung asisten menunggu"><span className="khusus-pembaca">Sebentar…</span><i /><i /><i /></p>;
}

const TERSALIN = "Teks disalin";

function Salin({ teks, modul }) {
  const [tersalin, setTersalin] = useState(false);
  async function salin() {
    try {
      await navigator.clipboard.writeText(modul.teksSalinan(teks));
      setTersalin(true);
      modul.kabari(TERSALIN);
      setTimeout(() => {
        setTersalin(false);
        modul.hapusKabar(TERSALIN);
      }, 1600);
    } catch (err) {
      console.warn("Salin:", err);
      modul.kabari("Belum bisa disalin. Coba lagi");
    }
  }
  return (
    <button type="button" className="btn-salin" title="Salin teks" aria-label="Salin teks" onClick={salin}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {tersalin ? <path d="M5 12.5l4.5 4.5L19 7.5" />
          : <><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5.5 15A1.5 1.5 0 0 1 4 13.5v-8A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5" /></>}
      </svg>
    </button>
  );
}

// ---------------- Kartu ----------------
// Tombolnya hanya ada selama halamannya belum dimuat ulang
function Kartu({ b, modul }) {
  const elemen = useRef(null);
  useLayoutEffect(() => { if (b.versi > 0) gerakKartu(elemen.current, b.versi === 1); }, [b.versi]);
  if (b.versi === 0) return <div className="kartu-obrolan" data-kunci={b.kunci} />;   // hasilnya belum ada

  const dibatalkan = b.keadaan === modul.DIBATALKAN;
  const kelas = ["kartu-obrolan", b.gagal && "gagal", dibatalkan && "dibatalkan"];
  return (
    <div ref={elemen} className={kelas.filter(Boolean).join(" ")} data-kunci={b.kunci}>
      <Fragment key={b.versi}>
        <strong><Tulisan teks={b.judul} modul={modul} /></strong>
        {b.rincian && <p><Tulisan teks={b.rincian} modul={modul} /></p>}
        {b.daftar.length > 0 && (
          <ul>
            {b.daftar.map((baris, i) => (
              <li key={i}><span><Tulisan teks={baris.teks} modul={modul} /></span>{baris.rincian && <small><Tulisan teks={baris.rincian} modul={modul} /></small>}</li>
            ))}
          </ul>
        )}
        {dibatalkan && <p>Dibatalkan</p>}
        {b.keadaan === modul.MEMILIH && !b.pilihan && <p>Belum dipilih</p>}
        {b.pilihan && (
          <div className="kartu-pilihan">
            {b.pilihan.map((p, i) => <button key={i} type="button" className="btn-kecil btn-edit" disabled={b.mati} onClick={() => modul.pilihDiKartu(b, p)}>{p.teks}</button>)}
          </div>
        )}
        {b.batalkan && <button type="button" className="btn-kecil btn-edit" disabled={b.mati} onClick={() => modul.batalkanKartu(b)}>Batalkan</button>}
      </Fragment>
    </div>
  );
}

function Izin({ modul }) {
  return (
    <div className="kartu-obrolan kartu-izin">
      <strong>Boleh asisten melihat datamu?</strong>
      <p>Supaya bisa memberi saran, ringkasan tugas dan uangmu ikut dikirim ke layanan AI setiap kamu mengirim pesan. Bisa diubah kapan saja, cukup bilang &quot;jangan lihat dataku&quot;.</p>
      <div className="kartu-pilihan">
        <button type="button" className="btn-kecil btn-edit" onClick={() => modul.jawabIzin(true)}>Boleh</button>
        <button type="button" className="btn-kecil btn-edit" onClick={() => modul.jawabIzin(false)}>Jangan</button>
      </div>
    </div>
  );
}

// Jawaban siap pakai saat asisten bertanya
function PilihanCepat({ b, modul }) {
  const elemen = useRef(null);
  useLayoutEffect(() => gerakKartu(elemen.current, true), []);
  return (
    <div ref={elemen} className="kartu-pilihan pilihan-cepat">
      {b.pilihan.map((teks, i) => <button key={i} type="button" className="btn-kecil btn-edit" onClick={() => modul.kirimCepat(teks)}><Tulisan teks={teks} modul={modul} /></button>)}
    </div>
  );
}

// ---------------- Lampiran ----------------
// Foto kecil, atau nama dokumennya. Diketuk untuk membukanya.
export function Lampiran({ l, modul, children }) {
  return (
    <span className="lampiran">
      <button type="button" className="buka-lampiran" aria-label={"Buka " + l.nama} onClick={() => modul.bukaFormulir("lampiran", l)}>
        {l.pratinjau ? <img src={l.pratinjau} alt={l.nama} /> : l.nama}
      </button>
      {children}
    </span>
  );
}
