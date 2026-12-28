// =========================================================
// sw.js — service worker: membuat TugasKu tetap terbuka tanpa internet
// - File TugasKu       → ambil dari internet dulu (selalu versi terbaru), cadangan dari simpanan
// - Firebase & font    → ambil dari simpanan dulu (isinya tidak berubah)
// - Data tugas & login → TIDAK disentuh, diurus js/basisdata.js dan Firebase
// =========================================================
const SIMPANAN = "tugasku-1";
const HALAMAN = ["index.html", "register.html", "dashboard.html"];
const FILE_APLIKASI = [
  ...HALAMAN, "keuangan.html", "statistik.html", "css/style.css",
  "js/tema.js", "js/latar.js", "js/pasang.js", "js/akun.js", "js/basisdata.js", "js/kolom.js", "js/siaran.js", "js/auth.js", "js/sambutan.js",
  "js/panel.js", "js/app.js", "js/penghubung.js", "js/bantu.js", "js/libur.js", "js/ulang.js", "js/ringkasan.js", "js/pengingat.js", "js/kunci-notifikasi.js",
  "js/umum.js", "js/uang.js", "js/sensor.js", "js/dompet.js", "js/utang.js", "js/kategori.js", "js/tujuan.js", "js/keuangan.js", "js/kekayaan.js", "js/aset.js", "js/harga.js", "js/asisten.js", "js/obrolan.js", "js/percakapan.js", "js/lampiran.js", "js/simpan-lampiran.js", "js/suara.js", "js/pengaturan-obrolan.js", "js/minggu.js", "js/fokus.js", "js/dering.js", "js/data-statistik.js",
  "pustaka/0197519f37/firebase-app.js", "pustaka/0197519f37/firebase-auth.js",
  "manifest.webmanifest", "ikon/ikon.svg", "ikon/ikon-180.png", "ikon/ikon-192.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(SIMPANAN)
      .then(async (s) => s.addAll([...FILE_APLIKASI, ...await fileNext()]))
      .then(() => self.skipWaiting())
  );
});

// File buatan Next.js namanya berubah setiap kali tayang, jadi dibaca dari halamannya
async function fileNext() {
  const isi = await Promise.all(HALAMAN.map(async (h) => (await fetch(h)).text()));
  return [...new Set(isi.join().match(/\/_next\/static\/[\w./~%()-]+\.(?:js|css)/g) || [])];
}

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nama) => Promise.all(nama.filter((n) => n !== SIMPANAN).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);

  if (url.origin === self.location.origin && !url.pathname.startsWith("/pustaka/")) {
    e.respondWith(internetDulu(e.request));
  } else if (url.origin === self.location.origin || url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(simpananDulu(e.request));
  }
});

async function internetDulu(request) {
  const simpanan = await caches.open(SIMPANAN);
  try {
    const jawaban = await fetch(request);
    if (jawaban.ok && !jawaban.redirected) await simpanan.put(request, jawaban.clone());
    return jawaban;
  } catch (err) {
    const lama = await simpanan.match(request, { ignoreSearch: true });
    if (lama) return lama;
    if (request.mode === "navigate") return simpanan.match("index.html");
    throw err;
  }
}

async function simpananDulu(request) {
  const simpanan = await caches.open(SIMPANAN);
  const lama = await simpanan.match(request);
  if (lama) return lama;

  const jawaban = await fetch(request);
  if (jawaban.ok || jawaban.type === "opaque") await simpanan.put(request, jawaban.clone());
  return jawaban;
}

// ---------------- Pengingat deadline (dikirim oleh api/pengingat.js) ----------------
self.addEventListener("push", (e) => {
  let pesan = { judul: "TugasKu", isi: "Ada deadline yang perlu dicek." };
  try {
    pesan = e.data.json();
  } catch (err) {
    // isi tidak terbaca → tetap tampilkan pesan umum (iPhone mewajibkan ada notifikasi)
  }

  const kerja = [self.registration.showNotification(pesan.judul, {
    body: pesan.isi,
    icon: "/ikon/ikon-192.png",
    tag: pesan.tag || "pengingat",   // pengingat baru menggantikan yang lama
    renotify: true,                  // yang menggantikan tetap berbunyi dan bergetar
    vibrate: [400, 200, 400, 200, 400],   // Android. Di iPhone bunyi dan getarnya mengikuti pengaturan HP
    data: { halaman: pesan.halaman }
  }), deringkan(pesan)];
  if ("setAppBadge" in self.navigator && pesan.lencana > 0) {
    kerja.push(self.navigator.setAppBadge(pesan.lencana).catch(() => {}));
  }
  e.waitUntil(Promise.all(kerja));
});

// Nada dering TugasKu hanya bisa diputar oleh halaman yang terbuka. Cukup satu, supaya tidak bersahutan.
async function deringkan(pesan) {
  const jendela = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const tujuan = jendela.find((j) => j.visibilityState === "visible") || jendela[0];
  if (tujuan) tujuan.postMessage({ jenis: "notifikasi", judul: pesan.judul, tag: pesan.tag });
}

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((jendela) => {
      const halaman = e.notification.data && e.notification.data.halaman;
      if (jendela.length === 0) return self.clients.openWindow(halaman || "/dashboard.html");
      if (halaman) jendela[0].navigate(halaman).catch(() => {});
      return jendela[0].focus();
    })
  );
});
