# TugasKu — Website To-Do List

Website pencatat tugas untuk pelajar, dibuat sebagai proyek **UKK (Uji Kompetensi Keahlian)**.
Tampilannya memakai konsep **Matahari Progres**: pemandangan sekolah yang bergerak, dengan matahari yang naik makin tinggi setiap kali tugas diselesaikan.

🔗 **Demo:** https://tugasku-ukk.vercel.app

---

## Fitur

- **Akun** — daftar dengan verifikasi email, masuk dengan email atau Google, dan keluar (Firebase Authentication).
- **Kelola tugas** — tambah, lihat, edit, dan hapus tugas.
- **Detail tugas** — judul, deskripsi, prioritas (rendah / sedang / tinggi), kategori, dan deadline.
- **Status tugas** — belum, sedang dikerjakan, dan selesai.
- **Subtugas** — pecah satu tugas menjadi langkah kecil yang bisa dicentang.
- **Papan Kanban** — tiga kolom status, tugas bisa diseret antar kolom.
- **Cari, filter, dan urutkan** — berdasarkan judul, status, kategori, deadline, waktu dibuat, atau prioritas.
- **Ringkasan** — jumlah tugas yang belum selesai dan terlambat di bawah sapaan, serta progres dalam persen yang ditunjukkan oleh tinggi matahari.
- **Penanda deadline** — daftar dikelompokkan menjadi *Terlambat*, *Hari ini*, *Berikutnya*, dan *Tanpa deadline*.
- **Paginasi** — 10 tugas per halaman.
- **Sampah** — tugas yang dihapus bisa dipulihkan; *Hapus Permanen* baru menghapus data dari database.
- **Kalender** — deadline per bulan, tugas bisa diseret ke tanggal lain.
- **Bisa dipasang di HP** — sebagai aplikasi (PWA), tetap terbuka tanpa internet.
- **Notifikasi per jam** — 10 menit sebelum dan tepat pada jam tugas. Dipicu tiap menit oleh cron-job.org lewat `api/pengingat-jam.js`.
- **Batas belanja** harian, mingguan, bulanan, atau tahunan — peringatan dan notifikasi saat uang keluar mencapai persen pilihan pengguna dan saat melewati batas.
- **Sensor nominal** — tombol mata menutupi semua angka uang di layar, dan pilihannya diingat di perangkat.
- **Statistik mingguan** — tugas selesai, terlambat, uang masuk dan keluar selama 6 minggu terakhir.
- **Mode fokus** — hitung mundur untuk satu tugas dengan lama yang bebas diatur, nada dering dan getaran, serta notifikasi saat waktunya habis walau layar dikunci.
- **Asisten AI** — tulis atau ucapkan satu kalimat, form tugas atau catatan uangnya terisi otomatis untuk diperiksa sebelum disimpan.
- **Obrolan asisten** — tombol bintang di semua menu: cukup cerita, lalu tugas dan uangnya langsung tercatat dan bisa dibatalkan. Bisa juga menandai tugas selesai dan menanyakan tugas atau saldo. Jika pengguna mengizinkan, ringkasan tugas dan uangnya ikut dikirim ke AI supaya asisten bisa memberi saran; tanpa izin, datanya tidak dikirim. Jawabannya muncul bertahap, bisa dibatalkan, dan bisa dibacakan. Riwayat chat 100 pesan terakhir tersimpan di akun dan bisa dihapus. Asisten dibatasi 50 pesan sehari per akun.
- **Jam pada jadwal** — tugas bisa diberi jam; urutan, kalender, tanda terlambat, dan pengingat ikut menyesuaikan.
- **Keuangan** — kantong uang, catatan masuk / keluar / pindah, dan modal per tugas yang otomatis tercatat saat tugas selesai.
- **Aset dan level** — kripto, emas, dan mata uang asing dengan harga otomatis, total kekayaan gabungan, untung rugi, level, dan rekor.
- **Tugas berulang** — tiap hari, Senin–Jumat, minggu, atau bulan; tugas berikutnya dibuat otomatis setelah selesai.
- **Pengingat deadline** — notifikasi setiap pagi (sekitar 06.00 WIB), walau aplikasinya ditutup.
- **Konfirmasi hapus** — jendela Batal / Konfirmasi sebelum tugas dihapus.
- **Latar mengikuti waktu** — pagi, siang, sore, dan malam sesuai jam perangkat, atau dikunci terang / gelap.
- **Realtime** — perubahan data langsung tampil tanpa refresh.
- **Responsif** — nyaman dipakai di HP maupun laptop.

## Memasang di HP

