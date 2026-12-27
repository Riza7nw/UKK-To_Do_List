// Menyusun Firebase dari npm menjadi public/pustaka/<kode>/*.js. Dijalankan otomatis oleh "npm run dev" dan "npm run build".
// Hanya fungsi yang disebut di firebase-auth.js dan firebase-firestore.js yang ikut, supaya unduhannya kecil.
// <kode> dihitung dari isinya. Jadi browser boleh menyimpannya selamanya, dan versi baru pasti terambil.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const pilihan = { bundle: true, minify: true, format: "esm", target: "es2020", outdir: "susunan", write: false, logLevel: "warning" };
const app = await build({ ...pilihan, entryPoints: ["pustaka/firebase-app.js"] });
const lainnya = await build({
  ...pilihan,
  entryPoints: ["pustaka/firebase-auth.js", "pustaka/firebase-firestore.js"],
  // Harus memakai berkas app yang sama, karena koneksi login dan database dititipkan di sana
  plugins: [{ name: "app-bersama", setup: (b) => b.onResolve({ filter: /^@firebase\/app$/ }, () => ({ path: "./firebase-app.js", external: true })) }]
});

const berkas = [...app.outputFiles, ...lainnya.outputFiles];
const kode = createHash("sha256").update(berkas.map((b) => b.text).join()).digest("hex").slice(0, 10);
rmSync("public/pustaka", { recursive: true, force: true });
mkdirSync("public/pustaka/" + kode, { recursive: true });
for (const b of berkas) writeFileSync("public/pustaka/" + kode + "/" + b.path.split(/[\\/]/).pop(), b.contents);

// Alamatnya diperbarui di semua berkas yang memakainya
for (const f of ["pages/_document.jsx", "public/sw.js", ...readdirSync("public/js").map((n) => "public/js/" + n)]) {
  const lama = readFileSync(f, "utf8");
  const baru = lama.replace(/pustaka\/\w+\/firebase-/g, "pustaka/" + kode + "/firebase-");
  if (baru !== lama) writeFileSync(f, baru);
}
