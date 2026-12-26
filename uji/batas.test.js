import test from "node:test";
import assert from "node:assert/strict";
import { ingatkanBatas, pengingatBatas } from "../server/batas.js";
import { belanjaPeriode } from "../public/js/minggu.js";
import handler from "../pages/api/pengingat-batas.js";

const KAMIS = new Date("2026-12-24T08:00:00Z");
const PROFIL = { pengingat: true, batasMingguan: 100000, perangkat: { a: { endpoint: "https://web.push.apple.com/1" } } };
const minggu = (keluar, mulai = "2026-12-21") => ({ mulai, keluar });

test("hampir habis lalu terlewati, masing-masing sekali", () => {
  assert.equal(pengingatBatas(PROFIL, minggu(79000)), null);
  const hampir = pengingatBatas(PROFIL, minggu(85000));
  assert.deepEqual([hampir.tanda, hampir.pesan.isi], ["2026-12-21 100000 hampir", "Terpakai Rp85.000 dari Rp100.000. Sisa Rp15.000 untuk minggu ini."]);
  const sudahHampir = { ...PROFIL, batasDiingatkan: hampir.tanda };
  assert.equal(pengingatBatas(sudahHampir, minggu(90000)), null);
  const lewat = pengingatBatas(sudahHampir, minggu(130000));
  assert.deepEqual([lewat.pesan.judul, lewat.pesan.isi], ["Batas belanja terlewati", "Terpakai Rp130.000 dari Rp100.000. Lebih Rp30.000."]);
  const sudahLewat = { ...PROFIL, batasDiingatkan: lewat.tanda };
  assert.equal(pengingatBatas(sudahLewat, minggu(90000)), null);                                   // catatan dihapus
  assert.notEqual(pengingatBatas(sudahLewat, minggu(130000, "2026-12-28")), null);                 // minggu baru
  assert.notEqual(pengingatBatas({ ...sudahLewat, batasMingguan: 120000 }, minggu(130000)), null); // batas diubah
});

test("tanpa batas atau lonceng mati: diam", () => {
  assert.equal(pengingatBatas({ ...PROFIL, batasMingguan: 0 }, minggu(5)), null);
  assert.equal(pengingatBatas({ ...PROFIL, pengingat: false }, minggu(500000)), null);
});

function palsu(profil, catatan) {
  const saringan = (syarat) => ({
    where: (f, o, n) => saringan([...syarat, (t) => (o === ">=" ? t[f] >= n : t[f] <= n)]),
    get: async () => ({ docs: catatan.filter((t) => syarat.every((s) => s(t))).map((t) => ({ data: () => t })) })
  });
  const ref = { collection: () => saringan([]), update: async (u) => Object.assign(profil, u) };
  const dok = () => { const isi = { ...profil }; return { exists: true, data: () => isi, ref }; };
  ref.get = async () => dok();
  let antre = Promise.resolve();
  const db = { runTransaction: (f) => (antre = antre.then(() => f({ get: async () => dok(), update: (_r, u) => Object.assign(profil, u) }))) };
  return { db, ref };
}

test("server menghitung minggu ini saja dan panggilan dobel hanya mengirim sekali", async () => {
  const catatan = [
    { jenis: "keluar", jumlah: 90000, tanggal: "2026-12-22" },
    { jenis: "keluar", jumlah: 90000, tanggal: "2026-12-20" },
    { jenis: "masuk", jumlah: 90000, tanggal: "2026-12-22" },
    { jenis: "pindah", jumlah: 90000, tanggal: "2026-12-22" }
  ];
  const { db, ref } = palsu({ ...PROFIL }, catatan);
  const dikirim = [];
  const kirim = async (_l, isi) => dikirim.push(JSON.parse(isi).judul);
  await Promise.all([ingatkanBatas(db, ref, KAMIS, kirim), ingatkanBatas(db, ref, KAMIS, kirim)]);
  catatan.push({ jenis: "keluar", jumlah: 20000, tanggal: "2026-12-24" });
  await ingatkanBatas(db, ref, KAMIS, kirim);
  await ingatkanBatas(db, ref, KAMIS, kirim);
  assert.deepEqual(dikirim, ["Batas belanja terpakai 90%", "Batas belanja terlewati"]);
  // Senin dini hari WIB masih Minggu malam di UTC → sudah minggu baru
  assert.equal(await ingatkanBatas(db, ref, new Date("2026-12-27T17:30:00Z"), assert.fail), 0);
});

