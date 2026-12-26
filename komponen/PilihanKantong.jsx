// Isi <select> kantong uang. modul = isi app.js atau keuangan.js, null selama belum termuat
export default function PilihanKantong({ modul, kosong }) {
  if (modul === null) return null;
  return [<option key="" value="">{kosong}</option>, ...modul.semuaKantong().map((k) => <option key={k.id} value={k.id}>{k.ikon + " " + k.nama}</option>)];
}
