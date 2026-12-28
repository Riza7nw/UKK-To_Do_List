// Kartu Tujuan tabungan di panel Keuangan dan formnya. Data dan aturannya di public/js/tujuan.js.
import { useRef, useState } from "react";
import { formatTanggal } from "../public/js/bantu.js";
import { bacaRupiah } from "../public/js/uang.js";
import { bisaDibuka, saatKetikUang, tampilkanDialog, tulisAngka, useDiminta } from "./useData";

export default function KartuTujuan({ uang }) {
  const [terbuka, setTerbuka] = useState(null);   // tujuan yang tombol Edit dan Hapus-nya sedang tampil
  const berjalan = uang?.tujuanBerjalan() || [];
  const tercapai = uang?.tujuanTercapai() || [];
  const baris = (x) => <Tujuan key={x.id} x={x} uang={uang} terbuka={terbuka === x.id} ketuk={() => setTerbuka(terbuka === x.id ? null : x.id)} />;
  return (
    <section className="card" id="kartuTujuan">
      <div className="list-header">
        <h2>Tujuan tabungan</h2>
        <button type="button" id="btnTujuanBaru" className="btn-kecil btn-edit" onClick={() => uang?.bukaFormulir("tujuan")}>+ Tujuan</button>
      </div>
      <p id="infoTujuan" className={berjalan.length > 0 ? "grafik-info" : "riwayat-kosong"}>
        {berjalan.length > 0 ? keterangan(berjalan, uang)
          : tercapai.length > 0 ? "Semua tujuanmu sudah tercapai 🎉" : "Lagi menabung untuk sesuatu? Tulis di sini, nanti kelihatan kapan kira-kira tercapai."}
      </p>
      <div id="daftarTujuan">{berjalan.map(baris)}</div>
      {tercapai.length > 0 && (
        <details id="tujuanTercapai" className="pindahan">
          <summary>{"Sudah tercapai (" + tercapai.length + ")"}</summary>
          {tercapai.map(baris)}
        </details>
      )}
    </section>
  );
}

function keterangan(berjalan, uang) {
  const pilihan = berjalan.filter((x) => x.sumber).length;
  if (pilihan === berjalan.length) return "Dihitung dari kantong dan aset yang kamu pilih.";
  return "Dihitung dari semua kantong dan aset, " + uang.rupiahLayar(uang.kekayaan().total) + (pilihan > 0 ? ", kecuali yang punya pilihan sendiri." : ".");
}

