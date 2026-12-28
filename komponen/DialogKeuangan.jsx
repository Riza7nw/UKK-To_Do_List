// Form catat uang, aset, dan kantong, serta kartu rincian catatan dan daftar level.
// Dibuka lewat bukaFormulir() di public/js/keuangan.js. Setiap form memeriksa dan menyimpan lewat fungsi di file yang sama.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DAFTAR_ASET, LEVEL, bacaUnit, formatUnit, nilaiUnit } from "../public/js/aset.js";
import { formatTanggal, kunciTanggal } from "../public/js/bantu.js";
import { bacaRupiah, formatRupiah } from "../public/js/uang.js";
import DialogKategori from "./DialogKategori";
import DialogUtang from "./DialogUtang";
import { DialogTujuan } from "./KartuTujuan";
import Lama from "./Lama";
import PilihanKantong from "./PilihanKantong";
import PilihanKategori, { BARU } from "./PilihanKategori";
import { saatKetikUang, tampilkanDialog, tulisAngka, useDiminta, useKeuangan } from "./useData";

const hariIni = () => kunciTanggal(new Date());

export default function DialogKeuangan() {
  const uang = useKeuangan();
  return (
    <>
      <DialogUang uang={uang} />
      <DialogAset uang={uang} />
      <DialogCatatan uang={uang} />
      <DialogLevel uang={uang} />
      <DialogKantong uang={uang} />
      <DialogUtang uang={uang} />
      <DialogTujuan uang={uang} />
      <DialogKategori uang={uang} />
    </>
  );
}

// ---------------- Uang masuk, keluar, dan pindah ----------------
const LABEL_DARI = { masuk: "Masuk ke kantong", keluar: "Dari kantong", pindah: "Dari kantong" };

