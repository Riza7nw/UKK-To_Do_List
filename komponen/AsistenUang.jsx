// Kotak "Tulis atau ucapkan saja" di form Catat Uang. Logikanya masih di public/js/asisten.js, jadi dipasang lewat Lama.jsx.
export default function AsistenUang() {
  return (
    <form id="formAsistenUang" className="asisten">
      <label htmlFor="ucapanUang">✨ Tulis atau ucapkan saja</label>
      <div className="kotak-tulis">
        <textarea id="ucapanUang" rows={2} maxLength={300} placeholder="Beli bensin 50 ribu" />{" "}
        <button type="button" id="btnBicaraUang" className="btn-bulat tersembunyi" aria-label="Bicara" title="Bicara" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3" /></svg></button>{" "}
        <button type="submit" id="btnIsiUang" className="btn-bulat btn-kirim" aria-label="Isi form" title="Isi form"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
      </div>
      <p id="statusAsistenUang" className="asisten-status" role="status" />
    </form>
  );
}
