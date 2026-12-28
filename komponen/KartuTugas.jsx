// Satu kartu tugas beserta langkah-langkahnya. Dipakai di daftar, papan, dan kalender.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cekTerlambat, diSampah, formatJam, formatTanggal, formatWaktuDekat, sedangDikerjakan } from "../public/js/bantu.js";
import { berulang, teksUlang } from "../public/js/ulang.js";
import { bisaDibuka } from "./useData";

export default function KartuTugas({ modul, t, berkelompok = false, seret }) {
  const kartu = useRef(null);
  const sampah = diSampah(t);
  const dikerjakan = sedangDikerjakan(t);
  const terbuka = sampah || modul.kartuDibuka() === t.id;
  const animasi = useAnimasi(modul, t.id);
  const keluar = modul.kartuKeluar(t.id);

  // Kartu menyusut dan menghilang (lihat .tugas.keluar di style.css)
  useLayoutEffect(() => {
    if (!keluar) return;
    const elemen = kartu.current;
    elemen.style.height = elemen.offsetHeight + "px";   // tinggi awal, supaya bisa menyusut ke 0
    elemen.getBoundingClientRect();                     // paksa browser memakai tinggi awal dulu
    elemen.classList.add("keluar");
    return () => {
      elemen.style.height = "";
      elemen.classList.remove("keluar");
    };
  }, [keluar]);

  const kelas = ["tugas prioritas-" + t.prioritas, t.selesai && "selesai", sampah && "dihapus", dikerjakan && "dikerjakan", animasi?.kelas, terbuka && "terbuka"];
  const pembuka = sampah ? { className: "tugas-isi" }
    : { ...bisaDibuka("kartu-" + t.id, () => modul.bukaTutupKartu(t.id)), className: "tugas-isi bisa-diklik", "aria-expanded": terbuka };
  const badge = daftarBadge(modul, t, terbuka, berkelompok);

  return (
    <div ref={kartu} className={kelas.filter(Boolean).join(" ")} data-id={t.id} style={animasi && { "--mundur": animasi.mundur }} {...seret}>
      <button type="button" className="cek" data-fokus={"cek-" + t.id} aria-label={(t.selesai ? "Batal selesai: " : "Tandai selesai: ") + t.judul}
        onClick={() => (t.selesai ? modul.batalSelesai(t.id) : modul.tandaiSelesai(t.id))}>{t.selesai ? "✓" : ""}</button>
      <div {...pembuka}>
        <h3>{t.judul}</h3>
        {terbuka && t.deskripsi && <p className="desk">{t.deskripsi}</p>}
        {badge.length > 0 && <div className="badges">{badge.map(([teks, warna]) => <span key={teks} className={warna ? "badge " + warna : "badge"}>{teks}</span>)}</div>}
      </div>
      {terbuka && <Langkah modul={modul} t={t} />}
      {terbuka && <Aksi modul={modul} t={t} />}
    </div>
  );
}

// Animasi kartu yang baru muncul atau baru selesai. --mundur membuat animasi lanjut dari posisi terakhir jika kartunya
// dibuat ulang di tengah jalan, dan nilainya tidak boleh berubah selama kartunya masih sama.
function useAnimasi(modul, id) {
  const terakhir = useRef(null);
  const animasi = modul.animasiKartu(id);
  if (animasi === null) terakhir.current = null;
  else if (terakhir.current?.mulai !== animasi.mulai) terakhir.current = { ...animasi, mundur: "-" + (Date.now() - animasi.mulai) + "ms" };
  return terakhir.current;
}

// Keterangan kecil di bawah judul: [teks, warna]
function daftarBadge(modul, t, terbuka, berkelompok) {
  const badge = [];
  const terlambat = cekTerlambat(t);
  const waktu = t.deadline ? formatWaktuDekat(t, new Date()) : "";

  // Yang selalu terlihat: hanya yang penting
  if (sedangDikerjakan(t)) badge.push(["Sedang dikerjakan", "progres"]);
  // di daftar berkelompok, "Terlambat" sudah tertulis di judul kelompoknya
  if (t.deadline) badge.push([(terlambat && !berkelompok ? "Terlambat: " : "") + waktu, terlambat ? "lewat" : ""]);
  if (t.prioritas === "tinggi" && !t.selesai) badge.push(["Prioritas tinggi", "tinggi"]);
  const runtutan = t.selesai || terlambat || diSampah(t) ? 0 : modul.runtutan(t);
  if (runtutan > 1) badge.push(["🔥 " + runtutan + " kali berturut-turut", ""]);
  if (modul.kurangModal(t.id)) badge.push(["Modal kurang " + modul.rupiahLayar(modul.kurangModal(t.id)), "merah"]);
  if (!terbuka) {
    const langkah = t.subtugas || [];
    if (langkah.length > 0) badge.push(["Langkah " + langkah.filter((l) => l.selesai).length + "/" + langkah.length, ""]);
    return badge;
  }

  // Sisanya hanya saat kartunya dibuka
  if (t.prioritas !== "tinggi" || t.selesai) badge.push(["Prioritas " + t.prioritas, t.prioritas]);
  badge.push([t.kategori, ""]);
  // tanggal lengkap, jika di atas baru tertulis "Besok" atau nama hari
  if (t.deadline && !waktu.startsWith(formatTanggal(t.deadline))) badge.push(["📅 " + formatTanggal(t.deadline), ""]);
  if (t.modal > 0) {
    const k = modul.cariKantong(t.modalKantong);
    badge.push(["💰 " + modul.rupiahLayar(t.modal) + (k ? " dari " + k.nama : ""), ""]);
  }
  if (berulang(t) && t.deadline) badge.push(["🔁 " + teksUlang(t), ""]);
  return badge;
}

