// =========================================================
// auth.js — logika halaman Login (index.html) & Register (register.html)
// =========================================================
import { auth, db } from "./firebase.js";
import { perluVerifikasi } from "./bantu.js";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ---------------- Ambil elemen HTML ----------------
const pesan = document.getElementById("pesan");
const formLogin = document.getElementById("formLogin");         // hanya ada di index.html
const formRegister = document.getElementById("formRegister");   // hanya ada di register.html
const bagianMasuk = document.getElementById("bagianMasuk");             // hanya ada di index.html
const bagianVerifikasi = document.getElementById("bagianVerifikasi");   // hanya ada di index.html
const btnLupa = document.getElementById("btnLupa");             // hanya ada di index.html

// ---------------- Jika sudah login, langsung ke dashboard ----------------
// "sedangProses" mencegah pindah halaman sebelum nama dan email verifikasi selesai diproses.
let sedangProses = false;

onAuthStateChanged(auth, (user) => {
  if (user !== null && sedangProses === false) lanjutkan(user);
});

// Setelah login: email akun baru harus diverifikasi dulu, lalu profilnya dilengkapi
async function lanjutkan(user) {
  if (!perluVerifikasi(user)) {
    await lengkapiProfil(user);
    window.location.href = "dashboard.html";
  } else if (bagianVerifikasi === null) {
    window.location.href = "index.html";   // halaman verifikasi ada di sana
  } else {
    tampilkanVerifikasi(user);
  }
}

// ---------------- Helper ----------------
// Ubah kode error Firebase menjadi pesan bahasa Indonesia
function pesanError(kode) {
  const daftar = {
    "auth/email-already-in-use": "Email sudah terdaftar, silakan login.",
    "auth/invalid-email": "Format email tidak valid.",
    "auth/missing-email": "Isi email dulu.",
    "auth/weak-password": "Password minimal 6 karakter.",
    "auth/invalid-credential": "Email atau password salah.",
    "auth/user-not-found": "Email atau password salah.",
    "auth/wrong-password": "Email atau password salah.",
    "auth/too-many-requests": "Terlalu banyak percobaan, coba lagi nanti.",
    "auth/network-request-failed": "Tidak ada koneksi internet.",
    "auth/popup-blocked": "Jendela Google diblokir browser. Izinkan pop-up, lalu coba lagi.",
    "auth/operation-not-allowed": "Login Google belum diaktifkan.",
    "auth/unauthorized-domain": "Login Google belum diizinkan untuk alamat situs ini."
  };

  if (daftar[kode]) {
    return daftar[kode];
  }
  return "Terjadi kesalahan (" + kode + ").";
}

// Ubah tombol menjadi "loading" agar tidak diklik dua kali
function setLoading(form, loading, teks) {
  const tombol = form.querySelector("button[type=submit]");
  tombol.disabled = loading;
  tombol.textContent = teks;
}

// =========================================================
// LOGIN
// =========================================================
if (formLogin !== null) {
  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();   // cegah halaman reload
    pesan.className = "pesan-error";
    pesan.textContent = "";

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    sedangProses = true;
    setLoading(formLogin, true, "Memproses...");

    try {
      const hasil = await signInWithEmailAndPassword(auth, email, password);
      await lanjutkan(hasil.user);
    } catch (err) {
      sedangProses = false;
      pesan.textContent = pesanError(err.code);
      setLoading(formLogin, false, "Masuk");
    }
  });
}

// =========================================================
// LOGIN GOOGLE (halaman Login & Register)
// Akun Google yang belum pernah masuk otomatis dibuatkan akun TugasKu.
// =========================================================
document.getElementById("btnGoogle").addEventListener("click", async () => {
  pesan.className = "pesan-error";
  pesan.textContent = "";
  sedangProses = true;

  try {
    auth.languageCode = "id";
    const google = new GoogleAuthProvider();
    google.setCustomParameters({ prompt: "select_account" });   // selalu boleh memilih akun
    const hasil = await signInWithPopup(auth, google);
    pesan.className = "pesan-sukses";
    pesan.textContent = "Berhasil, membuka TugasKu...";
    await lanjutkan(hasil.user);
  } catch (err) {
    if (err.code === "auth/cancelled-popup-request") return;   // tombolnya diklik lagi, jendela yang baru masih terbuka
    sedangProses = false;
    if (err.code !== "auth/popup-closed-by-user") pesan.textContent = pesanError(err.code);
  }
});

// Simpan nama dari akun Google atau form Daftar, tanpa menimpa nama yang sudah ada
async function lengkapiProfil(user) {
  try {
    const ref = doc(db, "users", user.uid);
    const profil = (await getDoc(ref)).data();
    if (profil?.nama) return;
    const baru = { nama: user.displayName || user.email, email: user.email };
    if (!profil?.createdAt) baru.createdAt = serverTimestamp();
    await setDoc(ref, baru, { merge: true });
  } catch (err) {
    console.warn("Profil belum tersimpan:", err);   // tetap bisa masuk, dicoba lagi saat login berikutnya
  }
}

