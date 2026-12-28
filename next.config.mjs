import { readFileSync } from "node:fs";

// Alamat lama (dashboard.html dan lainnya) tetap dipakai oleh aplikasi yang sudah terpasang di HP dan oleh notifikasi.
// Di Vercel pengalihannya diurus vercel.json. Kalau Next.js yang mengurus, browser harus mengunduh daftar
// halaman dulu dan alamatnya bisa tertimpa saat pengguna berpindah panel. Di laptop hal itu tidak masalah.
// Aturan keamanan (headers) juga dari vercel.json. Di "next dev" tidak dipakai, karena alat pengembangnya memakai eval.
const { rewrites, headers } = JSON.parse(readFileSync("vercel.json", "utf8"));

/** @type {import("next").NextConfig} */
export default {
  compress: false,           // jawaban asisten datang sedikit demi sedikit, jangan ditahan. Di Vercel pemadatan diurus Vercel.
  poweredByHeader: false,
  outputFileTracingIncludes: { "/api/asisten": ["./server/pembaruan.txt"] },
  ...(process.env.VERCEL ? {} : { rewrites: async () => rewrites, ...(process.env.NODE_ENV === "production" && { headers: async () => headers }) })
};
