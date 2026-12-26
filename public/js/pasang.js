// =========================================================
// pasang.js — memasang TugasKu sebagai aplikasi di HP / laptop
// iPhone  : tidak ada tombol pasang otomatis, jadi ditampilkan langkahnya
// Android & Chrome/Edge : tombol "Pasang" dari browser
// =========================================================
(function () {
  if ("serviceWorker" in navigator) {
    // Di halaman Login ditunda, supaya unduhan file offline tidak berebut jaringan dengan proses login
    const daftar = () => navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("Mode offline tidak aktif:", err));
    if (document.body.classList.contains("auth-page")) setTimeout(daftar, 8000);
    else daftar();
  }

  const sudahTerpasang = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (sudahTerpasang || sudahDitutup()) return;

  // iPad modern mengaku sebagai Mac, bedanya punya layar sentuh
  const perangkatApple = /iPhone|iPad|iPod/.test(navigator.userAgent)
                      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (perangkatApple) {
    tampilkanAjakan(`
      <details>
        <summary>Pasang TugasKu di iPhone</summary>
        <ol>
          <li>Buka halaman ini di <b>Safari</b>.</li>
          <li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas). Jika tidak terlihat, ketuk <b>•••</b> dulu.</li>
          <li>Pilih <b>Tambah ke Layar Utama</b>, lalu ketuk <b>Tambah</b>.</li>
        </ol>
      </details>`);
    return;
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();   // jangan pakai ajakan bawaan browser
    if (document.querySelector(".pasang")) return;

    const kotak = tampilkanAjakan(`<span>Pasang TugasKu sebagai aplikasi</span>
      <button type="button" class="btn-kecil btn-selesai">Pasang</button>`);
    kotak.querySelector(".btn-selesai").addEventListener("click", () => {
      kotak.remove();
      e.prompt();
    });
  });

  // isi = teks tetap dari file ini, bukan masukan pengguna
  function tampilkanAjakan(isi) {
    const kotak = document.createElement("aside");
    kotak.className = "pasang";
    kotak.innerHTML = `<img src="/ikon/ikon-180.png" alt="" width="40" height="40">${isi}
      <button type="button" class="pasang-tutup" aria-label="Tutup ajakan memasang">✕</button>`;

    kotak.querySelector(".pasang-tutup").addEventListener("click", () => {
      kotak.remove();
      try { localStorage.setItem("pasang-ditutup", "ya"); } catch (err) { /* tidak bisa disimpan */ }
    });

    // tempatPasang disediakan PanelTugas.jsx, karena React tidak boleh menemukan elemen asing di bagiannya
    (document.getElementById("tempatPasang") || document.querySelector(".auth-card")).appendChild(kotak);
    return kotak;
  }

  function sudahDitutup() {
    try { return localStorage.getItem("pasang-ditutup") === "ya"; } catch (err) { return false; }
  }
})();
