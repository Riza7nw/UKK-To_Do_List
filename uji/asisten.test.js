import test from "node:test";
import assert from "node:assert/strict";
import { BATAS_PENGGUNA, BATAS_SEMUA, bacaJawaban, pakaiJatah, susunPerintah } from "../api/_asisten.js";

const KAMIS = new Date("2026-12-24T08:00:00Z");   // 15.00 WIB
const baca = (isi) => bacaJawaban(JSON.stringify(isi), KAMIS);

test("perintah memakai tanggal dan jam Indonesia", () => {
  const p = susunPerintah(new Date("2026-12-24T18:30:00Z"));   // sudah Jumat di Indonesia
  assert.match(p, /jam 01:30 WIB/);
  assert.match(p, /Jumat = 2026-12-25 \(hari ini\)/);
  assert.match(p, /Senin = 2026-12-28/);
});

test("jawaban lengkap terbaca walau dibungkus teks lain", () => {
  const isi = { judul: "Meeting", deadline: "2026-12-25", jam: "15:00", modal: 150000, kantong: "Dompet", kategori: "Kerja" };
  assert.deepEqual(bacaJawaban("```json\n" + JSON.stringify(isi) + "\n```", KAMIS), {
    judul: "Meeting", deskripsi: "", deadline: "2026-12-25", jam: "15:00", modal: 150000,
    kantong: "Dompet", prioritas: "sedang", kategori: "Kerja", ulang: "tidak"
  });
});

test("isi yang salah dibuang, bukan dipercaya", () => {
  const t = baca({ judul: "x".repeat(200), deadline: "2026-02-31", jam: "25:00", modal: -5, prioritas: "super", kategori: 1, ulang: "harian" });
  assert.equal(t.judul.length, 100);
  assert.deepEqual([t.deadline, t.jam, t.modal, t.prioritas, t.kategori, t.ulang], [null, null, 0, "sedang", "Lainnya", "tidak"]);
  assert.equal(baca({ judul: "a", deadline: "2026-12-21" }).deadline, null);   // sudah lewat
  assert.equal(baca({ judul: "a", deadline: "2026-12-25", jam: "25:00" }).jam, null);
  assert.equal(baca({ judul: " " }), null);
  assert.equal(bacaJawaban("Maaf, saya tidak bisa.", KAMIS), null);
  assert.equal(bacaJawaban("", KAMIS), null);
});

function dbPalsu(data = {}) {
  const dokumen = (id) => ({ id });
  return {
    data,
    collection: () => ({ doc: dokumen }),
    runTransaction: (f) => f({
      get: async ({ id }) => ({ exists: id in data, data: () => data[id] }),
      set: (ref, isi) => { data[ref.id] = isi; }
    })
  };
}

test("jatah harian per pengguna, dan kembali penuh besoknya", async () => {
  const db = dbPalsu();
  for (let i = 1; i <= BATAS_PENGGUNA; i++) assert.equal(await pakaiJatah(db, "a", "2026-12-24"), BATAS_PENGGUNA - i);
  assert.equal(await pakaiJatah(db, "a", "2026-12-24"), null);
  assert.equal(await pakaiJatah(db, "b", "2026-12-24"), BATAS_PENGGUNA - 1);
  assert.equal(await pakaiJatah(db, "a", "2026-12-25"), BATAS_PENGGUNA - 1);
});

test("jatah semua akun membatasi pengguna baru juga", async () => {
  const db = dbPalsu({ _semua: { hari: "2026-12-24", jumlah: BATAS_SEMUA } });
  assert.equal(await pakaiJatah(db, "baru", "2026-12-24"), null);
  assert.equal(db.data.baru, undefined);
});
