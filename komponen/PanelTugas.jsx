// Panel Tugas (dashboard.html). Data dan aturannya di public/js/app.js, formnya di DialogTugas.jsx.
import { Component, createRef, useEffect, useLayoutEffect, useRef, useState } from "react";
import { bandingkanWaktu, cekTerlambat, diSampah, kunciTanggal, sedangDikerjakan } from "../public/js/bantu.js";
import GambarKosong from "./GambarKosong";
import KalenderTugas, { bulanIni, jumlahDiBulan } from "./KalenderTugas";
import KartuTugas from "./KartuTugas";
import { bisaDiseret, tempatJatuh } from "./seret";
import { useTugas } from "./useData";

const PER_HALAMAN = 10;   // jumlah tugas per halaman
const TAMPILAN = [["daftar", "btnDaftar", "Daftar"], ["papan", "btnPapan", "Papan"], ["kalender", "btnKalender", "Kalender"]];
const KOLOM = [["belum", "Belum"], ["dikerjakan", "Dikerjakan"], ["selesai", "Selesai"]];
// Daftar yang diurutkan menurut deadline dibagi menjadi kelompok ini
const KELOMPOK = ["Terlambat", "Hari ini", "Berikutnya", "Tanpa deadline", "Selesai"];
const TANPA_FILTER = { cari: "", status: "semua", kategori: "semua" };

