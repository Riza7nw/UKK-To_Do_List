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
- **Bisa dipasang di HP** — sebagai aplikasi (PWA), tetap terbuka tanpa internet untuk melihat data terakhir.
- **Notifikasi per jam** — 10 menit sebelum dan tepat pada jam tugas. Dipicu tiap menit oleh cron-job.org lewat `pages/api/pengingat-jam.js`.
- **Batas belanja** harian, mingguan, bulanan, atau tahunan — peringatan dan notifikasi saat uang keluar mencapai persen pilihan pengguna dan saat melewati batas.
- **Sensor nominal** — tombol mata menutupi semua angka uang di layar, dan pilihannya diingat di perangkat.
- **Statistik** harian, mingguan, bulanan, atau tahunan — tugas selesai, terlambat, uang masuk dan keluar, serta kekayaan selama 7 hari, 6 minggu, 6 bulan, atau 5 tahun terakhir.
- **Uang keluar per kategori** — dikelompokkan otomatis dari catatannya, di menu Statistik.
- **Aman dipakai** — isi kantong setelah disisihkan untuk modal tugas yang belum selesai.
- **Tujuan tabungan** — cincin kemajuan, sisa, dan perkiraan bulan tercapainya dari semua kantong dan aset, beserta riwayat yang sudah tercapai.
- **Kategori uang** — ditebak dari catatannya, bisa dipilih atau dibuat sendiri, dan dirangkum di Statistik.
- **Utang piutang** — siapa yang pinjam uangmu dan kamu pinjam ke siapa, bisa dicicil, dengan jatuh tempo yang diingatkan tiap pagi. Isi kantong ikut berubah, tetapi tidak dihitung sebagai belanja atau pemasukan.
- **Jadwal ulang** — semua tugas terlambat dipindah sekali ketuk, dan bisa dibatalkan.
- **Runtutan** — tugas berulang yang selesai tepat waktu berturut-turut diberi tanda 🔥.
- **Mode fokus** — hitung mundur untuk satu tugas dengan lama yang bebas diatur, nada dering dan getaran, serta notifikasi saat waktunya habis walau layar dikunci.
- **Asisten AI** — tulis atau ucapkan satu kalimat, form tugas atau catatan uangnya terisi otomatis untuk diperiksa sebelum disimpan.
- **Obrolan asisten** — tombol bintang di semua menu: cukup cerita, lalu tugas dan uangnya langsung tercatat dan bisa dibatalkan. Bisa juga menandai tugas selesai dan menanyakan tugas atau saldo. Jika pengguna mengizinkan, ringkasan tugas dan uangnya ikut dikirim ke AI supaya asisten bisa memberi saran; tanpa izin, datanya tidak dikirim. Jawabannya muncul bertahap, bisa dibatalkan, dan bisa dibacakan. Setiap pesan bisa disalin. Foto dan dokumen yang dikirim bisa dibuka besar, dan salinannya hanya tersimpan di perangkat pengirimnya. Percakapan tersimpan di akun (100 pesan terakhir tiap percakapan) dan bisa dibuka lagi, dicari, disematkan, atau dihapus. Asisten dibatasi 50 pesan sehari per akun.
- **Jam pada jadwal** — tugas bisa diberi jam; urutan, kalender, tanda terlambat, dan pengingat ikut menyesuaikan.
- **Keuangan** — kantong uang, catatan masuk / keluar / pindah, dan modal per tugas yang otomatis tercatat saat tugas selesai.
- **Aset dan level** — kripto, emas, dan mata uang asing dengan harga otomatis, total kekayaan gabungan, untung rugi, level, dan rekor.
- **Tugas berulang** — tiap hari, Senin–Jumat, minggu, atau bulan; tugas berikutnya dibuat otomatis setelah selesai.
- **Pengingat deadline** — notifikasi setiap pagi (sekitar 06.00 WIB), walau aplikasinya ditutup.
- **Konfirmasi hapus** — jendela Batal / Konfirmasi sebelum tugas dihapus.
- **Latar mengikuti waktu** — pagi, siang, sore, dan malam sesuai jam perangkat, atau dikunci terang / gelap.
- **Realtime** — perubahan data langsung tampil tanpa refresh, juga di perangkat lain yang sedang terbuka.
- **Responsif** — nyaman dipakai di HP maupun laptop.

