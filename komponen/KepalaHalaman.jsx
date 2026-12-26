// Bilah atas: nama aplikasi, menu, dan tombol tema
export default function KepalaHalaman() {
  return (
    <header className="topbar">
      <div className="brand"><span className="brand-icon">✓</span> TugasKu</div>
      <nav className="menu" aria-label="Halaman">
        <a href="#tugas" aria-label="Tugas" title="Tugas" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6l1.5 1.5L8 4.5M3.5 12l1.5 1.5L8 10.5M3.5 18l1.5 1.5L8 16.5M12 6h8.5M12 12h8.5M12 18h8.5" /></svg><span>Tugas</span></a>{" "}
        <a href="#keuangan" aria-label="Keuangan" title="Keuangan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 7.5V5.5a1.5 1.5 0 0 0-1.5-1.5H5.5a2 2 0 0 0 0 4H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 20H5.5a2 2 0 0 1-2-2V6M16.5 14h.01" /></svg><span>Keuangan</span></a>{" "}
        <a href="#statistik" aria-label="Statistik" title="Statistik"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20v-7M12 20V4M18 20v-11" /></svg><span>Statistik</span></a>{" "}
        <button type="button" id="btnTambah" className="tombol-tambah" aria-label="Tambah tugas" title="Tambah tugas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>{" "}
        <button type="button" id="btnBukaCatat" className="tombol-tambah" aria-label="Catat uang" title="Catat uang"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
      </nav>
      <div className="topbar-kanan">
        <button type="button" id="btnPengingat" className="btn-tema" aria-label="Pengingat deadline">🔕</button>{" "}
        <button type="button" id="btnTema" className="btn-tema" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />{" "}
        <button id="btnLogout" className="btn btn-ghost">Keluar</button>
      </div>
    </header>
  );
}
