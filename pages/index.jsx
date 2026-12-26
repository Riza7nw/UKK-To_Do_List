import Judul from "../komponen/Judul";
import Mesin from "../komponen/Mesin";

// Belum ada panel yang memakai React di browser, jadi berkas React tidak perlu dikirim.
// Hapus baris ini di halaman yang panelnya sudah menjadi komponen React.
export const config = { unstable_runtimeJS: false };

export default function Masuk() {
  return (
    <>
      <Judul>Login</Judul>
      <button type="button" id="btnTema" className="btn-tema" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />
      <main className="auth-card">
        <div className="brand"><span className="brand-icon">✓</span> TugasKu</div>
        <div id="bagianMasuk">
          <h1>Selamat datang 👋</h1>
          <p className="subtitle">Masuk untuk mengelola tugas-tugasmu.</p>
          <form id="formLogin">
            <label htmlFor="email">Email</label>{" "}
            <input type="email" id="email" placeholder="nama@email.com" required />{" "}
            <label htmlFor="password">Password</label>{" "}
            <input type="password" id="password" placeholder="Minimal 6 karakter" required />{" "}
            <button type="button" id="btnLupa" className="link-lupa">Lupa password?</button>
            <p id="pesan" className="pesan-error" />
            <button type="submit" className="btn btn-primary btn-block">Masuk</button>
          </form>
          <p className="atau">atau</p>
          <button type="button" id="btnGoogle" className="btn btn-ghost btn-google">
            <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
              <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2z" />
              <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.9-12.3-9.1H4.4v5.7C8 41.1 15.4 46 24 46z" />
              <path fill="#FBBC05" d="M11.7 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.4C2.9 17.1 2 20.4 2 24s.9 6.9 2.4 9.9l7.3-5.7z" />
              <path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14.1l7.3 5.7c1.8-5.2 6.6-9 12.3-9z" />
            </svg>{" "}Lanjutkan dengan Google
          </button>
          <p className="switch">Belum punya akun? <a href="register.html">Daftar di sini</a></p>
        </div>
        {/* Akun baru yang emailnya belum diverifikasi */}
        <div id="bagianVerifikasi" className="tersembunyi">
          <h1>Cek emailmu 📬</h1>
          <p className="subtitle">Kami mengirim link verifikasi ke <strong id="emailVerifikasi" />. Klik link itu, lalu kembali ke sini.</p>
          <div className="info-spam">
            <strong>Tidak ada di kotak masuk?</strong>
            <ol>
              <li>Buka folder <strong>Spam</strong> di emailmu.</li>
              <li>Buka email dari <strong>noreply@todolist…</strong>, lalu pilih <strong>Bukan spam</strong>.</li>
              <li>Klik link verifikasinya.</li>
            </ol>
            <p id="saranGoogle" className="tersembunyi">Emailmu Gmail? Ketuk <strong>Pakai email lain</strong>, lalu <strong>Lanjutkan dengan Google</strong>. Tidak perlu verifikasi.</p>
          </div>
          <p id="pesanVerifikasi" className="pesan-error" role="status" />
          <button type="button" id="btnSudahVerifikasi" className="btn btn-primary btn-block">Sudah saya klik</button>{" "}
          <button type="button" id="btnKirimUlang" className="btn btn-ghost btn-block">Kirim ulang</button>
          <p className="switch"><button type="button" id="btnGantiEmail" className="link-lupa">Pakai email lain</button></p>
        </div>
      </main>
      <Mesin modul={["auth"]} />
    </>
  );
}
