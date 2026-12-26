import Judul from "../komponen/Judul";
import Mesin from "../komponen/Mesin";
import DialogKeuangan from "../komponen/DialogKeuangan";
import DialogTugas from "../komponen/DialogTugas";
import GambarKosong from "../komponen/GambarKosong";
import KepalaHalaman from "../komponen/KepalaHalaman";
import ModeFokus from "../komponen/ModeFokus";
import ObrolanAsisten from "../komponen/ObrolanAsisten";
import PanelKeuangan from "../komponen/PanelKeuangan";
import PanelStatistik from "../komponen/PanelStatistik";
import PanelTugas from "../komponen/PanelTugas";
import Pemberitahuan from "../komponen/Pemberitahuan";

// Belum ada panel yang memakai React di browser, jadi berkas React tidak perlu dikirim.
// Hapus baris ini di halaman yang panelnya sudah menjadi komponen React.
export const config = { unstable_runtimeJS: false };

export default function Dashboard() {
  return (
    <>
      <Judul>Tugas</Judul>
      <KepalaHalaman />
      <PanelTugas />
      <PanelKeuangan />
      <PanelStatistik />
      <GambarKosong />
      <DialogTugas />
      <DialogKeuangan />
      <ObrolanAsisten />
      <ModeFokus />
      <Pemberitahuan />
      <Mesin modul={["panel", "app", "keuangan", "pengaturan-obrolan", "statistik"]} />
    </>
  );
}
