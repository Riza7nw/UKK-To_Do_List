// =========================================================
// libur.js — tanggal merah, cuti bersama, dan hari peringatan untuk kalender (tanpa halaman, supaya mudah diuji)
// LIBUR DITAMBAH TIAP TAHUN dari SKB 3 Menteri (setneg.go.id), biasanya terbit bulan September.
// Hiasan musiman punya daftar sendiri di tema.js.
// =========================================================

// Libur yang tanggalnya sama tiap tahun
const LIBUR_TETAP = {
  "01-01": "Tahun Baru Masehi",
  "05-01": "Hari Buruh",
  "06-01": "Hari Lahir Pancasila",
  "08-17": "Hari Kemerdekaan RI",
  "12-25": "Hari Natal"
};

// Libur yang tanggalnya berpindah. libur = tanggal merah, cuti = cuti bersama.
const LIBUR = {
  2026: {   // SKB 1497, 2, dan 5 Tahun 2025
    libur: {
      "01-16": "Isra Mikraj", "02-17": "Tahun Baru Imlek", "03-19": "Hari Raya Nyepi", "03-21": "Idul Fitri 1447 H",
      "03-22": "Idul Fitri 1447 H", "04-03": "Jumat Agung", "04-05": "Paskah", "05-14": "Kenaikan Yesus Kristus",
      "05-27": "Idul Adha 1447 H", "05-31": "Hari Raya Waisak", "06-16": "Tahun Baru Islam 1448 H", "08-25": "Maulid Nabi"
    },
    cuti: {
      "02-16": "Imlek", "03-18": "Nyepi", "03-20": "Idul Fitri", "03-23": "Idul Fitri", "03-24": "Idul Fitri",
      "05-15": "Kenaikan Yesus Kristus", "05-28": "Idul Adha", "12-24": "Natal"
    }
  },
  2027: {   // SKB 1205, 3, dan 2 Tahun 2026
    libur: {
      "01-05": "Isra Mikraj", "02-06": "Tahun Baru Imlek", "03-08": "Hari Raya Nyepi", "03-10": "Idul Fitri 1448 H",
      "03-11": "Idul Fitri 1448 H", "03-26": "Jumat Agung", "03-28": "Paskah", "05-06": "Kenaikan Yesus Kristus",
      "05-17": "Idul Adha 1448 H", "05-20": "Hari Raya Waisak", "06-06": "Tahun Baru Islam 1449 H", "08-15": "Maulid Nabi",
      "12-26": "Isra Mikraj"
    },
    cuti: {
      "02-05": "Imlek", "03-09": "Idul Fitri", "03-12": "Idul Fitri", "03-15": "Idul Fitri",
      "03-25": "Jumat Agung", "05-18": "Idul Adha", "05-19": "Waisak", "12-24": "Natal"
    }
  }
};

// Diperingati, tapi bukan hari libur
const PERINGATAN = {
  "04-21": "Hari Kartini",
  "05-02": "Hari Pendidikan Nasional",
  "10-22": "Hari Santri",
  "10-28": "Hari Sumpah Pemuda",
  "11-10": "Hari Pahlawan",
  "11-25": "Hari Guru",
  "12-22": "Hari Ibu"
};

// Galungan berulang tiap 210 hari, Kuningan 10 hari sesudahnya (sama dengan tema.js)
function hariBali(kunci) {
  const selisih = Math.round((Date.parse(kunci) - Date.parse("2027-01-13")) / 86400000);
  return { 0: "Galungan", 10: "Kuningan" }[((selisih % 210) + 210) % 210];
}

// "2026-12-25" → [{ jenis: "libur" | "cuti" | "peringatan", nama }], atau [] jika hari biasa
export function hariBesar(kunci) {
  const tahun = LIBUR[kunci.slice(0, 4)];
  const hari = kunci.slice(5);
  const hasil = [];
  const isi = (jenis, nama) => { if (nama) hasil.push({ jenis, nama }); };
  isi("libur", LIBUR_TETAP[hari]);
  isi("libur", tahun?.libur[hari]);
  if (tahun?.cuti[hari]) isi("cuti", "Cuti bersama " + tahun.cuti[hari]);
  isi("peringatan", PERINGATAN[hari]);
  isi("peringatan", hariBali(kunci));
  return hasil;
}

// Libur keagamaan tahun ini sudah ada di daftar?
export const liburLengkap = (tahun) => Object.hasOwn(LIBUR, tahun);
