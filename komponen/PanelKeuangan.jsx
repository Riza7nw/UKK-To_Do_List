// Panel Keuangan (dashboard.html#keuangan). Data dan aturannya di public/js/keuangan.js dan kekayaan.js,
// form dan dialognya di DialogKeuangan.jsx.
import { useLayoutEffect, useRef, useState } from "react";
import { formatTanggal } from "../public/js/bantu.js";
import { bacaPersen, bacaRupiah, butuhModal, formatRupiah, uangBebas } from "../public/js/uang.js";
import { PERIODE } from "../public/js/minggu.js";
import KartuTujuan from "./KartuTujuan";
import KartuUtang from "./KartuUtang";
import { bisaDibuka, saatKetikUang, tulisAngka, useKeuangan } from "./useData";

const PER_HALAMAN = 5;   // jumlah catatan per halaman riwayat

export default function PanelKeuangan() {
  const modul = useKeuangan();
  const uang = modul?.sudahSiap() ? modul : null;   // null = datanya belum termuat

  // "hidden", tombol sensor, dan pita offline diatur panel.js, sensor.js, dan umum.js
  return (
    <main id="panel-keuangan" className="container app" hidden suppressHydrationWarning>
      <section className="hero">
        <Ringkasan uang={uang} />
      </section>
      <p className="pita-offline tersembunyi" role="status" suppressHydrationWarning>Sedang offline. Data terakhir bisa dilihat, tapi belum bisa diubah.</p>
      <KartuBatas uang={modul} />
      <div className="grid-utama dua-kolom">
        <div className="kolom-uang">
          <KartuKantong uang={uang} />
          <KartuTujuan uang={uang} />
          <KartuUtang uang={uang} />
          <KartuAset uang={uang} />
        </div>
        <KartuRiwayat uang={uang} />
      </div>
    </main>
  );
}

const sembunyiJika = (sembunyi) => (sembunyi ? "tersembunyi" : undefined);

// ---------------- Total dan level ----------------
function Ringkasan({ uang }) {
  const k = uang?.kekayaan();
  const punyaAset = k?.aset.length > 0;
  const level = uang?.levelSekarang();
  const bulan = uang?.bulanIni();
  return (
    <div className="hero-teks">
      <p id="judulTotal">{!punyaAset ? "Total uangmu" : k.lengkap ? "Total kekayaanmu" : "Total sementara"}</p>
      <div className="baris-total">
        <h1 id="totalUang">{k ? uang.rupiahLayar(k.total) : "Rp0"}</h1>
        <button type="button" className="btn-tema btn-sensor" aria-label="Sembunyikan nominal" aria-pressed="false" suppressHydrationWarning><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /><path className="coret" d="M4 4l16 16" /></svg></button>
      </div>
      <p id="rincianTotal" className={sembunyiJika(!punyaAset)}>
        {punyaAset && "Kantong " + uang.rupiahLayar(k.uang) + " · Aset " + (k.lengkap ? uang.rupiahLayar(k.nilaiAset) : "belum ada harganya")}
      </p>
      <p id="ringkasUang">{bulan && "Bulan ini masuk " + uang.rupiahLayar(bulan.masuk) + ", keluar " + uang.rupiahLayar(bulan.keluar) + "."}</p>
      <button type="button" id="btnLevel" className={level ? "baris-level" : "baris-level tersembunyi"} aria-haspopup="dialog" onClick={() => uang.bukaFormulir("level")}>
        <span id="namaLevel">{level && "Level " + level.level + " · " + level.nama}</span>
        <span id="sisaLevel">{level && (level.berikut === null ? "Level tertinggi" : formatRupiah(level.kurang) + " lagi")}</span>{" "}
        <span className="level-jalur" aria-hidden="true"><span id="batangLevel" style={level && { width: level.persen + "%" }} /></span>
      </button>
    </div>
  );
}

