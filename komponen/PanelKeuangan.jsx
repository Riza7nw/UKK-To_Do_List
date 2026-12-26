// Panel Keuangan, logikanya di public/js/keuangan.js
export default function PanelKeuangan() {
  return (
    <main id="panel-keuangan" className="container app" hidden>
      <section className="hero">
        <div className="hero-teks">
          <p id="judulTotal">Total uangmu</p>
          <div className="baris-total">
            <h1 id="totalUang">Rp0</h1>
            <button type="button" className="btn-tema btn-sensor" aria-label="Sembunyikan nominal" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /><path className="coret" d="M4 4l16 16" /></svg></button>
          </div>
          <p id="rincianTotal" className="tersembunyi" />
          <p id="ringkasUang" />
          <button type="button" id="btnLevel" className="baris-level tersembunyi" aria-haspopup="dialog">
            <span id="namaLevel" /><span id="sisaLevel" />{" "}
            <span className="level-jalur" aria-hidden="true"><span id="batangLevel" /></span>
          </button>
        </div>
      </section>
      <p className="pita-offline tersembunyi" role="status">Sedang offline. Perubahan disimpan di perangkat dan dikirim saat tersambung lagi.</p>
      {/* BATAS BELANJA: harian, mingguan (Senin–Minggu), bulanan, atau tahunan */}
      <section className="card kartu-batas" aria-labelledby="judulBatas">
        <div className="list-header">
          <h2 id="judulBatas">Batas belanja</h2>
          <button type="button" id="btnUbahBatas" className="btn-kecil btn-edit" aria-expanded="false" aria-controls="formBatas">Atur</button>
        </div>
        <div id="isiBatas" className="tersembunyi">
          <div className="batas-jalur" aria-hidden="true"><span id="batangBatas" /></div>
          <p id="teksBatas" role="status" />
        </div>
        <form id="formBatas" className="tersembunyi">
          <fieldset className="pilihan-jenis pilihan-empat">
            <legend className="khusus-pembaca">Batas berlaku per</legend>
            <label><input type="radio" name="periode" value="harian" /><span>Hari</span></label>{" "}
            <label><input type="radio" name="periode" value="mingguan" defaultChecked /><span>Minggu</span></label>{" "}
            <label><input type="radio" name="periode" value="bulanan" /><span>Bulan</span></label>{" "}
            <label><input type="radio" name="periode" value="tahunan" /><span>Tahun</span></label>
          </fieldset>
          <label htmlFor="batas" id="labelBatas">Batas uang keluar per minggu (Rp)</label>{" "}
          <input type="text" id="batas" inputMode="numeric" placeholder="Kosongkan jika tanpa batas" autoComplete="off" />{" "}
          <label htmlFor="batasPersen">Ingatkan saat terpakai (%)</label>{" "}
          <input type="number" id="batasPersen" inputMode="numeric" min="1" max="99" step="1" defaultValue="80" required />
          <div className="form-aksi">
            <button type="submit" className="btn btn-primary">Simpan Batas</button>{" "}
            <button type="button" id="btnBatalBatas" className="btn btn-ghost">Batal</button>
          </div>
          <p className="asisten-info">Jika lonceng 🔔 aktif, kamu dapat notifikasi saat mencapai persen ini dan saat batasnya lewat.</p>
        </form>
      </section>
      <div className="grid-utama dua-kolom">
        <div className="kolom-uang">
          {/* KANTONG */}
          <section className="card">
            <div className="list-header">
              <h2>Kantong</h2>
              <button type="button" id="btnKantongBaru" className="btn-kecil btn-edit">+ Kantong</button>
            </div>
            <p id="kantongKosong" className="riwayat-kosong">Belum ada kantong. Buat satu dulu, misalnya "Transport" atau "Jajan".</p>
            <div id="daftarKantong" className="daftar-kantong" />
            <details id="pindahan" className="pindahan tersembunyi">
              <summary>Pindahkan data dari CuanQuest</summary>
              <label htmlFor="filePindahan">Pilih file pindahan (.json)</label>{" "}
              <input type="file" id="filePindahan" accept=".json,application/json" />
            </details>
          </section>
          {/* ASET: kripto, emas, dan mata uang asing */}
          <section className="card" id="kartuAset">
            <div className="list-header">
              <h2>Aset</h2>
              <button type="button" id="btnAsetBaru" className="btn-kecil btn-edit">+ Aset</button>
            </div>
            <p id="asetKosong" className="riwayat-kosong">Punya emas, kripto, atau uang asing? Catat di sini, nilainya ikut dihitung ke totalmu.</p>
            <div id="daftarAset" />
            <p id="infoHarga" className="info-harga tersembunyi" />
          </section>
        </div>
        {/* RIWAYAT */}
        <section className="card" id="kartuRiwayat">
          <div className="list-header">
            <h2>Riwayat</h2>
            <select id="filterRiwayat" className="filter-riwayat" aria-label="Tampilkan" />{" "}
            <button type="button" id="btnCariRiwayat" className="btn-kecil btn-edit" aria-expanded="false" aria-controls="cariRiwayat">Cari</button>
          </div>
          <input type="search" id="cariRiwayat" className="tersembunyi" placeholder="Cari catatan" aria-label="Cari catatan" autoComplete="off" />
          <div id="riwayat" />
          <nav id="paginasiRiwayat" className="paginasi paginasi-riwayat tersembunyi" aria-label="Halaman riwayat">
            <button type="button" id="btnLebihBaru" className="btn-halaman" aria-label="Halaman sebelumnya, lebih baru">‹ Baru</button>{" "}
            <span id="infoHalaman" role="status" />{" "}
            <button type="button" id="btnLebihLama" className="btn-halaman" aria-label="Halaman berikutnya, lebih lama">Lama ›</button>
          </nav>
          <button type="button" id="btnMuatLagi" className="btn btn-ghost btn-block tersembunyi">Muat lebih lama</button>
        </section>
      </div>
    </main>
  );
}
