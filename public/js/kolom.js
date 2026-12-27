// =========================================================
// kolom.js — alamat Supabase dan nama kolomnya, dipakai basisdata.js dan server
// Di JavaScript namanya selesaiPada, di tabel Supabase selesai_pada
// =========================================================
export const ALAMAT = "https://aouvnuxthndltkokeolz.supabase.co/rest/v1/";
// Kunci publik, memang boleh dilihat semua orang. Yang menjaga data adalah aturan di supabase/001_awal.sql.
export const KUNCI = "sb_publishable_VV66PUEve4MYsINxXSscEg_rashar4D";

export const keKolom = (nama) => nama.replace(/[A-Z]/g, (h) => "_" + h.toLowerCase());
export const keNama = (kolom) => kolom.replace(/_([a-z])/g, (_, h) => h.toUpperCase());
