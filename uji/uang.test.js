import test from "node:test";
import assert from "node:assert/strict";
import { kategoriTransaksi, pilihanKategori, bacaFilePindahan, bacaRupiah, formatRupiah, hitungKekurangan, pengaruh, ringkasBulan, bacaPersen, periksaBatas, belanjaPerKategori, kategoriBelanja, uangBebas, ringkasUtang, sisaUtang, urutkanUtang } from "../public/js/uang.js";

test("format dan baca rupiah", () => {
  assert.equal(formatRupiah(1250000), "Rp1.250.000");
  assert.equal(formatRupiah(-5000), "-Rp5.000");
  assert.equal(bacaRupiah("Rp1.250.000"), 1250000);
  assert.equal(bacaRupiah(""), 0);
});

test("pengaruh transaksi ke saldo", () => {
  assert.deepEqual(pengaruh({ jenis: "masuk", jumlah: 5, kantong: "a" }), { a: 5 });
  assert.deepEqual(pengaruh({ jenis: "keluar", jumlah: 5, kantong: "a" }), { a: -5 });
  assert.deepEqual(pengaruh({ jenis: "pindah", jumlah: 5, kantong: "a", keKantong: "b" }), { a: -5, b: 5 });
});

test("ringkasan bulan tidak menghitung pindah dan bulan lain", () => {
  const t = [["masuk", 100, "2026-12-01"], ["keluar", 30, "2026-12-24"], ["pindah", 50, "2026-12-24"], ["keluar", 9, "2026-11-30"]]
    .map(([jenis, jumlah, tanggal]) => ({ jenis, jumlah, tanggal }));
  t.push({ jenis: "masuk", jumlah: 999, tanggal: "2026-12-01", saldoAwal: true });
  assert.deepEqual(ringkasBulan(t, "2026-12"), { masuk: 100, keluar: 30 });
});

test("kekurangan modal: deadline terdekat memakai saldo lebih dulu", () => {
  const t = (id, deadline, modal, lain) => ({ id, deadline, modal, modalKantong: "a", ...lain });
  const kantong = [{ id: "a", saldo: 100 }];
  assert.deepEqual(hitungKekurangan([t("2", "2026-12-26", 70), t("1", "2026-12-25", 60)], kantong), { 2: 30 });
  assert.deepEqual(hitungKekurangan([t("1", null, 60), t("2", null, 900, { selesai: true }), t("3", null, 900, { dihapus: true })], kantong), {});
  assert.deepEqual(hitungKekurangan([t("1", null, 60)], [{ id: "a", saldo: -20 }]), { 1: 60 });
  assert.deepEqual(hitungKekurangan([t("1", null, 60)], []), {});   // kantongnya sudah dihapus
});

test("file pindahan: saldo dihitung dari catatan, data rusak ditolak", () => {
  const data = { format: "tugasku-keuangan-1", kantong: [{ id: "cq-a", nama: "Dompet" }],
    transaksi: [{ id: "1", jenis: "masuk", jumlah: 100, kantong: "cq-a", tanggal: "2026-07-01" },
                { id: "2", jenis: "keluar", jumlah: 30, kantong: "cq-a", tanggal: "2026-07-02", catatan: "Mie", lain: "x" }] };
  const hasil = bacaFilePindahan(JSON.stringify(data));
  assert.equal(hasil.kantong[0].saldo, 70);
  assert.equal("lain" in hasil.transaksi[1], false);

  assert.throws(() => bacaFilePindahan("bukan json"), /tidak bisa dibaca/);
  assert.throws(() => bacaFilePindahan("{}"), /bukan file pindahan/);
  data.transaksi[1].jumlah = -5;
  assert.throws(() => bacaFilePindahan(JSON.stringify(data)), /nomor 2/);
});

test("batas belanja: aman, hampir mulai 80%, lewat jika lebih", () => {
  assert.deepEqual(periksaBatas(0, 100000, 80), { sisa: 100000, persen: 0, tingkat: "aman" });
  assert.equal(periksaBatas(79999, 100000, 80).tingkat, "aman");
  assert.deepEqual(periksaBatas(80000, 100000, 80), { sisa: 20000, persen: 80, tingkat: "hampir" });
  assert.deepEqual(periksaBatas(100000, 100000, 80), { sisa: 0, persen: 100, tingkat: "hampir" });
  assert.deepEqual(periksaBatas(250000, 100000, 80), { sisa: -150000, persen: 100, tingkat: "lewat" });
});

test("batas belanja: persen peringatan pilihan sendiri", () => {
  assert.equal(periksaBatas(49999, 100000, 50).tingkat, "aman");
  assert.equal(periksaBatas(50000, 100000, 50).tingkat, "hampir");
  assert.equal(periksaBatas(89000, 100000, 90).tingkat, "aman");
  assert.equal(periksaBatas(29000, 100000, 29).tingkat, "hampir");
  assert.deepEqual([undefined, "", 0, 100, 55.5, "abc", "65", 1, 99].map(bacaPersen), [80, 80, 80, 80, 80, 80, 65, 1, 99]);
});

