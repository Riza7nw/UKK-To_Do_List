import Judul from "../komponen/Judul";
import Lama from "../komponen/Lama";
import PanelStatistik from "../komponen/PanelStatistik";

export default function Dashboard() {
  return (
    <>
      <Judul>Tugas</Judul>
      <Lama nama="KepalaHalaman" />
      <Lama nama="PanelTugas" />
      <Lama nama="PanelKeuangan" />
      <PanelStatistik />
      <Lama nama="GambarKosong" />
      <Lama nama="DialogTugas" />
      <Lama nama="DialogKeuangan" />
      <Lama nama="ObrolanAsisten" />
      <Lama nama="ModeFokus" />
      <Lama nama="Pemberitahuan" />
    </>
  );
}