**iPhone:** buka situsnya di Safari → **Bagikan** → **Tambah ke Layar Utama** → **Tambah**.
**Android:** buka di Chrome, lalu ketuk **Pasang**.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Struktur halaman | HTML |
| Tampilan | CSS (tanpa framework) |
| Logika | JavaScript (ES Module) |
| Login | Firebase Authentication (Email/Password dan Google) |
| Database | Cloud Firestore |
| Hosting | Vercel |

## Struktur Folder

```
├── index.html        → halaman login
├── register.html     → halaman daftar
├── dashboard.html    → halaman utama (kelola tugas)
├── css/style.css     → semua tampilan
├── js/akun.js        → pengaturan Firebase dan akun yang login
├── js/sambutan.js    → pop-up sambutan untuk pengguna baru
├── js/firebase.js    → koneksi ke database
├── js/auth.js        → logika login & daftar
├── js/app.js         → logika dashboard
├── js/kalender.js    → tampilan kalender
├── keuangan.html, statistik.html → alamat lama, dialihkan ke dashboard.html
├── js/aset.js        → hitungan aset, kekayaan, dan level
├── js/kekayaan.js    → tampilan aset dan level di Keuangan
├── js/harga.js       → harga aset dari CoinGecko
├── js/panel.js       → pindah panel Tugas, Keuangan, Statistik
├── js/keuangan.js    → logika halaman keuangan
├── js/uang.js        → hitungan uang (rupiah, saldo, kekurangan modal)
├── js/sensor.js      → menutupi nominal uang di layar
├── js/dompet.js      → menyimpan transaksi dan saldo bersamaan
├── js/umum.js        → login, logout, konfirmasi, dan toast untuk semua halaman
├── js/asisten.js     → kotak asisten AI
├── js/obrolan.js     → obrolan dengan asisten AI
├── api/asisten.js    → server asisten AI (kuncinya hanya ada di server)
├── js/ulang.js       → hitungan tugas berulang
├── js/pengingat.js   → tombol lonceng (notifikasi deadline)
├── js/kunci-notifikasi.js → kunci publik notifikasi
├── api/pengingat.js  → pengirim pengingat harian (dijadwalkan di vercel.json)
├── uji/              → pengujian otomatis (npm test)
├── js/bantu.js       → fungsi kecil yang dipakai bersama
├── js/pasang.js      → ajakan memasang aplikasi
├── js/latar.js       → pemandangan bergerak di latar
├── js/tema.js        → suasana pagi, siang, sore, malam, dan hiasan musiman (Natal, Tahun Baru, hujan, Galungan, Imlek, Ramadan, Nyepi, Idulfitri, Paskah, Kartini, Iduladha, Waisak, Pancasila, Kemerdekaan, Hari Guru, dan lainnya)
├── sw.js             → service worker (mode offline)
├── manifest.webmanifest → nama, warna, dan ikon aplikasi
├── ikon/             → ikon aplikasi
└── firestore.rules   → aturan keamanan database
```

## Struktur Database (Firestore)

Setiap tugas disimpan **di dalam akun pemiliknya**, dengan ID berurutan `0001`, `0002`, dan seterusnya.

```
users/{uid}                 → nama, email, createdAt, nomorTerakhir
└── tasks/{0001, 0002, …}   → nomor, judul, deskripsi, prioritas, kategori,
                              deadline, selesai, dikerjakan, subtugas, dihapus, dihapusPada,
                              createdAt, updatedAt
```

Keamanan dijaga oleh `firestore.rules`: setiap pengguna hanya bisa membaca dan mengubah tugasnya sendiri, dan isi tugas divalidasi di server.

## Menjalankan di Komputer Sendiri

1. **Clone repository**
   ```bash
   git clone https://github.com/Riza7nw/UKK-To_Do_List.git
   ```
2. **Siapkan Firebase** di [console.firebase.google.com](https://console.firebase.google.com):
   - Buat project baru.
   - **Authentication** → aktifkan **Email/Password** dan **Google**, lalu tambahkan alamat situsmu di Settings → Authorized domains.
   - **Firestore Database** → buat database, lalu salin isi `firestore.rules` ke tab **Rules** dan klik **Publish**.
   - **Project settings** → **Your apps** → tambahkan Web app, lalu salin `firebaseConfig` ke `js/akun.js`.
3. **Jalankan** dengan extension **Live Server** di VS Code: klik kanan `index.html` → *Open with Live Server*.
   > Website memakai `<script type="module">`, jadi harus dibuka lewat server lokal, bukan dengan dobel-klik file HTML.

## Deploy

Website ini di-hosting di Vercel sebagai situs statis. Untuk deploy ulang setelah ada perubahan:

```bash
npx vercel deploy --prod
```

File yang tidak perlu ikut ke website publik (catatan belajar, planning, rules) didaftarkan di `.vercelignore`.
