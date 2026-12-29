// Aturan keamanan di vercel.json harus mengizinkan semua yang dipakai halaman, dan tidak lebih longgar dari itu
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ALAMAT } from "../public/js/kolom.js";

const { headers } = JSON.parse(readFileSync("vercel.json", "utf8"));
const aturan = Object.fromEntries(headers.find((h) => h.source === "/(.*)").headers.map((h) => [h.key, h.value]));
const csp = Object.fromEntries(aturan["Content-Security-Policy"].split("; ").map((b) => [b.split(" ")[0], b.split(" ").slice(1)]));

test("skrip asing dan skrip di dalam halaman ditolak", () => {
  assert.deepEqual(csp["script-src"], ["'self'", "https://apis.google.com"]);
  assert.deepEqual([csp["object-src"], csp["frame-ancestors"]], [["'none'"], ["'none'"]]);
  for (const f of readdirSync("pages").filter((n) => n.endsWith(".jsx"))) {
    assert.doesNotMatch(readFileSync("pages/" + f, "utf8"), /<script[^>]*dangerouslySetInnerHTML/, f);
  }
});

test("semua alamat yang dihubungi halaman ada di daftar", () => {
  const supabase = new URL(ALAMAT).origin;
  for (const alamat of [supabase, supabase.replace("https", "wss")]) assert.ok(csp["connect-src"].includes(alamat), alamat);
  const semua = readdirSync("public/js").flatMap((f) => [...readFileSync("public/js/" + f, "utf8").matchAll(/["'`](https:\/\/[\w.-]+)/g)].map((c) => c[1]));
  const boleh = Object.values(csp).flat();
  for (const alamat of new Set(semua)) assert.ok(boleh.includes(alamat), alamat);
});

// Turbopack menaruh skrip penyala React di dalam halaman. Skrip itu ditolak aturan di atas, jadi panelnya terus "Memuat tugas...".
test("halaman dibuat dengan webpack, tanpa skrip sisipan", () => {
  assert.match(JSON.parse(readFileSync("package.json", "utf8")).scripts.build, /next build --webpack/);
});
