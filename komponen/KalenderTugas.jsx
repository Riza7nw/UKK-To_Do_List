// Tampilan Kalender di panel Tugas. Semua perubahan data dilakukan public/js/app.js.
import { bandingkanWaktu, formatJam, kunciTanggal, sudahLewat } from "../public/js/bantu.js";
import { hariBesar, liburLengkap } from "../public/js/libur.js";
import KartuTugas from "./KartuTugas";
import { bisaDiseret, tempatJatuh } from "./seret";

const NAMA_HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MAKS_PER_KOTAK = 3;   // tugas yang ditulis di satu kotak tanggal, sisanya "+2 lagi"

const awalBulan = (tanggal) => new Date(tanggal.getFullYear(), tanggal.getMonth(), 1);

// Isi kalender = { bulan yang tampil, tanggal yang dipilih, arah animasi saat bulannya berganti ("maju" / "mundur") }
export function bulanIni() {
  const kini = new Date();
  return { bulan: awalBulan(kini), tanggal: kunciTanggal(kini), arah: "" };
}

// Berapa tugas berdeadline di bulan yang sedang tampil
export function jumlahDiBulan(list, bulan) {
  const awalan = kunciTanggal(bulan).slice(0, 7);   // "2026-12"
  return list.filter((t) => t.deadline && t.deadline.startsWith(awalan)).length;
}