## Memasang di HP

**iPhone:** buka situsnya di Safari → **Bagikan** → **Tambah ke Layar Utama** → **Tambah**.
**Android:** buka di Chrome, lalu ketuk **Pasang**.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Struktur halaman | HTML |
| Kerangka | Next.js (React) |
| Tampilan | CSS |
| Logika | JavaScript (ES Module) |
| Login | Firebase Authentication (Email/Password dan Google) |
| Database | Supabase (PostgreSQL) |
| Hosting | Vercel |

## Struktur Folder

```
├── pages/           → halaman (Next.js): index = login, register = daftar, dashboard = halaman utama
├── komponen/         → isi halaman sebagai komponen React
├── komponen/Lama.jsx → bagian yang belum memakai React di browser, dikirim sebagai HTML jadi
├── komponen/PanelTugas.jsx, KartuTugas.jsx, KalenderTugas.jsx, DialogTugas.jsx → panel dan formulir Tugas (React), datanya dari public/js/app.js
├── komponen/PanelStatistik.jsx → panel Statistik (React), datanya dari public/js/data-statistik.js
├── komponen/PanelKeuangan.jsx, DialogKeuangan.jsx → panel dan formulir Keuangan (React), datanya dari public/js/keuangan.js
├── komponen/ObrolanAsisten.jsx, IsiObrolan.jsx, DialogLampiran.jsx, gerakObrolan.js → chat asisten, lampirannya, dan geraknya (React), datanya dari public/js/obrolan.js
├── pages/api/        → server: asisten AI dan pengirim pengingat
├── server/           → fungsi yang dipakai server
├── public/           → file yang dikirim apa adanya: css/, js/, gambar/, ikon/, sw.js
├── public/css/style.css → semua tampilan
├── pustaka/          → fungsi Firebase (dari npm) yang dipakai situs, disusun otomatis menjadi public/pustaka/ oleh npm run dev dan npm run build
├── public/js/akun.js → pengaturan Firebase dan akun yang login
├── public/js/sambutan.js → pop-up sambutan untuk pengguna baru
├── public/js/basisdata.js → koneksi ke database: membaca, menyimpan, dan salinan untuk dilihat tanpa internet
├── public/js/kolom.js → alamat database dan nama kolomnya
├── public/js/siaran.js → mendengarkan perubahan dari perangkat lain (Supabase Realtime)
├── server/basisdata.js → koneksi database dari sisi server
├── server/pindahan.js → menyalin data lama dari Firestore ke Supabase
├── public/js/auth.js → logika login & daftar
├── public/js/app.js → data dan aturan Tugas, tanpa tampilan
├── public/js/penghubung.js → penghubung data Tugas dan Keuangan dengan komponen React
├── public/keuangan.html, statistik.html → alamat lama, dialihkan ke dashboard.html
├── public/js/aset.js → hitungan aset, kekayaan, dan level
├── public/js/kekayaan.js → hitungan aset dan level di Keuangan
├── public/js/harga.js → harga aset dari CoinGecko
├── public/js/panel.js → pindah panel Tugas, Keuangan, Statistik
├── public/js/keuangan.js → data dan aturan Keuangan, tanpa tampilan
├── public/js/uang.js → hitungan uang (rupiah, saldo, kekurangan modal)
├── public/js/sensor.js → menutupi nominal uang di layar
├── public/js/dompet.js → menyimpan transaksi dan saldo bersamaan
├── public/js/umum.js → login, logout, konfirmasi, dan toast untuk semua halaman
├── public/js/asisten.js → kotak asisten AI
├── public/js/obrolan.js → data dan aturan obrolan dengan asisten AI, tanpa tampilan
├── komponen/RiwayatObrolan.jsx, public/js/percakapan.js → daftar percakapan di chat asisten: tampilan, serta judul dan urutannya
├── public/js/simpan-lampiran.js → salinan foto dan dokumen chat di perangkat ini
├── pages/api/asisten.js    → server asisten AI (kuncinya hanya ada di server)
├── public/js/ulang.js → hitungan tugas berulang
├── public/js/pengingat.js → tombol lonceng (notifikasi deadline)
├── public/js/kunci-notifikasi.js → kunci publik notifikasi
├── pages/api/pengingat.js  → pengirim pengingat harian (dijadwalkan di vercel.json)
├── uji/              → pengujian otomatis (npm test)
├── public/js/bantu.js → fungsi kecil yang dipakai bersama
├── public/js/pasang.js → ajakan memasang aplikasi
├── public/js/latar.js → pemandangan bergerak di latar
├── public/js/tema.js → suasana pagi, siang, sore, malam, dan hiasan musiman (Natal, Tahun Baru, hujan, Galungan, Imlek, Ramadan, Nyepi, Idulfitri, Paskah, Kartini, Iduladha, Waisak, Pancasila, Kemerdekaan, Hari Guru, dan lainnya)
├── sw.js             → service worker (mode offline)
├── manifest.webmanifest → nama, warna, dan ikon aplikasi
├── ikon/             → ikon aplikasi
├── supabase/001_awal.sql → tabel, fungsi, dan aturan keamanan database
├── supabase/002_obrolan.sql → tabel riwayat percakapan asisten
├── supabase/003_utang.sql → tabel utang piutang
├── supabase/004_kategori_tujuan.sql → tabel kategori uang dan tujuan tabungan
├── supabase/005_siaran.sql → memberi tahu perangkat lain setiap ada perubahan
├── supabase/006_pengaman.sql → batas isi per akun dan jatah asisten
└── supabase/007_sumber_tujuan.sql → kantong dan aset yang dihitung untuk satu tujuan
```

