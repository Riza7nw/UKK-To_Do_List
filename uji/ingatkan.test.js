import test from "node:test";
import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { generateRequestDetails, generateVAPIDKeys, setVapidDetails } from "web-push";
import { ingatkan } from "../server/ingatkan.js";
import handler from "../pages/api/pengingat.js";

const PAGI = new Date("2026-12-23T23:10:00Z");
const APPLE = "https://web.push.apple.com/";

function dokumenPalsu(perangkat, tugas) {
  const ubahan = [];
  return {
    ubahan,
    data: () => ({ perangkat }),
    ref: {
      update: async (u) => ubahan.push(u),
      collection: () => ({ where: (_f, _o, batas) => ({
        get: async () => ({ docs: tugas.filter((t) => t.deadline <= batas).map((t) => ({ data: () => t })) })
      }) })
    }
  };
}
const TUGAS = [{ judul: "Laporan", deadline: "2026-12-24", selesai: false }];

test("mengirim ke perangkat resmi dan melewati alamat asing", async () => {
  const dikirim = [];
  const dok = dokumenPalsu({ a: { endpoint: APPLE + "1" }, b: { endpoint: "https://jahat.com/" } }, TUGAS);
  assert.equal(await ingatkan(dok, PAGI, async (l, isi) => dikirim.push([l.endpoint, JSON.parse(isi).judul])), 1);
  assert.deepEqual(dikirim, [[APPLE + "1", "1 deadline hari ini"]]);
});

test("perangkat yang sudah tidak ada (410) dihapus, galat lain tidak", async () => {
  const dok = dokumenPalsu({ mati: { endpoint: APPLE + "x" }, sibuk: { endpoint: APPLE + "y" } }, TUGAS);
  const n = await ingatkan(dok, PAGI, async (l) => { throw Object.assign(new Error("x"), { statusCode: l.endpoint.endsWith("x") ? 410 : 500 }); });
  assert.equal(n, 0);
  assert.deepEqual(dok.ubahan.map((u) => Object.keys(u)[0]), ["perangkat.mati"]);
});

test("tanpa perangkat: pengingat dimatikan", async () => {
  const dok = dokumenPalsu({}, TUGAS);
  await ingatkan(dok, PAGI, assert.fail);
  assert.deepEqual(dok.ubahan, [{ pengingat: false }]);
});

test("alamat fungsi menolak pemanggil tanpa rahasia", async () => {
  for (const [rahasia, header] of [[undefined, "Bearer undefined"], ["abc", undefined], ["abc", "Bearer salah"]]) {
    if (rahasia) process.env.CRON_SECRET = rahasia; else delete process.env.CRON_SECRET;
    let status;
    await handler({ headers: { authorization: header } }, { status: (s) => { status = s; return { json() {} }; } });
    assert.equal(status, 401);
  }
});

test("library notifikasi menghasilkan kiriman terenkripsi", async () => {
  const kunci = generateVAPIDKeys();
  const penerima = createECDH("prime256v1"); penerima.generateKeys();
  setVapidDetails("https://tugasku-ukk.vercel.app", kunci.publicKey, kunci.privateKey);
  const d = await generateRequestDetails(
    { endpoint: APPLE + "1", keys: { p256dh: penerima.getPublicKey("base64url"), auth: randomBytes(16).toString("base64url") } },
    "rahasia", { TTL: 43200, urgency: "high", timeout: 8000 });
  assert.equal(d.method, "POST");
  assert.ok(d.headers.Authorization.startsWith("vapid "));
  assert.ok(!d.body.toString().includes("rahasia"));
});
