import Mesin from "../../../komponen/Mesin";
import DialogKeuangan from "../../../komponen/DialogKeuangan";
import DialogTugas from "../../../komponen/DialogTugas";
import GambarKosong from "../../../komponen/GambarKosong";
import KepalaHalaman from "../../../komponen/KepalaHalaman";
import ModeFokus from "../../../komponen/ModeFokus";
import ObrolanAsisten from "../../../komponen/ObrolanAsisten";
import PanelKeuangan from "../../../komponen/PanelKeuangan";
import PanelStatistik from "../../../komponen/PanelStatistik";
import PanelTugas from "../../../komponen/PanelTugas";
import Pemberitahuan from "../../../komponen/Pemberitahuan";

export const metadata = { title: "Tugas — TugasKu" };

export default function Dashboard() {
  return (
    <>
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
