import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync, deflateSync } from "node:zlib";
import { amankanLampiran, mintaPanduan, obrolanJanggal } from "../server/asisten.js";
import { bacaLampiran, hitungHalaman } from "../server/lampiran.js";
import { bacaOffice } from "../public/js/lampiran.js";

test("lampiran: foto, PDF, dan teks diterima, sisanya ditolak", () => {
  const pdf = Buffer.from("%PDF-1.4 /Type /Page ").toString("base64");
  const { isi } = bacaLampiran([{ jenis: "gambar", tipe: "image/jpeg", data: "/9j/AAAA" }, { jenis: "pdf", data: pdf }, { jenis: "teks", nama: "a\n\"b.txt", teks: "halo" }]);
  assert.deepEqual(isi.map((b) => b.type), ["image", "document", "text"]);
  assert.match(isi[2].text, /^LAMPIRAN "a b\.txt":\nhalo/);
  assert.deepEqual(bacaLampiran(undefined), { isi: [] });
  for (const salah of ["x", [null], [{ jenis: "gambar", tipe: "image/svg+xml", data: "PHN2" }], [{ jenis: "gambar", tipe: "image/png", data: "/9j/AAAA" }],
    [{ jenis: "pdf", data: "AAAA" }], [{ jenis: "teks", teks: " " }], Array(5).fill({ jenis: "teks", teks: "a" }), [{ jenis: "gambar", tipe: "image/jpeg", data: "/9j/" + "A".repeat(4200000) }]]) {
    assert.ok(bacaLampiran(salah).pesan, JSON.stringify(salah).slice(0, 80));
  }
});

test("lampiran: halaman PDF dihitung, juga yang dipadatkan", () => {
  const padat = deflateSync(Buffer.from("/Type/Page /Type /Pages ".repeat(21)));
  const pdf = Buffer.concat([Buffer.from("%PDF-1.5 <</Type/ObjStm/Filter/FlateDecode>>stream\n"), padat, Buffer.from("\nendstream")]);
  assert.equal(hitungHalaman(pdf), 21);
  assert.match(bacaLampiran([{ jenis: "pdf", data: pdf.toString("base64") }]).pesan, /20 halaman/);
});

test("lampiran: tidak bisa menghapus atau mengubah data", () => {
  assert.deepEqual(amankanLampiran({ balasan: "", aksi: [{ aksi: "hapusTugas" }, { aksi: "uang" }, { aksi: "keluar" }] }).aksi, [{ aksi: "uang" }]);
  assert.match(amankanLampiran({ balasan: "", aksi: [{ aksi: "banyakTugas" }] }).balasan, /Mau diapakan/);
});

test("lampiran: tulisan di dokumen Word", async () => {
  const xml = Buffer.from("<w:p><w:r><w:t>Soal 1 &amp; 2</w:t></w:r></w:p><w:p><w:t>3 &lt; 5</w:t></w:p>"), nama = Buffer.from("word/document.xml"), padat = deflateRawSync(xml);
  const lokal = Buffer.alloc(30), pusat = Buffer.alloc(46), akhir = Buffer.alloc(22);
  lokal.writeUInt32LE(0x04034b50, 0); lokal.writeUInt16LE(nama.length, 26);
  pusat.writeUInt32LE(0x02014b50, 0); pusat.writeUInt16LE(8, 10); pusat.writeUInt32LE(padat.length, 20); pusat.writeUInt16LE(nama.length, 28);
  akhir.writeUInt32LE(0x06054b50, 0); akhir.writeUInt16LE(1, 10); akhir.writeUInt32LE(30 + nama.length + padat.length, 16);
  const zip = new Uint8Array(Buffer.concat([lokal, nama, padat, pusat, nama, akhir]));
  assert.equal(await bacaOffice(zip.buffer), "Soal 1 & 2\n3 < 5");
  await assert.rejects(bacaOffice(new ArrayBuffer(40)));
});

test("pertanyaan umum tidak dianggap penolakan atau catatan yang terlewat", () => {
  const janggal = (tanya, balasan) => obrolanJanggal({ balasan, aksi: [] }, "PESAN TERBARU:\n" + tanya);
  assert.equal(janggal("17 x 8 berapa", "136"), false);
  assert.equal(janggal("kenapa minyak dan air tidak menyatu", "Karena minyak tidak bisa bercampur dengan air."), false);
  assert.equal(janggal("hapus tugas les", "Maaf, aku belum bisa menghapus."), true);
  assert.equal(janggal("beli bakso 20 ribu", "Oke"), true);
  assert.equal(mintaPanduan('{"balasan":"Belum bisa."}'), true);
  assert.equal(mintaPanduan('{"balasan":"Nol tidak bisa menjadi pembagi."}'), false);
});

test("lampiran: PDF berisi banyak sekali bagian padat ditolak tanpa dibuka semuanya", () => {
  const bagian = Buffer.concat([Buffer.from("/ObjStm stream\n"), deflateSync(Buffer.alloc(4900000)), Buffer.from("endstream ")]);
  const mulai = Date.now();
  assert.ok(hitungHalaman(Buffer.concat(Array(500).fill(bagian))) > 20);
  assert.ok(Date.now() - mulai < 5000);
});
