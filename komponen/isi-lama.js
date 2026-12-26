// Hanya dijalankan di server, oleh Lama.jsx
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AsistenUang from "./AsistenUang";
import Daftar from "./Daftar";
import DialogTugas from "./DialogTugas";
import GambarKosong from "./GambarKosong";
import KepalaHalaman from "./KepalaHalaman";
import Masuk from "./Masuk";
import ModeFokus from "./ModeFokus";
import ObrolanAsisten from "./ObrolanAsisten";
import PanelTugas from "./PanelTugas";
import Pemberitahuan from "./Pemberitahuan";

const BAGIAN = { AsistenUang, Daftar, DialogTugas, GambarKosong, KepalaHalaman, Masuk, ModeFokus, ObrolanAsisten, PanelTugas, Pemberitahuan };

export const jadikanHtml = (nama) => renderToStaticMarkup(createElement(BAGIAN[nama]));