export default function PanelTugas() {
  const modul = useTugas();
  const tugas = modul?.sudahSiap() ? modul : null;   // null = tugasnya belum termuat
  const [saring, setSaring] = useState({ ...TANPA_FILTER, urut: "deadline" });
  const [toolbar, setToolbar] = useState(false);
  const [tampilan, setTampilan] = useState("daftar");
  const [kalender, setKalender] = useState(bulanIni);
  const kolomCari = useRef(null);
  const wadah = useRef(null);

  useLayoutEffect(() => {
    try {
      const tersimpan = localStorage.getItem("tampilan");
      if (TAMPILAN.some(([nama]) => nama === tersimpan)) setTampilan(tersimpan);
    } catch (err) {
      // penyimpanan browser diblokir → pakai tampilan daftar
    }
  }, []);
  useEffect(() => { if (toolbar) kolomCari.current.focus(); }, [toolbar]);

  // Cari, saring, atau urutan berubah → kembali ke halaman 1
  function gantiSaring(ubah) {
    setSaring({ ...saring, ...ubah });
    modul?.bukaHalamanDaftar(1);
  }
  const hapusFilter = () => gantiSaring(TANPA_FILTER);
  const saatDiganti = (nama) => (e) => gantiSaring({ [nama]: e.currentTarget.value });

  // Ditutup lagi = pencarian dan saringan dihapus
  function bukaTutupToolbar() {
    if (toolbar) hapusFilter();
    setToolbar(!toolbar);
  }

  function pasangTampilan(nama) {
    setTampilan(nama);
    setKalender({ ...kalender, arah: "" });
    try {
      localStorage.setItem("tampilan", nama);
    } catch (err) {
      // tidak bisa disimpan → tetap berganti untuk kunjungan ini
    }
  }

  const semua = tugas ? tugas.daftarTugas() : [];
  const jumlahSampah = semua.filter(diSampah).length;
  const list = tugas ? saringTugas(tugas, saring, tampilan) : [];
  const diDaftar = tampilan === "daftar" || saring.status === "sampah";   // Sampah selalu memakai tampilan daftar
  const pakaiKalender = tugas !== null && !diDaftar && tampilan === "kalender";
  const pakaiPapan = !diDaftar && tampilan === "papan" && list.length > 0;
  const totalHalaman = diDaftar ? Math.ceil(list.length / PER_HALAMAN) : 0;
  const halaman = Math.min(modul?.halamanDaftar() ?? 1, totalHalaman);

  let isi;
  if (tugas === null) {
    isi = <p className="kosong">Memuat tugas...</p>;
  } else if (pakaiKalender) {
    isi = <KalenderTugas modul={tugas} list={list} kalender={kalender} setKalender={setKalender} />;
  } else if (list.length === 0) {
    isi = <DaftarKosong modul={tugas} saring={saring} adaTugas={semua.length > jumlahSampah} jumlahSampah={jumlahSampah}
      selesaiDisembunyikan={sembunyikanSelesai(saring, tampilan)} hapusFilter={hapusFilter} />;
  } else if (pakaiPapan) {
    isi = <Papan modul={tugas} list={list} />;
  } else {
    isi = isiDaftar(tugas, list, (halaman - 1) * PER_HALAMAN, dikelompokkan(saring, tampilan));
  }
  const jumlahSelesai = semua.filter((t) => t.selesai && !diSampah(t)).length;

  // "hidden" dan pita offline diatur panel.js dan umum.js
  return (
    <main id="panel-tugas" className="container app" suppressHydrationWarning>
      <Sapaan modul={modul} tugas={tugas} />
      <p className="pita-offline tersembunyi" role="status" suppressHydrationWarning>Sedang offline. Data terakhir bisa dilihat, tapi belum bisa diubah.</p>
      {/* Ajakan memasang aplikasi, diisi pasang.js */}
      <div id="tempatPasang" className="lama" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />
      <div className="grid-utama satu-kolom">
        <section className="card">
          <div className="list-header">
            <h2>Tugas</h2>
            <span id="infoJumlah" className="info-jumlah">{tugas && (pakaiKalender ? jumlahDiBulan(list, kalender.bulan) + " deadline bulan ini" : list.length + " tugas")}</span>{" "}
            <button type="button" id="btnCari" className="btn-kecil btn-edit" aria-expanded={toolbar} aria-controls="toolbar" onClick={bukaTutupToolbar}>{toolbar ? "Tutup" : "Cari"}</button>
            <div className="pilih-tampilan" role="group" aria-label="Tampilan tugas" style={{ "--pilihan": TAMPILAN.findIndex(([nama]) => nama === tampilan) }}>
              {TAMPILAN.map(([nama, id, teks]) => <button key={nama} type="button" id={id} aria-pressed={nama === tampilan} onClick={() => pasangTampilan(nama)}>{teks}</button>)}
            </div>
          </div>
          <div id="toolbar" className={toolbar ? "toolbar" : "toolbar tersembunyi"}>
            <input type="search" id="inputCari" placeholder="Cari judul tugas" aria-label="Cari judul tugas" ref={kolomCari} value={saring.cari} onInput={saatDiganti("cari")} />{" "}
            <select id="filterStatus" aria-label="Status" value={saring.status} onChange={saatDiganti("status")}>
              <option value="semua">Semua status</option>
              <option value="belum">Belum selesai</option>
              <option value="dikerjakan">Sedang dikerjakan</option>
              <option value="selesai">Selesai</option>
              <option value="sampah" id="opsiSampah">{"🗑 Sampah" + (tugas ? " (" + jumlahSampah + ")" : "")}</option>
            </select>{" "}
            <select id="filterKategori" aria-label="Kategori" value={saring.kategori} onChange={saatDiganti("kategori")}>
              <option value="semua">Semua kategori</option>
              <option value="Sekolah">Sekolah</option>
              <option value="Pribadi">Pribadi</option>
              <option value="Kerja">Kerja</option>
              <option value="Lainnya">Lainnya</option>
            </select>{" "}
            <select id="urutkan" aria-label="Urutan" value={saring.urut} onChange={saatDiganti("urut")}>
              <option value="deadline">Urut: Deadline</option>
              <option value="terbaru">Urut: Terbaru</option>
              <option value="terlama">Urut: Terlama</option>
              <option value="prioritas">Urut: Prioritas</option>
            </select>
          </div>
          <WadahTugas wadah={wadah} kelas={pakaiPapan ? "daftar-tugas papan" : "daftar-tugas"}>
            {isi}
            {diDaftar && jumlahSelesai > 0 && sembunyikanSelesai(saring, tampilan) && (
              <button key="lihat-selesai" className="btn-kecil btn-edit lihat-selesai" onClick={() => { gantiSaring({ status: "selesai" }); setToolbar(true); }}>{"Lihat " + jumlahSelesai + " tugas selesai"}</button>
            )}
          </WadahTugas>
          <div id="paginasi" className="paginasi">
            {totalHalaman > 1 && <Paginasi halaman={halaman} total={totalHalaman} buka={(nomor) => {
              modul.bukaHalamanDaftar(nomor);
              wadah.current.scrollIntoView({ behavior: "smooth", block: "start" });
            }} />}
          </div>
        </section>
      </div>
    </main>
  );
}

