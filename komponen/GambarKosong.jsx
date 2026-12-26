// Gambar untuk daftar tugas yang kosong
const GAMBAR = {
  // jendela, kertas, dan pensil
  belumAda: (
    <>
      <rect className="gambar-langit" x="46" y="10" width="108" height="84" rx="8" />
      <circle className="gambar-cahaya" cx="126" cy="38" r="13" />
      <rect className="gambar-garis" x="46" y="10" width="108" height="84" rx="8" />
      <path className="gambar-garis" d="M100 10V94M46 52H154" />
      <path className="gambar-garis" d="M24 128H176" />
      <path className="gambar-kertas" d="M58 80h76a5 5 0 0 1 5 5v43H53V85a5 5 0 0 1 5-5z" />
      <path className="gambar-garis" d="M82 94h42M82 106h42M82 118h24" />
      <path className="gambar-tinta" d="M62 94l3 3 6-7" />
      <path className="gambar-kertas" d="M150 122l22-34 8 5-22 34-9 3z" />
    </>
  ),
  // kertas dan kaca pembesar
  tidakCocok: (
    <>
      <rect className="gambar-kertas" x="46" y="14" width="84" height="110" rx="8" />
      <path className="gambar-garis" d="M62 36h52M62 52h36M62 68h24M62 84h20" />
      <circle className="gambar-langit" cx="122" cy="80" r="28" />
      <circle className="gambar-garis" cx="122" cy="80" r="28" />
      <path className="gambar-tinta" d="M143 101l22 22" />
      <path className="gambar-garis" d="M114 72l16 16M130 72l-16 16" />
    </>
  ),
  // tempat sampah yang bersih
  sampahKosong: (
    <>
      <path className="gambar-garis" d="M40 128H160" />
      <path className="gambar-kertas" d="M66 46h68l-7 82H73z" />
      <path className="gambar-garis" d="M86 64l3 46M114 64l-3 46" />
      <path className="gambar-garis" d="M58 46h84M86 46v-8a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v8" />
      <path className="gambar-cahaya" d="M160 22l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" />
      <path className="gambar-cahaya" d="M38 62l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
    </>
  )
};

export default function GambarKosong({ nama }) {
  return <svg viewBox="0 0 200 140" aria-hidden="true">{GAMBAR[nama]}</svg>;
}
