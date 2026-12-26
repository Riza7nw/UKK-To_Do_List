// Form catat uang, aset, dan kantong
export default function DialogKeuangan() {
  return (
    <>
      <dialog id="dialogUang" className="lembar" aria-labelledby="judulUang">
        <div className="list-header">
          <h2 id="judulUang">Catat Uang</h2>
          <button type="button" id="btnBatalUang" className="btn-kecil btn-edit">Batal</button>
        </div>
        <form id="formAsistenUang" className="asisten">
          <label htmlFor="ucapanUang">✨ Tulis atau ucapkan saja</label>
          <div className="kotak-tulis">
            <textarea id="ucapanUang" rows={2} maxLength={300} placeholder="Beli bensin 50 ribu" />{" "}
            <button type="button" id="btnBicaraUang" className="btn-bulat tersembunyi" aria-label="Bicara" title="Bicara" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3" /></svg></button>{" "}
            <button type="submit" id="btnIsiUang" className="btn-bulat btn-kirim" aria-label="Isi form" title="Isi form"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
          </div>
          <p id="statusAsistenUang" className="asisten-status" role="status" />
        </form>
        <form id="formUang">
          <fieldset className="pilihan-jenis">
            <legend className="khusus-pembaca">Jenis catatan</legend>
            <label><input type="radio" name="jenis" value="keluar" defaultChecked /><span>Keluar</span></label>{" "}
            <label><input type="radio" name="jenis" value="masuk" /><span>Masuk</span></label>{" "}
            <label><input type="radio" name="jenis" value="pindah" /><span>Pindah</span></label>
          </fieldset>
          <label htmlFor="jumlah">Jumlah (Rp)</label>{" "}
          <input type="text" id="jumlah" className="kolom-jumlah" inputMode="numeric" placeholder="0" autoComplete="off" />{" "}
          <label htmlFor="dariKantong" id="labelDari">Dari kantong</label>{" "}
          <select id="dariKantong" />
          <div id="barisKe" className="tersembunyi">
            <label htmlFor="keKantong">Ke kantong</label>{" "}
            <select id="keKantong" />
          </div>
          <label htmlFor="catatan">Catatan</label>{" "}
          <input type="text" id="catatan" maxLength={100} placeholder="Contoh: Makan siang" />{" "}
          <label htmlFor="tanggal">Tanggal</label>{" "}
          <input type="date" id="tanggal" />{" "}
          <button type="submit" id="btnCatat" className="btn btn-primary btn-block">Catat</button>
        </form>
      </dialog>
      <dialog id="dialogAset" className="lembar" aria-labelledby="judulAset">
        <div className="list-header">
          <h2 id="judulAset">Tambah Aset</h2>
          <button type="button" id="btnBatalAset" className="btn-kecil btn-edit">Batal</button>
        </div>
        <form id="formAset">
          <fieldset className="pilihan-jenis pilihan-dua">
            <legend className="khusus-pembaca">Tambah atau jual</legend>
            <label><input type="radio" name="jenisAset" value="beli" defaultChecked /><span>Tambah</span></label>{" "}
            <label><input type="radio" name="jenisAset" value="jual" /><span>Jual</span></label>
          </fieldset>
          <label htmlFor="pilihAset">Aset</label>{" "}
          <select id="pilihAset" />
          <p id="infoAset" className="asisten-info" role="status" />
          <div className="baris-2">
            <div>
              <label htmlFor="unitAset" id="labelUnit">Banyaknya</label>{" "}
              <input type="text" id="unitAset" inputMode="decimal" maxLength={20} placeholder="0" autoComplete="off" />
            </div>
            <div>
              <label htmlFor="nilaiAset" id="labelNilai">Harga beli (Rp)</label>{" "}
              <input type="text" id="nilaiAset" inputMode="numeric" placeholder="0" autoComplete="off" />
            </div>
          </div>
          <button type="button" id="btnSemuaAset" className="btn-kecil btn-edit tersembunyi">Jual semua</button>
          <p className="asisten-info">Isi salah satu, yang lain dihitung dari harga sekarang dan bisa kamu ubah.</p>
          <label htmlFor="kantongAset" id="labelKantongAset">Dibayar dari</label>{" "}
          <select id="kantongAset" />{" "}
          <label htmlFor="tanggalAset">Tanggal</label>{" "}
          <input type="date" id="tanggalAset" />{" "}
          <button type="submit" id="btnSimpanAset" className="btn btn-primary btn-block">Simpan Aset</button>
        </form>
      </dialog>
      <dialog id="dialogCatatan" className="lembar" aria-labelledby="judulCatatan">
        <div className="list-header">
          <h2 id="judulCatatan">Rincian</h2>
          <button type="button" id="btnTutupCatatan" className="btn-kecil btn-edit">Tutup</button>
        </div>
        <strong id="jumlahCatatan" />
        <p id="namaCatatan" className="rincian-nama" />
        <dl id="rincianCatatan" className="rincian" />
        <div id="aksiCatatan" className="aksi" />
      </dialog>
      <dialog id="dialogLevel" className="lembar" aria-labelledby="judulLevel">
        <div className="list-header">
          <h2 id="judulLevel">Level</h2>
          <button type="button" id="btnTutupLevel" className="btn-kecil btn-edit">Tutup</button>
        </div>
        <p id="rekorUang" className="asisten-info" />
        <ol id="daftarLevel" className="daftar-level" />
      </dialog>
      <dialog id="dialogKantong" className="lembar" aria-labelledby="judulKantong">
        <div className="list-header">
          <h2 id="judulKantong">Kantong Baru</h2>
          <button type="button" id="btnBatalKantong" className="btn-kecil btn-edit">Batal</button>
        </div>
        <form id="formKantong">
          <div className="baris-2">
            <div>
              <label htmlFor="namaKantong">Nama kantong *</label>{" "}
              <input type="text" id="namaKantong" maxLength={40} placeholder="Contoh: Transport" required />
            </div>
            <div>
              <label htmlFor="ikonKantong">Ikon</label>{" "}
              <select id="ikonKantong">
                <option value="💰">💰 Uang</option>
                <option value="🏦">🏦 Tabungan</option>
                <option value="🚌">🚌 Transport</option>
                <option value="🍜">🍜 Makan</option>
                <option value="🎒">🎒 Sekolah</option>
                <option value="🛍️">🛍️ Belanja</option>
                <option value="🎮">🎮 Hiburan</option>
                <option value="🚨">🚨 Darurat</option>
              </select>
            </div>
          </div>
          <div className="baris-2">
            <div id="barisSaldoAwal">
              <label htmlFor="saldoAwal">Saldo sekarang (Rp)</label>{" "}
              <input type="text" id="saldoAwal" inputMode="numeric" placeholder="0" autoComplete="off" />
            </div>
            <div>
              <label htmlFor="targetKantong">Target (Rp)</label>{" "}
              <input type="text" id="targetKantong" inputMode="numeric" placeholder="Opsional" autoComplete="off" />
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-block">Simpan Kantong</button>
        </form>
      </dialog>
    </>
  );
}
