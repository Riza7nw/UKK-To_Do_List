// =========================================================
// penghubung.js — penghubung data panel (app.js, keuangan.js, obrolan.js) dengan tampilannya yang memakai React
// =========================================================
export function buatPenghubung() {
  const pendengar = new Set();
  let formulir = { nama: null, isi: null, nomor: 0 };   // form yang terakhir diminta dibuka

  function umumkan() {
    pendengar.forEach((aksi) => aksi());
  }

  return {
    umumkan,
    // aksi() dijalankan setiap ada yang berubah. Hasilnya fungsi untuk berhenti.
    pantau(aksi) {
      pendengar.add(aksi);
      return () => pendengar.delete(aksi);
    },
    // Diingat di sini, jadi ketukan sebelum React siap tidak hilang
    bukaFormulir(nama, isi = null) {
      formulir = { nama, isi, nomor: formulir.nomor + 1 };
      umumkan();
    },
    formulirDiminta: () => formulir
  };
}
