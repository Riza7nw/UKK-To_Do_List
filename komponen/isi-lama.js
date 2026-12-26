// Hanya dijalankan di server, oleh Lama.jsx
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Daftar from "./Daftar";
import DialogKeuangan from "./DialogKeuangan";
import DialogTugas from "./DialogTugas";
import GambarKosong from "./GambarKosong";
import KepalaHalaman from "./KepalaHalaman";
import Masuk from "./Masuk";
import ModeFokus from "./ModeFokus";
import ObrolanAsisten from "./ObrolanAsisten";
import PanelKeuangan from "./PanelKeuangan";
import PanelTugas from "./PanelTugas";
import Pemberitahuan from "./Pemberitahuan";

const BAGIAN = { Daftar, DialogKeuangan, DialogTugas, GambarKosong, KepalaHalaman, Masuk, ModeFokus, ObrolanAsisten, PanelKeuangan, PanelTugas, Pemberitahuan };

export const jadikanHtml = (nama) => renderToStaticMarkup(createElement(BAGIAN[nama]));
