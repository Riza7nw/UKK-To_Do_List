// Panel Statistik (dashboard.html#statistik): ringkasan satu minggu dan grafik beberapa minggu terakhir.
// Datanya dari public/js/data-statistik.js, hitungannya di public/js/minggu.js dan aset.js.
import { useEffect, useState } from "react";
import { formatTanggal, kunciTanggal } from "../public/js/bantu.js";
import { hitungKekayaan, hitungLevel, perkiraanHari, selisihUang, totalPerMinggu } from "../public/js/aset.js";
import { awalMinggu, ringkasMinggu } from "../public/js/minggu.js";

const JUMLAH_MINGGU = 6;
const KOSONG = { selesai: 0, terlambat: 0, masuk: 0, keluar: 0 };

export default function PanelStatistik() {
  const data = usePotret();
  const [pilihan, setPilihan] = useState({ mulai: null, hari: null });

  const siap = data !== null;
  const rupiah = siap ? data.rupiah : (jumlah) => "Rp" + jumlah;
  const { daftar, kekayaan } = siap ? hitung(data) : { daftar: [], kekayaan: null };
  // Pilihan kembali ke minggu ini setelah berganti hari
  const dicari = daftar.findIndex((m) => m.mulai === pilihan.mulai && data.hariIni === pilihan.hari);
  const nomor = dicari === -1 ? daftar.findIndex((m) => m.mulai === awalMinggu(new Date())) : dicari;
  const minggu = daftar[nomor] || KOSONG;
  const sebelumnya = daftar[nomor - 1];   // undefined untuk minggu paling lama
  const banding = (jenis, format) => sebelumnya ? "Sebelumnya " + format(sebelumnya[jenis]) : "";
  const grafik = { daftar, dipilih: minggu.mulai, saatPilih: (mulai) => setPilihan({ mulai, hari: data.hariIni }) };

  // "hidden", tombol sensor, dan pita offline diatur panel.js, sensor.js, dan umum.js
  return (
    <main id="panel-statistik" className="container app" hidden suppressHydrationWarning>
      <section className="hero">
        <div className="hero-teks">
          <div className="baris-total">
            <h1 id="namaMinggu">{siap ? namaMinggu(daftar, nomor) : "Minggu ini"}</h1>
            <button type="button" className="btn-tema btn-sensor" aria-label="Sembunyikan nominal" aria-pressed="false" suppressHydrationWarning><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /><path className="coret" d="M4 4l16 16" /></svg></button>
          </div>
          <p id="rentangMinggu">{siap ? rentang(minggu) : ""}</p>
        </div>
      </section>

      <section aria-label="Ringkasan minggu" aria-live="polite">
        <dl className="stats stats-minggu">
          <Angka id="selesai" judul="Tugas selesai" isi={String(minggu.selesai)} banding={banding("selesai", String)} />
          <Angka id="terlambat" judul="Terlambat" isi={String(minggu.terlambat)} banding={banding("terlambat", String)} />
          <Angka id="masuk" judul="Uang masuk" isi={rupiah(minggu.masuk)} banding={banding("masuk", rupiah)} />
          <Angka id="keluar" judul="Uang keluar" isi={rupiah(minggu.keluar)} banding={banding("keluar", rupiah)} />
        </dl>
      </section>
      <p className="pita-offline tersembunyi" role="status" suppressHydrationWarning>Sedang offline. Perubahan disimpan di perangkat dan dikirim saat tersambung lagi.</p>

      <div className="grid-statistik">
        <section className="card">
          <h2>Tugas selesai</h2>
          <p className="grafik-info">Per minggu. Ketuk satu minggu untuk melihat angkanya di atas.</p>
          <Grafik id="grafikTugas" jenis={["selesai"]} format={String} angka={String} {...grafik} />
        </section>
        <section className="card">
          <h2>Uang masuk dan keluar</h2>
          {/* Angkanya diulang di sini, karena di HP ringkasannya jauh di atas grafik */}
          <p className="grafik-info"><span className="legenda batang-masuk" /> Masuk <b id="legendaMasuk">{siap && rupiah(minggu.masuk)}</b> <span className="legenda batang-keluar" /> Keluar <b id="legendaKeluar">{siap && rupiah(minggu.keluar)}</b></p>
          <Grafik id="grafikUang" jenis={["masuk", "keluar"]} format={rupiah} {...grafik} />
        </section>
        <section className="card">
          <h2>Total kekayaan</h2>
          <p className="grafik-info" id="infoKekayaan">{siap && infoKekayaan(kekayaan)}</p>
          <Grafik id="grafikKekayaan" jenis={["total"]} format={rupiah} angka={(n) => data.disensor ? "" : ringkasAngka(n)} {...grafik} />
          <p className="grafik-info info-laju" id="infoLaju">{siap && kalimatLaju(kekayaan, data)}</p>
        </section>
        <IsiKekayaan kantong={siap ? data.kantong : []} aset={siap ? kekayaan.aset : []} rupiah={rupiah} siap={siap} />
      </div>

      <details className="card semua-angka">
        <summary>Lihat semua angka</summary>
        <div className="tabel-geser" tabIndex={0} role="region" aria-label="Tabel semua angka">
          <table>
            <thead><tr><th scope="col">Minggu</th><th scope="col">Selesai</th><th scope="col">Terlambat</th><th scope="col">Masuk</th><th scope="col">Keluar</th></tr></thead>
            <tbody id="isiTabel">
              {[...daftar].reverse().map((m) => (
                <tr key={m.mulai}><th scope="row">{rentang(m)}</th><td>{m.selesai}</td><td>{m.terlambat}</td><td>{rupiah(m.masuk)}</td><td>{rupiah(m.keluar)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </main>
  );
}

// null sampai datanya termuat. Modulnya diambil dari alamatnya, bukan ikut dibungkus Next.js,
// supaya koneksi database dan tombol sensornya sama dengan yang dipakai panel lain.
function usePotret() {
  const [potret, setPotret] = useState(null);
  useEffect(() => {
    let berhenti = null;
    let dilepas = false;
    import(/* turbopackIgnore: true */ "/js/data-statistik.js").then(({ pantauStatistik }) => {
      if (!dilepas) berhenti = pantauStatistik(setPotret);
    });
    return () => {
      dilepas = true;
      berhenti?.();
    };
  }, []);
  return potret;
}

function Angka({ id, judul, isi, banding }) {
  return <div className="stat"><dt>{judul}</dt><dd id={id}>{isi}</dd><dd id={id + "Banding"} className="banding">{banding}</dd></div>;
}

// Satu kolom per minggu, satu batang per jenis. Tinggi batang dibandingkan dengan angka terbesar.
// angka (opsional) = tulisan di atas batang, hanya muat jika batangnya satu
function Grafik({ id, daftar, jenis, format, angka, dipilih, saatPilih }) {
  const terbesar = Math.max(1, ...daftar.flatMap((m) => jenis.map((j) => m[j])));
  return (
    <div id={id} className="grafik">
      {daftar.map((m, nomor) => {
        const isi = rentang(m) + ": " + jenis.map((j) => j + " " + format(m[j])).join(", ");
        return (
          <button key={m.mulai} type="button" className="grafik-minggu" data-minggu={m.mulai} title={isi}
            aria-label={namaMinggu(daftar, nomor) + ", " + isi} aria-pressed={m.mulai === dipilih} onClick={() => saatPilih(m.mulai)}>
            <span className="grafik-batang">
              {jenis.map((j) => <span key={j} className={"batang batang-" + j} style={{ height: (Math.max(m[j], 0) / terbesar) * 100 + "%" }} data-angka={angka?.(m[j])} />)}
            </span>
            <span className="grafik-tanggal">{tanggalPendek(m.mulai)}</span>
          </button>
        );
      })}
    </div>
  );
}

function IsiKekayaan({ kantong, aset, rupiah, siap }) {
  const isi = [...kantong.map((k) => ({ id: k.id, nama: k.ikon + " " + k.nama, nilai: k.saldo })), ...aset.map((a, i) => ({ ...a, id: "aset-" + i }))]
    .filter((x) => x.nilai > 0).sort((a, b) => b.nilai - a.nilai);
  const jumlah = isi.reduce((n, x) => n + x.nilai, 0);
  return (
    <section className="card">
      <h2>Isi kekayaan</h2>
      <p className="grafik-info" id="infoIsi">{siap && isi.length === 0 ? "Belum ada isi kantong atau aset." : "Dari yang terbesar."}</p>
      <ul id="isiKekayaan" className="isi-kekayaan">
        {isi.map((x) => {
          const persen = x.nilai / jumlah * 100;
          return (
            <li key={x.id}>
              <span>{x.nama}</span><strong>{rupiah(x.nilai)}</strong><small>{persen < 1 ? "<1%" : Math.round(persen) + "%"}</small>
              <span className="level-jalur"><span style={{ width: persen + "%" }} /></span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------- Hitungan & tulisan ----------------
function hitung({ tugas, transaksi, kantong, aset, harga }) {
  const minggu = ringkasMinggu(tugas, transaksi, new Date(), JUMLAH_MINGGU);
  const kekayaan = hitungKekayaan(kantong, aset, harga);
  const total = totalPerMinggu(minggu, kekayaan.total, transaksi, kantong.map((k) => k.id), harga);
  return { daftar: minggu.map((m, nomor) => ({ ...m, total: total[nomor] })), kekayaan };
}

function infoKekayaan(kekayaan) {
  if (!kekayaan.lengkap) return "Harga aset belum termuat, jadi nilainya belum ikut dihitung.";
  return "Akhir tiap minggu." + (kekayaan.aset.length > 0 ? " Nilai aset memakai harga sekarang." : "");
}

// Uang yang bertambah 30 hari terakhir, dan kapan level berikutnya tercapai dengan laju itu
function kalimatLaju(kekayaan, { transaksi, disensor, rupiah }) {
  const sekarang = selisihUang(transaksi, hariLalu(29), hariLalu(0));
  const dulu = selisihUang(transaksi, hariLalu(59), hariLalu(30));
  const kata = (n) => n === 0 ? "tidak berubah" : (n > 0 ? "bertambah " : "berkurang ") + rupiah(Math.abs(n));
  const teks = "30 hari terakhir uangmu " + kata(sekarang) + ". 30 hari sebelumnya " + kata(dulu) + ".";
  const level = hitungLevel(kekayaan.total);
  const hari = level.berikut === null ? null : perkiraanHari(level.kurang, sekarang);
  if (hari === null || hari > 3650 || !kekayaan.lengkap || disensor) return teks;
  return teks + " Dengan laju ini, level " + level.berikut.level + " (" + level.berikut.nama + ") tercapai sekitar " + formatTanggal(hariLalu(-hari)) + ".";
}

function hariLalu(jumlah) {
  const d = new Date();
  return kunciTanggal(new Date(d.getFullYear(), d.getMonth(), d.getDate() - jumlah));
}

function namaMinggu(daftar, nomor) {
  const lalu = daftar.length - 1 - nomor;
  return lalu === 0 ? "Minggu ini" : lalu === 1 ? "Minggu lalu" : lalu + " minggu lalu";
}

// "2026-12-21" → "21 Des"
function tanggalPendek(tanggal) {
  return new Date(tanggal + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function rentang(minggu) {
  return tanggalPendek(minggu.mulai) + " – " + tanggalPendek(minggu.sampai);
}

// 1495000 → "1,5 jt", supaya muat di atas batang
function ringkasAngka(jumlah) {
  return new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(jumlah);
}
