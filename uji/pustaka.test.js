// Fungsi Firebase yang dipakai public/js harus terdaftar di pustaka/. Kalau lupa, halamannya kosong saat dibuka.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const nama = (teks) => teks.split(",").map((n) => n.trim()).filter(Boolean);

test("semua fungsi Firebase yang dipakai sudah terdaftar", () => {
  let diperiksa = 0;
  for (const f of readdirSync("public/js")) {
    const isi = readFileSync("public/js/" + f, "utf8");
    for (const [, dipakai, bagian] of isi.matchAll(/import\s*\{([^}]*)\}\s*from\s*"\/pustaka\/\w+\/firebase-(auth|firestore)\.js"/g)) {
      const terdaftar = nama(readFileSync("pustaka/firebase-" + bagian + ".js", "utf8").match(/\{([^}]*)\}/)[1]);
      for (const n of nama(dipakai)) assert.ok(terdaftar.includes(n), f + " memakai " + n + ", belum ada di pustaka/firebase-" + bagian + ".js");
      diperiksa++;
    }
  }
  assert.ok(diperiksa > 5);
});
