// =========================================================
// alat/pembaruan.js — menulis daftar fitur terbaru dari catatan commit, untuk dibaca asisten AI.
// Dijalankan otomatis oleh "npm run tayang", jadi asisten tahu fitur baru tanpa ada yang perlu diperbarui manual.
// Hanya commit "feat:" yang diambil. Cara pakainya bisa ditulis di isi commit.
// =========================================================
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const MAKS_FITUR = 25;
const MAKS_HURUF = 400;   // per fitur, karena setiap huruf yang dikirim ke AI dibayar

// log = commit dipisah \x1e, isinya "tanggal\x1fjudul\x1fisi", yang terbaru lebih dulu
export function susunPembaruan(log) {
  return log.split("\x1e").map((c) => c.trim().split("\x1f"))
    .filter(([, judul = ""]) => /^feat(\(.*?\))?!?: /.test(judul))
    .slice(0, MAKS_FITUR)
    .map(([tanggal, judul, isi = ""]) => {
      const penjelasan = isi.split("\n").filter((baris) => !/^[\w-]+-by: /i.test(baris)).join(" ").replace(/\s+/g, " ").trim();
      return "- " + tanggal + ": " + (judul.replace(/^.*?: /, "") + (penjelasan && ". " + penjelasan)).slice(0, MAKS_HURUF);
    }).join("\n");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const log = execFileSync("git", ["log", "--date=short", "--format=%ad%x1f%s%x1f%b%x1e"], { encoding: "utf8" });
  const daftar = susunPembaruan(log);
  if (daftar === "") throw new Error("Tidak ada commit feat: yang ditemukan");
  writeFileSync(new URL("../server/pembaruan.txt", import.meta.url), daftar + "\n");
  console.log("Asisten tahu " + daftar.split("\n").length + " fitur terbaru");
}
