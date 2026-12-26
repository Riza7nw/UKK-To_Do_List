import Judul from "../komponen/Judul";
import Lama from "../komponen/Lama";

// Halaman ini belum memakai React di browser, jadi berkasnya tidak perlu dikirim
export const config = { unstable_runtimeJS: false };

export default function HalamanDaftar() {
  return (
    <>
      <Judul>Daftar</Judul>
      <Lama nama="Daftar" />
    </>
  );
}