// =========================================================
// VERIFIKASI EMAIL (akun baru yang mendaftar dengan email & password)
// Sebelum terverifikasi, firestore.rules juga menolak semua datanya.
// =========================================================
function tampilkanVerifikasi(user) {
  document.getElementById("emailVerifikasi").textContent = user.email;
  bagianMasuk.classList.add("tersembunyi");
  bagianVerifikasi.classList.remove("tersembunyi");
  periksaVerifikasi(true);   // mungkin linknya sudah diklik di perangkat lain
}

// diam = tidak menampilkan pesan jika ternyata belum
let sedangMemeriksa = false;
async function periksaVerifikasi(diam) {
  const user = auth.currentUser;
  if (user === null || sedangMemeriksa) return;
  sedangMemeriksa = true;
  try {
    await user.reload();
    if (user.emailVerified) {
      await user.getIdToken(true);   // token baru, supaya database tahu emailnya sudah terverifikasi
      await lanjutkan(user);
    } else if (!diam) {
      tulisVerifikasi("Belum terverifikasi. Klik link di emailmu dulu.", false);
    }
  } catch (err) {
    if (!diam) tulisVerifikasi(pesanError(err.code), false);
  }
  sedangMemeriksa = false;
}

function tulisVerifikasi(teks, sukses) {
  const p = document.getElementById("pesanVerifikasi");
  p.className = sukses ? "pesan-sukses" : "pesan-error";
  p.textContent = teks;
}

if (bagianVerifikasi !== null) {
  document.getElementById("btnSudahVerifikasi").addEventListener("click", () => periksaVerifikasi(false));

  // Kembali dari aplikasi email → langsung diperiksa
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !bagianVerifikasi.classList.contains("tersembunyi")) periksaVerifikasi(true);
  });

  const btnKirimUlang = document.getElementById("btnKirimUlang");
  btnKirimUlang.addEventListener("click", async () => {
    btnKirimUlang.disabled = true;
    try {
      auth.languageCode = "id";
      await sendEmailVerification(auth.currentUser);
      tulisVerifikasi("Link baru sudah dikirim.", true);
      setTimeout(() => { btnKirimUlang.disabled = false; }, 60000);   // jeda semenit supaya tidak dikirim bertubi-tubi
    } catch (err) {
      tulisVerifikasi(pesanError(err.code), false);
      btnKirimUlang.disabled = false;
    }
  });

  document.getElementById("btnGantiEmail").addEventListener("click", async () => {
    await signOut(auth);
    window.location.reload();
  });
}

// =========================================================
// LUPA PASSWORD
// Firebase mengirim link reset ke email yang diisi di kolom Email.
// Pengguna klik link itu, lalu membuat password baru.
// =========================================================
if (btnLupa !== null) {
  btnLupa.addEventListener("click", async () => {
    pesan.className = "pesan-error";
    pesan.textContent = "";

    const email = document.getElementById("email").value.trim();
    if (email === "") {
      pesan.textContent = "Isi email dulu, lalu klik Lupa password.";
      return;
    }

    btnLupa.disabled = true;
    btnLupa.textContent = "Mengirim...";

    try {
      auth.languageCode = "id";   // email reset dalam Bahasa Indonesia
      await sendPasswordResetEmail(auth, email);

      // Pesan dibuat sama untuk email terdaftar maupun tidak,
      // supaya orang lain tidak bisa menebak email mana yang punya akun.
      pesan.className = "pesan-sukses";
      pesan.textContent = "Jika " + email + " terdaftar, link reset password sudah dikirim. "
                        + "Cek Inbox dan folder Spam.";
    } catch (err) {
      pesan.textContent = pesanError(err.code);
    }

    btnLupa.disabled = false;
    btnLupa.textContent = "Lupa password?";
  });
}

// =========================================================
// REGISTER
// =========================================================
if (formRegister !== null) {
  formRegister.addEventListener("submit", async (e) => {
    e.preventDefault();
    pesan.textContent = "";

    const nama = document.getElementById("nama").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const konfirmasi = document.getElementById("konfirmasi").value;

    // Validasi
    if (nama === "") {
      pesan.textContent = "Nama wajib diisi.";
      return;
    }
    if (password !== konfirmasi) {
      pesan.textContent = "Ulangi password tidak sama.";
      return;
    }

    sedangProses = true;
    setLoading(formRegister, true, "Memproses...");

    try {
      // 1. Buat akun di Firebase Authentication
      const hasil = await createUserWithEmailAndPassword(auth, email, password);

      // 2. Titipkan namanya di akun, lalu kirim link verifikasi. Gagal di sini tidak membatalkan
      //    pendaftaran, karena linknya bisa dikirim ulang.
      auth.languageCode = "id";
      await updateProfile(hasil.user, { displayName: nama }).catch(console.warn);
      await sendEmailVerification(hasil.user).catch(console.warn);

      // 3. Minta verifikasi. Profil di Firestore dibuat setelah emailnya terverifikasi.
      await lanjutkan(hasil.user);
    } catch (err) {
      sedangProses = false;
      pesan.textContent = pesanError(err.code);
      setLoading(formRegister, false, "Daftar");
    }
  });
}