function DialogUang({ uang }) {
  const dialog = useRef(null);
  const form = useRef(null);
  const lama = useRef(null);   // catatan yang sedang diedit, null = catatan baru
  const [mengedit, setMengedit] = useState(false);
  const [jenis, setJenis] = useState("keluar");
  const [kategori, setKategori] = useState("");   // "" = otomatis
  const [catatan, setCatatan] = useState("");     // untuk menebak kategorinya
  const [sibuk, setSibuk] = useState(false);

  // Kolomnya diisi langsung, supaya isian yang belum disimpan tidak hilang saat datanya berubah
  function isiKolom(t) {
    const kolom = form.current.elements;
    setJenis(t.jenis);
    setKategori(t.kategori || "");
    setCatatan(t.catatan);
    kolom.jumlah.value = tulisAngka(t.jumlah);
    kolom.catatan.value = t.catatan;
    kolom.tanggal.value = t.tanggal;
    kolom.dariKantong.value = t.kantong;
    kolom.keKantong.value = t.keKantong || "";
  }
  const kosongkan = () => isiKolom({ jenis: "keluar", jumlah: 0, catatan: "", tanggal: hariIni(), kantong: "" });

  useEffect(() => { form.current.elements.tanggal.value ||= hariIni(); }, []);
  useEffect(() => { uang?.saatAsistenMengisi(isiKolom); }, [uang]);

  useDiminta(uang, "uang", (t) => {
    lama.current = t;
    if (t !== null) isiKolom(t);
    setMengedit(t !== null);
    document.getElementById("formAsistenUang").classList.toggle("tersembunyi", t !== null);
    tampilkanDialog(dialog.current);
  });

  function saatDitutup() {
    if (lama.current === null) return;
    lama.current = null;   // isian catatan lama tidak terbawa ke catatan baru
    kosongkan();
  }

  async function simpan(e) {
    e.preventDefault();
    const kolom = form.current.elements;
    const t = {
      jenis,
      jumlah: bacaRupiah(kolom.jumlah.value),
      kantong: kolom.dariKantong.value,
      tanggal: kolom.tanggal.value || hariIni(),
      catatan: kolom.catatan.value.trim(),
      kategori: null
    };
    if (jenis === "pindah") t.keKantong = kolom.keKantong.value;
    else if (kategori !== BARU) t.kategori = kategori || null;
    const kategoriBaru = jenis !== "pindah" && kategori === BARU ? { nama: kolom.namaKategoriBaru.value.trim(), ikon: kolom.ikonKategoriBaru.value } : null;
    setSibuk(true);
    await uang.simpanUang(t, lama.current, () => {
      if (lama.current === null) {
        kolom.jumlah.value = "";
        kolom.catatan.value = "";
        setKategori("");
        setCatatan("");
      }
      dialog.current.close();
    }, kategoriBaru);
    setSibuk(false);
  }

  return (
    <dialog ref={dialog} id="dialogUang" className="lembar" aria-labelledby="judulUang" onClose={saatDitutup}>
      <div className="list-header">
        <h2 id="judulUang">{mengedit ? "Edit Catatan" : "Catat Uang"}</h2>
        <button type="button" id="btnBatalUang" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Batal</button>
      </div>
      <Lama nama="AsistenUang" />
      <form id="formUang" ref={form} onSubmit={simpan}>
        <fieldset className="pilihan-jenis">
          <legend className="khusus-pembaca">Jenis catatan</legend>
          {[["keluar", "Keluar"], ["masuk", "Masuk"], ["pindah", "Pindah"]].map(([nilai, nama]) => (
            <label key={nilai}><input type="radio" name="jenis" value={nilai} checked={jenis === nilai} onChange={() => setJenis(nilai)} /><span>{nama}</span></label>
          ))}
        </fieldset>
        <label htmlFor="jumlah">Jumlah (Rp)</label>{" "}
        <input type="text" id="jumlah" className="kolom-jumlah" inputMode="numeric" placeholder="0" autoComplete="off" onInput={saatKetikUang} />{" "}
        <label htmlFor="dariKantong" id="labelDari">{LABEL_DARI[jenis]}</label>{" "}
        <select id="dariKantong"><PilihanKantong modul={uang} kosong="Pilih kantong" /></select>
        <div id="barisKe" className={jenis === "pindah" ? undefined : "tersembunyi"}>
          <label htmlFor="keKantong">Ke kantong</label>{" "}
          <select id="keKantong"><PilihanKantong modul={uang} kosong="Pilih kantong" /></select>
        </div>
        <label htmlFor="catatan">Catatan</label>{" "}
        <input type="text" id="catatan" maxLength={100} placeholder="Contoh: Makan siang" onInput={(e) => setCatatan(e.currentTarget.value)} />{" "}
        {jenis !== "pindah" && <PilihanKategori uang={uang} jenis={jenis} catatan={catatan} nilai={kategori} setNilai={setKategori} />}
        <label htmlFor="tanggal">Tanggal</label>{" "}
        <input type="date" id="tanggal" />{" "}
        <button type="submit" id="btnCatat" className="btn btn-primary btn-block" disabled={sibuk}>{mengedit ? "Simpan" : "Catat"}</button>
      </form>
    </dialog>
  );
}

// ---------------- Beli dan jual aset ----------------
function DialogAset({ uang }) {
  const dialog = useRef(null);
  const [nomor, setNomor] = useState(0);   // form dibuat baru setiap dibuka, supaya isian lama tidak terbawa
  const [jenis, setJenis] = useState("beli");
  const [kode, setKode] = useState("BTC");

  useDiminta(uang, "aset", (isi) => {
    setNomor(nomor + 1);
    setJenis(isi.jenis);
    if (isi.kode) setKode(isi.kode);
    uang.muatHarga();
    tampilkanDialog(dialog.current);
  });

  return (
    <dialog ref={dialog} id="dialogAset" className="lembar" aria-labelledby="judulAset">
      <div className="list-header">
        <h2 id="judulAset">{jenis === "jual" ? "Jual Aset" : "Tambah Aset"}</h2>
        <button type="button" id="btnBatalAset" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Batal</button>
      </div>
      <FormAset key={nomor} uang={uang} tanggal={nomor === 0 ? undefined : hariIni()} jenis={jenis} setJenis={setJenis} kode={kode} setKode={setKode} tutup={() => dialog.current.close()} />
    </dialog>
  );
}