// ---------------- Cari, saring, dan urutkan ----------------
const dikelompokkan = (saring, tampilan) => tampilan === "daftar" && saring.urut === "deadline" && saring.status !== "sampah";
// Di daftar biasa, tugas selesai disimpan di balik tombol "Lihat tugas selesai"
const sembunyikanSelesai = (saring, tampilan) => tampilan === "daftar" && saring.status === "semua" && saring.cari.trim() === "";

function kelompok(t) {
  if (t.selesai) return 4;
  if (cekTerlambat(t)) return 0;
  if (!t.deadline) return 3;
  return t.deadline === kunciTanggal(new Date()) ? 1 : 2;
}

function saringTugas(modul, saring, tampilan) {
  const kata = saring.cari.toLowerCase().trim();
  const STATUS = {
    semua: (t) => !t.selesai || !sembunyikanSelesai(saring, tampilan),
    belum: (t) => !t.selesai,
    dikerjakan: sedangDikerjakan,
    selesai: (t) => t.selesai
  };
  const berkelompok = dikelompokkan(saring, tampilan);
  return modul.daftarTugas()
    .filter((t) => {
      if (!t.judul.toLowerCase().includes(kata)) return false;
      if (saring.status === "sampah") return diSampah(t);
      return !diSampah(t) && STATUS[saring.status](t) && (saring.kategori === "semua" || t.kategori === saring.kategori);
    })
    .sort((a, b) => (berkelompok ? kelompok(a) - kelompok(b) : 0) || bandingkan(a, b, saring.urut, modul.NILAI_PRIORITAS));
}

// Hasil negatif = a di atas b. Yang selesai paling bawah, yang sedang dikerjakan paling atas,
// lalu sesuai pilihan urutan. Jika masih seri, yang dibuat duluan di atas.
function bandingkan(a, b, urut, nilai) {
  return a.selesai - b.selesai
    || sedangDikerjakan(b) - sedangDikerjakan(a)
    || (urut === "terbaru" ? b.dibuat - a.dibuat
      : urut === "terlama" ? a.dibuat - b.dibuat
        : urut === "prioritas" ? nilai[a.prioritas] - nilai[b.prioritas]
          : bandingkanWaktu(a, b))
    || a.dibuat - b.dibuat;
}

// ---------------- Sapaan dan matahari progres ----------------
function Sapaan({ modul, tugas }) {
  const aktif = tugas ? tugas.daftarTugas().filter((t) => !diSampah(t)) : [];
  const belum = aktif.filter((t) => !t.selesai).length;
  const persen = aktif.length > 0 ? Math.round((aktif.length - belum) / aktif.length * 100) : 0;
  // 0% = kaki bukit, 100% = puncak langit. Jalurnya seperempat lingkaran, jadi letaknya dihitung dengan cos dan sin.
  const sudut = (persen / 100) * (Math.PI / 2);
  return (
    <section className="hero">
      <div className="hero-teks">
        <h1 id="sapaan">{modul ? modul.teksSapaan() : "Halo!"}</h1>
        <p id="ringkasTeks">{tugas && ringkasan(aktif.length, belum, aktif.filter(cekTerlambat).length)}</p>
      </div>
      <div id="jalur" className="jalur" role="progressbar" aria-label="Tugas selesai" aria-valuemin="0" aria-valuemax="100" aria-valuenow={persen}
        style={tugas ? { "--naik-x": 1 - Math.cos(sudut), "--naik-y": Math.sin(sudut) } : undefined}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100A100 100 0 0 1 100 0" /></svg>
        <div id="matahari" className="matahari">
          <Persen nilai={persen} />{" "}
          <small>selesai</small>
        </div>
      </div>
    </section>
  );
}

