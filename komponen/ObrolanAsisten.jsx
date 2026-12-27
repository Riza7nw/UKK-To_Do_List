// Tombol dan jendela chat asisten. Data dan aturannya di public/js/obrolan.js.
import { useEffect, useRef, useState } from "react";
import DialogLampiran from "./DialogLampiran";
import { gerakRiwayat } from "./gerakObrolan";
import IsiObrolan, { Lampiran } from "./IsiObrolan";
import { useDiminta, useObrolan } from "./useData";

const TERIMA = "image/*,.pdf,.docx,.pptx,.txt,.md,.csv";
const KOSONG = { butir: [], bisaDihapus: false };

export default function ObrolanAsisten() {
  const modul = useObrolan();
  const dialog = useRef(null);
  const { butir, bisaDihapus } = modul?.isiLayar() ?? KOSONG;

  useEffect(() => { modul?.siapkanKotak(); }, [modul]);

  useDiminta(modul, "obrolan", () => {
    const isi = document.getElementById("isiObrolan");
    dialog.current.showModal();
    aturTinggi(dialog.current);
    keBawah();
    gerakRiwayat(isi);
    if (matchMedia("(hover: hover)").matches) document.getElementById("ucapanObrolan").focus();   // di HP, keyboard jangan langsung muncul
  });

  // Keyboard iPhone menutupi bagian bawah halaman tanpa mengecilkannya, jadi tingginya diikuti sendiri
  useEffect(() => {
    const layar = window.visualViewport;
    if (!layar) return;
    const digulir = () => aturTinggi(dialog.current);
    const berubah = () => {
      digulir();
      keBawah();
    };
    layar.addEventListener("resize", berubah);
    layar.addEventListener("scroll", digulir);
    return () => {
      layar.removeEventListener("resize", berubah);
      layar.removeEventListener("scroll", digulir);
    };
  }, []);

  return (
    <>
      <button type="button" id="btnObrolan" className="btn btn-ghost tombol-logo tombol-asisten" aria-label="Asisten" title="Asisten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5 5-.8 6.7-2.5 7.5-7.5zM18.5 3v5M16 5.5h5" /></svg></button>
      <dialog ref={dialog} id="dialogObrolan" className="lembar obrolan" aria-labelledby="judulObrolan" onClose={() => modul?.diam()}>
        <div className="list-header">
          <h2 id="judulObrolan">Asisten</h2>
          <button type="button" id="btnSuaraObrolan" className="btn-suara tersembunyi" aria-label="Bacakan jawaban asisten" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path className="nyala" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /><path className="mati" d="M16 9.5l5 5M21 9.5l-5 5" /></svg></button>{" "}
          <TombolHapus tampil={bisaDihapus} hapus={() => modul.hapusRiwayat()} />{" "}
          <button type="button" id="btnTutupObrolan" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Tutup</button>
        </div>
        <IsiObrolan butir={butir} modul={modul} ditutup={modul?.sedangDisensor()} />
        <FormObrolan modul={modul} />
      </dialog>
      <DialogLampiran modul={modul} />
    </>
  );
}

function keBawah() {
  const isi = document.getElementById("isiObrolan");
  isi.scrollTop = isi.scrollHeight;
}

function aturTinggi(dialog) {
  if (!dialog.open || !window.visualViewport) return;
  dialog.style.setProperty("--layar-tinggi", visualViewport.height + "px");
  dialog.style.setProperty("--layar-atas", visualViewport.offsetTop + "px");
}

// Ketuk dua kali supaya tidak terhapus tanpa sengaja
function TombolHapus({ tampil, hapus }) {
  const [yakin, setYakin] = useState(false);
  useEffect(() => {
    if (!yakin) return;
    const batal = setTimeout(() => setYakin(false), 4000);
    return () => clearTimeout(batal);
  }, [yakin]);

  function ketuk() {
    if (yakin) hapus();
    setYakin(!yakin);
  }
  return <button type="button" id="btnHapusObrolan" className={tampil ? "btn-kecil btn-hapus" : "btn-kecil btn-hapus tersembunyi"} onClick={ketuk}>{yakin ? "Yakin hapus?" : "Hapus riwayat"}</button>;
}

// Isi kotak tulis, status, serta tombol bicara dan kirim diatur langsung oleh public/js/asisten.js dan obrolan.js,
// jadi atributnya di sini tidak boleh berubah-ubah.
function FormObrolan({ modul }) {
  const berkas = useRef(null);
  const siap = modul?.lampiran.ambil() ?? [];

  function kirim(e) {
    e.preventDefault();
    modul?.kirim();
  }
  function tekan(e) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.form.requestSubmit();
  }
  function pilihBerkas(e) {
    const dipilih = [...e.currentTarget.files];
    e.currentTarget.value = "";   // berkas yang sama bisa dipilih lagi
    if (dipilih.length > 0) modul.lampiran.tambah(dipilih);
  }
  function tempel(e) {
    const ditempel = [...(e.clipboardData?.files || [])];
    if (ditempel.length === 0) return;
    e.preventDefault();
    modul.lampiran.tambah(ditempel);
  }

  return (
    <form id="formObrolan" onSubmit={kirim}>
      <p id="statusObrolan" className="asisten-status" role="status" />
      <div id="lampiranObrolan" className="lampiran-siap">
        {siap.map((l, i) => (
          <Lampiran key={i} l={l} modul={modul}>
            <button type="button" className="buang-lampiran" aria-label={"Buang " + l.nama} onClick={() => modul.lampiran.buang(l)}>×</button>
          </Lampiran>
        ))}
      </div>
      <div className={siap.length > 0 ? "kotak-tulis ada-lampiran" : "kotak-tulis"} onPaste={tempel}>
        <button type="button" id="btnLampirkan" className="btn-bulat" aria-label="Lampirkan foto atau dokumen" title="Lampirkan foto atau dokumen" onClick={() => berkas.current.click()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5l-8 8a5 5 0 0 1-7.1-7.1l8.3-8.3a3.4 3.4 0 0 1 4.8 4.8l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5" /></svg></button>{" "}
        <input ref={berkas} type="file" id="berkasObrolan" accept={TERIMA} multiple hidden onChange={pilihBerkas} />{" "}
        <textarea id="ucapanObrolan" rows={1} maxLength={1000} enterKeyHint="send" placeholder="Tulis pesan" aria-label="Pesan untuk asisten" onKeyDown={tekan} />{" "}
        <button type="button" id="btnBicaraObrolan" className="btn-bulat tersembunyi" aria-label="Bicara" title="Bicara" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3" /></svg></button>{" "}
        <button type="submit" id="btnKirim" className="btn-bulat btn-kirim" aria-label="Kirim" title="Kirim"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
      </div>
    </form>
  );
}
