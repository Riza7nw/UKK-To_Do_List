// Pilihan kategori di form Catat Uang. Belum dipilih = ditebak dari catatannya, hasil tebakannya langsung terlihat.
export const IKON_KATEGORI = [["🏷️", "Umum"], ["❤️", "Keluarga"], ["🐱", "Peliharaan"], ["☕", "Kopi"], ["🏠", "Rumah"], ["🏍️", "Kendaraan"], ["⚽", "Olahraga"], ["🎨", "Hobi"],
  ["💄", "Perawatan"], ["🕌", "Ibadah"], ["✈️", "Liburan"], ["💼", "Usaha"], ["📈", "Investasi"], ["🎁", "Hadiah"]];
export const BARU = "+";

export function PilihanIkon({ id, awal }) {
  return (
    <select id={id} defaultValue={awal}>
      {awal && !IKON_KATEGORI.some(([ikon]) => ikon === awal) && <option value={awal}>{awal}</option>}
      {IKON_KATEGORI.map(([ikon, nama]) => <option key={ikon} value={ikon}>{ikon + " " + nama}</option>)}
    </select>
  );
}

export default function PilihanKategori({ uang, jenis, catatan, nilai, setNilai }) {
  const daftar = uang?.kategoriUntuk(jenis) || [];
  const dipilih = nilai === BARU || daftar.some((k) => k.id === nilai) ? nilai : "";   // kategorinya bisa saja sudah dihapus
  const tebakan = uang?.kategoriCatatan({ jenis, catatan });
  return (
    <>
      <label htmlFor="kategoriUang">Kategori</label>{" "}
      <select id="kategoriUang" value={dipilih} onChange={(e) => setNilai(e.target.value)}>
        <option value="">{"Otomatis" + (tebakan ? ": " + tebakan.ikon + " " + tebakan.nama : "")}</option>
        {daftar.map((k) => <option key={k.id} value={k.id}>{k.ikon + " " + k.nama}</option>)}
        <option value={BARU}>+ Kategori baru</option>
      </select>
      {dipilih === BARU && (
        <div className="baris-2">
          <div>
            <label htmlFor="namaKategoriBaru">Nama kategori</label>{" "}
            <input type="text" id="namaKategoriBaru" maxLength={30} placeholder="Contoh: Kucing" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="ikonKategoriBaru">Ikon</label>{" "}
            <PilihanIkon id="ikonKategoriBaru" />
          </div>
        </div>
      )}
    </>
  );
}
