// Tombol dan jendela chat asisten, logikanya di public/js/obrolan.js
export default function ObrolanAsisten() {
  return (
    <>
      <button type="button" id="btnObrolan" className="btn btn-ghost tombol-logo tombol-asisten" aria-label="Asisten" title="Asisten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5 5-.8 6.7-2.5 7.5-7.5zM18.5 3v5M16 5.5h5" /></svg></button>
      <dialog id="dialogObrolan" className="lembar obrolan" aria-labelledby="judulObrolan">
        <div className="list-header">
          <h2 id="judulObrolan">Asisten</h2>
          <button type="button" id="btnSuaraObrolan" className="btn-suara tersembunyi" aria-label="Bacakan jawaban asisten" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path className="nyala" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /><path className="mati" d="M16 9.5l5 5M21 9.5l-5 5" /></svg></button>{" "}
          <button type="button" id="btnHapusObrolan" className="btn-kecil btn-hapus tersembunyi">Hapus riwayat</button>{" "}
          <button type="button" id="btnTutupObrolan" className="btn-kecil btn-edit">Tutup</button>
        </div>
        <div id="isiObrolan" className="isi-obrolan" role="log" aria-label="Percakapan" tabIndex={0} />
        <form id="formObrolan">
          <p id="statusObrolan" className="asisten-status" role="status" />
          <div id="lampiranObrolan" className="lampiran-siap" />
          <div className="kotak-tulis">
            <button type="button" id="btnLampirkan" className="btn-bulat" aria-label="Lampirkan foto atau dokumen" title="Lampirkan foto atau dokumen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5l-8 8a5 5 0 0 1-7.1-7.1l8.3-8.3a3.4 3.4 0 0 1 4.8 4.8l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5" /></svg></button>{" "}
            <input type="file" id="berkasObrolan" multiple hidden />{" "}
            <textarea id="ucapanObrolan" rows={1} maxLength={1000} enterKeyHint="send" placeholder="Tulis pesan" aria-label="Pesan untuk asisten" />{" "}
            <button type="button" id="btnBicaraObrolan" className="btn-bulat tersembunyi" aria-label="Bicara" title="Bicara" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3" /></svg></button>{" "}
            <button type="submit" id="btnKirim" className="btn-bulat btn-kirim" aria-label="Kirim" title="Kirim"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
          </div>
        </form>
      </dialog>
      <dialog id="dialogLampiran" className="lembar lihat-lampiran" aria-labelledby="judulLampiran">
        <div className="list-header">
          <h2 id="judulLampiran">Lampiran</h2>
          <button type="button" id="btnTutupLampiran" className="btn-kecil btn-edit">Tutup</button>
        </div>
        <div id="isiLampiran" tabIndex={0} />
      </dialog>
    </>
  );
}