test("alamatnya menolak metode lain dan token palsu", async () => {
  process.env.FIREBASE_SERVICE_ACCOUNT = '{"project_id":"uji"}';
  const panggil = async (req) => { let s; await handler(req, { status: (x) => { s = x; return { json() {} }; } }); return s; };
  assert.equal(await panggil({ method: "GET", headers: {} }), 405);
  assert.equal(await panggil({ method: "POST", headers: { authorization: "Bearer a.b.c" } }), 401);
  assert.equal(await panggil({ method: "POST", headers: {} }), 401);
});

test("persen pilihan pengguna dipakai, dan mengubahnya bisa mengingatkan lagi", () => {
  const lima = { ...PROFIL, batasPersen: 50 };
  assert.equal(pengingatBatas(lima, minggu(49000)), null);
  const ingat = pengingatBatas(lima, minggu(60000));
  assert.equal(ingat.pesan.judul, "Batas belanja terpakai 60%");
  assert.equal(pengingatBatas({ ...lima, batasDiingatkan: ingat.tanda }, minggu(70000)), null);
  assert.notEqual(pengingatBatas({ ...lima, batasPersen: 70, batasDiingatkan: ingat.tanda }, minggu(70000)), null);
  assert.equal(pengingatBatas({ ...lima, batasDiingatkan: "2026-12-21 100000 lewat" }, minggu(130000)), null);
});

test("rentang tiap periode, termasuk Februari kabisat dan pergantian tahun", () => {
  const rentang = (jenis, ...tgl) => { const p = belanjaPeriode(jenis, [], new Date(...tgl)); return p.mulai + " " + p.sampai; };
  assert.equal(rentang("harian", 2026, 11, 25, 23, 59), "2026-12-25 2026-12-25");
  assert.equal(rentang("mingguan", 2027, 0, 1), "2026-12-28 2027-01-03");
  assert.equal(rentang("bulanan", 2028, 1, 10), "2028-02-01 2028-02-29");
  assert.equal(rentang("bulanan", 2026, 11, 31), "2026-12-01 2026-12-31");
  assert.equal(rentang("tahunan", 2026, 5, 1), "2026-01-01 2026-12-31");
});

test("server menghitung sesuai periode pilihan pengguna", async () => {
  const catatan = [["2025-12-31", 1000], ["2026-01-01", 10000], ["2026-12-01", 20000], ["2026-12-21", 30000], ["2026-12-24", 40000]]
    .map(([tanggal, jumlah]) => ({ jenis: "keluar", jumlah, tanggal }));
  catatan.push({ jenis: "keluar", jumlah: 900000, tanggal: "2026-12-24", saldoAwal: true });
  const isi = {};
  for (const batasPeriode of ["harian", "mingguan", "bulanan", "tahunan"]) {
    const profil = { ...PROFIL, batasMingguan: 40000, batasPeriode };
    const { db, ref } = palsu(profil, catatan);
    await ingatkanBatas(db, ref, KAMIS, async (_l, teks) => { isi[batasPeriode] = JSON.parse(teks).isi; });
    assert.equal(await ingatkanBatas(db, ref, KAMIS, assert.fail), 0);   // tidak dikirim dua kali
  }
  assert.deepEqual(isi, {
    harian: "Terpakai Rp40.000 dari Rp40.000. Sisa Rp0 untuk hari ini.",
    mingguan: "Terpakai Rp70.000 dari Rp40.000. Lebih Rp30.000.",
    bulanan: "Terpakai Rp90.000 dari Rp40.000. Lebih Rp50.000.",
    tahunan: "Terpakai Rp100.000 dari Rp40.000. Lebih Rp60.000."
  });
});

test("ganti periode bisa diingatkan lagi walau tanggal mulainya sama", () => {
  const minggu21 = minggu(130000);
  const lama = pengingatBatas(PROFIL, minggu21);
  assert.notEqual(pengingatBatas({ ...PROFIL, batasPeriode: "harian", batasDiingatkan: lama.tanda }, minggu21), null);
});