test("kategori belanja ditebak dari kata utuh di catatan", () => {
  const nama = (teks) => kategoriBelanja(teks).nama;
  for (const [teks, harapan] of [["Jajan cilok", "Makan dan minum"], ["Es teh", "Makan dan minum"], ["BENSIN motor", "Transport"], ["Kuota", "Pulsa dan tagihan"],
    ["top up game", "Hiburan"], ["Fotokopi soal", "Sekolah"], ["Les piano", "Sekolah"], ["Sepatu", "Belanja"], ["kado Budi", "Berbagi"], ["obatnya", "Kesehatan"],
    ["", "Lainnya"], [undefined, "Lainnya"], ["Lesehan", "Lainnya"], ["Bandung", "Lainnya"], ["Tesla", "Lainnya"]]) assert.equal(nama(teks), harapan, teks);
});

test("uang keluar per kategori: terbesar dulu, pindah dan saldo awal tidak ikut", () => {
  const t = [["keluar", 5000, "Cilok", "2026-12-28"], ["keluar", 10000, "Es teh", "2026-12-29"], ["keluar", 5000, "Cilok", "2026-12-29"], ["keluar", 50000, "Bensin", "2026-12-29"],
    ["keluar", 9, "Kopi", "2026-12-27"], ["pindah", 9, "Kopi", "2026-12-29"], ["masuk", 9, "Kopi", "2026-12-29"]].map(([jenis, jumlah, catatan, tanggal]) => ({ jenis, jumlah, catatan, tanggal }));
  assert.deepEqual(belanjaPerKategori([...t, { ...t[0], saldoAwal: true }], "2026-12-28", "2026-12-29"), [
    { ikon: "🛵", nama: "Transport", jumlah: 50000, catatan: ["Bensin"] },
    { ikon: "🍜", nama: "Makan dan minum", jumlah: 20000, catatan: ["Es teh", "Cilok"] }
  ]);
});

test("kategori sendiri: dipilih, ditebak dari namanya, dan kembali otomatis setelah dihapus", () => {
  const sendiri = [{ id: "k1", ikon: "🐱", nama: "Kucing" }];
  const nama = (t, daftar = sendiri) => kategoriTransaksi({ jenis: "keluar", catatan: "", ...t }, daftar).nama;
  assert.deepEqual([nama({ catatan: "Pakan", kategori: "k1" }), nama({ catatan: "Makan kucing" }), nama({ catatan: "Makan kucing" }, []), nama({ catatan: "Cilok", kategori: "k1" }, [])],
    ["Kucing", "Kucing", "Makan dan minum", "Makan dan minum"]);
  assert.deepEqual([nama({ catatan: "Cilok", kategori: "Hiburan" }), nama({}), nama({ jenis: "masuk", catatan: "Gaji" }), nama({ jenis: "masuk", catatan: "dari ibu" }), nama({ jenis: "masuk", kategori: "Hiburan" })],
    ["Hiburan", "Lainnya", "Gaji dan usaha", "Uang saku", "Lainnya"]);
  assert.deepEqual(pilihanKategori("masuk", sendiri).map((k) => k.id), ["k1", "Gaji dan usaha", "Uang saku", "Lainnya"]);
  assert.deepEqual(belanjaPerKategori([{ jenis: "keluar", jumlah: 5, catatan: "Pakan", kategori: "k1", tanggal: "2026-12-29" }], "2026-12-29", "2026-12-29", sendiri), [{ ikon: "🐱", nama: "Kucing", jumlah: 5, catatan: ["Pakan"] }]);
});

test("uang bebas setelah disisihkan untuk tugas", () => {
  const t = [{ modal: 200, modalKantong: "a", selesai: false }, { modal: 50, modalKantong: "a", selesai: true }, { modal: 100, modalKantong: null, selesai: false }];
  assert.deepEqual(uangBebas(t, 150), { sisihan: 200, bebas: -50, jumlahTugas: 1 });
});

test("utang piutang: sisa, ringkasan, dan urutannya", () => {
  const u = [{ id: "a", jenis: "piutang", jumlah: 100, terbayar: 30, dibuat: 1 }, { id: "b", jenis: "utang", jumlah: 50, terbayar: 50, jatuhTempo: "2026-01-01", dibuat: 2 },
    { id: "c", jenis: "utang", jumlah: 40, dibuat: 3 }, { id: "d", jenis: "piutang", jumlah: 10, terbayar: 0, jatuhTempo: "2025-01-01", dibuat: 4 }];
  assert.deepEqual([...u.map(sisaUtang), sisaUtang({ jumlah: 10, terbayar: -5 })], [70, 0, 40, 10, 10]);
  assert.deepEqual(ringkasUtang(u), { kembali: 80, bayar: 40 });
  assert.deepEqual(urutkanUtang(u).map((x) => x.id), ["d", "b", "c", "a"]);
});