function Tujuan({ x, uang, terbuka, ketuk }) {
  const k = uang.kemajuan(x);
  const selesai = Boolean(x.tercapai);
  const sumber = selesai ? "" : uang.kalimatSumber(x);
  const tenggat = selesai ? "" : uang.kalimatTenggat(x, k);
  return (
    <div className="transaksi aset tujuan">
      <Cincin persen={selesai ? 100 : k.persen} />
      <div {...bisaDibuka("tujuan-" + x.id, ketuk)} aria-expanded={terbuka}>
        <strong>{x.nama}</strong>
        <small>{selesai ? uang.rupiahLayar(x.jumlah) + ", tercapai " + formatTanggal(x.tercapai) : "Sisa " + uang.rupiahLayar(k.sisa) + " dari " + uang.rupiahLayar(x.jumlah)}</small>
        {!selesai && <small className="tempo">{uang.kalimatPerkiraan(k)}</small>}
        {sumber !== "" && <small className="tempo">{sumber}</small>}
        {tenggat !== "" && <small className={k.telat ? "tempo lewat" : "tempo"}>{tenggat}</small>}
      </div>
      {terbuka && (
        <div className="aset-rincian">
          <div className="aksi">
            <button type="button" className="btn-kecil btn-edit" aria-label={"Edit tujuan " + x.nama} onClick={() => uang.bukaFormulir("tujuan", x)}>Edit</button>
            <button type="button" className="btn-kecil btn-hapus" aria-label={"Hapus tujuan " + x.nama} onClick={() => uang.hapusTujuan(x)}>Hapus</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Cincin({ persen }) {
  return (
    <svg className="cincin" viewBox="0 0 48 48" role="img" aria-label={persen + "% terkumpul"}>
      <circle cx="24" cy="24" r="20.5" />
      <circle className="cincin-isi" cx="24" cy="24" r="20.5" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - persen} opacity={persen === 0 ? 0 : 1} />
      <text x="24" y="28">{persen === 100 ? "✓" : persen + "%"}</text>
    </svg>
  );
}

export function DialogTujuan({ uang }) {
  const dialog = useRef(null);
  const [{ nomor, x }, setDibuka] = useState({ nomor: 0, x: null });   // form dibuat baru setiap dibuka, supaya isian lama tidak terbawa

  const [sumber, setSumber] = useState([]);   // kosong = semua uang
  const pilihan = uang?.daftarSumber(sumber) || [];
  const ketuk = (id) => setSumber(sumber.includes(id) ? sumber.filter((s) => s !== id) : [...sumber, id]);

  useDiminta(uang, "tujuan", (isi) => {
    const lama = isi?.sumber || [];
    setSumber(uang.daftarSumber(lama).map((s) => s.id).filter((id) => lama.includes(id)));   // kantong yang sudah dihapus tidak ikut
    setDibuka({ nomor: nomor + 1, x: isi });
    tampilkanDialog(dialog.current);
  });

  const tutup = () => dialog.current.close();
  async function simpan(e) {
    e.preventDefault();
    const { namaTujuan, jumlahTujuan, tenggatTujuan, tombol } = e.currentTarget.elements;
    tombol.disabled = true;
    await uang.simpanTujuan({ nama: namaTujuan.value.trim(), jumlah: bacaRupiah(jumlahTujuan.value), tenggat: tenggatTujuan.value || null, sumber: sumber.length > 0 ? sumber : null }, x, tutup);
    tombol.disabled = false;
  }

  return (
    <dialog ref={dialog} id="dialogTujuan" className="lembar" aria-labelledby="judulTujuan">
      <div className="list-header">
        <h2 id="judulTujuan">{x === null ? "Tujuan Baru" : "Edit Tujuan"}</h2>
        <button type="button" className="btn-kecil btn-edit" onClick={tutup}>Batal</button>
      </div>
      <form id="formTujuan" key={nomor} onSubmit={simpan}>
        <label htmlFor="namaTujuan">Menabung untuk apa</label>{" "}
        <input type="text" id="namaTujuan" maxLength={40} placeholder="Contoh: Laptop" autoComplete="off" required defaultValue={x?.nama} />{" "}
        <label htmlFor="jumlahTujuan">Jumlah yang dibutuhkan (Rp)</label>{" "}
        <input type="text" id="jumlahTujuan" className="kolom-jumlah" inputMode="numeric" placeholder="0" autoComplete="off" required defaultValue={tulisAngka(x?.jumlah)} onInput={saatKetikUang} />{" "}
        <label htmlFor="tenggatTujuan">Ingin tercapai sebelum (opsional)</label>{" "}
        <input type="date" id="tenggatTujuan" defaultValue={x?.tenggat || ""} />{" "}
        {pilihan.length > 0 && (
          <fieldset id="sumberTujuan" className="pilihan-sumber">
            <legend>Uangnya dari</legend>
            <button type="button" aria-pressed={sumber.length === 0} onClick={() => setSumber([])}>Semua uang</button>
            {pilihan.map((s) => (
              <button key={s.id} type="button" aria-pressed={sumber.includes(s.id)} onClick={() => ketuk(s.id)}>{s.ikon + " " + s.nama}</button>
            ))}
          </fieldset>
        )}
        <button type="submit" name="tombol" className="btn btn-primary btn-block">Simpan</button>
      </form>
    </dialog>
  );
}