function ringkasan(total, belum, terlambat) {
  if (total === 0) return "Belum ada tugas. Tambahkan satu untuk memulai hari.";
  if (belum === 0) return "Semua tugas selesai. Waktunya istirahat.";
  return belum + " tugas belum selesai, " + (terlambat > 0 ? terlambat + " di antaranya terlambat." : "tidak ada yang terlambat.");
}

// Angka berjalan dari nilai lama ke nilai baru, contoh: 25% → 50%
function Persen({ nilai }) {
  const [tampil, setTampil] = useState(0);
  const terakhir = useRef(0);
  useEffect(() => {
    const awal = terakhir.current;
    const mulai = performance.now();
    const LAMA = document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700;   // milidetik
    const tulis = (angka) => {
      terakhir.current = angka;
      setTampil(angka);
    };
    if (LAMA === 0 || awal === nilai) return tulis(nilai);
    let bingkai = requestAnimationFrame(function langkah(sekarang) {
      const bagian = Math.min(Math.max((sekarang - mulai) / LAMA, 0), 1);   // 0 = mulai, 1 = selesai
      tulis(Math.round(awal + (nilai - awal) * bagian));
      if (bagian < 1) bingkai = requestAnimationFrame(langkah);
    });
    return () => cancelAnimationFrame(bingkai);
  }, [nilai]);
  return <strong id="persenText" className="persen">{tampil + "%"}</strong>;
}

// ---------------- Tempat kartu-kartu tugas ----------------
// Kartu yang berpindah urutan bergeser halus dari letak lama ke letak baru. Letak lamanya harus diukur tepat
// sebelum halaman berubah, dan itu hanya bisa dilakukan komponen berbentuk class.
class WadahTugas extends Component {
  gerak = new Map();   // animasi geser yang sedang berjalan, menurut id tugas

  posisi() {
    const wadah = this.props.wadah.current;
    const asal = wadah.getBoundingClientRect();
    return new Map([...wadah.querySelectorAll(".tugas")].map((kartu) => {
      const kotak = kartu.getBoundingClientRect();
      return [kartu.dataset.id, { kartu, x: kotak.left - asal.left, y: kotak.top - asal.top }];
    }));
  }

  getSnapshotBeforeUpdate() {
    return { posisi: this.posisi(), fokus: document.activeElement?.dataset.fokus };
  }

  componentDidUpdate(_props, _state, lama) {
    this.kembalikanFokus(lama.fokus);
    this.gerak.forEach((animasi) => animasi.cancel());
    this.gerak.clear();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.posisi().forEach(({ kartu, x, y }, id) => {
      const dari = lama.posisi.get(id);
      if (!dari || kartu.classList.contains("baru")) return;
      const geserX = dari.x - x;
      const geserY = dari.y - y;
      if (Math.abs(geserX) < 1 && Math.abs(geserY) < 1) return;   // tidak berpindah
      this.gerak.set(id, kartu.animate(
        [{ transform: "translate(" + geserX + "px, " + geserY + "px)" }, { transform: "none" }],
        { duration: 350, easing: "cubic-bezier(.2, .8, .3, 1)" }
      ));
    });
  }

  // Elemen yang sedang dipakai bisa dibuat ulang, misalnya saat kartunya pindah kolom.
  // Fokusnya dikembalikan ke elemen dengan data-fokus yang sama.
  kembalikanFokus(kunci) {
    if (!kunci || document.activeElement?.dataset.fokus === kunci) return;
    this.props.wadah.current.querySelector("[data-fokus=\"" + kunci + "\"]")?.focus({ preventScroll: true });
  }

