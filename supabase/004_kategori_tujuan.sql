-- Kategori uang buatan sendiri dan tujuan tabungan. Aman dijalankan ulang.
create table if not exists public.kategori (
  pengguna text not null references public.pengguna (id) on delete cascade,
  id text not null,
  nama text not null check (char_length(nama) between 1 and 30),
  ikon text not null check (char_length(ikon) between 1 and 8),
  created_at timestamptz default now(),
  primary key (pengguna, id)
);

create table if not exists public.tujuan (
  pengguna text not null references public.pengguna (id) on delete cascade,
  id text not null,
  nama text not null check (char_length(nama) between 1 and 40),
  jumlah numeric not null check (jumlah > 0),
  tenggat text check (char_length(tenggat) = 10),
  tercapai text check (char_length(tercapai) = 10),   -- tanggal pertama kali tercapai
  created_at timestamptz default now(),
  primary key (pengguna, id)
);

alter table public.kategori enable row level security;
alter table public.tujuan enable row level security;
revoke truncate, references, trigger on public.kategori, public.tujuan from anon, authenticated;
drop policy if exists "milik sendiri" on public.kategori;
create policy "milik sendiri" on public.kategori for all to anon, authenticated
  using (pengguna = (select privat.uid())) with check (pengguna = (select privat.uid()));
drop policy if exists "milik sendiri" on public.tujuan;
create policy "milik sendiri" on public.tujuan for all to anon, authenticated
  using (pengguna = (select privat.uid())) with check (pengguna = (select privat.uid()));

-- Id kategori buatan sendiri atau nama kategori bawaan. Kosong = ditebak dari catatannya.
-- Tanpa foreign key: kategori yang dihapus membuat catatannya kembali ditebak.
alter table public.transaksi add column if not exists kategori text check (char_length(kategori) <= 40);

-- simpan() sekarang juga menerima kedua tabel ini. Isi lainnya tetap sama.
do $$
declare
  lama text := pg_get_functiondef('public.simpan(jsonb)'::regprocedure);
  baru text := replace(lama, '''obrolan'', ''utang'')', '''obrolan'', ''utang'', ''kategori'', ''tujuan'')');
begin
  if position('''tujuan''' in baru) = 0 then raise exception 'Daftar tabel di simpan() tidak ditemukan'; end if;
  execute baru;
end $$;
