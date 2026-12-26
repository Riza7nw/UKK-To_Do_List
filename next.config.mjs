/** @type {import("next").NextConfig} */
export default {
  compress: false,           // jawaban asisten datang sedikit demi sedikit, jangan ditahan. Di Vercel pemadatan diurus Vercel.
  poweredByHeader: false,
  outputFileTracingIncludes: { "/api/asisten": ["./server/pembaruan.txt"] },
  // Alamat lama tetap dipakai oleh aplikasi yang sudah terpasang di HP dan oleh notifikasi
  rewrites: async () => [
    { source: "/index.html", destination: "/" },
    { source: "/register.html", destination: "/register" },
    { source: "/dashboard.html", destination: "/dashboard" }
  ]
};