function FormAset({ uang, tanggal, jenis, setJenis, kode, setKode, tutup }) {
  const form = useRef(null);
  const diisiSendiri = useRef({ unit: false, nilai: false });   // kolom yang diketik pengguna tidak ditimpa
  const [sibuk, setSibuk] = useState(false);
  const a = DAFTAR_ASET[kode];
  const jual = jenis === "jual";
  const harga = uang?.hargaSekarang(kode);
  const punya = uang?.unitDimiliki(kode) || 0;

  const info = [];
  if (harga) info.push("1 " + a.satuan + " = " + formatRupiah(Math.round(harga)) + ".");
  if (uang && jual) info.push(punya > 0 ? "Punyamu " + uang.unitLayar({ ...a, unit: punya }) + "." : "Kamu belum punya aset ini.");
  if (kode === "EMAS") info.push("Ini harga emas dunia, harga di toko bisa berbeda.");

  // Isi salah satu, yang lain dihitung dari harga sekarang
  function hitungOtomatis() {
    if (!harga) return;
    const { unitAset, nilaiAset } = form.current.elements;
    const { unit, nilai } = diisiSendiri.current;
    if (unit && !nilai) {
      nilaiAset.value = tulisAngka(Math.max(nilaiUnit(bacaUnit(unitAset.value), harga), 0));
    } else if (nilai && !unit) {
      const dapat = Math.round(bacaRupiah(nilaiAset.value) / harga * 1e8);
      unitAset.value = dapat > 0 ? formatUnit(dapat) : "";
    }
  }
  useLayoutEffect(hitungOtomatis, [harga, kode, jenis]);

  function jualSemua() {
    form.current.elements.unitAset.value = formatUnit(punya);
    diisiSendiri.current = { unit: true, nilai: false };
    hitungOtomatis();
  }

  async function simpan(e) {
    e.preventDefault();
    const kolom = form.current.elements;
    setSibuk(true);
    await uang.simpanAset({
      jual, kode,
      unit: bacaUnit(kolom.unitAset.value),
      jumlah: bacaRupiah(kolom.nilaiAset.value),
      kantong: kolom.kantongAset.value,
      tanggal: kolom.tanggalAset.value || hariIni()
    }, tutup);
    setSibuk(false);
  }

  return (
    <form id="formAset" ref={form} onSubmit={simpan}>
      <fieldset className="pilihan-jenis pilihan-dua">
        <legend className="khusus-pembaca">Tambah atau jual</legend>
        {[["beli", "Tambah"], ["jual", "Jual"]].map(([nilai, nama]) => (
          <label key={nilai}><input type="radio" name="jenisAset" value={nilai} checked={jenis === nilai} onChange={() => setJenis(nilai)} /><span>{nama}</span></label>
        ))}
      </fieldset>
      <label htmlFor="pilihAset">Aset</label>{" "}
      <select id="pilihAset" value={kode} onChange={(e) => setKode(e.target.value)}>
        {Object.entries(DAFTAR_ASET).map(([id, { nama, satuan }]) => <option key={id} value={id}>{nama + " (" + satuan + ")"}</option>)}
      </select>
      <p id="infoAset" className="asisten-info" role="status">{info.join(" ")}</p>
      <div className="baris-2">
        <div>
          <label htmlFor="unitAset" id="labelUnit">{"Banyaknya (" + a.satuan + ")"}</label>{" "}
          <input type="text" id="unitAset" inputMode="decimal" maxLength={20} placeholder="0" autoComplete="off" onInput={(e) => {
            diisiSendiri.current.unit = e.currentTarget.value !== "";
            hitungOtomatis();
          }} />
        </div>
        <div>
          <label htmlFor="nilaiAset" id="labelNilai">{jual ? "Hasil penjualan (Rp)" : "Harga beli (Rp)"}</label>{" "}
          <input type="text" id="nilaiAset" inputMode="numeric" placeholder="0" autoComplete="off" onInput={(e) => {
            saatKetikUang(e);
            diisiSendiri.current.nilai = e.currentTarget.value !== "";
            hitungOtomatis();
          }} />
        </div>
      </div>
      <button type="button" id="btnSemuaAset" className={jual && punya > 0 ? "btn-kecil btn-edit" : "btn-kecil btn-edit tersembunyi"} onClick={jualSemua}>Jual semua</button>
      <p className="asisten-info">Isi salah satu, yang lain dihitung dari harga sekarang dan bisa kamu ubah.</p>
      <label htmlFor="kantongAset" id="labelKantongAset">{jual ? "Uangnya masuk ke" : "Dibayar dari"}</label>{" "}
      <select id="kantongAset"><PilihanKantong modul={uang} kosong={jual ? "Tidak dicatat di kantong" : "Sudah punya, tidak mengurangi kantong"} /></select>{" "}
      <label htmlFor="tanggalAset">Tanggal</label>{" "}
      <input type="date" id="tanggalAset" defaultValue={tanggal} />{" "}
      <button type="submit" id="btnSimpanAset" className="btn btn-primary btn-block" disabled={sibuk}>{jual ? "Jual" : "Simpan Aset"}</button>
    </form>
  );
}

