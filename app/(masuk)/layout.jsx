import Kepala from "../../komponen/Kepala";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Halaman Login dan Daftar
export default function RangkaMasuk({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <Kepala firebase={["app", "auth"]} dahulukan={["akun", "bantu", "sambutan", "auth"]} />
      <body className="auth-page">{children}</body>
    </html>
  );
}
