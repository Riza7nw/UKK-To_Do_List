// =========================================================
// sambutan.js — pop-up sambutan untuk pengguna baru di halaman Login & Register
// Muncul satu kali di tiap perangkat, dan tidak butuh izin karena tampil di dalam halaman
// =========================================================
const KUNCI = "sambutan-dilihat";

export function sambutPenggunaBaru() {
  try {
    if (localStorage.getItem(KUNCI) === "ya") return;
    localStorage.setItem(KUNCI, "ya");
  } catch (err) {
    return;   // tidak bisa diingat → jangan ditampilkan, daripada muncul terus
  }

  const dialog = document.createElement("dialog");
  dialog.className = "lembar sambutan";
  dialog.setAttribute("aria-labelledby", "judulSambutan");
  dialog.innerHTML = `
    <img src="/ikon/ikon-180.png" alt="" width="64" height="64">
    <h2 id="judulSambutan">Selamat datang di TugasKu</h2>
    <ul>
      <li><span aria-hidden="true">✅</span> Catat tugas dan diingatkan sebelum deadline</li>
      <li><span aria-hidden="true">💰</span> Pantau uang masuk dan keluar</li>
      <li><span aria-hidden="true">✨</span> Cukup tulis satu kalimat, asisten AI yang mencatat</li>
    </ul>
    <button type="button" class="btn btn-primary btn-block" data-aksi="daftar">Daftar gratis</button>
    <button type="button" class="btn btn-ghost btn-block" data-aksi="tutup">Sudah punya akun</button>`;

  dialog.addEventListener("click", (e) => {
    const aksi = e.target.closest("[data-aksi]")?.dataset.aksi;
    if (aksi === undefined && e.target !== dialog) return;   // klik area gelap = tutup
    dialog.close();
    const diDaftar = document.getElementById("formRegister") !== null;
    if (aksi === "daftar" && !diDaftar) window.location.href = "register.html";
    if (aksi === "tutup" && diDaftar) window.location.href = "index.html";
  });
  dialog.addEventListener("close", () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
}
