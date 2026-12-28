// Daftar kategori uang buatan pengguna: tambah, edit, hapus. Disimpan oleh public/js/kategori.js.
import { useRef, useState } from "react";
import { PilihanIkon } from "./PilihanKategori";
import { tampilkanDialog, useDiminta } from "./useData";

export default function DialogKategori({ uang }) {
  const dialog = useRef(null);
  const [{ nomor, lama }, setForm] = useState({ nomor: 0, lama: null });   // lama = kategori yang diedit, null = baru
  const isiForm = (k) => setForm({ nomor: nomor + 1, lama: k });
  const daftar = uang?.kategoriSendiri() || [];

  useDiminta(uang, "kategori", () => {
    isiForm(null);
    tampilkanDialog(dialog.current);
  });

  async function simpan(e) {
    e.preventDefault();
    const { namaKategori, ikonKategori, tombol } = e.currentTarget.elements;
    tombol.disabled = true;
    await uang.simpanKategori({ nama: namaKategori.value.trim(), ikon: ikonKategori.value }, lama, () => isiForm(null));
    tombol.disabled = false;
  }

  return (
    <dialog ref={dialog} id="dialogKategori" className="lembar" aria-labelledby="judulKategori">
      <div className="list-header">
        <h2 id="judulKategori">Kategori</h2>
        <button type="button" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Tutup</button>
      </div>
      <p className="asisten-info">Catatan yang menyebut nama kategorimu otomatis masuk ke sana.</p>
      <div id="daftarKategori">
        {daftar.map((k) => (
          <div key={k.id} className="transaksi aset">
            <span className="kantong-ikon" aria-hidden="true">{k.ikon}</span>
            <div><strong>{k.nama}</strong></div>
            <button type="button" className="btn-kecil btn-edit" aria-label={"Edit kategori " + k.nama} onClick={() => isiForm(k)}>Edit</button>
            <button type="button" className="btn-kecil btn-hapus" aria-label={"Hapus kategori " + k.nama} onClick={() => { if (lama?.id === k.id) isiForm(null); uang.hapusKategori(k); }}>Hapus</button>
          </div>
        ))}
      </div>
      <form id="formKategori" key={nomor} onSubmit={simpan}>
        <div className="baris-2">
          <div>
            <label htmlFor="namaKategori">{lama === null ? "Kategori baru" : "Nama kategori"}</label>{" "}
            <input type="text" id="namaKategori" maxLength={30} placeholder="Contoh: Kucing" autoComplete="off" required defaultValue={lama?.nama} />
          </div>
          <div>
            <label htmlFor="ikonKategori">Ikon</label>{" "}
            <PilihanIkon id="ikonKategori" awal={lama?.ikon} />
          </div>
        </div>
        <button type="submit" name="tombol" className="btn btn-primary btn-block">{lama === null ? "Tambah" : "Simpan"}</button>
      </form>
    </dialog>
  );
}
