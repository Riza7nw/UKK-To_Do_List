import test from "node:test";
import assert from "node:assert/strict";
import { alamatAman, susunPesan, tanggalWIB } from "../server/susun.js";

const PAGI = new Date("2026-12-23T23:10:00Z");   // 24 Des 2026, 06.10 WIB
const t = (judul, deadline, lain = {}) => ({ judul, deadline, selesai: false, ...lain });

test("tanggal memakai waktu WIB", () => {
  assert.equal(tanggalWIB(PAGI), "2026-12-24");
  assert.equal(tanggalWIB(new Date("2026-12-31T23:00:00Z"), 1), "2027-01-02");
});

test("menyusun hari ini, besok, dan terlambat", () => {
  const p = susunPesan([t("A", "2026-12-24"), t("B", "2026-12-24"), t("C", "2026-12-24"), t("D", "2026-12-25"), t("E", "2026-12-01")], PAGI);
  assert.deepEqual(p, { judul: "3 deadline hari ini", isi: "Hari ini: A, B, +1 lagi\nBesok: D\nTerlambat: 1 tugas", lencana: 4 });
});

test("tugas selesai, di sampah, dan tanpa deadline diabaikan", () => {
  assert.equal(susunPesan([t("A", "2026-12-24", { selesai: true }), t("B", "2026-12-24", { dihapus: true }), t("C", null)], PAGI), null);
});

test("tugas terlambat hanya memicu pengingat sehari setelah deadline", () => {
  assert.equal(susunPesan([t("A", "2026-12-23")], PAGI).judul, "1 tugas terlambat");
  assert.equal(susunPesan([t("A", "2026-12-20")], PAGI), null);
});

test("hanya layanan notifikasi resmi yang diterima", () => {
  assert.ok(alamatAman("https://web.push.apple.com/abc"));
  assert.ok(alamatAman("https://fcm.googleapis.com/fcm/send/x"));
  for (const x of ["http://web.push.apple.com/a", "https://jahat.com/push.apple.com", "https://xpush.apple.com.jahat.com", "https://evilpush.apple.com.co", "https://169.254.169.254/", "bukan url", undefined]) assert.ok(!alamatAman(x), String(x));
});

test("jam lebih awal disebut lebih dulu, beserta modalnya", () => {
  const p = susunPesan([t("Bebas", "2026-12-24"), t("Meeting", "2026-12-24", { jam: "15:00", modal: 150000 }), t("Piket", "2026-12-24", { jam: "07:00" })], PAGI);
  assert.equal(p.isi, "Hari ini: 07.00 Piket, 15.00 Meeting (modal Rp150.000), +1 lagi");
});

test("utang yang jatuh tempo ikut diingatkan, juga saat tidak ada tugas", () => {
  const u = (orang, jatuhTempo, lain) => ({ jenis: "piutang", orang, jumlah: 50000, terbayar: 0, jatuhTempo, ...lain });
  const utang = [u("Budi", "2026-12-24", { terbayar: 20000 }), u("Sinta", "2026-12-25", { jenis: "utang" }), u("Lunas", "2026-12-24", { terbayar: 50000 })];
  const isi = "Budi bayar ke kamu Rp30.000, jatuh tempo hari ini\nBayar ke Sinta Rp50.000, jatuh tempo besok";
  assert.deepEqual(susunPesan([], PAGI, utang), { judul: "Utang jatuh tempo", isi, lencana: 0 });
  const p = susunPesan([t("A", "2026-12-24")], PAGI, utang);
  assert.equal(p.judul, "1 deadline hari ini");
  assert.ok(p.isi.endsWith(isi));
  assert.equal(susunPesan([], PAGI, [utang[2]]), null);
});