// ---------------- Kartu rincian satu catatan ----------------
function DialogCatatan({ uang }) {
  const dialog = useRef(null);
  const [dibuka, setDibuka] = useState(null);   // { t: catatannya, pilihan: filter riwayat saat dibuka }

  useDiminta(uang, "catatan", (isi) => {
    setDibuka(isi);
    tampilkanDialog(dialog.current);
  });

  // Ditutup dulu, karena form dan jendela konfirmasi ada di belakangnya
  const lanjut = (aksi) => () => { dialog.current.close(); aksi(); };
  const t = dibuka?.t;
  const jumlah = t && uang.tulisanJumlah(t, dibuka.pilihan);
  return (
    <dialog ref={dialog} id="dialogCatatan" className="lembar" aria-labelledby="judulCatatan">
      <div className="list-header">
        <h2 id="judulCatatan">Rincian</h2>
        <button type="button" id="btnTutupCatatan" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Tutup</button>
      </div>
      <strong id="jumlahCatatan" className={jumlah && jumlah.kelas + " rincian-jumlah"}>{jumlah?.teks}</strong>
      <p id="namaCatatan" className="rincian-nama">{t && uang.namaCatatan(t)}</p>
      <dl id="rincianCatatan" className="rincian">
        {t && uang.isiRincian(t).map(([label, isi]) => <div key={label}><dt>{label}</dt><dd>{isi}</dd></div>)}
      </dl>
      <div id="aksiCatatan" className="aksi">
        {t && uang.bisaDiedit(t) && <button type="button" className="btn-kecil btn-edit" onClick={lanjut(() => uang.bukaFormulir("uang", t))}>Edit</button>}
        {t && <button type="button" className="btn-kecil btn-hapus" onClick={lanjut(() => uang.tanyaHapusCatatan(t))}>Hapus</button>}
      </div>
    </dialog>
  );
}

// ---------------- Daftar level ----------------
function DialogLevel({ uang }) {
  const dialog = useRef(null);
  const sekarang = uang?.levelSekarang();

  useDiminta(uang, "level", () => tampilkanDialog(dialog.current));
  useLayoutEffect(() => { if (!sekarang && dialog.current.open) dialog.current.close(); });   // misalnya nominalnya baru disensor

  return (
    <dialog ref={dialog} id="dialogLevel" className="lembar" aria-labelledby="judulLevel">
      <div className="list-header">
        <h2 id="judulLevel">Level</h2>
        <button type="button" id="btnTutupLevel" className="btn-kecil btn-edit" onClick={() => dialog.current.close()}>Tutup</button>
      </div>
      <p id="rekorUang" className="asisten-info">{sekarang && "Rekor tertinggimu " + formatRupiah(sekarang.rekor) + ". Level mengikuti total sekarang, jadi bisa naik dan turun."}</p>
      <ol id="daftarLevel" className="daftar-level">
        {sekarang && LEVEL.map((l) => {
          const tercapai = sekarang.rekor >= l.mulai;
          const tanggal = sekarang.capaian[l.level];
          return (
            <li key={l.level} className={l.level === sekarang.level ? "level-ini" : tercapai ? "" : "level-nanti"} aria-current={l.level === sekarang.level || undefined}>
              <span className="level-nomor">{l.level}</span>
              <div>
                <strong>{l.nama}</strong>
                <small>{"Mulai " + formatRupiah(l.mulai) + (tanggal ? ", tercapai " + formatTanggal(tanggal) : "")}</small>
              </div>
              <span>{tercapai ? "🏆" : ""}</span>
            </li>
          );
        })}
      </ol>
    </dialog>
  );
}

