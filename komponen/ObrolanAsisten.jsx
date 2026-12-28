// Tombol dan jendela chat asisten. Data dan aturannya di public/js/obrolan.js.
import { useEffect, useRef, useState } from "react";
import DialogLampiran from "./DialogLampiran";
import { gerakRiwayat } from "./gerakObrolan";
import IsiObrolan, { Lampiran } from "./IsiObrolan";
import RiwayatObrolan from "./RiwayatObrolan";
import { useDiminta, useObrolan } from "./useData";

const TERIMA = "image/*,.pdf,.docx,.pptx,.txt,.md,.csv";
const KOSONG = { butir: [], percakapan: [], idAktif: null };

export default function ObrolanAsisten() {
  const modul = useObrolan();
  const dialog = useRef(null);
  const [riwayatTerbuka, setRiwayatTerbuka] = useState(false);
  const { butir, percakapan, idAktif } = modul?.isiLayar() ?? KOSONG;

  useEffect(() => { modul?.siapkanKotak(); }, [modul]);

  useDiminta(modul, "obrolan", () => {
    const isi = document.getElementById("isiObrolan");
    dialog.current.showModal();
    aturTinggi(dialog.current);
    keBawah();
    gerakRiwayat(isi);
    if (matchMedia("(hover: hover)").matches) document.getElementById("ucapanObrolan").focus();   // di HP, keyboard jangan langsung muncul
  });

  function tutupRiwayat() {
    setRiwayatTerbuka(false);
    document.getElementById("btnRiwayat").focus({ preventScroll: true });
  }
  function mulaiBaru() {
    if (modul?.percakapanBaru() && matchMedia("(hover: hover)").matches) document.getElementById("ucapanObrolan").focus();
  }
  // Escape atau tombol kembali di Android menutup riwayatnya dulu, baru chatnya
  function saatEscape(e) {
    if (!riwayatTerbuka || (e.type === "keydown" ? e.key !== "Escape" : e.target !== dialog.current)) return;
    e.preventDefault();
    tutupRiwayat();
  }
  function saatDitutup() {
    setRiwayatTerbuka(false);
    modul?.diam();
  }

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
      <dialog ref={dialog} id="dialogObrolan" className="lembar obrolan" aria-labelledby="judulObrolan" onKeyDown={saatEscape} onCancel={saatEscape} onClose={saatDitutup}>
        <div className="list-header">
          <button type="button" id="btnRiwayat" className="btn-suara" aria-label="Riwayat percakapan" title="Riwayat percakapan" aria-expanded={riwayatTerbuka} onClick={() => setRiwayatTerbuka(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5M12 8v4.3l3 1.8" /></svg></button>{" "}
          <h2 id="judulObrolan">Asisten</h2>
          <button type="button" id="btnSuaraObrolan" className="btn-suara tersembunyi" aria-label="Bacakan jawaban asisten" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path className="nyala" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /><path className="mati" d="M16 9.5l5 5M21 9.5l-5 5" /></svg></button>{" "}
          <button type="button" id="btnObrolanBaru" className="btn-suara" aria-label="Percakapan baru" title="Percakapan baru" onClick={mulaiBaru}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5H6.5A2.5 2.5 0 0 0 4 7.5v10A2.5 2.5 0 0 0 6.5 20h10a2.5 2.5 0 0 0 2.5-2.5V13M18.4 3.6a1.8 1.8 0 0 1 2.5 2.5L12.5 14.5 9 15.5l1-3.5z" /></svg></button>{" "}
          <button type="button" id="btnTutupObrolan" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Tutup</button>
        </div>
        <IsiObrolan butir={butir} modul={modul} ditutup={modul?.sedangDisensor()} />
        <FormObrolan modul={modul} />
        <RiwayatObrolan modul={modul} percakapan={percakapan} idAktif={idAktif} terbuka={riwayatTerbuka} tutup={tutupRiwayat} />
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
