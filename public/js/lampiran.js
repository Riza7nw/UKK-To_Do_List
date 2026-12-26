// =========================================================
// lampiran.js — memilih foto dan dokumen untuk dikirim ke asisten, dan membukanya lagi dari chat.
// Foto dikecilkan dan tulisan di Word atau PowerPoint diambil di sini, sebelum dikirim.
// =========================================================
import { buatElemen } from "./bantu.js";

const MAKS_LAMPIRAN = 4;
const MAKS_UKURAN = 4000000;   // huruf base64 semuanya, sedikit di bawah batas server
const MAKS_TEKS = 20000;       // huruf per dokumen
const SISI_FOTO = 1568;        // px. Lebih besar tidak membuat AI membaca lebih jelas
export const TERIMA = "image/*,.pdf,.docx,.pptx,.txt,.md,.csv";

// bagian = { tombol, input, wadah, kotak: kotak tulisnya, kabari(pesan) }
export function siapkanLampiran({ tombol, input, wadah, kotak, kabari }) {
  let daftar = [];
  let sibuk = 0;
  input.accept = TERIMA;

  const gambar = () => {
    kotak.classList.toggle("ada-lampiran", daftar.length > 0);
    wadah.replaceChildren(...daftar.map((l) => {
      const butir = buatLampiran(l);
      const buang = buatElemen("button", "buang-lampiran", "×");
      buang.type = "button";
      buang.setAttribute("aria-label", "Buang " + l.nama);
      buang.addEventListener("click", () => {
        daftar = daftar.filter((x) => x !== l);
        gambar();
      });
      butir.appendChild(buang);
      return butir;
    }));
  };

  async function tambah(berkas) {
    sibuk++;
    kabari("Menyiapkan lampiran…");
    let pesan = "Lampiran dikirim ke layanan AI untuk dibaca. Salinannya hanya ada di perangkat ini.";
    for (const satu of berkas) {
      if (daftar.length >= MAKS_LAMPIRAN) {
        pesan = "Paling banyak " + MAKS_LAMPIRAN + " lampiran";
        break;
      }
      try {
        const siap = await bacaBerkas(satu);
        if (daftar.reduce((n, l) => n + (l.data?.length || 0), siap.data?.length || 0) > MAKS_UKURAN) throw new Error("terlalu besar. Semua lampiran paling banyak 3 MB");
        if (daftar.length < MAKS_LAMPIRAN) daftar.push(siap);
      } catch (err) {
        pesan = satu.name + " " + (err.message || "tidak bisa dibaca");
      }
    }
    sibuk--;
    gambar();
    kabari(pesan);
  }

  tombol.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const dipilih = [...input.files];
    input.value = "";   // berkas yang sama bisa dipilih lagi
    if (dipilih.length > 0) tambah(dipilih);
  });
  kotak.addEventListener("paste", (e) => {
    const ditempel = [...(e.clipboardData?.files || [])];
    if (ditempel.length === 0) return;
    e.preventDefault();
    tambah(ditempel);
  });

  return {
    sibuk: () => sibuk > 0,
    ambil: () => daftar,
    ganti(baru) {
      daftar = baru;
      gambar();
    }
  };
}

// Foto kecil, atau nama dokumennya. Diketuk untuk membukanya.
export function buatLampiran(l) {
  const butir = buatElemen("span", "lampiran", "");
  const tombol = buatElemen("button", "buka-lampiran", l.pratinjau ? "" : l.nama);
  tombol.type = "button";
  tombol.setAttribute("aria-label", "Buka " + l.nama);
  tombol.addEventListener("click", () => bukaLampiran(l));
  if (l.pratinjau) tombol.appendChild(buatFoto(l));
  butir.appendChild(tombol);
  return butir;
}

function buatFoto({ nama, pratinjau }) {
  const foto = document.createElement("img");
  foto.src = pratinjau;
  foto.alt = nama;
  return foto;
}