export default function KalenderTugas({ modul, list, kalender, setKalender }) {
  const { bulan, tanggal, arah } = kalender;
  const urut = [...list].sort((a, b) => a.selesai - b.selesai || bandingkanWaktu(a, b));   // jam lebih awal di atas
  const padaTanggal = (kunci) => urut.filter((t) => t.deadline === kunci);
  const tanpaDeadline = urut.filter((t) => !t.deadline && !t.selesai);

  function buka(bulanBaru, tanggalBaru = tanggal) {
    const selisih = bulanBaru - bulan;
    setKalender({ bulan: bulanBaru, tanggal: tanggalBaru, arah: selisih > 0 ? "maju" : selisih < 0 ? "mundur" : arah });
  }
  const geser = (jumlah) => buka(new Date(bulan.getFullYear(), bulan.getMonth() + jumlah, 1));

  return (
    <>
      <div className="kal-kepala">
        <h3 aria-live="polite">{bulan.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</h3>
        <button type="button" className="kal-geser" data-fokus="kal-geser-1" aria-label="Bulan sebelumnya" onClick={() => geser(-1)}>‹</button>
        <button type="button" className="kal-geser" data-fokus="kal-geser1" aria-label="Bulan berikutnya" onClick={() => geser(1)}>›</button>
        <button type="button" className="btn-kecil btn-edit" data-fokus="kal-hari-ini" onClick={() => buka(bulanIni().bulan, bulanIni().tanggal)}>Hari ini</button>
      </div>
      {/* key = bulannya, supaya animasinya berjalan sekali setiap bulannya berganti */}
      <div key={kunciTanggal(bulan)} className={arah ? "kal-kisi " + arah : "kal-kisi"}>
        {NAMA_HARI.map((nama) => <div key={nama} className={nama === "Min" ? "kal-nama-hari merah" : "kal-nama-hari"}>{nama}</div>)}
        {tanggalDiKisi(bulan).map((hari) => {
          const kunci = kunciTanggal(hari);
          return <Kotak key={kunci} modul={modul} hari={hari} kunci={kunci} tugas={padaTanggal(kunci)} dipilih={kunci === tanggal}
            luar={hari.getMonth() !== bulan.getMonth()} pilih={() => buka(awalBulan(hari), kunci)} />;
        })}
      </div>
      <KeteranganLibur bulan={bulan} />
      {tanpaDeadline.length > 0 && (
        <section className="kal-rak" {...tempatJatuh((id) => modul.pindahDeadline(id, null))}>
          <h4>Tanpa deadline</h4>
          {tanpaDeadline.map((t) => <Keping key={t.id} t={t} saatDiketuk={() => modul.bukaFormulir("tugas", { edit: t.id })} />)}
        </section>
      )}
      <PanelHari modul={modul} tanggal={tanggal} tugas={padaTanggal(tanggal)} />
    </>
  );
}

// Semua tanggal di kisi, dari Senin sampai Minggu, termasuk ujung bulan sebelum dan sesudahnya
function tanggalDiKisi(bulan) {
  const kosongDiAwal = (bulan.getDay() + 6) % 7;                                              // Senin = 0, Minggu = 6
  const jumlahHari = new Date(bulan.getFullYear(), bulan.getMonth() + 1, 0).getDate();        // hari ke-0 bulan depan = hari terakhir bulan ini
  const jumlahKotak = Math.ceil((kosongDiAwal + jumlahHari) / 7) * 7;
  return Array.from({ length: jumlahKotak }, (_, i) => new Date(bulan.getFullYear(), bulan.getMonth(), i - kosongDiAwal + 1));
}

function Kotak({ modul, hari, kunci, tugas, dipilih, luar, pilih }) {
  const besar = hariBesar(kunci);
  const merah = hari.getDay() === 0 || besar.some((h) => h.jenis !== "peringatan");
  const kelas = ["kal-kotak", luar && "luar", kunci === kunciTanggal(new Date()) && "hari-ini", dipilih && "dipilih", merah && "merah"];
  const keterangan = [hari.toLocaleDateString("id-ID", { day: "numeric", month: "long" }), ...besar.map((h) => h.nama), tugas.length + " tugas"].join(", ");
  // Klik di mana saja pada kotak memilih tanggal itu. Nomornya tombol, supaya bisa dipakai dengan keyboard.
  return (
    <div className={kelas.filter(Boolean).join(" ")} data-tanggal={kunci} onClick={pilih} {...tempatJatuh((id) => modul.pindahDeadline(id, kunci))}>
      <button type="button" className="kal-nomor" data-fokus={"hari-" + kunci} aria-pressed={dipilih} aria-label={keterangan}>{hari.getDate()}</button>
      {besar.map((h) => <span key={h.nama} className={"kal-besar " + h.jenis} title={h.nama}>{h.nama}</span>)}
      {tugas.slice(0, MAKS_PER_KOTAK).map((t) => <Keping key={t.id} t={t} />)}
      {tugas.length > MAKS_PER_KOTAK && <span className="kal-lagi">{"+" + (tugas.length - MAKS_PER_KOTAK) + " lagi"}</span>}
    </div>
  );
}

// ---------------- Keterangan di bawah kisi, seperti di kalender cetak: "25 Hari Natal" ----------------
function KeteranganLibur({ bulan }) {
  const tahun = bulan.getFullYear();
  // Hari berurutan dengan nama yang sama digabung: "21–22 Idul Fitri"
  const baris = [];
  for (let hari = 1; hari <= new Date(tahun, bulan.getMonth() + 1, 0).getDate(); hari++) {
    hariBesar(kunciTanggal(new Date(tahun, bulan.getMonth(), hari))).forEach((h) => {
      const sama = baris.find((b) => b.nama === h.nama && b.sampai === hari - 1);
      if (sama) sama.sampai = hari;
      else baris.push({ ...h, mulai: hari, sampai: hari });
    });
  }
  const lengkap = liburLengkap(tahun);
  if (baris.length === 0 && lengkap) return null;
  return (
    <ul className="kal-keterangan" aria-label="Hari besar bulan ini">
      {baris.map((b) => <li key={b.nama + b.mulai} className={b.jenis}><b>{b.mulai === b.sampai ? b.mulai : b.mulai + "–" + b.sampai}</b>{" " + b.nama}</li>)}
      {!lengkap && <li>{"Daftar libur keagamaan " + tahun + " belum tersedia."}</li>}
    </ul>
  );
}

// ---------------- Keping tugas yang bisa diseret ----------------
function Keping({ t, saatDiketuk }) {
  const status = t.selesai ? "selesai" : sudahLewat(t, new Date()) ? "terlambat" : t.dikerjakan ? "dikerjakan" : t.prioritas;
  const teks = (t.jam ? formatJam(t.jam) + " " : "") + t.judul;
  const isi = { className: "keping " + status, title: teks, ...bisaDiseret(t.id) };
  return saatDiketuk ? <button type="button" {...isi} onClick={saatDiketuk}>{teks}</button> : <span {...isi}>{teks}</span>;
}

// ---------------- Tugas pada tanggal yang dipilih ----------------
function PanelHari({ modul, tanggal, tugas }) {
  return (
    <section className="kal-hari">
      <div className="kal-hari-kepala">
        <h3>{new Date(tanggal + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}</h3>
        <button type="button" className="btn-kecil btn-edit" onClick={() => modul.bukaFormulir("tugas", { deadline: tanggal })}>+ Tugas di tanggal ini</button>
      </div>
      {hariBesar(tanggal).map((h) => <p key={h.nama} className={"kal-besar-hari " + h.jenis}>{h.nama}</p>)}
      {tugas.length === 0 && <p className="kal-kosong">Tidak ada deadline di tanggal ini.</p>}
      {tugas.map((t) => <KartuTugas key={t.id} modul={modul} t={t} />)}
    </section>
  );
}
