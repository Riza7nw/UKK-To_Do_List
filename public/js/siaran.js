// =========================================================
// siaran.js — mendengarkan Supabase Realtime, supaya perubahan dari perangkat lain langsung tampil
// Yang diterima hanya nomor versi datanya, dikirim oleh trigger di supabase/005_siaran.sql. Isinya diambil basisdata.js.
// Terputus = disambung lagi, makin lama makin jarang. Selama itu basisdata.js tetap memeriksa berkala.
// =========================================================
import { ALAMAT, KUNCI } from "./kolom.js";

const DENYUT = 25000;        // ms, tanda masih tersambung
const JEDA_AWAL = 2000;
const JEDA_TERLAMA = 60000;
const SOKET = ALAMAT.replace("https:", "wss:").replace("rest/v1/", "realtime/v1/websocket") + "?vsn=1.0.0&apikey=" + KUNCI;

// saatVersi(nomor) setiap ada perubahan, saatTersambung() setiap baru tersambung (mungkin ada yang terlewat)
export function dengarkanSiaran(kanal, saatVersi, saatTersambung) {
  let soket = null, denyut, ulang, dijawab = true, siap = false, berhenti = false, jeda = JEDA_AWAL, nomor = 0;

  const kirim = (topic, event, payload = {}) => soket.send(JSON.stringify({ topic, event, payload, ref: String(++nomor), join_ref: "1" }));

  function sambung() {
    clearTimeout(ulang);
    if (berhenti || soket !== null) return;
    const ini = soket = new WebSocket(SOKET);
    ini.onopen = () => {
      kirim("realtime:" + kanal, "phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, postgres_changes: [], private: false } });
      dijawab = true;
      denyut = setInterval(() => {
        if (!dijawab) return putus(ini);   // sambungannya mati diam-diam, misalnya setelah berganti jaringan
        dijawab = false;
        kirim("phoenix", "heartbeat");
      }, DENYUT);
    };
    ini.onmessage = ({ data }) => {
      const { topic, event, payload } = JSON.parse(data);
      if (topic === "phoenix") dijawab = true;
      else if (event === "phx_reply" && payload.status === "ok" && !siap) {
        siap = true;
        jeda = JEDA_AWAL;
        saatTersambung();
      } else if (event === "phx_error" || event === "phx_close" || (event === "phx_reply" && payload.status === "error")) putus(ini);
      else if (event === "broadcast" && payload.event === "versi") saatVersi(Number(payload.payload?.versi) || 0);
    };
    ini.onclose = () => putus(ini);
  }

  function putus(ini) {
    if (ini !== soket) return;
    clearInterval(denyut);
    soket = null;
    siap = false;
    ini.close();
    if (berhenti) return;
    ulang = setTimeout(sambung, jeda);
    jeda = Math.min(jeda * 2, JEDA_TERLAMA);
  }

  sambung();
  return {
    siap: () => siap,
    sambung,   // langsung, tanpa menunggu jeda: aplikasinya dibuka lagi atau internetnya kembali
    tutup() {
      berhenti = true;
      clearTimeout(ulang);
      if (soket !== null) putus(soket);
    }
  };
}
