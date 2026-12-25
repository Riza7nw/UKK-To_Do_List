// =========================================================
// kekayaan.js — aset, total kekayaan, dan level di panel Keuangan
// Disimpan di users/{uid}: aset { BTC: { unit, modal } }, rekorUang, dan capaianLevel { 3: "2026-12-25" }
// =========================================================
import { db } from "./firebase.js";
import { DAFTAR_ASET, LEVEL, bacaUnit, formatUnit, hitungKekayaan, hitungLevel, idAset, modalTerjual, nilaiUnit } from "./aset.js";
import { bisaDibuka, buatElemen, cocokkanKantong, formatTanggal, isiPilihanKantong, kunciTanggal, rapikanKolomUang } from "./bantu.js";
import { bacaRupiah, formatRupiah } from "./uang.js";
import { hargaTerakhir, muatHarga, saatHargaBerubah } from "./harga.js";
import { rupiahLayar, sedangDisensor } from "./sensor.js";
import { buangTransaksi, koleksiUang, tulisTransaksi } from "./dompet.js";
import { daftarkanAksi } from "./obrolan.js";
import { tampilkanToast } from "./umum.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ambil = (id) => document.getElementById(id);
const dialogAset  = ambil("dialogAset");
const formAset    = ambil("formAset");
const inputAset   = ambil("pilihAset");
const inputUnit   = ambil("unitAset");
const inputNilai  = ambil("nilaiAset");
const inputTempat = ambil("kantongAset");
const inputTanggalAset = ambil("tanggalAset");
const dialogLevel = ambil("dialogLevel");

let uid = null;
let simpan = null;        // dari keuangan.js: menyimpan satu paket perubahan
let kantong = null;       // null = belum termuat
let profil = null;
let asetTerbuka = null;   // aset yang tombol Tambah dan Jual-nya sedang tampil
let timerRekor;

export function siapkanKekayaan(idPengguna, fungsiSimpan) {
  uid = idPengguna;
  simpan = fungsiSimpan;
}

export function terimaProfil(baru) {
  profil = baru;
  if (milikSaya().length > 0) muatHarga();
  gambar();
}

// Kantong berubah → total, aset, dan level digambar ulang
export function gambarKekayaan(daftarKantong, sudahTermuat) {
  if (sudahTermuat) kantong = daftarKantong;
  gambar();
}

export const kekayaan = () => hitungKekayaan(kantong || [], profil?.aset, hargaTerakhir().harga);
export const unitDimiliki = (kode) => profil?.aset?.[kode]?.unit || 0;
const milikSaya = () => kekayaan().aset;
saatHargaBerubah(() => { gambar(); perbaruiForm(); });

// =========================================================
// 1. TAMPILKAN
// =========================================================
function gambar() {
  const k = kekayaan();
  const punyaAset = k.aset.length > 0;
  ambil("judulTotal").textContent = !punyaAset ? "Total uangmu" : k.lengkap ? "Total kekayaanmu" : "Total sementara";
  ambil("totalUang").textContent = rupiahLayar(k.total);
  ambil("rincianTotal").classList.toggle("tersembunyi", !punyaAset);
  ambil("rincianTotal").textContent = "Kantong " + rupiahLayar(k.uang) + " · Aset " + (k.lengkap ? rupiahLayar(k.nilaiAset) : "belum ada harganya");

  const wadah = ambil("daftarAset");
  const fokus = wadah.contains(document.activeElement) ? document.activeElement.dataset.fokus : undefined;
  wadah.innerHTML = "";
  k.aset.forEach((a) => wadah.appendChild(buatBarisAset(a)));
  if (fokus) wadah.querySelector("[data-fokus=\"" + fokus + "\"]")?.focus({ preventScroll: true });   // harga diperbarui sendiri
  ambil("asetKosong").classList.toggle("tersembunyi", punyaAset);
  ambil("infoHarga").classList.toggle("tersembunyi", !punyaAset);
  ambil("infoHarga").textContent = kalimatHarga();

  gambarLevel(k);
  clearTimeout(timerRekor);   // tunggu kantong dan aset sama-sama terbaru, karena datangnya terpisah
  timerRekor = setTimeout(catatRekor, 1500);
}

