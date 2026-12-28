// Panel Statistik (dashboard.html#statistik): ringkasan satu hari, minggu, bulan, atau tahun, dan grafik beberapa periode terakhir.
// Datanya dari public/js/data-statistik.js, hitungannya di public/js/minggu.js dan aset.js.
import { useEffect, useState } from "react";
import { formatTanggal, kunciTanggal } from "../public/js/bantu.js";
import { hitungKekayaan, hitungLevel, perkiraanHari, selisihUang, totalPerPeriode } from "../public/js/aset.js";
import { PERIODE, ringkasPeriode } from "../public/js/minggu.js";
import { belanjaPerKategori } from "../public/js/uang.js";

// jumlah = banyaknya kolom di grafik
const RENTANG = {
  harian: { teks: "Harian", jumlah: 7 },
  mingguan: { teks: "Mingguan", jumlah: 6 },
  bulanan: { teks: "Bulanan", jumlah: 6 },
  tahunan: { teks: "Tahunan", jumlah: 5 }
};
const KOSONG = { selesai: 0, terlambat: 0, masuk: 0, keluar: 0 };

export default function PanelStatistik() {
  const data = usePotret();
  const [jenis, setJenis] = useState("mingguan");
  const [pilihan, setPilihan] = useState({ mulai: null, hari: null });
  const { per } = PERIODE[jenis];   // "hari", "minggu", "bulan", atau "tahun"

  const siap = data !== null;
  const rupiah = siap ? data.rupiah : (jumlah) => "Rp" + jumlah;
  const { daftar, kekayaan } = siap ? hitung(data, jenis) : { daftar: [], kekayaan: null };
  // Pilihan kembali ke periode yang berjalan setelah berganti hari
  const dicari = daftar.findIndex((m) => m.mulai === pilihan.mulai && data.hariIni === pilihan.hari);
  const nomor = dicari === -1 ? daftar.length - 1 : dicari;
  const periode = daftar[nomor] || KOSONG;
  const sebelumnya = daftar[nomor - 1];   // undefined untuk periode paling lama
  const banding = (jenis, format) => sebelumnya ? "Sebelumnya " + format(sebelumnya[jenis]) : "";
  const grafik = { daftar, rentang: jenis, dipilih: periode.mulai, saatPilih: (mulai) => setPilihan({ mulai, hari: data.hariIni }) };

  // "hidden", tombol sensor, dan pita offline diatur panel.js, sensor.js, dan umum.js
  return (
    <main id="panel-statistik" className="container app" hidden suppressHydrationWarning>
      <section className="hero">
        <div className="hero-teks">
          <div className="baris-total">
            <h1 id="namaMinggu">{siap ? namaPeriode(jenis, daftar, nomor) : "Minggu ini"}</h1>
            <button type="button" className="btn-tema btn-sensor" aria-label="Sembunyikan nominal" aria-pressed="false" suppressHydrationWarning><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /><path className="coret" d="M4 4l16 16" /></svg></button>
          </div>
          <p id="rentangMinggu">{siap ? rentang(jenis, periode) : ""}</p>
        </div>
      </section>

      <div className="pilih-tampilan pilih-rentang" role="group" aria-label="Rentang statistik" style={{ "--pilihan": Object.keys(RENTANG).indexOf(jenis) }}>
        {Object.entries(RENTANG).map(([nama, { teks }]) => (
          <button key={nama} type="button" data-rentang={nama} aria-pressed={nama === jenis} onClick={() => { setJenis(nama); setPilihan({ mulai: null, hari: null }); }}>{teks}</button>
        ))}
      </div>

      <section aria-label={"Ringkasan " + per} aria-live="polite">
        <dl className="stats stats-minggu">
          <Angka id="selesai" judul="Tugas selesai" isi={String(periode.selesai)} banding={banding("selesai", String)} />
          <Angka id="terlambat" judul="Terlambat" isi={String(periode.terlambat)} banding={banding("terlambat", String)} />
          <Angka id="masuk" judul="Uang masuk" isi={rupiah(periode.masuk)} banding={banding("masuk", rupiah)} />
          <Angka id="keluar" judul="Uang keluar" isi={rupiah(periode.keluar)} banding={banding("keluar", rupiah)} />
        </dl>
      </section>
      <p className="pita-offline tersembunyi" role="status" suppressHydrationWarning>Sedang offline. Data terakhir bisa dilihat, tapi belum bisa diubah.</p>

      <div className="grid-statistik">
        <section className="card">
          <h2>Tugas selesai</h2>
          <p className="grafik-info">Per {per}. Ketuk satu {per} untuk melihat angkanya di atas.</p>
          <Grafik id="grafikTugas" jenis={["selesai"]} format={String} angka={String} {...grafik} />
        </section>
        <section className="card">
          <h2>Uang masuk dan keluar</h2>
          {/* Angkanya diulang di sini, karena di HP ringkasannya jauh di atas grafik */}
          <p className="grafik-info"><span className="legenda batang-masuk" /> Masuk <b id="legendaMasuk">{siap && rupiah(periode.masuk)}</b> <span className="legenda batang-keluar" /> Keluar <b id="legendaKeluar">{siap && rupiah(periode.keluar)}</b></p>
          <Grafik id="grafikUang" jenis={["masuk", "keluar"]} format={rupiah} {...grafik} />
        </section>
        <IsiBelanja daftar={siap ? belanjaPerKategori(data.transaksi, periode.mulai, periode.sampai, data.kategori) : []} nama={siap ? namaPeriode(jenis, daftar, nomor) : ""} rupiah={rupiah} siap={siap} />
        <section className="card">
          <h2>Total kekayaan</h2>
          <p className="grafik-info" id="infoKekayaan">{siap && infoKekayaan(kekayaan, per)}</p>
          <Grafik id="grafikKekayaan" jenis={["total"]} format={rupiah} angka={(n) => data.disensor ? "" : ringkasAngka(n)} {...grafik} />
          <p className="grafik-info info-laju" id="infoLaju">{siap && kalimatLaju(kekayaan, data)}</p>
        </section>
        <IsiKekayaan kantong={siap ? data.kantong : []} aset={siap ? kekayaan.aset : []} rupiah={rupiah} siap={siap} />
      </div>

      <details className="card semua-angka">
        <summary>Lihat semua angka</summary>
        <div className="tabel-geser" tabIndex={0} role="region" aria-label="Tabel semua angka">
          <table>
            <thead><tr><th scope="col">{per[0].toUpperCase() + per.slice(1)}</th><th scope="col">Selesai</th><th scope="col">Terlambat</th><th scope="col">Masuk</th><th scope="col">Keluar</th></tr></thead>
            <tbody id="isiTabel">
              {[...daftar].reverse().map((m) => (
                <tr key={m.mulai}><th scope="row">{rentang(jenis, m)}</th><td>{m.selesai}</td><td>{m.terlambat}</td><td>{rupiah(m.masuk)}</td><td>{rupiah(m.keluar)}</td></tr>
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

// Satu kolom per periode, satu batang per jenis. Tinggi batang dibandingkan dengan angka terbesar.
// angka (opsional) = tulisan di atas batang, hanya muat jika batangnya satu
function Grafik({ id, daftar, rentang: periode, jenis, format, angka, dipilih, saatPilih }) {
  const terbesar = Math.max(1, ...daftar.flatMap((m) => jenis.map((j) => m[j])));
  return (
    <div id={id} className="grafik" style={{ "--kolom-grafik": daftar.length || 6 }}>
      {daftar.map((m, nomor) => {
        const isi = rentang(periode, m) + ": " + jenis.map((j) => j + " " + format(m[j])).join(", ");
        return (
          <button key={m.mulai} type="button" className="grafik-minggu" data-minggu={m.mulai} title={isi}
            aria-label={namaPeriode(periode, daftar, nomor) + ", " + isi} aria-pressed={m.mulai === dipilih} onClick={() => saatPilih(m.mulai)}>
            <span className="grafik-batang">
              {jenis.map((j) => <span key={j} className={"batang batang-" + j} style={{ height: (Math.max(m[j], 0) / terbesar) * 100 + "%" }} data-angka={angka?.(m[j])} />)}
            </span>
            <span className="grafik-tanggal">{labelKolom(periode, m.mulai)}</span>
          </button>
        );
      })}
    </div>
  );
}

// Dialognya di DialogKeuangan.jsx
const aturKategori = async () => (await import(/* turbopackIgnore: true */ "/js/keuangan.js")).bukaFormulir("kategori");

function IsiBelanja({ daftar, nama, rupiah, siap }) {
  const jumlah = daftar.reduce((n, k) => n + k.jumlah, 0);
  return (
    <section className="card">
      <div className="list-header">
        <h2>Uang keluar per kategori</h2>
        <button type="button" id="btnAturKategori" className="btn-kecil btn-edit" onClick={aturKategori}>Atur</button>
      </div>
      <p className="grafik-info" id="infoBelanja">{siap && (daftar.length === 0 ? nama + " belum ada uang keluar." : nama + ". Salah kategori? Edit catatannya di Riwayat.")}</p>
      <ul id="isiBelanja" className="isi-kekayaan">
        {daftar.map((k) => (
          <li key={k.nama}>
            <span>{k.ikon + " " + k.nama}</span><strong>{rupiah(k.jumlah)}</strong><small>{persenDari(k.jumlah, jumlah)}</small>
            <span className="level-jalur"><span style={{ width: k.jumlah / jumlah * 100 + "%" }} /></span>
            {k.catatan.length > 0 && <small className="isi-catatan">{k.catatan.join(", ")}</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}

const persenDari = (nilai, jumlah) => (nilai / jumlah < .01 ? "<1%" : Math.round(nilai / jumlah * 100) + "%");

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
              <span>{x.nama}</span><strong>{rupiah(x.nilai)}</strong><small>{persenDari(x.nilai, jumlah)}</small>
              <span className="level-jalur"><span style={{ width: persen + "%" }} /></span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------- Hitungan & tulisan ----------------
function hitung({ tugas, transaksi, kantong, aset, harga }, jenis) {
  const daftar = ringkasPeriode(jenis, tugas, transaksi, new Date(), RENTANG[jenis].jumlah);
  const kekayaan = hitungKekayaan(kantong, aset, harga);
  const total = totalPerPeriode(daftar, kekayaan.total, transaksi, kantong.map((k) => k.id), harga);
  return { daftar: daftar.map((m, nomor) => ({ ...m, total: total[nomor] })), kekayaan };
}

function infoKekayaan(kekayaan, per) {
  if (!kekayaan.lengkap) return "Harga aset belum termuat, jadi nilainya belum ikut dihitung.";
  return "Akhir tiap " + per + "." + (kekayaan.aset.length > 0 ? " Nilai aset memakai harga sekarang." : "");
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

function namaPeriode(jenis, daftar, nomor) {
  const { per, ini } = PERIODE[jenis];
  const lalu = daftar.length - 1 - nomor;
  if (lalu > 1) return lalu + " " + per + " lalu";
  if (lalu === 1) return jenis === "harian" ? "Kemarin" : per[0].toUpperCase() + per.slice(1) + " lalu";
  return ini[0].toUpperCase() + ini.slice(1);
}

function tulisTanggal(tanggal, pilihan) {
  return new Date(tanggal + "T00:00:00").toLocaleDateString("id-ID", pilihan);
}

// "2026-12-21" → "21 Des"
const tanggalPendek = (tanggal) => tulisTanggal(tanggal, { day: "numeric", month: "short" });

// "Senin, 21 Desember" | "21 Des – 27 Des" | "Desember 2026" | "2026"
function rentang(jenis, { mulai, sampai }) {
  if (jenis === "harian") return tulisTanggal(mulai, { weekday: "long", day: "numeric", month: "long" });
  if (jenis === "bulanan") return tulisTanggal(mulai, { month: "long", year: "numeric" });
  if (jenis === "tahunan") return mulai.slice(0, 4);
  return tanggalPendek(mulai) + " – " + tanggalPendek(sampai);
}

// Tulisan di bawah batang, harus muat di kolom HP yang sempit: "Sen" | "21 Des" | "Des" | "2026"
function labelKolom(jenis, mulai) {
  if (jenis === "harian") return tulisTanggal(mulai, { weekday: "short" });
  if (jenis === "bulanan") return tulisTanggal(mulai, { month: "short" });
  return jenis === "tahunan" ? mulai.slice(0, 4) : tanggalPendek(mulai);
}

// 1495000 → "1,5 jt", supaya muat di atas batang
function ringkasAngka(jumlah) {
  return new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(jumlah);
}
