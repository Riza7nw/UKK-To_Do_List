// Form tugas dan rincian satu langkah. Dibuka lewat bukaFormulir() di public/js/app.js, dan disimpan lewat fungsi di file yang sama.
import { useEffect, useRef, useState } from "react";
import { cocokkanKantong, diSampah } from "../public/js/bantu.js";
import { bacaRupiah } from "../public/js/uang.js";
import Lama from "./Lama";
import PilihanKantong from "./PilihanKantong";
import { saatKetikUang, tampilkanDialog, tulisAngka, useDiminta, useTugas } from "./useData";

export default function DialogTugas() {
  const modul = useTugas();
  return (
    <>
      <FormTugas modul={modul} />
      <DetailLangkah modul={modul} />
    </>
  );
}

// ---------------- Tambah dan edit tugas ----------------
const KOSONG = { judul: "", deskripsi: "", prioritas: "sedang", kategori: "Sekolah", deadline: "", jam: "", ulang: "tidak", modal: 0 };

function FormTugas({ modul }) {
  const dialog = useRef(null);
  const form = useRef(null);
  const detail = useRef(null);
  const idLama = useRef(null);   // tugas yang sedang diedit, null = tugas baru
  const [mengedit, setMengedit] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const punyaKantong = modul !== null && modul.semuaKantong().length > 0;

  // Kolomnya diisi langsung, supaya isian yang belum disimpan tidak hilang saat datanya berubah
  function isiKolom(t) {
    const kolom = form.current.elements;
    kolom.judul.value = t.judul;
    kolom.deskripsi.value = t.deskripsi || "";
    kolom.prioritas.value = t.prioritas;
    kolom.kategori.value = t.kategori;
    kolom.deadline.value = t.deadline || "";
    kolom.jam.value = t.jam || "";
    kolom.ulang.value = t.ulang || "tidak";
    kolom.modalUang.value = tulisAngka(t.modal);
    kolom.modalKantong.value = modul?.cariKantong(t.modalKantong) ? t.modalKantong : "";
  }

  function pasangMode(id) {
    idLama.current = id;
    setMengedit(id !== null);
    document.getElementById("formAsisten").classList.toggle("tersembunyi", id !== null);
  }

  function kosongkan() {
    isiKolom(KOSONG);
    pasangMode(null);
  }

  function tampilkan() {
    const kolom = form.current.elements;
    tampilkanDialog(dialog.current);
    // "Detail lainnya" langsung terbuka jika ada isinya
    detail.current.open = kolom.deskripsi.value !== "" || kolom.ulang.value !== "tidak" || kolom.modalUang.value !== "";
  }

  function tutup() {
    kosongkan();
    dialog.current.close();
  }

  // diminta = null (tugas baru, ketikan sebelumnya masih ada), { edit: id }, atau { deadline }
  useDiminta(modul, "tugas", (diminta) => {
    if (diminta?.edit) {
      const t = modul.cariTugas(diminta.edit);
      if (!t) return;
      isiKolom(t);
      pasangMode(t.id);
    } else if (diminta?.deadline) {
      kosongkan();
      form.current.elements.deadline.value = diminta.deadline;
    }
    tampilkan();
  });

  // Isi form dari hasil asisten AI. Hasilnya catatan untuk pengguna, atau "" jika tidak ada yang perlu dilengkapi.
  useEffect(() => {
    modul?.saatAsistenMengisi((t) => {
      const kantong = modul.semuaKantong();
      pasangMode(null);
      isiKolom({ ...t, modal: kantong.length > 0 ? t.modal : 0, modalKantong: "" });
      tampilkan();
      if (!t.modal) return "";
      if (kantong.length === 0) return "Modalnya belum terisi karena kamu belum punya kantong di Keuangan.";
      const pilihan = form.current.elements.modalKantong;
      pilihan.value = cocokkanKantong(t.kantong, kantong);
      return pilihan.value === "" ? "Pilih juga kantong untuk modalnya." : "";
    });
  }, [modul]);

  function saatDikirim(e) {
    e.preventDefault();
    const kolom = form.current.elements;
    const data = {
      judul: kolom.judul.value.trim(),
      deskripsi: kolom.deskripsi.value.trim(),
      prioritas: kolom.prioritas.value,
      kategori: kolom.kategori.value,
      deadline: kolom.deadline.value || null,
      jam: kolom.jam.value || null,
      ulang: kolom.ulang.value,
      modal: bacaRupiah(kolom.modalUang.value),
      modalKantong: null
    };
    if (data.modal > 0) data.modalKantong = kolom.modalKantong.value;

    if (data.judul === "") return modul.tampilkanToast("Judul tugas wajib diisi", true);
    // Nomor tugas baru (0001, 0002, ...) harus dibaca dari server
    if (idLama.current === null && !navigator.onLine) return modul.tampilkanToast("Butuh internet untuk menambah tugas baru", true);
    if (data.deadline === null && (data.ulang !== "tidak" || data.jam !== null)) {
      modul.tampilkanToast(data.ulang !== "tidak" ? "Isi deadline pertama untuk tugas berulang" : "Isi tanggal deadline untuk jam ini", true);
      return kolom.deadline.focus();
    }
    if (data.modalKantong === "") {
      modul.tampilkanToast("Pilih kantong untuk modalnya", true);
      detail.current.open = true;
      return kolom.modalKantong.focus();
    }
    setSibuk(true);
    modul.simpanTugas(data, idLama.current, tutup).finally(() => setSibuk(false));
  }

  return (
    // Ditutup dengan Esc: ketikan tugas baru disimpan, tapi mode edit dibatalkan
    <dialog id="dialogTugas" className="lembar" aria-labelledby="judulForm" ref={dialog} onClose={() => { if (idLama.current !== null) kosongkan(); }}>
      <div className="list-header">
        <h2 id="judulForm">{mengedit ? "Edit Tugas" : "Tambah Tugas"}</h2>
        <button type="button" id="btnBatal" className="btn-kecil btn-edit" onClick={tutup}>Batal</button>
      </div>
      <Lama nama="AsistenTugas" />
      <form id="formTugas" ref={form} onSubmit={saatDikirim}>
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
        <details id="detailLain" ref={detail}>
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
          <div id="barisModal" className={punyaKantong ? "baris-2" : "baris-2 tersembunyi"}>
            <div>
              <label htmlFor="modalUang">Modal (Rp)</label>{" "}
              <input type="text" id="modalUang" inputMode="numeric" placeholder="Opsional" autoComplete="off" onInput={saatKetikUang} />
            </div>
            <div>
              <label htmlFor="modalKantong">Dari kantong</label>{" "}
              <select id="modalKantong"><PilihanKantong modul={modul} kosong="Pilih kantong" /></select>
            </div>
          </div>
        </details>
        <button type="submit" id="btnSimpan" className="btn btn-primary btn-block" disabled={sibuk}>{mengedit ? "Simpan Perubahan" : "+ Tambah Tugas"}</button>
      </form>
    </dialog>
  );
}

