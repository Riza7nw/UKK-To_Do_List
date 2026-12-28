// Daftar percakapan di chat asisten: mencari, membuka, menyematkan, mengganti judul, dan menghapus.
// Datanya dari public/js/obrolan.js, urutannya dari public/js/percakapan.js.
import { useEffect, useRef, useState } from "react";
import { kelompokkan, MAKS_JUDUL } from "../public/js/percakapan.js";

const MULAI_CARI = 6;   // kotak cari baru berguna jika percakapannya sudah banyak

export default function RiwayatObrolan({ modul, percakapan, idAktif, terbuka, tutup }) {
  const [dicari, setDicari] = useState("");
  const [dipilih, setDipilih] = useState(null);   // id yang pilihannya sedang dibuka
  const [kabar, setKabar] = useState("");
  const btnTutup = useRef(null);

  useEffect(() => {
    if (terbuka) btnTutup.current.focus({ preventScroll: true });
    else {
      setDicari("");
      setDipilih(null);
      setKabar("");
    }
  }, [terbuka]);

  async function kerjakan(kerja, gagal) {
    setKabar("");
    try {
      await kerja();
    } catch (err) {
      console.warn("Riwayat:", err);
      setKabar(navigator.onLine ? gagal : "Butuh internet untuk mengubah riwayat");
    }
  }
  const buka = async (id) => { if (await modul.bukaPercakapan(id)) tutup(); else setKabar("Percakapan belum bisa dibuka"); };
  const kelompok = terbuka ? kelompokkan(percakapan, new Date(), dicari) : [];

  return (
    <section id="riwayatObrolan" className={terbuka ? "riwayat-obrolan terbuka" : "riwayat-obrolan"} aria-label="Riwayat percakapan" inert={!terbuka}>
      <div className="list-header">
        <h2>Riwayat</h2>
        <button ref={btnTutup} type="button" id="btnTutupRiwayat" className="btn-kecil btn-edit" onClick={tutup}>Kembali</button>
      </div>
      {percakapan.length >= MULAI_CARI && (
        <input type="search" id="cariPercakapan" placeholder="Cari judul" aria-label="Cari judul percakapan" value={dicari} onChange={(e) => setDicari(e.currentTarget.value)} />
      )}
      <p className="asisten-status" role="status">{kabar}</p>
      <div className="daftar-percakapan">
        {percakapan.length === 0 && <p className="riwayat-kosong">Belum ada percakapan. Yang kamu tulis di chat tersimpan di sini.</p>}
        {percakapan.length > 0 && kelompok.length === 0 && <p className="riwayat-kosong">Tidak ada judul yang cocok</p>}
        {kelompok.map((k) => (
          <div key={k.nama}>
            <h3>{k.nama}</h3>
            <ul>
              {k.isi.map((p) => (
                <Baris key={p.id} p={p} modul={modul} aktif={p.id === idAktif} dibuka={p.id === dipilih} buka={() => buka(p.id)}
                  pilih={() => setDipilih(p.id === dipilih ? null : p.id)} selesai={() => setDipilih(null)} kerjakan={kerjakan} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      {percakapan.length > 1 && (
        <TombolYakin id="btnHapusSemua" teks="Hapus semua" yakin={"Hapus " + percakapan.length + " percakapan?"}
          aksi={() => kerjakan(() => modul.hapusSemua(), "Belum bisa dihapus. Coba lagi")} />
      )}
    </section>
  );
}

function Baris({ p, modul, aktif, dibuka, buka, pilih, selesai, kerjakan }) {
  const [mengganti, setMengganti] = useState(false);

  function simpanJudul(e) {
    e.preventDefault();
    const judul = e.currentTarget.elements.judul.value.trim();
    setMengganti(false);
    selesai();
    if (judul !== "" && judul !== p.judul) kerjakan(() => modul.gantiJudul(p.id, judul), "Judul belum tersimpan. Coba lagi");
  }
  // Escape hanya membatalkan penggantian judul, bukan menutup chatnya
  function tekan(e) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    setMengganti(false);
  }

  if (mengganti) {
    return (
      <li>
        <form className="ganti-judul" onSubmit={simpanJudul}>
          <input name="judul" type="text" defaultValue={p.judul} maxLength={MAKS_JUDUL} aria-label="Judul percakapan" autoFocus onFocus={(e) => e.currentTarget.select()} onKeyDown={tekan} />
          <button type="submit" className="btn-kecil btn-edit">Simpan</button>
        </form>
      </li>
    );
  }
  return (
    <li className={dibuka ? "dibuka" : undefined}>
      <div className={aktif ? "percakapan aktif" : "percakapan"}>
        <button type="button" className="judul-percakapan" aria-current={aktif || undefined} onClick={buka}>{p.judul}</button>
        <button type="button" className="btn-suara" aria-label={"Pilihan untuk " + p.judul} title="Pilihan" aria-expanded={dibuka} onClick={pilih}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>
        </button>
      </div>
      {dibuka && (
        <div className="pilihan-percakapan">
          <button type="button" className="btn-kecil btn-edit" onClick={() => { selesai(); kerjakan(() => modul.sematkan(p.id, !p.disematkan), "Belum tersimpan. Coba lagi"); }}>{p.disematkan ? "Lepas sematan" : "Sematkan"}</button>
          <button type="button" className="btn-kecil btn-edit" onClick={() => setMengganti(true)}>Ganti judul</button>
          <TombolYakin teks="Hapus" yakin="Yakin hapus?" aksi={() => kerjakan(() => modul.hapusPercakapan(p.id), "Belum bisa dihapus. Coba lagi")} />
        </div>
      )}
    </li>
  );
}

// Ketuk dua kali supaya tidak terhapus tanpa sengaja
function TombolYakin({ id, teks, yakin, aksi }) {
  const [ditanya, setDitanya] = useState(false);
  useEffect(() => {
    if (!ditanya) return;
    const batal = setTimeout(() => setDitanya(false), 4000);
    return () => clearTimeout(batal);
  }, [ditanya]);

  function ketuk() {
    setDitanya(!ditanya);
    if (ditanya) aksi();
  }
  return <button type="button" id={id} className="btn-kecil btn-hapus" onClick={ketuk}>{ditanya ? yakin : teks}</button>;
}
