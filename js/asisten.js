// =========================================================
// asisten.js — kotak "Tulis atau ucapkan saja" di atas form tugas.
// Kalimat dikirim ke /api/asisten, hasilnya hanya MENGISI form.
// Tugas baru tersimpan setelah pengguna memeriksa dan mengetuk Tambah Tugas.
// =========================================================
import { tampilkanToast } from "./umum.js";

const formAsisten = document.getElementById("formAsisten");
const inputUcapan = document.getElementById("ucapan");
const btnIsi      = document.getElementById("btnIsi");
const btnBicara   = document.getElementById("btnBicara");
const status      = document.getElementById("statusAsisten");

let user = null;

// isiForm(tugas) dijalankan setelah AI memahami kalimatnya
export function siapkanAsisten(userLogin, isiForm) {
  user = userLogin;
  formAsisten.addEventListener("submit", (e) => {
    e.preventDefault();
    tanyaAsisten(isiForm);
  });
  siapkanMikrofon();
}

async function tanyaAsisten(isiForm) {
  const ucapan = inputUcapan.value.trim();
  if (ucapan === "" || btnIsi.disabled) return;
  if (!navigator.onLine) {
    tampilkanToast("Asisten butuh internet", true);
    return;
  }

  btnIsi.disabled = true;
  status.textContent = "Sedang memahami kalimatmu…";
  try {
    const jawaban = await fetch("/api/asisten", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
      body: JSON.stringify({ ucapan: ucapan }),
      signal: AbortSignal.timeout(50000)
    });
    const isi = await jawaban.json().catch(() => ({}));
    if (!jawaban.ok) {
      status.textContent = isi.pesan || "Asisten sedang bermasalah. Coba lagi nanti";
      return;
    }
    const catatan = isiForm(isi.tugas);
    inputUcapan.value = "";
    status.textContent = "Form sudah terisi. Periksa dulu, lalu ketuk Tambah Tugas."
      + (catatan ? " " + catatan : "") + " Sisa hari ini: " + isi.sisa + ".";
  } catch (err) {
    console.warn("Asisten:", err);
    status.textContent = "Asisten tidak bisa dihubungi. Coba lagi nanti";
  } finally {
    btnIsi.disabled = false;
  }
}

// Tombol mikrofon hanya muncul jika browser bisa mengubah suara menjadi teks.
// Di aplikasi iPhone yang terpasang fitur itu tidak bisa diandalkan → pakai mikrofon di keyboard.
function siapkanMikrofon() {
  const Pengenal = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Pengenal || navigator.standalone) return;

  const pengenal = new Pengenal();
  let mendengar = false;
  pengenal.lang = "id-ID";
  pengenal.onresult = (e) => {
    inputUcapan.value = e.results[0][0].transcript.slice(0, inputUcapan.maxLength);
    status.textContent = "Sudah benar? Ketuk Isi form.";
  };
  pengenal.onerror = (e) => {
    status.textContent = e.error === "not-allowed" ? "Izin mikrofon belum diberikan" : "Suaranya belum terdengar jelas. Coba lagi";
  };
  pengenal.onstart = () => aturMendengar(true);
  pengenal.onend = () => aturMendengar(false);

  function aturMendengar(aktif) {
    mendengar = aktif;
    btnBicara.setAttribute("aria-pressed", aktif);
    if (aktif) status.textContent = "Mendengarkan…";
    else if (status.textContent === "Mendengarkan…") status.textContent = "";
  }

  btnBicara.classList.remove("tersembunyi");
  btnBicara.addEventListener("click", () => {
    if (mendengar) {
      pengenal.stop();
      return;
    }
    try {
      pengenal.start();
    } catch (err) {
      console.warn("Mikrofon:", err);   // masih bersiap dari ketukan sebelumnya
    }
  });
}
