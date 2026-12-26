// Layar mode fokus, logikanya di public/js/fokus.js
export default function ModeFokus() {
  return (
    <dialog id="fokus" className="fokus" aria-labelledby="fokusJudul">
      <p id="fokusStatus" className="fokus-status" role="status" />
      <h2 id="fokusJudul" />
      <p id="fokusWaktu" className="fokus-waktu" role="timer" />
      <form id="formFokus" className="saat-siap">
        <fieldset className="pilihan-jenis">
          <legend className="khusus-pembaca">Pilihan cepat lama fokus</legend>
          <label><input type="radio" name="menit" value="5" /><span>5 mnt</span></label>{" "}
          <label><input type="radio" name="menit" value="15" /><span>15 mnt</span></label>{" "}
          <label><input type="radio" name="menit" value="25" defaultChecked /><span>25 mnt</span></label>{" "}
          <label><input type="radio" name="menit" value="45" /><span>45 mnt</span></label>
        </fieldset>
        <div className="fokus-lama" role="group" aria-label="Atur lama fokus sendiri">
          <label>Jam<input type="number" id="jamFokus" inputMode="numeric" min="0" step="1" defaultValue="0" /></label>{" "}
          <label>Menit<input type="number" id="menitFokus" inputMode="numeric" min="0" step="1" defaultValue="25" /></label>{" "}
          <label>Detik<input type="number" id="detikFokus" inputMode="numeric" min="0" step="1" defaultValue="0" /></label>
        </div>
        <button type="submit" className="btn btn-primary btn-block">Mulai Fokus</button>
        <p className="fokus-info">Jika lonceng 🔔 aktif, kamu dikabari saat waktunya habis walau layar dikunci. Bisa telat sekitar satu menit.</p>
      </form>
      <button type="button" id="fokusJeda" className="btn btn-primary btn-block saat-jalan" />{" "}
      <button type="button" id="fokusSelesai" className="btn btn-primary btn-block saat-habis">Tugasnya selesai</button>{" "}
      <button type="button" id="fokusLagi" className="btn btn-ghost btn-block saat-habis">Fokus lagi</button>{" "}
      <button type="button" id="fokusTutup" className="btn btn-ghost btn-block" />
    </dialog>
  );
}
