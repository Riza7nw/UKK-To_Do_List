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
  siapkanMikrofon(kotak, "Sudah benar? Ketuk Isi form.");
}

async function tanyaAsisten({ ucapan: inputUcapan, btnIsi, status }, user, jenis, tombolSimpan, isiForm) {
  const ucapan = inputUcapan.value.trim();
  if (ucapan === "" || btnIsi.disabled) return;
  btnIsi.disabled = true;
  status.textContent = "Sedang memahami kalimatmu…";
  const jawaban = await hubungiAsisten(user, { jenis: jenis, ucapan: ucapan });
  btnIsi.disabled = false;
  if (jawaban.gagal) {
    status.textContent = jawaban.gagal;
    return;
  }
  const catatan = isiForm(jawaban[jenis]);
  inputUcapan.value = "";
  status.textContent = "Form sudah terisi. Periksa dulu, lalu ketuk " + tombolSimpan + "."
    + (catatan ? " " + catatan : "") + " Sisa hari ini: " + jawaban.sisa + ".";
}

// Hasilnya jawaban server, atau { gagal: pesan untuk pengguna }
export async function hubungiAsisten(user, isi) {
  if (!navigator.onLine) return { gagal: "Asisten butuh internet" };
  try {
    const jawaban = await fetch("/api/asisten", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
      body: JSON.stringify(isi),
      signal: AbortSignal.timeout(50000)
    });
    const data = await jawaban.json().catch(() => ({}));
    if (jawaban.ok && data[isi.jenis]) return data;
    return { gagal: data.pesan || "Asisten sedang bermasalah. Coba lagi nanti" };
  } catch (err) {
    console.warn("Asisten:", err);
    return { gagal: "Asisten tidak bisa dihubungi. Coba lagi nanti" };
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
  let batasMulai;   // menjaga jika browser tidak pernah mulai mendengarkan
  pengenal.lang = "id-ID";

  function selesai(pesan) {
    clearTimeout(batasMulai);
    aktif = false;
    btnBicara.setAttribute("aria-pressed", "false");
    if (pesan) status.textContent = pesan;
  }

  pengenal.onstart = () => {
    clearTimeout(batasMulai);
    status.textContent = "Mendengarkan…";
  };
  pengenal.onresult = (e) => {
    inputUcapan.value = e.results[0][0].transcript.slice(0, inputUcapan.maxLength);
    selesai(pesanSelesai);
  };
  pengenal.onerror = (e) => {
    if (aktif) selesai(PESAN_SUARA[e.error] || "Suaranya belum terdengar jelas. Coba lagi");
  };
  pengenal.onend = () => {
    if (aktif) selesai("Suaranya belum terdengar. Coba lagi");   // berhenti tanpa hasil
  };

  btnBicara.classList.remove("tersembunyi");
  btnBicara.addEventListener("click", () => {
    if (aktif) {
      pengenal.stop();   // hasilnya menyusul lewat onresult atau onend
      return;
    }
    aktif = true;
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