// ---------------- Jendela untuk melihat lampiran ----------------
let alamatPdf = null;

async function bukaLampiran(l) {
  const jendela = document.getElementById("dialogLampiran");
  const isiJendela = document.getElementById("isiLampiran");
  document.getElementById("btnTutupLampiran").onclick = () => jendela.close();
  document.getElementById("judulLampiran").textContent = l.nama;
  isiJendela.className = "";
  if (alamatPdf !== null) URL.revokeObjectURL(alamatPdf);
  alamatPdf = null;

  if (l.pratinjau) isiJendela.replaceChildren(buatFotoBesar(l, isiJendela));
  else if (l.teks) isiJendela.replaceChildren(buatElemen("p", "teks-lampiran", l.teks));
  else if (l.data) {
    const berkas = await (await fetch("data:application/pdf;base64," + l.data)).blob();
    alamatPdf = URL.createObjectURL(berkas);
    isiJendela.replaceChildren(buatPdf(l.nama, berkas));
  } else isiJendela.replaceChildren(buatElemen("p", "riwayat-kosong", "Isinya tidak ada di perangkat ini. Lampiran hanya tersimpan di perangkat yang mengirimnya."));

  if (!jendela.open) jendela.showModal();
  isiJendela.scrollTo(0, 0);
}

// Ketuk fotonya untuk memperbesar bagian itu, ketuk lagi untuk mengembalikannya
function buatFotoBesar(l, isiJendela) {
  const foto = buatFoto(l);
  foto.addEventListener("click", (e) => {
    const lama = foto.getBoundingClientRect();
    isiJendela.classList.toggle("besar");
    const baru = foto.getBoundingClientRect();
    isiJendela.scrollTo((e.clientX - lama.left) / lama.width * baru.width - isiJendela.clientWidth / 2,
      (e.clientY - lama.top) / lama.height * baru.height - isiJendela.clientHeight / 2);
  });
  return foto;
}

// Browser HP hanya menampilkan halaman pertama PDF di dalam halaman lain, jadi di sana dibuka terpisah
function buatPdf(nama, berkas) {
  if (navigator.pdfViewerEnabled && matchMedia("(hover: hover)").matches) {
    const bingkai = document.createElement("iframe");
    bingkai.src = alamatPdf;
    bingkai.title = nama;
    return bingkai;
  }
  const tautan = buatElemen("a", "btn btn-primary btn-block", "Buka PDF");
  tautan.href = alamatPdf;
  tautan.target = "_blank";
  tautan.addEventListener("click", (e) => {
    // Aplikasi di layar utama tidak punya tab baru, jadi lewat menu berbagi: bisa dilihat atau disimpan
    const kiriman = { files: [new File([berkas], nama, { type: "application/pdf" })] };
    if (!matchMedia("(display-mode: standalone)").matches || !navigator.canShare?.(kiriman)) return;
    e.preventDefault();
    navigator.share(kiriman).catch(() => {});   // ditutup tanpa memilih
  });
  return tautan;
}

async function bacaBerkas(berkas) {
  const nama = berkas.name || "foto.jpg";
  const akhiran = nama.split(".").pop().toLowerCase();
  if (berkas.type.startsWith("image/") || ["heic", "heif"].includes(akhiran)) return { jenis: "gambar", nama, tipe: "image/jpeg", ...await kecilkan(berkas) };
  if (berkas.size > 20000000) throw new Error("terlalu besar");
  if (akhiran === "pdf") return { jenis: "pdf", nama, data: await keBase64(berkas) };
  const teks = ["docx", "pptx"].includes(akhiran) ? await bacaOffice(await berkas.arrayBuffer())
    : ["txt", "md", "csv"].includes(akhiran) || berkas.type.startsWith("text/") ? await berkas.text() : null;
  if (teks === null) throw new Error("belum didukung. Pakai foto, PDF, Word, PowerPoint, atau teks");
  if (teks.trim() === "") throw new Error("tidak berisi tulisan");
  return { jenis: "teks", nama, teks: teks.slice(0, MAKS_TEKS) };
}

