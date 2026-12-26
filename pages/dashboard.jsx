import DialogKeuangan from "../komponen/DialogKeuangan";
import Judul from "../komponen/Judul";
import Lama from "../komponen/Lama";
import PanelKeuangan from "../komponen/PanelKeuangan";
import PanelStatistik from "../komponen/PanelStatistik";

export default function Dashboard() {
  return (
    <>
      <Judul>Tugas</Judul>
      <Lama nama="KepalaHalaman" />
      <Lama nama="PanelTugas" />
      <PanelKeuangan />
      <PanelStatistik />
      <Lama nama="GambarKosong" />
      <Lama nama="DialogTugas" />
      <DialogKeuangan />
      <Lama nama="ObrolanAsisten" />
      <Lama nama="ModeFokus" />
      <Lama nama="Pemberitahuan" />
    </>
  );
}