// ---------------- Batas belanja: harian, mingguan (Senin–Minggu), bulanan, atau tahunan ----------------
function KartuBatas({ uang }) {
  const [buka, setBuka] = useState(false);
  const [awal, setAwal] = useState({ nomor: 0, jumlah: 0, periode: "mingguan", persen: 80 });   // isi form saat dibuka
  const inputBatas = useRef(null);
  const batas = uang?.batasSekarang();
  const aktif = batas?.jumlah > 0;
  const keadaan = aktif ? uang.keadaanBatas() : null;

  useLayoutEffect(() => {
    if (buka) inputBatas.current.focus();
  }, [buka]);

  function atur() {
    if (!buka) setAwal({ ...uang.batasSekarang(), nomor: awal.nomor + 1 });
    setBuka(!buka);
  }

  return (
    <section className="card kartu-batas" aria-labelledby="judulBatas">
      <div className="list-header">
        <h2 id="judulBatas">{"Batas belanja" + (aktif ? " " + batas.periode : "")}</h2>
        <button type="button" id="btnUbahBatas" className="btn-kecil btn-edit" aria-expanded={buka} aria-controls="formBatas" onClick={() => uang && atur()}>Atur</button>
      </div>
      <div id="isiBatas" className={sembunyiJika(!aktif)}>
        <div className="batas-jalur" aria-hidden="true"><span id="batangBatas" className={keadaan ? "batas-" + keadaan.tingkat : undefined} style={keadaan ? { width: keadaan.persen + "%" } : undefined} /></div>
        <p id="teksBatas" role="status">{aktif && uang.kalimatBatas()}</p>
      </div>
      <FormBatas key={awal.nomor} uang={uang} awal={awal} buka={buka} inputBatas={inputBatas} tutup={() => setBuka(false)} />
    </section>
  );
}

function FormBatas({ uang, awal, buka, inputBatas, tutup }) {
  const [periode, setPeriode] = useState(awal.periode);

  async function simpan(e) {
    e.preventDefault();
    const { batas, batasPersen } = e.currentTarget.elements;
    if (await uang.simpanBatas(bacaRupiah(batas.value), periode, bacaPersen(batasPersen.value))) tutup();
  }

  return (
    <form id="formBatas" className={sembunyiJika(!buka)} onSubmit={simpan}>
      <fieldset className="pilihan-jenis pilihan-empat">
        <legend className="khusus-pembaca">Batas berlaku per</legend>
        {[["harian", "Hari"], ["mingguan", "Minggu"], ["bulanan", "Bulan"], ["tahunan", "Tahun"]].map(([nilai, nama]) => (
          <label key={nilai}><input type="radio" name="periode" value={nilai} checked={periode === nilai} onChange={() => setPeriode(nilai)} /><span>{nama}</span></label>
        ))}
      </fieldset>
      <label htmlFor="batas" id="labelBatas">{"Batas uang keluar per " + PERIODE[periode].per + " (Rp)"}</label>{" "}
      <input ref={inputBatas} type="text" id="batas" inputMode="numeric" placeholder="Kosongkan jika tanpa batas" autoComplete="off" defaultValue={tulisAngka(awal.jumlah)} onInput={saatKetikUang} />{" "}
      <label htmlFor="batasPersen">Ingatkan saat terpakai (%)</label>{" "}
      <input type="number" id="batasPersen" inputMode="numeric" min="1" max="99" step="1" defaultValue={awal.persen} required />
      <div className="form-aksi">
        <button type="submit" className="btn btn-primary">Simpan Batas</button>{" "}
        <button type="button" id="btnBatalBatas" className="btn btn-ghost" onClick={tutup}>Batal</button>
      </div>
      <p className="asisten-info">Jika lonceng 🔔 aktif, kamu dapat notifikasi saat mencapai persen ini dan saat batasnya lewat.</p>
    </form>
  );
}

// ---------------- Kantong ----------------
function KartuKantong({ uang }) {
  const [terbuka, setTerbuka] = useState(null);   // kantong yang tombol Edit dan Hapus-nya sedang tampil
  const kantong = uang?.semuaKantong() || [];
  const sisa = uangBebas(uang?.semuaTugas() || [], kantong.reduce((jumlah, k) => jumlah + k.saldo, 0));

  async function pilihFile(e) {
    const input = e.currentTarget;
    if (!input.files[0]) return;
    await uang.periksaFilePindahan(input.files[0]);
    input.value = "";   // supaya file yang sama bisa dipilih lagi
  }

  return (
    <section className="card">
      <div className="list-header">
        <h2>Kantong</h2>
        <button type="button" id="btnKantongBaru" className="btn-kecil btn-edit" onClick={() => uang?.bukaFormulir("kantong")}>+ Kantong</button>
      </div>
      <p id="kantongKosong" className={kantong.length > 0 ? "riwayat-kosong tersembunyi" : "riwayat-kosong"}>Belum ada kantong. Buat satu dulu, misalnya "Transport" atau "Jajan".</p>
      <p id="uangBebas" className={sisa.jumlahTugas > 0 ? "grafik-info" : "tersembunyi"}>
        {sisa.jumlahTugas > 0 && (sisa.bebas < 0 ? "Uangmu kurang " + uang.rupiahLayar(-sisa.bebas) + " untuk " + sisa.jumlahTugas + " tugas."
          : "Aman dipakai " + uang.rupiahLayar(sisa.bebas) + ", setelah disisihkan untuk " + sisa.jumlahTugas + " tugas.")}
      </p>
      <div id="daftarKantong" className="daftar-kantong">
        {kantong.map((k) => <Kantong key={k.id} k={k} uang={uang} terbuka={terbuka === k.id} ketuk={() => setTerbuka(terbuka === k.id ? null : k.id)} />)}
      </div>
      {/* Hanya untuk yang baru mulai */}
      <details id="pindahan" className={uang && kantong.length === 0 ? "pindahan" : "pindahan tersembunyi"}>
        <summary>Pindahkan data dari CuanQuest</summary>
        <label htmlFor="filePindahan">Pilih file pindahan (.json)</label>{" "}
        <input type="file" id="filePindahan" accept=".json,application/json" onChange={pilihFile} />
      </details>
    </section>
  );
}

