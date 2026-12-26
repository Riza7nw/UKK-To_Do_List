import test from "node:test";
import assert from "node:assert/strict";
import { SignJWT, generateKeyPair } from "jose";
import { bacaLogin, bacaUid } from "../server/login.js";

const asli = await generateKeyPair("RS256");
const lain = await generateKeyPair("RS256");

function buatToken({ kunci = asli, proyek = "tugasku", uid = "u1", habis = "1h", isi = {} } = {}) {
  return new SignJWT(isi).setProtectedHeader({ alg: "RS256" }).setSubject(uid).setIssuedAt().setExpirationTime(habis)
    .setAudience(proyek).setIssuer("https://securetoken.google.com/" + proyek).sign(kunci.privateKey);
}
const baca = async (opsi) => bacaUid(await buatToken(opsi), "tugasku", asli.publicKey);

test("token yang benar menghasilkan uid", async () => {
  assert.equal(await baca(), "u1");
});

test("email terverifikasi dibaca dari token", async () => {
  const login = async (isi) => bacaLogin(await buatToken({ isi }), "tugasku", asli.publicKey);
  assert.deepEqual(await login({ email_verified: true }), { uid: "u1", terverifikasi: true });
  assert.equal((await login({ email_verified: false })).terverifikasi, false);
  assert.equal((await login({})).terverifikasi, false);
});

test("token palsu, kedaluwarsa, atau proyek lain ditolak", async () => {
  await assert.rejects(baca({ kunci: lain }));
  await assert.rejects(baca({ habis: "-1m" }));
  await assert.rejects(baca({ proyek: "proyek-lain" }));
  await assert.rejects(baca({ uid: "" }));
  await assert.rejects(bacaUid("", "tugasku", asli.publicKey));
  const tanpaTandaTangan = [{ alg: "none" }, { sub: "u1", aud: "tugasku" }]
    .map((x) => Buffer.from(JSON.stringify(x)).toString("base64url")).join(".") + ".";
  await assert.rejects(bacaUid(tanpaTandaTangan, "tugasku", asli.publicKey));
});
