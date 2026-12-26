// Kotak "Tulis atau ucapkan saja" di form tugas. Logikanya masih di public/js/asisten.js, jadi dipasang lewat Lama.jsx.
export default function AsistenTugas() {
  return (
    <form id="formAsisten" className="asisten">
      <label htmlFor="ucapan">✨ Tulis atau ucapkan saja</label>
      <div className="kotak-tulis">
        <textarea id="ucapan" rows={2} maxLength={300} placeholder="Besok les jam 4 sore" />{" "}
        <button type="button" id="btnBicara" className="btn-bulat tersembunyi" aria-label="Bicara" title="Bicara" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3" /></svg></button>{" "}
        <button type="submit" id="btnIsi" className="btn-bulat btn-kirim" aria-label="Isi form" title="Isi form"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
      </div>
      <p id="statusAsisten" className="asisten-status" role="status" />
    </form>
  );
}
