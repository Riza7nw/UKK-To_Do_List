// =========================================================
// asisten.js — kotak "Tulis atau ucapkan saja" di form Tugas dan Keuangan.
// Kalimat dikirim ke /api/asisten, hasilnya hanya MENGISI form.
// Data baru tersimpan setelah pengguna memeriksa dan mengetuk tombol simpannya.
// =========================================================
// jenis = "tugas" atau "uang", tombolSimpan = nama tombol di form yang diisi,
// isiForm(hasil) dijalankan setelah AI memahami kalimatnya dan mengembalikan catatan untuk pengguna
export function siapkanAsisten(user, jenis, tombolSimpan, isiForm) {
  // Kotaknya ada dua. Id milik form uang berakhiran "Uang", misalnya "ucapanUang".
  const ambil = (id) => document.getElementById(id + (jenis === "uang" ? "Uang" : ""));
  const kotak = { ucapan: ambil("ucapan"), btnIsi: ambil("btnIsi"), btnBicara: ambil("btnBicara"), status: ambil("statusAsisten") };
  ambil("formAsisten").addEventListener("submit", (e) => {
    e.preventDefault();
    tanyaAsisten(kotak, user, jenis, tombolSimpan, isiForm);
  });
  siapkanMikrofon(kotak, "Sudah benar? Ketuk tombol panah.");
}

async function tanyaAsisten({ ucapan: inputUcapan, btnIsi, status }, user, jenis, tombolSimpan, isiForm) {
  const ucapan = inputUcapan.value.trim();
  if (ucapan === "" || btnIsi.disabled || btnIsi.classList.contains("bisa-batal")) return;
  status.textContent = "Sedang memahami kalimatmu… " + CARA_BATAL;
  const jawaban = await tanyaBisaBatal(btnIsi, user, { jenis: jenis, ucapan: ucapan });
  if (jawaban.gagal) {
    status.textContent = jawaban.gagal;
    return;
  }
  const catatan = isiForm(jawaban[jenis]);
  inputUcapan.value = "";
  status.textContent = "Form sudah terisi. Periksa dulu, lalu ketuk " + tombolSimpan + "."
    + (catatan ? " " + catatan : "") + " Sisa hari ini: " + jawaban.sisa + ".";
}

// Bangunkan server lebih dulu, supaya jawaban pertama tidak menunggunya
export function bangunkanAsisten() {
  if (navigator.onLine) fetch("/api/asisten").catch(() => {});
}

export const CARA_BATAL = "Ketuk ■ untuk membatalkan.";

// Selama jawaban ditunggu, tombol kirimnya menjadi tombol Batalkan.
// Aman dibatalkan kapan saja, karena data baru disimpan setelah jawabannya diterima di sini.
// saat = { potong(teks), ulang() } untuk jawaban yang datang sedikit demi sedikit
export async function tanyaBisaBatal(tombol, user, isi, saat) {
  const pemutus = new AbortController();
  const mulai = Date.now();
  const namaLama = tombol.title;
  const beriNama = (nama) => { tombol.title = nama; tombol.setAttribute("aria-label", nama); };
  let batalkan;
  const dibatalkan = new Promise((selesai) => { batalkan = selesai; });
  const ketuk = (e) => {
    e.preventDefault();
    if (Date.now() - mulai < 400) return;   // ketukan ganda saat mengirim, bukan niat membatalkan
    batalkan({ gagal: "Dibatalkan. Perbaiki, lalu kirim lagi." });
    pemutus.abort();
    tombol.disabled = true;                 // begitu juga sebaliknya: jangan langsung terkirim lagi
    setTimeout(() => { tombol.disabled = false; }, 400);
  };
  tombol.addEventListener("click", ketuk);
  tombol.classList.add("bisa-batal");
  beriNama("Batalkan");
  const jawaban = await Promise.race([hubungiAsisten(user, isi, pemutus, saat), dibatalkan]);
  tombol.removeEventListener("click", ketuk);
  tombol.classList.remove("bisa-batal");
  beriNama(namaLama);
  return jawaban;
}

// Hasilnya jawaban server, atau { gagal: pesan untuk pengguna }
async function hubungiAsisten(user, isi, pemutus, saat) {
  if (!navigator.onLine) return { gagal: "Asisten butuh internet" };
  const batasWaktu = setTimeout(() => pemutus.abort(), 50000);
  try {
    const jawaban = await fetch("/api/asisten", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
      body: JSON.stringify(isi),
      signal: pemutus.signal
    });
    const bertahap = (jawaban.headers.get("Content-Type") || "").includes("ndjson");
    const data = bertahap ? await bacaBertahap(jawaban.body, pemutus.signal, saat) : await jawaban.json().catch(() => ({}));
    if (jawaban.ok && data[isi.jenis]) return data;
    return { gagal: data.pesan || "Asisten sedang bermasalah. Coba lagi nanti" };
  } catch (err) {
    console.warn("Asisten:", err);
    return { gagal: "Asisten tidak bisa dihubungi. Coba lagi nanti" };
  } finally {
    clearTimeout(batasWaktu);
  }
}

