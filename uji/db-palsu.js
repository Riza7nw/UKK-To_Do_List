// Pengganti server/basisdata.js untuk tes: tabelnya array biasa, saringannya sama dengan PostgREST
import { keNama } from "../public/js/kolom.js";

const UJI = {
  eq: (a, b) => a !== null && a !== undefined && String(a) === b,
  is: (a) => a === null || a === undefined,
  gte: (a, b) => a !== null && a !== undefined && (typeof a === "number" ? a >= Number(b) : a >= b),
  lte: (a, b) => a !== null && a !== undefined && (typeof a === "number" ? a <= Number(b) : a <= b)
};

function cocok(baris, saring) {
  return Object.entries(saring).every(([kolom, syarat]) => {
    const [nama, dalam] = kolom.split("->");
    const nilai = dalam ? baris[keNama(nama)]?.[dalam] : baris[keNama(nama)];
    return [syarat].flat().every((s) => UJI[s.slice(0, s.indexOf("."))](nilai, s.slice(s.indexOf(".") + 1)));
  });
}

export function dbPalsu(tabel) {
  const db = {
    dipanggil: [],
    baca: async (nama, saring) => structuredClone(tabel[nama].filter((b) => cocok(b, saring))),
    ubah: async (nama, saring, data) => {
      const kena = tabel[nama].filter((b) => cocok(b, saring));
      kena.forEach((b) => Object.assign(b, data));
      return kena;
    },
    panggil: async (fungsi, isi) => { db.dipanggil.push([fungsi, isi]); return db.jawaban; }
  };
  return db;
}