const keBase64 = (berkas) => new Promise((selesai, gagal) => {
  const pembaca = new FileReader();
  pembaca.onload = () => selesai(pembaca.result.split(",")[1] || "");
  pembaca.onerror = () => gagal(new Error("tidak bisa dibaca"));
  pembaca.readAsDataURL(berkas);
});

async function kecilkan(berkas) {
  const alamat = URL.createObjectURL(berkas);
  try {
    const foto = new Image();
    foto.src = alamat;
    await foto.decode().catch(() => { throw new Error("tidak bisa dibuka sebagai foto"); });
    const skala = Math.min(1, SISI_FOTO / Math.max(foto.naturalWidth, foto.naturalHeight));
    const kanvas = document.createElement("canvas");
    kanvas.width = Math.max(1, Math.round(foto.naturalWidth * skala));
    kanvas.height = Math.max(1, Math.round(foto.naturalHeight * skala));
    const pena = kanvas.getContext("2d");
    pena.fillStyle = "#fff";   // gambar tembus pandang jangan menjadi hitam
    pena.fillRect(0, 0, kanvas.width, kanvas.height);
    pena.drawImage(foto, 0, 0, kanvas.width, kanvas.height);
    const pratinjau = kanvas.toDataURL("image/jpeg", 0.82);
    return { pratinjau, data: pratinjau.split(",")[1] };
  } finally {
    URL.revokeObjectURL(alamat);
  }
}

// .docx dan .pptx adalah ZIP berisi XML. Yang diambil hanya tulisannya.
export async function bacaOffice(isi) {
  const byte = new DataView(isi);
  let akhir = isi.byteLength - 22;
  while (akhir >= 0 && byte.getUint32(akhir, true) !== 0x06054b50) akhir--;
  if (akhir < 0) throw new Error("tidak bisa dibaca");
  const bagian = [];
  let letak = byte.getUint32(akhir + 16, true);
  for (let i = byte.getUint16(akhir + 10, true); i > 0; i--) {
    const panjangNama = byte.getUint16(letak + 28, true);
    const nama = new TextDecoder().decode(new Uint8Array(isi, letak + 46, panjangNama));
    const urutan = nama === "word/document.xml" ? 0 : Number(nama.match(/^ppt\/slides\/slide(\d+)\.xml$/)?.[1] ?? -1);
    if (urutan >= 0) bagian.push({ urutan, padat: byte.getUint16(letak + 10, true) === 8, ukuran: byte.getUint32(letak + 20, true), mulai: byte.getUint32(letak + 42, true) });
    letak += 46 + panjangNama + byte.getUint16(letak + 30, true) + byte.getUint16(letak + 32, true);
  }
  const tulisan = [];
  for (const b of bagian.sort((x, y) => x.urutan - y.urutan)) {
    const awal = b.mulai + 30 + byte.getUint16(b.mulai + 26, true) + byte.getUint16(b.mulai + 28, true);
    const potongan = new Blob([new Uint8Array(isi, awal, b.ukuran)]);
    const xml = await (b.padat ? new Response(potongan.stream().pipeThrough(new DecompressionStream("deflate-raw"))) : potongan).text();
    tulisan.push(bacaXml(xml));
  }
  return tulisan.join("\n\n").trim();
}

const HURUF = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };
const bacaXml = (xml) => xml.replace(/<\/(?:w|a):p>|<(?:w|a):br\b[^>]*>/g, "\n").replace(/<w:tab\b[^>]*>|<\/w:tc>/g, "\t").replace(/<[^>]*>/g, "")
  .replace(/&(?:#(\d+)|(\w+));/g, (asli, kode, nama) => (kode ? String.fromCodePoint(kode) : HURUF[nama] ?? asli)).replace(/\n{3,}/g, "\n\n");
