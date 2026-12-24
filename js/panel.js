// =========================================================
// panel.js — berpindah antara Tugas, Keuangan, dan Statistik tanpa memuat ulang halaman
// Ketiganya ada di dashboard.html, masing-masing <main id="panel-...">, dan hanya satu yang terlihat.
// Alamatnya dashboard.html#keuangan, jadi tombol kembali dan tautan langsung tetap berfungsi.
// =========================================================
const JUDUL = { tugas: "Tugas", keuangan: "Keuangan", statistik: "Statistik" };
const menu = document.querySelector(".menu");
const posisiGulir = {};   // tiap panel kembali ke tempat terakhir dibaca
let terbuka = null;

function bukaPanel(nama) {
  if (!Object.hasOwn(JUDUL, nama)) nama = "tugas";
  if (nama === terbuka) return;

  if (terbuka !== null) {
    posisiGulir[terbuka] = window.scrollY;
    document.body.classList.add("pernah-pindah");   // animasi pembuka hanya saat aplikasi dibuka
    document.querySelectorAll(".lembar[open]").forEach((lembar) => lembar.close());
  }
  terbuka = nama;
  Object.keys(JUDUL).forEach((n) => { document.getElementById("panel-" + n).hidden = n !== nama; });
  document.body.classList.toggle("halaman-uang", nama !== "tugas");
  document.body.dataset.panel = nama;   // menentukan tombol + menambah tugas atau mencatat uang (style.css)
  document.title = JUDUL[nama] + " — TugasKu";

  menu.style.setProperty("--pilihan", Object.keys(JUDUL).indexOf(nama));   // kapsulnya meluncur ke sini
  menu.querySelectorAll("a").forEach((tautan) => {
    if (tautan.hash === "#" + nama) tautan.setAttribute("aria-current", "page");
    else tautan.removeAttribute("aria-current");
  });
  window.scrollTo({ top: posisiGulir[nama] || 0, behavior: "instant" });
}

menu.addEventListener("click", (e) => {
  const tautan = e.target.closest("a");
  if (tautan === null || e.ctrlKey || e.metaKey || e.shiftKey) return;   // dibuka di tab baru
  e.preventDefault();
  const nama = tautan.hash.slice(1);
  if (nama === terbuka) {
    window.scrollTo({ top: 0, behavior: "smooth" });   // ketuk menu yang sedang terbuka → ke atas
    return;
  }
  history.pushState(null, "", tautan.hash);
  bukaPanel(nama);
});

const dariAlamat = () => bukaPanel(location.hash.slice(1));
window.addEventListener("popstate", dariAlamat);
window.addEventListener("hashchange", dariAlamat);
history.scrollRestoration = "manual";   // posisinya sudah diurus di sini
dariAlamat();