## Struktur Database (Supabase)

| Tabel | Isi |
|---|---|
| `pengguna` | satu baris per akun: nama, email, batas belanja, aset, pengaturan pengingat |
| `tugas` | semua tugas, bernomor `0001`, `0002`, dan seterusnya untuk setiap akun |
| `kantong` | tempat uang dan saldonya |
| `transaksi` | uang masuk, keluar, dan pindah |
| `jatah_asisten` | pemakaian asisten AI per hari (hanya bisa dibuka server) |

Keamanan dijaga oleh aturan di `supabase/001_awal.sql`: setiap pengguna hanya bisa membaca dan mengubah datanya sendiri, dan isinya diperiksa di database. Login tetap memakai Firebase, dan Supabase memeriksa tanda login itu di setiap permintaan.

## Menjalankan di Komputer Sendiri

1. **Clone repository**
   ```bash
   git clone https://github.com/Riza7nw/UKK-To_Do_List.git
   ```
2. **Siapkan Firebase** di [console.firebase.google.com](https://console.firebase.google.com):
   - Buat project baru.
   - **Authentication** → aktifkan **Email/Password** dan **Google**, lalu tambahkan alamat situsmu di Settings → Authorized domains.
   - **Project settings** → **Your apps** → tambahkan Web app, lalu salin `firebaseConfig` ke `public/js/akun.js`.
3. **Siapkan Supabase** di [supabase.com](https://supabase.com):
   - Buat project baru, lalu jalankan isi semua file di folder `supabase/` sesuai urutan nomornya di **SQL Editor** (ganti `todolist-5d913` dengan Project ID Firebase-mu).
   - **Authentication** → **Third-Party Auth** → tambahkan Firebase dengan Project ID yang sama.
   - Salin alamat dan *publishable key* ke `public/js/kolom.js`. *Secret key* hanya untuk server: simpan di Vercel sebagai `SUPABASE_SECRET_KEY`.
4. **Jalankan** dengan `npm install`, lalu `npm run dev`, dan buka http://localhost:3000.
   > Website memakai `<script type="module">`, jadi harus dibuka lewat server lokal, bukan dengan dobel-klik file HTML.

## Deploy

Website ini di-hosting di Vercel dengan Next.js. Untuk deploy ulang setelah ada perubahan:

```bash
npm run tayang
```

File yang tidak perlu ikut ke website publik (catatan belajar, planning, rules) didaftarkan di `.vercelignore`.