function Kantong({ k, uang, terbuka, ketuk }) {
  const persen = k.target ? Math.min(Math.max(Math.round(k.saldo / k.target * 100), 0), 100) : 0;
  const rencana = uang.semuaTugas().filter((t) => butuhModal(t) && t.modalKantong === k.id);   // uang yang sudah direncanakan untuk tugas
  const perlu = rencana.reduce((jumlah, t) => jumlah + t.modal, 0);
  return (
    <article className={terbuka ? "kantong terbuka" : "kantong"}>
      <span className="kantong-ikon">{k.ikon}</span>
      <h3 {...bisaDibuka("kantong-" + k.id, ketuk)} aria-expanded={terbuka}>{k.nama}</h3>
      <strong className={k.saldo < 0 ? "minus" : ""}>{uang.rupiahLayar(k.saldo)}</strong>
      {k.target ? (
        <>
          <span className="subtugas-garis"><span style={{ width: persen + "%" }} /></span>
          <p>{persen + "% dari " + uang.rupiahLayar(k.target)}</p>
        </>
      ) : null}
      {rencana.length > 0 && <p>{"Untuk " + rencana.length + " tugas: " + uang.rupiahLayar(perlu)}</p>}
      {rencana.length > 0 && perlu > k.saldo && <p className="minus">{"Kurang " + uang.rupiahLayar(perlu - k.saldo)}</p>}
      {terbuka && (
        <div className="aksi">
          <button type="button" className="btn-kecil btn-edit" aria-label={"Edit kantong " + k.nama} onClick={() => uang.bukaFormulir("kantong", k)}>Edit</button>
          <button type="button" className="btn-kecil btn-hapus" aria-label={"Hapus kantong " + k.nama} onClick={() => uang.hapusKantong(k)}>Hapus</button>
        </div>
      )}
    </article>
  );
}

// ---------------- Aset: kripto, emas, dan mata uang asing ----------------
function KartuAset({ uang }) {
  const [terbuka, setTerbuka] = useState(null);   // aset yang tombol Tambah dan Jual-nya sedang tampil
  const aset = uang?.kekayaan().aset || [];
  return (
    <section className="card" id="kartuAset">
      <div className="list-header">
        <h2>Aset</h2>
        <button type="button" id="btnAsetBaru" className="btn-kecil btn-edit" onClick={() => uang?.bukaFormulir("aset", { jenis: "beli" })}>+ Aset</button>
      </div>
      <p id="asetKosong" className={aset.length > 0 ? "riwayat-kosong tersembunyi" : "riwayat-kosong"}>Punya emas, kripto, atau uang asing? Catat di sini, nilainya ikut dihitung ke totalmu.</p>
      <div id="daftarAset">
        {aset.map((a) => <Aset key={a.kode} a={a} uang={uang} terbuka={terbuka === a.kode} ketuk={() => setTerbuka(terbuka === a.kode ? null : a.kode)} />)}
      </div>
      <p id="infoHarga" className={aset.length > 0 ? "info-harga" : "info-harga tersembunyi"}>{aset.length > 0 && uang.kalimatHarga()}</p>
    </section>
  );
}

