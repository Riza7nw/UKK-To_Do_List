// Kartu Utang piutang di panel Keuangan. Data dan aturannya di public/js/utang.js, formnya di DialogUtang.jsx.
import { useState } from "react";
import { formatTanggal } from "../public/js/bantu.js";
import { sisaUtang } from "../public/js/uang.js";
import { bisaDibuka } from "./useData";

export default function KartuUtang({ uang }) {
  const [terbuka, setTerbuka] = useState(null);   // utang yang rinciannya sedang tampil
  const semua = uang?.semuaUtang() || [];
  const belum = semua.filter((u) => sisaUtang(u) > 0);
  const lunas = semua.filter((u) => sisaUtang(u) === 0);
  const baris = (u) => <Utang key={u.id} u={u} uang={uang} terbuka={terbuka === u.id} ketuk={() => setTerbuka(terbuka === u.id ? null : u.id)} />;
  return (
    <section className="card" id="kartuUtang">
      <div className="list-header">
        <h2>Utang piutang</h2>
        <button type="button" id="btnUtangBaru" className="btn-kecil btn-edit" onClick={() => uang?.bukaFormulir("utang")}>+ Utang</button>
      </div>
      <p id="infoUtang" className={belum.length > 0 ? "grafik-info" : "riwayat-kosong"}>
        {belum.length > 0 ? uang.kalimatUtang() : lunas.length > 0 ? "Semua sudah lunas 🎉" : "Ada yang pinjam uangmu, atau kamu yang pinjam? Catat di sini supaya tidak lupa."}
      </p>
      <div id="daftarUtang">{belum.map(baris)}</div>
      {lunas.length > 0 && (
        <details id="utangLunas" className="pindahan">
          <summary>{"Sudah lunas (" + lunas.length + ")"}</summary>
          {lunas.map(baris)}
        </details>
      )}
    </section>
  );
}

function Utang({ u, uang, terbuka, ketuk }) {
  const sisa = sisaUtang(u);
  const piutang = u.jenis === "piutang";
  const tempo = sisa > 0 ? uang.tulisanTempo(u) : "";
  return (
    <div className="transaksi aset">
      <span className="kantong-ikon" aria-hidden="true">{piutang ? "↗" : "↙"}</span>
      <div {...bisaDibuka("utang-" + u.id, ketuk)} aria-expanded={terbuka}>
        <strong>{u.orang}</strong>
        <small>{uang.keteranganUtang(u)}</small>
        {tempo !== "" && <small className={uang.lewatTempo(u) ? "tempo lewat" : "tempo"}>{tempo}</small>}
      </div>
      <span className="transaksi-jumlah">{uang.rupiahLayar(sisa || u.jumlah)}</span>
      {terbuka && (
        <div className="aset-rincian">
          <p>{[u.catatan, "Dicatat " + formatTanggal(u.tanggal), u.terbayar > 0 && sisa > 0 && "Sudah dibayar " + uang.rupiahLayar(u.terbayar) + " dari " + uang.rupiahLayar(u.jumlah)].filter(Boolean).join(". ") + "."}</p>
          <div className="aksi">
            {sisa > 0 && <button type="button" className="btn-kecil btn-edit" aria-label={(piutang ? "Dibayar " : "Bayar ke ") + u.orang} onClick={() => uang.bukaFormulir("bayarUtang", u)}>{piutang ? "Dibayar" : "Bayar"}</button>}
            <button type="button" className="btn-kecil btn-edit" aria-label={"Edit utang " + u.orang} onClick={() => uang.bukaFormulir("utang", u)}>Edit</button>
            <button type="button" className="btn-kecil btn-hapus" aria-label={"Hapus utang " + u.orang} onClick={() => uang.tanyaHapusUtang(u)}>Hapus</button>
          </div>
        </div>
      )}
    </div>
  );
}
