// Hanya dijalankan di server, oleh Lama.jsx
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AsistenTugas from "./AsistenTugas";
import AsistenUang from "./AsistenUang";
import Daftar from "./Daftar";
import KepalaHalaman from "./KepalaHalaman";
import Masuk from "./Masuk";
import ModeFokus from "./ModeFokus";
import ObrolanAsisten from "./ObrolanAsisten";
import Pemberitahuan from "./Pemberitahuan";

const BAGIAN = { AsistenTugas, AsistenUang, Daftar, KepalaHalaman, Masuk, ModeFokus, ObrolanAsisten, Pemberitahuan };

export const jadikanHtml = (nama) => renderToStaticMarkup(createElement(BAGIAN[nama]));
