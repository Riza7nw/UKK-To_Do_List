import test from "node:test";
import assert from "node:assert/strict";
import { ingatkanJam, pengingatJam, rentangJam } from "../server/jam.js";
import handler from "../pages/api/pengingat-jam.js";

const wib = (jam, tanggal = "2026-12-24") => new Date(tanggal + "T" + jam + "+07:00");
const EDIT = { judul: "Edit video", deadline: "2026-12-24", jam: "16:13", selesai: false };

test("10 menit sebelum, lalu tepat jamnya, di luar itu diam", () => {
  const judul = (jam, t = EDIT) => pengingatJam(t, wib(jam))?.pesan.judul ?? null;
  assert.equal(judul("16:02:59"), null);
  assert.equal(judul("16:03:00"), "10 menit lagi");
  assert.equal(judul("16:03:40"), "10 menit lagi");
  assert.equal(judul("16:12:30"), "1 menit lagi");
  assert.equal(judul("16:13:00"), "Sekarang waktunya");
  assert.equal(judul("16:18:00"), "Sekarang waktunya");
  assert.equal(judul("16:19:01"), null);
  assert.equal(pengingatJam({ ...EDIT, modal: 150000 }, wib("16:13:00")).pesan.isi, "16.13 Edit video\nModal Rp150.000");
});

test("tidak dikirim dua kali, kecuali jamnya diubah", () => {
  const awal = { ...EDIT, diingatkan: "2026-12-24 16:13 awal" };
  assert.equal(pengingatJam(awal, wib("16:04:00")), null);
  assert.equal(pengingatJam(awal, wib("16:13:00")).tanda, "2026-12-24 16:13 tepat");
  assert.equal(pengingatJam({ ...EDIT, diingatkan: "2026-12-24 16:13 tepat" }, wib("16:14:00")), null);
  assert.equal(pengingatJam({ ...EDIT, jam: "17:00", diingatkan: "2026-12-24 16:13 tepat" }, wib("16:50:00")).tanda, "2026-12-24 17:00 awal");
});

test("tugas selesai, di sampah, tanpa jam, atau rusak dilewati", () => {
  for (const ubah of [{ selesai: true }, { dihapus: true }, { jam: null }, { deadline: null }, { jam: "sore" }]) {
    assert.equal(pengingatJam({ ...EDIT, ...ubah }, wib("16:13:00")), null);
  }
});

test("rentang menjelang tengah malam mencakup dua tanggal", () => {
  assert.deepEqual(rentangJam(wib("16:13:20")), [{ tanggal: "2026-12-24", dari: "16:08", sampai: "16:23" }]);
  assert.deepEqual(rentangJam(wib("23:55:00")), [
    { tanggal: "2026-12-24", dari: "23:50", sampai: "23:59" }, { tanggal: "2026-12-25", dari: "00:00", sampai: "00:05" }]);
  const tengahMalam = { ...EDIT, deadline: "2026-12-25", jam: "00:00" };
  assert.equal(pengingatJam(tengahMalam, wib("23:50:00")).pesan.judul, "10 menit lagi");
});

function dbPalsu(tugas, pengguna) {
  const dokumen = tugas.map((isi, i) => {
    const ref = { id: "000" + i, parent: { parent: { get: async () => ({ exists: true, data: () => pengguna, ref: { update: async () => {} } }) } } };
    return { ref, isi };
  });
  const cari = (ref) => dokumen.find((d) => d.ref === ref).isi;
  let antre = Promise.resolve();
  const saringan = (syarat) => ({
    where: (f, o, n) => saringan([...syarat, (t) => (o === "==" ? t[f] === n : o === ">=" ? t[f] >= n : t[f] <= n)]),
    get: async () => ({ docs: dokumen.filter((d) => syarat.every((s) => s(d.isi))).map((d) => ({ ref: d.ref, data: () => ({ ...d.isi }) })) })
  });
  return {
    collectionGroup: () => saringan([]),
    runTransaction: (f) => (antre = antre.then(() => f({
      get: async (ref) => ({ exists: true, data: () => ({ ...cari(ref) }) }),
      update: (ref, u) => Object.assign(cari(ref), u)
    })))
  };
}
const HP = { pengingat: true, perangkat: { a: { endpoint: "https://web.push.apple.com/1" } } };

test("satu sore penuh, dipanggil tiap menit dan dobel: tepat dua notifikasi", async () => {
  const db = dbPalsu([{ ...EDIT }, { ...EDIT, judul: "Selesai", selesai: true }], HP);
  const dikirim = [];
  const kirim = async (_l, isi, opsi) => dikirim.push([JSON.parse(isi).judul, JSON.parse(isi).tag, opsi.TTL]);
  for (let menit = 0; menit < 40; menit++) {
    const waktu = new Date(wib("15:50:07").getTime() + menit * 60000);
    await Promise.all([ingatkanJam(db, waktu, kirim), ingatkanJam(db, waktu, kirim)]);
  }
  assert.deepEqual(dikirim, [["10 menit lagi", "tugas-0000", 600], ["Sekarang waktunya", "tugas-0000", 600]]);
});

test("lonceng mati: tidak dikirim dan tidak ditandai", async () => {
  const tugas = { ...EDIT };
  assert.deepEqual(await ingatkanJam(dbPalsu([tugas], { ...HP, pengingat: false }), wib("16:13:00"), assert.fail), { terkirim: 0, gagal: 0 });
  assert.equal(tugas.diingatkan, undefined);
});

test("alamatnya menolak pemanggil tanpa rahasia", async () => {
  for (const [rahasia, header] of [[undefined, "Bearer undefined"], ["", "Bearer "], ["abc", undefined], ["abc", "Bearer salah"]]) {
    if (rahasia === undefined) delete process.env.JADWAL_SECRET; else process.env.JADWAL_SECRET = rahasia;
    let status;
    await handler({ headers: { authorization: header } }, { status: (s) => { status = s; return { json() {} }; } });
    assert.equal(status, 401);
  }
});
