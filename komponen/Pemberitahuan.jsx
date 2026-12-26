// Jendela konfirmasi dan pesan singkat di bawah layar
export default function Pemberitahuan() {
  return (
    <>
      <div id="modal" className="modal-latar tersembunyi">
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modalJudul" aria-describedby="modalPesan">
          <h2 id="modalJudul">Hapus tugas?</h2>
          <p id="modalPesan" className="modal-pesan" />
          <div className="modal-aksi">
            <button type="button" id="modalBatal" className="btn btn-ghost">Batal</button>{" "}
            <button type="button" id="modalKonfirmasi" className="btn btn-bahaya">Konfirmasi</button>
          </div>
        </div>
      </div>
      <div id="toast" className="toast" />
    </>
  );
}
