import assert from "node:assert/strict";
import { test } from "node:test";
import { susunPembaruan } from "../alat/pembaruan.js";
import { susunPerintahObrolan } from "../server/asisten.js";

const LOG = [
  ["2026-12-28", "feat: tugas bisa dibagikan", "Ketuk tugasnya,\nlalu Bagikan.\n\nSigned-off-by: a"],
  ["2026-12-27", "fix: perbaikan kecil", ""],
  ["2026-12-26", "feat(uang): kantong bisa diurutkan", ""]
].map((c) => c.join("\x1f")).join("\x1e\n") + "\x1e\n";

test("pembaruan: hanya fitur, terbaru dulu, beserta caranya", () => {
  assert.equal(susunPembaruan(LOG), "- 2026-12-28: tugas bisa dibagikan. Ketuk tugasnya, lalu Bagikan.\n- 2026-12-26: kantong bisa diurutkan");
  assert.equal(susunPembaruan(""), "");
});

test("pembaruan: masuk ke petunjuk asisten hanya saat ditanya soal fitur", () => {
  const waktu = new Date("2026-12-28T03:00:00Z");
  assert.match(susunPerintahObrolan(waktu, true, false, susunPembaruan(LOG)), /tugas bisa dibagikan\. Ketuk/);
  assert.doesNotMatch(susunPerintahObrolan(waktu, false, false, susunPembaruan(LOG)), /dibagikan/);
  assert.doesNotMatch(susunPerintahObrolan(waktu, true, false, ""), /FITUR TERBARU, semuanya/);
});