function kalimatHarga() {
  const { waktu } = hargaTerakhir();
  if (waktu === 0) return "Harga belum bisa diambil. Cek internetmu.";
  const kapan = new Date(waktu);
  const jam = kapan.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const hari = kunciTanggal(kapan) === kunciTanggal(new Date()) ? "" : formatTanggal(kunciTanggal(kapan)) + " ";
  return "Harga CoinGecko, " + hari + jam + ".";
}

const unitLayar = (a) => (sedangDisensor() ? "•••" : formatUnit(a.unit)) + " " + a.satuan;

function kalimatUntung(a) {
  if (a.modal === 0 || !a.untung) return "";
  const persen = Math.abs(a.untung / a.modal * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return (a.untung < 0 ? "Rugi " : "Untung ") + rupiahLayar(Math.abs(a.untung)) + " (" + persen + "%)";
}

function buatBarisAset(a) {
  const baris = buatElemen("div", "transaksi aset", "");
  const ikon = buatElemen("span", "kantong-ikon", a.ikon);
  ikon.setAttribute("aria-hidden", "true");
  const teks = buatElemen("div", "", "");
  teks.appendChild(buatElemen("strong", "", a.nama));
  teks.appendChild(buatElemen("small", "", unitLayar(a)));
  baris.append(ikon, teks, buatElemen("span", "transaksi-jumlah", a.nilai === null ? "…" : rupiahLayar(a.nilai)));

  bisaDibuka(teks, "aset-" + a.kode, asetTerbuka === a.kode, () => {
    asetTerbuka = asetTerbuka === a.kode ? null : a.kode;
    gambar();
  });
  if (asetTerbuka !== a.kode) return baris;

  const rincian = buatElemen("div", "aset-rincian", "");
  const untung = kalimatUntung(a);
  rincian.appendChild(buatElemen("p", "", "Modal " + rupiahLayar(a.modal) + (untung === "" ? "" : ". " + untung)));
  const aksi = buatElemen("div", "aksi", "");
  [["Tambah", "beli"], ["Jual", "jual"]].forEach(([label, jenis]) => {
    const tombol = buatElemen("button", "btn-kecil btn-edit", label);
    tombol.type = "button";
    tombol.setAttribute("aria-label", label + " " + a.nama);
    tombol.addEventListener("click", () => bukaForm(jenis, a.kode));
    aksi.appendChild(tombol);
  });
  rincian.appendChild(aksi);
  baris.appendChild(rincian);
  return baris;
}

// =========================================================
// 2. BELI & JUAL
// =========================================================
rapikanKolomUang(inputNilai);
Object.entries(DAFTAR_ASET).forEach(([kode, a]) => inputAset.appendChild(new Option(a.nama + " (" + a.satuan + ")", kode)));

let diisiSendiri = { unit: false, nilai: false };   // kolom yang diketik pengguna tidak ditimpa
const jenisAset = () => formAset.elements.jenisAset.value;

ambil("btnAsetBaru").addEventListener("click", () => bukaForm("beli", inputAset.value || "BTC"));
ambil("btnBatalAset").addEventListener("click", () => dialogAset.close());

function bukaForm(jenis, kode) {
  formAset.reset();
  diisiSendiri = { unit: false, nilai: false };
  formAset.elements.jenisAset.value = jenis;
  inputAset.value = kode;
  inputTanggalAset.value = kunciTanggal(new Date());
  muatHarga();
  perbaruiForm();
  dialogAset.showModal();
  dialogAset.scrollTop = 0;
}

function perbaruiForm() {
  const jual = jenisAset() === "jual";
  const a = DAFTAR_ASET[inputAset.value];
  if (!a) return;
  const harga = hargaTerakhir().harga[inputAset.value];
  const punya = unitDimiliki(inputAset.value);

  ambil("judulAset").textContent = jual ? "Jual Aset" : "Tambah Aset";
  ambil("labelUnit").textContent = "Banyaknya (" + a.satuan + ")";
  ambil("labelNilai").textContent = jual ? "Hasil penjualan (Rp)" : "Harga beli (Rp)";
  ambil("labelKantongAset").textContent = jual ? "Uangnya masuk ke" : "Dibayar dari";
  ambil("btnSimpanAset").textContent = jual ? "Jual" : "Simpan Aset";
  ambil("btnSemuaAset").classList.toggle("tersembunyi", !jual || punya === 0);
  isiPilihanKantong(inputTempat, kantong || [], jual ? "Tidak dicatat di kantong" : "Sudah punya, tidak mengurangi kantong");

  const info = [];
  if (harga) info.push("1 " + a.satuan + " = " + formatRupiah(Math.round(harga)) + ".");
  if (jual) info.push(punya > 0 ? "Punyamu " + unitLayar({ ...a, unit: punya }) + "." : "Kamu belum punya aset ini.");
  if (inputAset.value === "EMAS") info.push("Ini harga emas dunia, harga di toko bisa berbeda.");
  ambil("infoAset").textContent = info.join(" ");
  hitungOtomatis();
}

// Isi salah satu, yang lain dihitung dari harga sekarang
function hitungOtomatis() {
  const harga = hargaTerakhir().harga[inputAset.value];
  if (!harga) return;
  if (diisiSendiri.unit && !diisiSendiri.nilai) {
    const nilai = nilaiUnit(bacaUnit(inputUnit.value), harga);
    inputNilai.value = nilai > 0 ? nilai.toLocaleString("id-ID") : "";
  } else if (diisiSendiri.nilai && !diisiSendiri.unit) {
    const unit = Math.round(bacaRupiah(inputNilai.value) / harga * 1e8);
    inputUnit.value = unit > 0 ? formatUnit(unit) : "";
  }
}

inputUnit.addEventListener("input", () => { diisiSendiri.unit = inputUnit.value !== ""; hitungOtomatis(); });
inputNilai.addEventListener("input", () => { diisiSendiri.nilai = inputNilai.value !== ""; hitungOtomatis(); });
inputAset.addEventListener("change", perbaruiForm);
formAset.addEventListener("change", (e) => { if (e.target.name === "jenisAset") perbaruiForm(); });
ambil("btnSemuaAset").addEventListener("click", () => {
  inputUnit.value = formatUnit(unitDimiliki(inputAset.value));
  diisiSendiri = { unit: true, nilai: false };
  hitungOtomatis();
});

formAset.addEventListener("submit", async (e) => {
  e.preventDefault();
  const jual = jenisAset() === "jual";
  const kode = inputAset.value;
  const a = DAFTAR_ASET[kode];
  const unit = bacaUnit(inputUnit.value);
  const jumlah = bacaRupiah(inputNilai.value);
  const tempat = (kantong || []).find((k) => k.id === inputTempat.value);

  const salah = periksaAset(jual, kode, unit, jumlah, tempat);
  if (salah !== "") {
    tampilkanToast(salah, true);
    return;
  }

  const t = susunCatatanAset(jual, kode, unit, jumlah, tempat, inputTanggalAset.value || kunciTanggal(new Date()));

  const tombol = ambil("btnSimpanAset");
  tombol.disabled = true;
  const berhasil = await simpan((batch) => tulisTransaksi(batch, uid, null, t, idKantong()));
  tombol.disabled = false;
  if (!berhasil) return;
  dialogAset.close();
  tampilkanToast(a.nama + (jual ? " dijual ✅" : " ditambahkan ✅"));
});

const idKantong = () => (kantong || []).map((k) => k.id);

// Hasilnya pesan kesalahan, atau "" jika boleh disimpan. tempat = kantongnya, atau undefined.
function periksaAset(jual, kode, unit, jumlah, tempat) {
  const a = DAFTAR_ASET[kode];
  if (unit <= 0) return "Isi banyaknya dulu, misalnya 0,5";
  if (jual && unitDimiliki(kode) === 0) return "Kamu belum punya " + a.nama;
  if (jual && unit > unitDimiliki(kode)) return a.nama + " milikmu hanya " + unitLayar({ ...a, unit: unitDimiliki(kode) });
  if (jumlah <= 0) return jual ? "Isi hasil penjualannya dulu" : "Isi harga belinya dulu";
  if (!jual && tempat && jumlah > tempat.saldo) return "Saldo " + tempat.nama + " hanya " + rupiahLayar(tempat.saldo);
  return "";
}

function susunCatatanAset(jual, kode, unit, jumlah, tempat, tanggal) {
  const nama = DAFTAR_ASET[kode].nama;
  const t = { jumlah, unit, tanggal, catatan: (jual ? "Jual " : "Beli ") + nama };
  if (jual) t.modalAset = modalTerjual(profil.aset[kode], unit);
  if (tempat) {
    return { ...t, jenis: "pindah", kantong: jual ? idAset(kode) : tempat.id, keKantong: jual ? tempat.id : idAset(kode) };
  }
  // saldoAwal: bukan pemasukan atau belanja, jadi tidak masuk ringkasan bulan
  return { ...t, jenis: jual ? "keluar" : "masuk", kantong: idAset(kode), saldoAwal: true, catatan: jual ? t.catatan : "Punya " + nama };
}

// ---------------- Lewat obrolan asisten (kartunya digambar obrolan.js) ----------------
daftarkanAksi({ aset: asetLewatObrolan });

// idTempat = kantong yang dipilih pengguna lewat tombol, "" = tanpa kantong
async function asetLewatObrolan(a, idTempat) {
  const jual = a.jenis === "jual";
  const aset = DAFTAR_ASET[a.kode];
  const punya = unitDimiliki(a.kode);
  if (jual && punya === 0) return { gagal: true, judul: "Kamu belum punya " + aset.nama };

  let unit = a.semua ? punya : a.unit;
  let nilai = a.nilai;
  const dihitung = a.dihitung || unit === 0 || nilai === 0;   // salah satunya dihitung dari harga sekarang
  if (unit === 0 || nilai === 0) {
    await muatHarga();
    const harga = hargaTerakhir().harga[a.kode];
    if (!harga) return { gagal: true, judul: "Harga " + aset.nama + " belum bisa diambil", rincian: "Sebutkan banyaknya dan harganya sekaligus." };
    if (unit === 0) unit = Math.round(nilai / harga * 1e8);
    else nilai = nilaiUnit(unit, harga);
  }

  const teks = (jual ? "Jual " : a.sudahPunya ? "Punya " : "Beli ") + aset.nama + " " + formatRupiah(nilai);
  if (idTempat === undefined) idTempat = a.sudahPunya ? "" : cocokkanKantong(a.kantong, kantong || []) || undefined;
  if (idTempat === undefined && (kantong || []).length > 0) {
    // Angka yang sudah dihitung ikut dibawa, supaya tidak berubah selagi pengguna memilih
    const lanjut = (id) => () => asetLewatObrolan({ ...a, semua: false, unit, nilai, dihitung }, id);
    return {
      judul: teks + (jual ? ", uangnya masuk ke mana?" : ", dibayar dari mana?"),
      pilihan: [...kantong.map((k) => ({ teks: k.ikon + " " + k.nama, pilih: lanjut(k.id) })), { teks: "Tanpa kantong", pilih: lanjut("") }]
    };
  }

  const tempat = (kantong || []).find((k) => k.id === idTempat);
  const salah = periksaAset(jual, a.kode, unit, nilai, tempat);
  if (salah !== "") return { gagal: true, judul: "Belum dicatat: " + teks, rincian: salah };

  const t = susunCatatanAset(jual, a.kode, unit, nilai, tempat, a.tanggal);
  const ref = doc(koleksiUang(uid, "transaksi"));
  const paksa = async (isi) => { if (!await simpan(isi)) throw new Error("belum tersimpan"); };
  await paksa((batch) => tulisTransaksi(batch, uid, ref.id, t, idKantong()));

  const rincian = [formatUnit(unit) + " " + aset.satuan, tempat ? (jual ? "Masuk ke " : "Dari ") + tempat.nama : "Tanpa kantong", formatTanggal(a.tanggal)];
  if (dihitung) rincian.push("Dihitung dari harga sekarang" + (a.kode === "EMAS" ? " (emas dunia, harga toko bisa berbeda)" : ""));
  return {
    judul: "✅ " + teks,
    rincian: rincian.join(" · "),
    batalkan: async () => {
      if (!(await getDoc(ref)).exists()) return;   // sudah dihapus dari Riwayat
      if (!jual && unitDimiliki(a.kode) < unit) throw new Error("sebagian sudah dijual");
      await paksa((batch) => buangTransaksi(batch, uid, ref.id, t, idKantong()));
    }
  };
}

// =========================================================
// 3. LEVEL & REKOR
// =========================================================
ambil("btnLevel").addEventListener("click", () => { gambarDaftarLevel(); dialogLevel.showModal(); });
ambil("btnTutupLevel").addEventListener("click", () => dialogLevel.close());

function gambarLevel(k) {
  // Nama level menunjukkan kisaran uangnya, jadi ikut disembunyikan saat nominal disensor
  const tampil = kantong !== null && profil !== null && k.lengkap && !sedangDisensor();
  ambil("btnLevel").classList.toggle("tersembunyi", !tampil);
  if (!tampil) {
    if (dialogLevel.open) dialogLevel.close();
    return;
  }
  const l = hitungLevel(k.total);
  ambil("namaLevel").textContent = "Level " + l.level + " · " + l.nama;
  ambil("sisaLevel").textContent = l.berikut === null ? "Level tertinggi" : formatRupiah(l.kurang) + " lagi";
  ambil("batangLevel").style.width = l.persen + "%";
}

function gambarDaftarLevel() {
  const total = kekayaan().total;
  const sekarang = hitungLevel(total);
  const rekor = Math.max(profil.rekorUang || 0, total);
  ambil("rekorUang").textContent = "Rekor tertinggimu " + formatRupiah(rekor) + ". Level mengikuti total sekarang, jadi bisa naik dan turun.";

  const daftar = ambil("daftarLevel");
  daftar.innerHTML = "";
  LEVEL.forEach((l) => {
    const baris = buatElemen("li", l.level === sekarang.level ? "level-ini" : rekor >= l.mulai ? "" : "level-nanti", "");
    if (l.level === sekarang.level) baris.setAttribute("aria-current", "true");
    const teks = buatElemen("div", "", "");
    const tanggal = profil.capaianLevel?.[l.level];
    teks.appendChild(buatElemen("strong", "", l.nama));
    teks.appendChild(buatElemen("small", "", "Mulai " + formatRupiah(l.mulai) + (tanggal ? ", tercapai " + formatTanggal(tanggal) : "")));
    baris.append(buatElemen("span", "level-nomor", l.level), teks, buatElemen("span", "", rekor >= l.mulai ? "🏆" : ""));
    daftar.appendChild(baris);
  });
}

// Simpan rekor baru, dan beri selamat jika mencapai level yang belum pernah
function catatRekor() {
  const k = kekayaan();
  if (uid === null || kantong === null || profil === null || !k.lengkap || k.total <= (profil.rekorUang || 0)) return;
  const pertama = profil.rekorUang === undefined;
  const lama = hitungLevel(profil.rekorUang || 0).level;
  const baru = hitungLevel(k.total);
  const isi = { rekorUang: k.total };
  if (!pertama && baru.level > lama) {
    isi.capaianLevel = {};
    for (let n = lama + 1; n <= baru.level; n++) isi.capaianLevel[n] = kunciTanggal(new Date());
    if (!sedangDisensor()) tampilkanToast("🎉 Naik ke level " + baru.level + ": " + baru.nama);
  }
  setDoc(doc(db, "users", uid), isi, { merge: true }).catch((err) => console.warn("Rekor belum tersimpan:", err));
}
