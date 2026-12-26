// Form tugas dan rincian langkahnya
export default function DialogTugas() {
  return (
    <>
      <dialog id="dialogTugas" className="lembar" aria-labelledby="judulForm">
        <div className="list-header">
          <h2 id="judulForm">Tambah Tugas</h2>
          <button type="button" id="btnBatal" className="btn-kecil btn-edit">Batal</button>
        </div>
        <form id="formAsisten" className="asisten">
          <label htmlFor="ucapan">✨ Tulis atau ucapkan saja</label>
          <div className="kotak-tulis">
            <textarea id="ucapan" rows={2} maxLength={300} placeholder="Besok les jam 4 sore" />{" "}
            <button type="button" id="btnBicara" className="btn-bulat tersembunyi" aria-label="Bicara" title="Bicara" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3" /></svg></button>{" "}
            <button type="submit" id="btnIsi" className="btn-bulat btn-kirim" aria-label="Isi form" title="Isi form"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
          </div>
          <p id="statusAsisten" className="asisten-status" role="status" />
        </form>
        <form id="formTugas">
          <label htmlFor="judul">Judul tugas *</label>{" "}
          <input type="text" id="judul" placeholder="Contoh: Kerjakan laporan PKL" maxLength={100} required />
          <div className="baris-2">
            <div>
              <label htmlFor="deadline">Deadline</label>{" "}
              <input type="date" id="deadline" />
            </div>
            <div>
              <label htmlFor="jam">Jam</label>{" "}
              <input type="time" id="jam" aria-describedby="infoJam" />
            </div>
          </div>
          <p id="infoJam" className="asisten-info">Jika lonceng 🔔 aktif, kamu diingatkan 10 menit sebelum dan tepat pada jamnya (WIB).</p>
          <details id="detailLain">
            <summary>Detail lainnya</summary>
            <label htmlFor="deskripsi">Deskripsi</label>{" "}
            <textarea id="deskripsi" rows={3} placeholder="Catatan tambahan (opsional)" />
            <div className="baris-2">
              <div>
                <label htmlFor="prioritas">Prioritas</label>{" "}
                <select id="prioritas" defaultValue="sedang">
                  <option value="rendah">Rendah</option>
                  <option value="sedang">Sedang</option>
                  <option value="tinggi">Tinggi</option>
                </select>
              </div>
              <div>
                <label htmlFor="kategori">Kategori</label>{" "}
                <select id="kategori">
                  <option value="Sekolah">Sekolah</option>
                  <option value="Pribadi">Pribadi</option>
                  <option value="Kerja">Kerja</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
            </div>
            <label htmlFor="ulang">Ulangi</label>{" "}
            <select id="ulang">
              <option value="tidak">Tidak</option>
              <option value="harian">Tiap hari</option>
              <option value="harikerja">Senin–Jumat</option>
              <option value="mingguan">Tiap minggu</option>
              <option value="bulanan">Tiap bulan</option>
            </select>
            <div id="barisModal" className="baris-2 tersembunyi">
              <div>
                <label htmlFor="modalUang">Modal (Rp)</label>{" "}
                <input type="text" id="modalUang" inputMode="numeric" placeholder="Opsional" autoComplete="off" />
              </div>
              <div>
                <label htmlFor="modalKantong">Dari kantong</label>{" "}
                <select id="modalKantong" />
              </div>
            </div>
          </details>
          <button type="submit" id="btnSimpan" className="btn btn-primary btn-block">+ Tambah Tugas</button>
        </form>
      </dialog>
      <dialog id="dialogLangkah" className="lembar" aria-labelledby="judulLangkah">
        <div className="list-header">
          <h2 id="judulLangkah">Detail Langkah</h2>
          <button type="button" id="btnTutupLangkah" className="btn-kecil btn-edit">Tutup</button>
        </div>
        <p id="tugasLangkah" className="rincian-nama" />
        <form id="formLangkah">
          <fieldset id="isiLangkah">
            <label className="saklar-langkah"><input type="checkbox" id="beresLangkah" className="kotak-centang" /> Sudah selesai</label>{" "}
            <label htmlFor="namaLangkah">Nama langkah *</label>{" "}
            <input type="text" id="namaLangkah" maxLength={100} required />{" "}
            <label htmlFor="jamLangkah">Jam</label>{" "}
            <input type="time" id="jamLangkah" />{" "}
            <label htmlFor="catatanLangkah">Catatan</label>{" "}
            <textarea id="catatanLangkah" rows={3} maxLength={300} placeholder="Opsional" />{" "}
            <button type="submit" className="btn btn-primary btn-block">Simpan</button>{" "}
            <button type="button" id="btnHapusLangkah" className="btn-kecil btn-hapus">Hapus langkah</button>
          </fieldset>
        </form>
      </dialog>
    </>
  );
}
