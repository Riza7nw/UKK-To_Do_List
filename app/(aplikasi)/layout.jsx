import Kepala from "../../komponen/Kepala";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

const DAHULUKAN = ["akun", "firebase", "umum", "app", "keuangan", "kekayaan", "aset", "harga", "statistik", "bantu", "uang", "dompet", "sensor", "asisten",
  "suara", "obrolan", "lampiran", "gerak-obrolan", "pengaturan-obrolan", "pengingat", "kunci-notifikasi", "dering", "kalender", "libur", "ulang", "minggu", "fokus"];

// Halaman setelah masuk. Kelas "memuat" dilepas public/js/umum.js setelah loginnya diperiksa.
export default function RangkaAplikasi({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <Kepala firebase={["app", "auth", "firestore"]} dahulukan={DAHULUKAN} />
      <body className="memuat">{children}</body>
    </html>
  );
}
