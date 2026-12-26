// Memastikan token login benar-benar dari Firebase Auth milik TugasKu.
// Tidak memakai firebase-admin/auth karena pustaka di dalamnya gagal dimuat di Vercel.
// Syaratnya: https://firebase.google.com/docs/auth/admin/verify-id-tokens
import { createRemoteJWKSet, jwtVerify } from "jose";

const KUNCI_GOOGLE = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

// Hasilnya { uid, terverifikasi }. Melempar Error jika token palsu, kedaluwarsa, atau untuk proyek lain.
export async function bacaLogin(token, idProyek, kunci = KUNCI_GOOGLE) {
  const { payload } = await jwtVerify(token, kunci, {
    algorithms: ["RS256"],
    audience: idProyek,
    issuer: "https://securetoken.google.com/" + idProyek,
    requiredClaims: ["sub", "exp", "iat"]
  });
  if (!payload.sub || payload.sub.length > 128) throw new Error("Token tanpa pengguna");
  return { uid: payload.sub, terverifikasi: payload.email_verified === true };
}

export const bacaUid = async (...isi) => (await bacaLogin(...isi)).uid;
