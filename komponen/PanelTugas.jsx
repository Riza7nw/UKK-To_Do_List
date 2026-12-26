// Panel Tugas, logikanya di public/js/app.js
export default function PanelTugas() {
  return (
    <main id="panel-tugas" className="container app">
      {/* SAPAAN + MATAHARI PROGRES (makin banyak tugas selesai, makin tinggi) */}
      <section className="hero">
        <div className="hero-teks">
          <h1 id="sapaan">Halo!</h1>
          <p id="ringkasTeks" />
        </div>
        <div id="jalur" className="jalur" role="progressbar" aria-label="Tugas selesai" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <svg viewBox="0 0 100 100" preserveaspectratio="none" aria-hidden="true"><path d="M0 100A100 100 0 0 1 100 0" /></svg>
          <div id="matahari" className="matahari">
            <strong id="persenText" className="persen">0%</strong>{" "}
            <small>selesai</small>
          </div>
        </div>
      </section>
      <p className="pita-offline tersembunyi" role="status">Sedang offline. Perubahan disimpan di perangkat dan dikirim saat tersambung lagi.</p>
      <div className="grid-utama satu-kolom">
        {/* DAFTAR TUGAS */}
        <section className="card">
          <div className="list-header">
            <h2>Tugas</h2>
            <span id="infoJumlah" className="info-jumlah" />{" "}
            <button type="button" id="btnCari" className="btn-kecil btn-edit" aria-expanded="false" aria-controls="toolbar">Cari</button>
            <div className="pilih-tampilan" role="group" aria-label="Tampilan tugas">
              <button type="button" id="btnDaftar">Daftar</button>{" "}
              <button type="button" id="btnPapan">Papan</button>{" "}
              <button type="button" id="btnKalender">Kalender</button>
            </div>
          </div>
          <div id="toolbar" className="toolbar tersembunyi">
            <input type="search" id="inputCari" placeholder="Cari judul tugas" aria-label="Cari judul tugas" />{" "}
            <select id="filterStatus" aria-label="Status">
              <option value="semua">Semua status</option>
              <option value="belum">Belum selesai</option>
              <option value="dikerjakan">Sedang dikerjakan</option>
              <option value="selesai">Selesai</option>
              <option value="sampah" id="opsiSampah">🗑 Sampah</option>
            </select>{" "}
            <select id="filterKategori" aria-label="Kategori">
              <option value="semua">Semua kategori</option>
              <option value="Sekolah">Sekolah</option>
              <option value="Pribadi">Pribadi</option>
              <option value="Kerja">Kerja</option>
              <option value="Lainnya">Lainnya</option>
            </select>{" "}
            <select id="urutkan" aria-label="Urutan">
              <option value="deadline">Urut: Deadline</option>
              <option value="terbaru">Urut: Terbaru</option>
              <option value="terlama">Urut: Terlama</option>
              <option value="prioritas">Urut: Prioritas</option>
            </select>
          </div>
          <div id="daftarTugas" className="daftar-tugas"><p className="kosong">Memuat tugas...</p></div>
          <div id="paginasi" className="paginasi" />
        </section>
      </div>
    </main>
  );
}