// ---------------- Tombol di kartu yang dibuka ----------------
function Aksi({ modul, t }) {
  if (diSampah(t)) {
    return (
      <div className="aksi">
        <button className="btn-kecil btn-pulihkan" onClick={() => modul.pulihkanTugas(t.id)}>Pulihkan</button>
        <button className="btn-kecil btn-hapus" onClick={() => modul.hapusPermanen(t.id)}>Hapus Permanen</button>
      </div>
    );
  }
  const dikerjakan = sedangDikerjakan(t);
  return (
    <div className="aksi">
      {!t.selesai && <button className="btn-kecil btn-edit" onClick={() => modul.toggleDikerjakan(t.id, dikerjakan)}>{dikerjakan ? "Berhenti" : "Mulai"}</button>}
      {!t.selesai && <button className="btn-kecil btn-edit" aria-label={"Mode fokus untuk " + t.judul} onClick={() => modul.bukaFokus(t)}>Fokus</button>}
      {t.selesai && <button className="btn-kecil btn-batal-selesai" onClick={() => modul.batalSelesai(t.id)}>Batal selesai</button>}
      <button className="btn-kecil btn-edit" onClick={() => modul.bukaFormulir("tugas", { edit: t.id })}>Edit</button>
      <button className="btn-kecil btn-hapus" onClick={() => modul.hapusTugas(t.id)}>Hapus</button>
    </div>
  );
}

// ---------------- Langkah kecil di dalam tugas ----------------
const ketikan = {};   // tulisan yang belum disimpan di kolom "Tambah langkah", tetap ada walau kartunya ditutup

function Langkah({ modul, t }) {
  const kolom = useRef(null);
  const daftar = t.subtugas || [];
  const bisaDiubah = !t.selesai && !diSampah(t);
  const terbuka = modul.langkahDibuka(t.id);
  const beres = daftar.filter((s) => s.selesai).length;
  if (daftar.length === 0 && !bisaDiubah) return <div className="subtugas" />;

  function tulis(teks) {
    ketikan[t.id] = teks;
    if (kolom.current) kolom.current.value = teks;
  }

  async function tambah(e) {
    e.preventDefault();
    kolom.current.focus();   // siap mengetik langkah berikutnya
    const teks = kolom.current.value.trim();
    if (teks === "") return;
    tulis("");
    if (!await modul.tambahSubtugas(t.id, teks)) tulis(teks);   // gagal → tulisannya dikembalikan
  }

  return (
    <div className="subtugas">
      <button type="button" className="subtugas-tombol" data-fokus={"tombol-" + t.id} aria-expanded={terbuka} onClick={() => modul.bukaTutupLangkah(t.id)}>
        {daftar.length > 0 ? "Langkah " + beres + "/" + daftar.length : "+ Langkah"}
      </button>
      {daftar.length > 0 && <span className="subtugas-garis"><span style={{ width: (beres / daftar.length * 100) + "%" }} /></span>}
      {terbuka && (
        <ul>
          {daftar.map((s, nomor) => {
            const keterangan = [s.jam ? formatJam(s.jam) : "", s.catatan || ""].filter(Boolean).join(" · ");
            return (
              <li key={nomor} className={s.selesai ? "beres" : undefined}>
                <Centang selesai={s.selesai} disabled={!bisaDiubah} data-fokus={"centang-" + t.id + "-" + nomor} aria-label={s.teks} simpan={() => modul.centangSubtugas(t.id, nomor)} />
                <button type="button" className="subtugas-detail" data-fokus={"langkah-" + t.id + "-" + nomor} onClick={() => modul.bukaFormulir("langkah", { id: t.id, nomor })}>
                  <span>{s.teks}</span>
                  {keterangan !== "" && <small>{keterangan}</small>}
                </button>
                {bisaDiubah && <button type="button" className="subtugas-hapus" aria-label={"Hapus langkah " + s.teks} onClick={() => modul.hapusSubtugas(t.id, nomor)}>✕</button>}
              </li>
            );
          })}
        </ul>
      )}
      {terbuka && bisaDiubah && (
        <form className="subtugas-form" onSubmit={tambah}>
          <input type="text" ref={kolom} maxLength={100} placeholder="Tambah langkah, lalu Enter" aria-label={"Langkah baru untuk " + t.judul}
            data-fokus={"input-" + t.id} defaultValue={ketikan[t.id] || ""} onInput={(e) => { ketikan[t.id] = e.currentTarget.value; }} />
          <button className="btn-kecil btn-edit">Tambah</button>
        </form>
      )}
    </div>
  );
}

// Langsung tercentang saat diketuk, dan kembali seperti semula jika gagal disimpan
function Centang({ selesai, simpan, ...lain }) {
  const [tercentang, setTercentang] = useState(selesai);
  useEffect(() => setTercentang(selesai), [selesai]);
  return <input type="checkbox" {...lain} checked={tercentang} onChange={async (e) => {
    setTercentang(e.currentTarget.checked);
    if (!await simpan()) setTercentang(selesai);
  }} />;
}