// ---------------- Kantong ----------------
const IKON = [["💰", "Uang"], ["🏦", "Tabungan"], ["🚌", "Transport"], ["🍜", "Makan"], ["🎒", "Sekolah"], ["🛍️", "Belanja"], ["🎮", "Hiburan"], ["🚨", "Darurat"]];

function DialogKantong({ uang }) {
  const dialog = useRef(null);
  const [{ nomor, k }, setDibuka] = useState({ nomor: 0, k: null });   // k = kantong yang diedit, null = kantong baru

  useDiminta(uang, "kantong", (isi) => {
    setDibuka({ nomor: nomor + 1, k: isi?.id ? isi : null });
    tampilkanDialog(dialog.current);
    if (isi?.pesan) uang.tampilkanToast(isi.pesan);   // setelah dialognya terbuka, supaya tidak tertutup olehnya
  });

  const tutup = () => dialog.current.close();
  return (
    <dialog ref={dialog} id="dialogKantong" className="lembar" aria-labelledby="judulKantong">
      <div className="list-header">
        <h2 id="judulKantong">{k === null ? "Kantong Baru" : "Edit Kantong"}</h2>
        <button type="button" id="btnBatalKantong" className="btn-kecil btn-edit" onClick={tutup}>Batal</button>
      </div>
      <FormKantong key={nomor} uang={uang} k={k} tutup={tutup} />
    </dialog>
  );
}

// Dibuat baru setiap dialognya dibuka, jadi isian awalnya cukup lewat defaultValue
function FormKantong({ uang, k, tutup }) {
  const [sibuk, setSibuk] = useState(false);

  async function simpan(e) {
    e.preventDefault();
    const kolom = e.currentTarget.elements;
    const data = {
      nama: kolom.namaKantong.value.trim(),
      ikon: kolom.ikonKantong.value,
      target: bacaRupiah(kolom.targetKantong.value) || null
    };
    setSibuk(true);
    await uang.simpanKantong(data, bacaRupiah(kolom.saldoAwal.value), k?.id ?? null, tutup);
    setSibuk(false);
  }

  return (
    <form id="formKantong" onSubmit={simpan}>
      <div className="baris-2">
        <div>
          <label htmlFor="namaKantong">Nama kantong *</label>{" "}
          <input type="text" id="namaKantong" maxLength={40} placeholder="Contoh: Transport" required defaultValue={k?.nama} />
        </div>
        <div>
          <label htmlFor="ikonKantong">Ikon</label>{" "}
          <select id="ikonKantong" defaultValue={k?.ikon}>
            {IKON.map(([ikon, nama]) => <option key={ikon} value={ikon}>{ikon + " " + nama}</option>)}
            {/* Ikon dari CuanQuest yang tidak ada di daftar */}
            {k !== null && !IKON.some(([ikon]) => ikon === k.ikon) && <option value={k.ikon}>{k.ikon}</option>}
          </select>
        </div>
      </div>
      <div className="baris-2">
        <div id="barisSaldoAwal" className={k === null ? undefined : "tersembunyi"}>
          <label htmlFor="saldoAwal">Saldo sekarang (Rp)</label>{" "}
          <input type="text" id="saldoAwal" inputMode="numeric" placeholder="0" autoComplete="off" onInput={saatKetikUang} />
        </div>
        <div>
          <label htmlFor="targetKantong">Target (Rp)</label>{" "}
          <input type="text" id="targetKantong" inputMode="numeric" placeholder="Opsional" autoComplete="off" defaultValue={tulisAngka(k?.target)} onInput={saatKetikUang} />
        </div>
      </div>
      <button type="submit" className="btn btn-primary btn-block" disabled={sibuk}>Simpan Kantong</button>
    </form>
  );
}