// Satu objek JSON per baris. Baris terakhir adalah jawaban lengkapnya.
async function bacaBertahap(aliran, sinyal, saat) {
  const pembaca = aliran.getReader();
  const penerjemah = new TextDecoder();
  let sisa = "";
  while (true) {
    const { done, value } = await pembaca.read();
    if (done || sinyal.aborted) return {};   // putus sebelum lengkap, atau dibatalkan
    sisa += penerjemah.decode(value, { stream: true });
    const baris = sisa.split("\n");
    sisa = baris.pop();
    for (const isi of baris.filter(Boolean).map((b) => JSON.parse(b))) {
      if (isi.potong) saat?.potong(isi.potong);
      else if (isi.ulang) saat?.ulang();
      else return isi;
    }
  }
}

// Tombol mikrofon hanya muncul jika browser bisa mengubah suara menjadi teks.
// Di aplikasi iPhone fitur ini kadang ditolak atau diam saja, jadi selalu ada petunjuk cadangan.
const PAKAI_KEYBOARD = "Tombol Bicara tidak didukung di sini. Ketuk kotaknya, lalu pakai mikrofon di keyboard.";
const PESAN_SUARA = {
  "not-allowed": "Izin mikrofon belum diberikan. Kamu juga bisa pakai mikrofon di keyboard.",
  "service-not-allowed": PAKAI_KEYBOARD,
  "language-not-supported": PAKAI_KEYBOARD,
  "audio-capture": "Mikrofon tidak ditemukan",
  "network": "Pengenal suara butuh internet"
};

// pesanSelesai = petunjuk setelah suaranya menjadi teks
export function siapkanMikrofon({ ucapan: inputUcapan, btnBicara, status }, pesanSelesai) {
  const Pengenal = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Pengenal) return;

  const pengenal = new Pengenal();
  let aktif = false;
  let terdengar = false;
  let batasMulai;   // menjaga jika browser tidak pernah mulai mendengarkan
  // Empat titik yang bergelombang selagi mendengarkan, dan meninggi saat ada suara
  const gelombang = document.createElement("div");
  gelombang.className = "gelombang";
  gelombang.setAttribute("aria-hidden", "true");
  gelombang.innerHTML = "<i></i><i></i><i></i><i></i>";
  status.before(gelombang);
  let redakan;
  function adaSuara() {
    clearTimeout(redakan);
    gelombang.classList.add("bersuara");
    redakan = setTimeout(() => gelombang.classList.remove("bersuara"), 900);
  }

  pengenal.lang = "id-ID";
  pengenal.interimResults = true;   // kata-katanya langsung tampil selagi berbicara

  function selesai(pesan) {
    clearTimeout(batasMulai);
    aktif = false;
    gelombang.classList.remove("aktif", "bersuara");
    btnBicara.setAttribute("aria-pressed", "false");
    if (pesan) status.textContent = pesan;
  }

  pengenal.onstart = () => {
    clearTimeout(batasMulai);
    status.textContent = "Mendengarkan…";
    gelombang.classList.add("aktif");
  };
  pengenal.onspeechstart = adaSuara;
  pengenal.onresult = (e) => {
    if (!aktif) return;
    const teks = Array.from(e.results, (h) => h[0].transcript).join("");
    terdengar = teks.trim() !== "";
    adaSuara();
    inputUcapan.value = teks.slice(0, inputUcapan.maxLength);
    inputUcapan.scrollTop = inputUcapan.scrollHeight;
    if (e.results[e.results.length - 1].isFinal) selesai(pesanSelesai);
  };
  pengenal.onerror = (e) => {
    if (aktif) selesai(PESAN_SUARA[e.error] || "Suaranya belum terdengar jelas. Coba lagi");
  };
  pengenal.onend = () => {
    if (aktif) selesai(terdengar ? pesanSelesai : "Suaranya belum terdengar. Coba lagi");
  };

  btnBicara.classList.remove("tersembunyi");
  btnBicara.addEventListener("click", () => {
    if (aktif) {
      pengenal.stop();   // hasilnya menyusul lewat onresult atau onend
      return;
    }
    aktif = true;
    terdengar = false;
    btnBicara.setAttribute("aria-pressed", "true");
    status.textContent = "Menyiapkan mikrofon…";
    batasMulai = setTimeout(() => {
      selesai(PAKAI_KEYBOARD);
      pengenal.abort();
    }, 15000);   // cukup lama untuk menjawab permintaan izin mikrofon
    try {
      pengenal.start();
    } catch (err) {
      console.warn("Mikrofon:", err);
      selesai("Mikrofon belum siap. Coba lagi");
    }
  });
}