// ---------------- Rincian satu langkah ----------------
function DetailLangkah({ modul }) {
  const dialog = useRef(null);
  const form = useRef(null);
  const [langkah, setLangkah] = useState(null);   // { id, nomor, teks, judul, terkunci }
  const tutup = () => dialog.current.close();

  useDiminta(modul, "langkah", ({ id, nomor }) => {
    const t = modul.cariTugas(id);
    const s = t?.subtugas?.[nomor];
    if (!s) return;
    const kolom = form.current.elements;
    kolom.beresLangkah.checked = s.selesai;
    kolom.namaLangkah.value = s.teks;
    kolom.jamLangkah.value = s.jam || "";
    kolom.catatanLangkah.value = s.catatan || "";
    setLangkah({ id, nomor, teks: s.teks, judul: t.judul, terkunci: t.selesai || diSampah(t) });   // terkunci = hanya bisa dilihat
    tampilkanDialog(dialog.current);
  });

  // Selagi kartunya dibuka, daftarnya bisa berubah dari perangkat lain
  function masihAda() {
    if (modul.ambilSubtugas(langkah.id)[langkah.nomor]?.teks === langkah.teks) return true;
    tutup();
    modul.tampilkanToast("Langkah ini sudah berubah atau dihapus", true);
    return false;
  }

  async function simpan(e) {
    e.preventDefault();
    if (!masihAda()) return;
    const kolom = form.current.elements;
    const baru = { teks: kolom.namaLangkah.value.trim(), selesai: kolom.beresLangkah.checked };
    if (baru.teks === "") return kolom.namaLangkah.focus();
    if (kolom.jamLangkah.value !== "") baru.jam = kolom.jamLangkah.value;
    if (kolom.catatanLangkah.value.trim() !== "") baru.catatan = kolom.catatanLangkah.value.trim();
    const daftar = modul.ambilSubtugas(langkah.id);
    daftar[langkah.nomor] = baru;
    if (await modul.simpanSubtugas(langkah.id, daftar)) tutup();
  }

  async function hapus() {
    if (masihAda() && await modul.hapusSubtugas(langkah.id, langkah.nomor)) tutup();
  }

  return (
    <dialog id="dialogLangkah" className="lembar" aria-labelledby="judulLangkah" ref={dialog}>
      <div className="list-header">
        <h2 id="judulLangkah">Detail Langkah</h2>
        <button type="button" id="btnTutupLangkah" className="btn-kecil btn-edit" onClick={tutup}>Tutup</button>
      </div>
      <p id="tugasLangkah" className="rincian-nama">{langkah && "Langkah dari \"" + langkah.judul + "\""}</p>
      <form id="formLangkah" ref={form} onSubmit={simpan}>
        <fieldset id="isiLangkah" disabled={langkah?.terkunci === true}>
          <label className="saklar-langkah"><input type="checkbox" id="beresLangkah" className="kotak-centang" /> Sudah selesai</label>{" "}
          <label htmlFor="namaLangkah">Nama langkah *</label>{" "}
          <input type="text" id="namaLangkah" maxLength={100} required />{" "}
          <label htmlFor="jamLangkah">Jam</label>{" "}
          <input type="time" id="jamLangkah" />{" "}
          <label htmlFor="catatanLangkah">Catatan</label>{" "}
          <textarea id="catatanLangkah" rows={3} maxLength={300} placeholder="Opsional" />{" "}
          <button type="submit" className="btn btn-primary btn-block">Simpan</button>{" "}
          <button type="button" id="btnHapusLangkah" className="btn-kecil btn-hapus" onClick={hapus}>Hapus langkah</button>
        </fieldset>
      </form>
    </dialog>
  );
}