  render() {
    return <div id="daftarTugas" className={this.props.kelas} ref={this.props.wadah}>{this.props.children}</div>;
  }
}

function isiDaftar(modul, list, mulai, berkelompok) {
  const potongan = list.slice(mulai, mulai + PER_HALAMAN);
  return potongan.flatMap((t, i) => {
    const kartu = <KartuTugas key={t.id} modul={modul} t={t} berkelompok={berkelompok} />;
    const nomor = kelompok(t);
    if (!berkelompok || (i > 0 && kelompok(potongan[i - 1]) === nomor)) return [kartu];
    const judul = <h3 key={"kelompok-" + nomor} className={"kelompok kelompok-" + nomor}>{KELOMPOK[nomor]}</h3>;
    if (nomor !== 0) return [judul, kartu];
    return [
      <div key="kelompok-0" className="baris-kelompok">
        {judul}
        <button type="button" id="btnJadwalUlang" className="btn-kecil btn-edit" onClick={() => modul.jadwalkanUlang(list.filter((x) => kelompok(x) === 0))}>Jadwal ulang</button>
      </div>, kartu];
  });
}

// ---------------- Papan Kanban ----------------
function Papan({ modul, list }) {
  return KOLOM.map(([status, judul]) => {
    const isi = list.filter((t) => modul.statusTugas(t) === status);
    return (
      <section key={status} className={"kolom kolom-" + status} aria-label={judul} {...tempatJatuh((id) => modul.pindahStatus(id, status))}>
        <div className="kolom-judul">{judul}<span>{isi.length}</span></div>
        {isi.map((t) => <KartuTugas key={t.id} modul={modul} t={t} seret={bisaDiseret(t.id)} />)}
        {isi.length === 0 && <p className="kolom-kosong">Seret tugas ke sini</p>}
      </section>
    );
  });
}

// ---------------- Daftar kosong ----------------
// Ada empat keadaan: sampah kosong, belum punya tugas, semua selesai, dan filter tidak cocok
function DaftarKosong({ modul, saring, adaTugas, jumlahSampah, selesaiDisembunyikan, hapusFilter }) {
  let isi = ["tidakCocok", "Tidak ada yang cocok", "Coba kata lain, atau hapus pencarian dan filter yang sedang dipakai.", "Hapus filter", hapusFilter];
  if (saring.status === "sampah" && jumlahSampah === 0) {
    isi = ["sampahKosong", "Sampah kosong", "Tugas yang kamu hapus akan tersimpan di sini dan bisa dipulihkan."];
  } else if (saring.status !== "sampah" && !adaTugas) {
    isi = ["belumAda", "Belum ada tugas", "Catat satu tugas dulu, sekecil apa pun. Sisanya akan menyusul.", "Tulis tugas pertama", () => modul.bukaFormulir("tugas")];
  } else if (selesaiDisembunyikan && saring.kategori === "semua") {
    isi = ["belumAda", "Semua tugas selesai", "Tidak ada yang perlu dikerjakan sekarang."];
  }
  const [gambar, judul, pesan, teksTombol, aksi] = isi;
  return (
    <div className="kosong">
      <GambarKosong nama={gambar} />
      <h3>{judul}</h3>
      <p>{pesan}</p>
      {aksi && <button className="btn btn-ghost" onClick={aksi}>{teksTombol}</button>}
    </div>
  );
}

// ---------------- « Sebelumnya | 1 2 3 | Berikutnya » ----------------
function Paginasi({ halaman, total, buka }) {
  return (
    <>
      <button className="btn-halaman" disabled={halaman === 1} onClick={() => buka(halaman - 1)}>« Sebelumnya</button>
      {Array.from({ length: total }, (_, i) => i + 1).map((nomor) => (
        <button key={nomor} className={nomor === halaman ? "btn-halaman aktif" : "btn-halaman"} onClick={() => buka(nomor)}>{nomor}</button>
      ))}
      <button className="btn-halaman" disabled={halaman === total} onClick={() => buka(halaman + 1)}>Berikutnya »</button>
    </>
  );
}
