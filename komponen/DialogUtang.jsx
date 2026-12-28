// Form utang piutang dan form pembayarannya. Dibuka lewat bukaFormulir(), disimpan oleh public/js/utang.js.
import { useRef, useState } from "react";
import { bacaRupiah, sisaUtang } from "../public/js/uang.js";
import PilihanKantong from "./PilihanKantong";
import { saatKetikUang, tampilkanDialog, tulisAngka, useDiminta } from "./useData";

export default function DialogUtang({ uang }) {
  return (
    <>
      <Lembar uang={uang} nama="utang" id="dialogUtang" judul={(u) => (u === null ? "Catat Utang" : "Edit Utang")} Form={FormUtang} />
      <Lembar uang={uang} nama="bayarUtang" id="dialogBayar" judul={(u) => (u?.jenis === "utang" ? "Bayar ke " + u.orang : "Dibayar " + (u?.orang || ""))} Form={FormBayar} />
    </>
  );
}

function Lembar({ uang, nama, id, judul, Form }) {
  const dialog = useRef(null);
  const [{ nomor, u }, setDibuka] = useState({ nomor: 0, u: null });   // form dibuat baru setiap dibuka, supaya isian lama tidak terbawa

  useDiminta(uang, nama, (isi) => {
    setDibuka({ nomor: nomor + 1, u: isi });
    tampilkanDialog(dialog.current);
  });

  const tutup = () => dialog.current.close();
  return (
    <dialog ref={dialog} id={id} className="lembar" aria-labelledby={id + "Judul"}>
      <div className="list-header">
        <h2 id={id + "Judul"}>{judul(u)}</h2>
        <button type="button" className="btn-kecil btn-edit" onClick={tutup}>Batal</button>
      </div>
      <Form key={nomor} uang={uang} u={u} tutup={tutup} />
    </dialog>
  );
}

function FormUtang({ uang, u, tutup }) {
  const [jenis, setJenis] = useState(u?.jenis || "piutang");
  const [sibuk, setSibuk] = useState(false);

  async function simpan(e) {
    e.preventDefault();
    const kolom = e.currentTarget.elements;
    const isi = {
      orang: kolom.orangUtang.value.trim(),
      jumlah: bacaRupiah(kolom.jumlahUtang.value),
      jatuhTempo: kolom.tempoUtang.value || null,
      catatan: kolom.catatanUtang.value.trim()
    };
    if (u === null) isi.jenis = jenis;
    else isi.terbayar = bacaRupiah(kolom.terbayarUtang.value);
    setSibuk(true);
    await uang.simpanUtang(isi, u === null ? kolom.kantongUtang.value : "", u, tutup);
    setSibuk(false);
  }

  return (
    <form id="formUtang" onSubmit={simpan}>
      {u === null && (
        <fieldset className="pilihan-jenis pilihan-dua">
          <legend className="khusus-pembaca">Siapa yang meminjam</legend>
          {[["piutang", "Uangku dipinjam"], ["utang", "Aku pinjam"]].map(([nilai, nama]) => (
            <label key={nilai}><input type="radio" name="jenisUtang" value={nilai} checked={jenis === nilai} onChange={() => setJenis(nilai)} /><span>{nama}</span></label>
          ))}
        </fieldset>
      )}
      <label htmlFor="orangUtang">{jenis === "piutang" ? "Dipinjam siapa" : "Pinjam dari siapa"}</label>{" "}
      <input type="text" id="orangUtang" maxLength={40} placeholder="Contoh: Budi" autoComplete="off" required defaultValue={u?.orang} />{" "}
      <label htmlFor="jumlahUtang">Jumlah (Rp)</label>{" "}
      <input type="text" id="jumlahUtang" inputMode="numeric" placeholder="0" autoComplete="off" required defaultValue={tulisAngka(u?.jumlah)} onInput={saatKetikUang} />{" "}
      {u === null ? (
        <>
          <label htmlFor="kantongUtang">{jenis === "piutang" ? "Uangnya dari" : "Uangnya masuk ke"}</label>{" "}
          <select id="kantongUtang"><PilihanKantong modul={uang} kosong="Tidak dicatat di kantong" /></select>
        </>
      ) : (
        <>
          <label htmlFor="terbayarUtang">Sudah dibayar (Rp)</label>{" "}
          <input type="text" id="terbayarUtang" inputMode="numeric" placeholder="0" autoComplete="off" defaultValue={tulisAngka(u.terbayar)} onInput={saatKetikUang} />
        </>
      )}{" "}
      <label htmlFor="tempoUtang">Jatuh tempo (boleh kosong)</label>{" "}
      <input type="date" id="tempoUtang" defaultValue={u?.jatuhTempo || ""} />{" "}
      <label htmlFor="catatanUtang">Catatan (boleh kosong)</label>{" "}
      <input type="text" id="catatanUtang" maxLength={100} placeholder="Contoh: Buat bayar buku" autoComplete="off" defaultValue={u?.catatan || ""} />{" "}
      <button type="submit" className="btn btn-primary btn-block" disabled={sibuk}>Simpan</button>
    </form>
  );
}

function FormBayar({ uang, u, tutup }) {
  const [sibuk, setSibuk] = useState(false);
  if (u === null) return null;

  async function simpan(e) {
    e.preventDefault();
    const { jumlahBayar, kantongBayar } = e.currentTarget.elements;
    setSibuk(true);
    await uang.bayarUtang(u, bacaRupiah(jumlahBayar.value), kantongBayar.value, tutup);
    setSibuk(false);
  }

  return (
    <form id="formBayar" onSubmit={simpan}>
      <label htmlFor="jumlahBayar">Jumlah (Rp)</label>{" "}
      <input type="text" id="jumlahBayar" inputMode="numeric" autoComplete="off" required defaultValue={tulisAngka(sisaUtang(u))} onInput={saatKetikUang} />
      <p className="asisten-info">Kurangi jumlahnya jika dicicil.</p>
      <label htmlFor="kantongBayar">{u.jenis === "piutang" ? "Uangnya masuk ke" : "Dibayar dari"}</label>{" "}
      <select id="kantongBayar"><PilihanKantong modul={uang} kosong="Tidak dicatat di kantong" /></select>{" "}
      <button type="submit" className="btn btn-primary btn-block" disabled={sibuk}>Simpan</button>
    </form>
  );
}
