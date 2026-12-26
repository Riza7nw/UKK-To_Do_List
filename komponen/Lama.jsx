// Bagian halaman yang logikanya masih di public/js, jadi isinya diubah langsung tanpa React.
// Dikirim sebagai HTML jadi. Di browser React membiarkannya apa adanya dan kodenya tidak ikut diunduh,
// sehingga tombolnya langsung hidup tanpa menunggu React.
// Bagian yang sudah menjadi React dikeluarkan dari sini dan dipasang langsung di halamannya.
export default function Lama({ nama }) {
  const html = typeof window === "undefined" ? require("./isi-lama").jadikanHtml(nama) : "";
  return <div className="lama" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}
