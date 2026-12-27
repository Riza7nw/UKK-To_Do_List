import DialogKeuangan from "../komponen/DialogKeuangan";
import DialogTugas from "../komponen/DialogTugas";
import Judul from "../komponen/Judul";
import Lama from "../komponen/Lama";
import ObrolanAsisten from "../komponen/ObrolanAsisten";
import PanelKeuangan from "../komponen/PanelKeuangan";
import PanelStatistik from "../komponen/PanelStatistik";
import PanelTugas from "../komponen/PanelTugas";

export default function Dashboard() {
  return (
    <>
      <Judul>Tugas</Judul>
      <Lama nama="KepalaHalaman" />
      <PanelTugas />
      <PanelKeuangan />
      <PanelStatistik />
      <DialogTugas />
      <DialogKeuangan />
      <ObrolanAsisten />
      <Lama nama="ModeFokus" />
      <Lama nama="Pemberitahuan" />
    </>
  );
}
