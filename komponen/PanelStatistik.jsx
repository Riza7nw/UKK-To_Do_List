// Panel Statistik, logikanya di public/js/statistik.js
export default function PanelStatistik() {
  return (
    <main id="panel-statistik" className="container app" hidden>
      <section className="hero">
        <div className="hero-teks">
          <div className="baris-total">
            <h1 id="namaMinggu">Minggu ini</h1>
            <button type="button" className="btn-tema btn-sensor" aria-label="Sembunyikan nominal" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /><path className="coret" d="M4 4l16 16" /></svg></button>
          </div>
          <p id="rentangMinggu" />
        </div>
      </section>
      {/* 4 ANGKA MINGGU TERPILIH */}
      <section aria-label="Ringkasan minggu" aria-live="polite">
        <dl className="stats stats-minggu">
          <div className="stat"><dt>Tugas selesai</dt><dd id="selesai">0</dd><dd id="selesaiBanding" className="banding" /></div>
          <div className="stat"><dt>Terlambat</dt><dd id="terlambat">0</dd><dd id="terlambatBanding" className="banding" /></div>
          <div className="stat"><dt>Uang masuk</dt><dd id="masuk">Rp0</dd><dd id="masukBanding" className="banding" /></div>
          <div className="stat"><dt>Uang keluar</dt><dd id="keluar">Rp0</dd><dd id="keluarBanding" className="banding" /></div>
        </dl>
      </section>
      <p className="pita-offline tersembunyi" role="status">Sedang offline. Perubahan disimpan di perangkat dan dikirim saat tersambung lagi.</p>
      <div className="grid-statistik">
        <section className="card">
          <h2>Tugas selesai</h2>
          <p className="grafik-info">Per minggu. Ketuk satu minggu untuk melihat angkanya di atas.</p>
          <div id="grafikTugas" className="grafik" />
        </section>
        <section className="card">
          <h2>Uang masuk dan keluar</h2>
          <p className="grafik-info"><span className="legenda batang-masuk" /> Masuk <b id="legendaMasuk" /> <span className="legenda batang-keluar" /> Keluar <b id="legendaKeluar" /></p>
          <div id="grafikUang" className="grafik" />
        </section>
        <section className="card">
          <h2>Total kekayaan</h2>
          <p className="grafik-info" id="infoKekayaan" />
          <div id="grafikKekayaan" className="grafik" />
          <p className="grafik-info info-laju" id="infoLaju" />
        </section>
        <section className="card">
          <h2>Isi kekayaan</h2>
          <p className="grafik-info" id="infoIsi">Dari yang terbesar.</p>
          <ul id="isiKekayaan" className="isi-kekayaan" />
        </section>
      </div>
      <details className="card semua-angka">
        <summary>Lihat semua angka</summary>
        <div className="tabel-geser" tabIndex={0} role="region" aria-label="Tabel semua angka">
          <table>
            <thead><tr><th scope="col">Minggu</th><th scope="col">Selesai</th><th scope="col">Terlambat</th><th scope="col">Masuk</th><th scope="col">Keluar</th></tr></thead>
            <tbody id="isiTabel" />
          </table>
        </div>
      </details>
    </main>
  );
}
