// =========================================================
// gerak-obrolan.js — gerakan halus di obrolan asisten: pesan terkirim, menunggu, balasan, kartu, dan riwayat
// Yang digerakkan hanya posisi, bentuk potongan, dan kejelasan. Isinya langsung lengkap sejak awal.
// =========================================================
const HALUS = "cubic-bezier(.22, 1, .36, 1)";   // cepat di awal, mendarat pelan
const POTONGAN = 40;                            // balasan dimunculkan paling banyak dalam sekian potong kata
const tenang = matchMedia("(prefers-reduced-motion: reduce)");

function gerakkan(elemen, bingkai, pilihan) {
  if (tenang.matches || !elemen.animate) return;
  elemen.animate(bingkai, { easing: HALUS, fill: "backwards", ...pilihan });
}

// Jalankan ubah(), lalu isi yang lama meluncur dari tempat lamanya, bukan melompat
export function geserHalus(isi, ubah) {
  const letak = (el) => el.offsetTop - isi.scrollTop;
  const lama = new Map([...isi.children].map((el) => [el, letak(el)]));
  ubah();
  const tinggi = isi.clientHeight;
  lama.forEach((dulu, el) => {
    const jarak = dulu - letak(el);
    const terlihat = letak(el) < tinggi && letak(el) + el.offsetHeight + Math.max(jarak, 0) > 0;
    if (!el.isConnected || jarak === 0 || !terlihat) return;
    // "add" = dijumlahkan dengan gerakan yang masih berjalan, jadi pesan beruntun tetap menyambung
    gerakkan(el, { transform: [`translateY(${jarak}px)`, "translateY(0)"] }, { duration: 480, composite: "add" });
  });
}

// Pesanku naik dari kotak tulis
export function gerakTerkirim(gelembung, tombol) {
  gerakkan(gelembung, { transform: ["translateY(64px) scale(.86)", "none"], opacity: [0, 1] }, { duration: 480 });
  gerakkan(tombol, { transform: ["scale(.8)", "none"] }, { duration: 420 });
}

export function gerakMenunggu(gelembung) {
  gerakkan(gelembung, { transform: ["translateY(14px) scale(.7)", "none"], opacity: [0, 1] }, { duration: 380, delay: 180 });
}

// Balasan tumbuh dari gelembung titik-titik, lalu kata-katanya muncul berurutan
export function gerakBalasan(gelembung) {
  if (tenang.matches) return;
  gerakkan(gelembung, { clipPath: ["inset(0 calc(100% - 62px) calc(100% - 44px) 0 round 20px)", "inset(0 0 0 0 round 20px)"] }, { duration: 560 });

  // Hanya tulisannya yang dipotong. Tautan dan tombol salin tetap elemen yang sama supaya masih bisa diketuk.
  const isiPotong = Math.ceil(gelembung.textContent.split(/\s+/).length / POTONGAN);
  const potongan = [...gelembung.childNodes].flatMap((bagian) => {
    if (bagian.nodeType !== Node.TEXT_NODE) return bagian;
    const kata = bagian.data.match(/\s*\S+\s*/g) || [bagian.data];
    return Array.from({ length: Math.ceil(kata.length / isiPotong) }, (_, i) => {
      const potong = document.createElement("span");
      potong.textContent = kata.slice(i * isiPotong, (i + 1) * isiPotong).join("");
      return potong;
    });
  });
  gelembung.replaceChildren(...potongan);
  potongan.forEach((potong, i) => gerakkan(potong, { opacity: [0, 1] }, { duration: 360, delay: 90 + i * 28, easing: "ease-out" }));
}

// Balasan yang datang sedikit demi sedikit: tiap potongan muncul perlahan
export function gerakPotongan(potongan) {
  gerakkan(potongan, { opacity: [0, 1] }, { duration: 320, easing: "ease-out" });
}

// Kartu hasil: kartunya masuk, lalu barisnya menyusul satu per satu
export function gerakKartu(kartu, baru) {
  if (baru) gerakkan(kartu, { transform: ["translateY(18px) scale(.94)", "none"], opacity: [0, 1] }, { duration: 480 });
  kartu.querySelectorAll("strong, p, li, button").forEach((baris, i) => {
    gerakkan(baris, { transform: ["translateY(8px)", "none"], opacity: [0, getComputedStyle(baris).opacity] },
      { duration: 380, delay: (baru ? 90 : 0) + Math.min(i, 10) * 45 });
  });
}

// Pesan yang gagal terkirim kembali turun ke kotak tulis
export function gerakBatal(gelembung, setelahnya) {
  if (tenang.matches || !gelembung.animate) {
    setelahnya();
    return;
  }
  gelembung.animate({ transform: ["none", "translateY(40px) scale(.9)"], opacity: [1, 0] }, { duration: 200, easing: "ease-in", fill: "forwards" });
  setTimeout(setelahnya, 200);
}

// Riwayat: yang terlihat saat dibuka masuk berurutan, sisanya bergerak saat pertama kali digulir ke layar
let pengamat = null;
export function gerakRiwayat(isi) {
  pengamat?.disconnect();
  if (tenang.matches || !("IntersectionObserver" in window)) return;
  const atas = isi.scrollTop;
  const terlihat = [];
  const sisanya = [];
  [...isi.children].forEach((el) => (el.offsetTop + el.offsetHeight > atas ? terlihat : sisanya).push(el));
  terlihat.forEach((el, i) => masuk(el, 16, 60 + Math.min(i, 12) * 40));

  pengamat = new IntersectionObserver((daftar) => daftar.forEach((d) => {
    if (!d.isIntersecting) return;
    pengamat.unobserve(d.target);
    masuk(d.target, -14, 0);   // datang dari atas, karena digulir ke atas
  }), { root: isi });
  sisanya.forEach((el) => pengamat.observe(el));
}

function masuk(el, jarak, tunda) {
  gerakkan(el, { transform: [`translateY(${jarak}px) scale(.97)`, "none"], opacity: [0, 1] }, { duration: 460, delay: tunda });
}