function Aset({ a, uang, terbuka, ketuk }) {
  const untung = uang.kalimatUntung(a);
  return (
    <div className="transaksi aset">
      <span className="kantong-ikon" aria-hidden="true">{a.ikon}</span>
      <div {...bisaDibuka("aset-" + a.kode, ketuk)} aria-expanded={terbuka}>
        <strong>{a.nama}</strong>
        <small>{uang.unitLayar(a)}</small>
      </div>
      <span className="transaksi-jumlah">{a.nilai === null ? "…" : uang.rupiahLayar(a.nilai)}</span>
      {terbuka && (
        <div className="aset-rincian">
          <p>{"Modal " + uang.rupiahLayar(a.modal) + (untung === "" ? "" : ". " + untung)}</p>
          <div className="aksi">
            {[["Tambah", "beli"], ["Jual", "jual"]].map(([label, jenis]) => (
              <button key={jenis} type="button" className="btn-kecil btn-edit" aria-label={label + " " + a.nama} onClick={() => uang.bukaFormulir("aset", { jenis, kode: a.kode })}>{label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Riwayat ----------------
function KartuRiwayat({ uang }) {
  const [filter, setFilter] = useState("");
  const [cari, setCari] = useState("");
  const [mencari, setMencari] = useState(false);
  const kartu = useRef(null);
  const inputCari = useRef(null);

  const daftarPilihan = uang?.pilihanRiwayat() || [];
  const pilihan = daftarPilihan.some((p) => p.id === filter) ? filter : "";   // kantongnya bisa saja sudah dihapus
  const list = uang?.cariRiwayat(pilihan, cari.trim().toLowerCase()) || [];
  const totalHalaman = Math.max(1, Math.ceil(list.length / PER_HALAMAN));
  const halaman = Math.min(uang?.halamanRiwayat() || 1, totalHalaman);   // misal setelah catatan terakhir di halaman dihapus
  const tampil = list.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN);

  useLayoutEffect(() => {
    if (mencari) inputCari.current.focus();
  }, [mencari]);

  function gantiHalaman(langkah) {
    uang.bukaHalamanRiwayat(halaman + langkah);
    kartu.current.scrollIntoView();   // mulai membaca dari atas lagi
  }

  return (
    <section className="card" id="kartuRiwayat" ref={kartu}>
      <div className="list-header">
        <h2>Riwayat</h2>
        <select id="filterRiwayat" className="filter-riwayat" aria-label="Tampilkan" value={pilihan} onChange={(e) => { setFilter(e.target.value); uang.bukaHalamanRiwayat(1); }}>
          {uang && <option value="">Semua catatan</option>}
          {daftarPilihan.map((p) => <option key={p.id} value={p.id}>{p.ikon + " " + p.nama}</option>)}
        </select>{" "}
        <button type="button" id="btnCariRiwayat" className="btn-kecil btn-edit" aria-expanded={mencari} aria-controls="cariRiwayat" onClick={() => { setMencari(!mencari); setCari(""); }}>Cari</button>
      </div>
      <input ref={inputCari} type="search" id="cariRiwayat" className={sembunyiJika(!mencari)} placeholder="Cari catatan" aria-label="Cari catatan" autoComplete="off" value={cari} onInput={(e) => { setCari(e.currentTarget.value); uang?.bukaHalamanRiwayat(1); }} onChange={() => {}} />
      <div id="riwayat">
        {uang && list.length === 0 && <p className="riwayat-kosong">{uang.semuaTransaksi().length === 0 ? "Belum ada catatan uang." : "Tidak ada catatan yang cocok."}</p>}
        {tampil.map((t, i) => [
          t.tanggal !== tampil[i - 1]?.tanggal && <h3 key={t.tanggal} className="riwayat-tanggal">{formatTanggal(t.tanggal)}</h3>,
          <Catatan key={t.id} t={t} uang={uang} pilihan={pilihan} />
        ])}
      </div>
      <nav id="paginasiRiwayat" className={totalHalaman === 1 ? "paginasi paginasi-riwayat tersembunyi" : "paginasi paginasi-riwayat"} aria-label="Halaman riwayat">
        <button type="button" id="btnLebihBaru" className="btn-halaman" aria-label="Halaman sebelumnya, lebih baru" disabled={uang !== null && halaman === 1} onClick={() => gantiHalaman(-1)}>‹ Baru</button>{" "}
        <span id="infoHalaman" role="status">{uang && "Halaman " + halaman + " dari " + totalHalaman}</span>{" "}
        <button type="button" id="btnLebihLama" className="btn-halaman" aria-label="Halaman berikutnya, lebih lama" disabled={uang !== null && halaman === totalHalaman} onClick={() => gantiHalaman(1)}>Lama ›</button>
      </nav>
      {/* Catatan yang lebih lama dari yang sudah diambil: ditawarkan di halaman terakhir saja */}
      <button type="button" id="btnMuatLagi" className={uang?.adaYangLebihLama() && halaman === totalHalaman ? "btn btn-ghost btn-block" : "btn btn-ghost btn-block tersembunyi"} onClick={() => uang.muatLebihLama()}>Muat lebih lama</button>
    </section>
  );
}

function Catatan({ t, uang, pilihan }) {
  const jumlah = uang.tulisanJumlah(t, pilihan);
  const buka = () => uang.bukaFormulir("catatan", { t, pilihan });
  return (
    <div className="transaksi">
      <div {...bisaDibuka("catatan-" + t.id, buka)} aria-haspopup="dialog">
        <strong>{uang.namaCatatan(t)}</strong>
        <small>{uang.tempatCatatan(t)}</small>
      </div>
      <span className={jumlah.kelas} onClick={buka}>{jumlah.teks}</span>
    </div>
  );
}
