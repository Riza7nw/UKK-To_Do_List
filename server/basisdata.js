// Database Supabase dari sisi server. Memakai kunci rahasia, jadi bisa melihat data semua pengguna.
// Contoh: db.baca("tugas", { deadline: "eq.2026-12-24", jam: ["gte.16:00", "lte.16:10"] })
// Cara menulis saringannya: https://docs.postgrest.org/en/stable/references/api/tables_views.html
import { ALAMAT, keKolom, keNama } from "../public/js/kolom.js";

const PER_HALAMAN = 1000;   // paling banyak baris per permintaan di Supabase
const gantiKunci = (isi, ganti) => Object.fromEntries(Object.entries(isi).map(([k, v]) => [ganti(k), v]));

export function buatDb(kunci = process.env.SUPABASE_SECRET_KEY, alamat = ALAMAT) {
  if (!kunci) throw new Error("SUPABASE_SECRET_KEY belum dipasang di Vercel");

  async function minta(cara, jalur, isi) {
    const res = await fetch(alamat + jalur, {
      method: cara, body: isi && JSON.stringify(isi), signal: AbortSignal.timeout(15000),
      headers: { apikey: kunci.trim(), "Content-Type": "application/json", Prefer: "return=representation" }
    });
    const teks = await res.text();
    if (!res.ok) throw new Error("Supabase " + res.status + ": " + teks.slice(0, 200));
    return teks === "" ? null : JSON.parse(teks);
  }

  return {
    async baca(tabel, saring) {
      const semua = [];
      for (;;) {
        const potongan = await minta("GET", tabel + "?" + susunSaringan({ ...saring, order: "id", limit: PER_HALAMAN, offset: semua.length }));
        semua.push(...potongan.map((b) => gantiKunci(b, keNama)));
        if (potongan.length < PER_HALAMAN) return semua;
      }
    },
    // Hasilnya baris yang benar-benar berubah. Kosong = sudah tidak cocok dengan saringannya.
    ubah: (tabel, saring, data) => minta("PATCH", tabel + "?" + susunSaringan(saring), gantiKunci(data, keKolom)),
    panggil: (fungsi, isi) => minta("POST", "rpc/" + fungsi, isi)
  };
}

export function susunSaringan(saring) {
  return new URLSearchParams(Object.entries(saring).flatMap(([k, v]) => [v].flat().map((nilai) => [k, nilai]))).toString();
}

// Saringan "isinya masih seperti yang kubaca tadi". Dua panggilan yang bersamaan hanya satu yang berhasil mengubah.
export const masih = (nilai) => (nilai === null || nilai === undefined ? "is.null" : "eq." + nilai);
