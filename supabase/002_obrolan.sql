-- Riwayat obrolan asisten: satu baris = satu percakapan. Aman dijalankan ulang.
create table if not exists public.obrolan (
  pengguna text not null references public.pengguna (id) on delete cascade,
  id text not null,
  judul text not null check (char_length(judul) between 1 and 80),
  disematkan boolean not null default false,
  diubah bigint not null,          -- jam perangkat (ms) saat terakhir mengobrol
  pesan jsonb not null check (jsonb_typeof(pesan) = 'array' and jsonb_array_length(pesan) <= 100),
  primary key (pengguna, id)
);

alter table public.obrolan enable row level security;
revoke truncate, references, trigger on public.obrolan from anon, authenticated;
drop policy if exists "milik sendiri" on public.obrolan;
create policy "milik sendiri" on public.obrolan for all to anon, authenticated
  using (pengguna = (select privat.uid())) with check (pengguna = (select privat.uid()));

-- simpan() dari 001_awal.sql sekarang juga menerima tabel obrolan. Isi lainnya tetap sama.
do $$
declare
  lama text := pg_get_functiondef('public.simpan(jsonb)'::regprocedure);
  baru text := replace(lama, '(''tugas'', ''kantong'', ''transaksi'')', '(''tugas'', ''kantong'', ''transaksi'', ''obrolan'')');
begin
  if position('''obrolan''' in baru) = 0 then raise exception 'Daftar tabel di simpan() tidak ditemukan'; end if;
  execute baru;
end $$;

-- Obrolan lama dari profil menjadi percakapan pertama. Yang di profil tidak dihapus.
insert into public.obrolan (pengguna, id, judul, diubah, pesan)
select p.id, 'lama',
  coalesce(nullif(left(regexp_replace(trim((select e.isi ->> 'teks' from jsonb_array_elements(p.riwayat_obrolan) with ordinality e (isi, urut)
    where e.isi ->> 'dari' = 'aku' order by e.urut limit 1)), '\s+', ' ', 'g'), 50), ''), 'Obrolan sebelumnya'),
  (p.riwayat_obrolan -> -1 ->> 'waktu')::bigint, p.riwayat_obrolan
from public.pengguna p
where jsonb_typeof(p.riwayat_obrolan) = 'array' and jsonb_array_length(p.riwayat_obrolan) between 1 and 100
  and p.riwayat_obrolan -> -1 ->> 'waktu' is not null
on conflict do nothing;
