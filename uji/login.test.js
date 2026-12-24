import test from "node:test";
import assert from "node:assert/strict";
import { SignJWT, generateKeyPair } from "jose";
import { bacaUid } from "../api/_login.js";

const asli = await generateKeyPair("RS256");
const lain = await generateKeyPair("RS256");

function buatToken({ kunci = asli, proyek = "tugasku", uid = "u1", habis = "1h" } = {}) {
  return new SignJWT({}).setProtectedHeader({ alg: "RS256" }).setSubject(uid).setIssuedAt().setExpirationTime(habis)
    .setAudience(proyek).setIssuer("https://securetoken.google.com/" + proyek).sign(kunci.privateKey);
}
const baca = async (opsi) => bacaUid(await buatToken(opsi), "tugasku", asli.publicKey);

test("token yang benar menghasilkan uid", async () => {
  assert.equal(await baca(), "u1");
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
