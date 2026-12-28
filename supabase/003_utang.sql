-- Utang piutang: satu baris = satu pinjaman. Aman dijalankan ulang.
create table if not exists public.utang (
  pengguna text not null references public.pengguna (id) on delete cascade,
  id text not null,
  jenis text not null check (jenis in ('piutang', 'utang')),   -- piutang = uangku dipinjam orang, utang = aku yang pinjam
  orang text not null check (char_length(orang) between 1 and 40),
  jumlah numeric not null check (jumlah > 0),
  terbayar numeric not null default 0,
  catatan text check (char_length(catatan) <= 100),
  tanggal text not null check (char_length(tanggal) = 10),
  jatuh_tempo text check (char_length(jatuh_tempo) = 10),
  created_at timestamptz default now(),
  primary key (pengguna, id)
);

alter table public.utang enable row level security;
revoke truncate, references, trigger on public.utang from anon, authenticated;
drop policy if exists "milik sendiri" on public.utang;
create policy "milik sendiri" on public.utang for all to anon, authenticated
  using (pengguna = (select privat.uid())) with check (pengguna = (select privat.uid()));

-- Catatan uang yang berasal dari utang. Tanpa foreign key: riwayatnya tetap ada setelah utangnya dihapus.
alter table public.transaksi add column if not exists utang text;

-- simpan() sekarang juga menerima tabel utang. Isi lainnya tetap sama.
do $$
declare
  lama text := pg_get_functiondef('public.simpan(jsonb)'::regprocedure);
  baru text := replace(lama, '''transaksi'', ''obrolan'')', '''transaksi'', ''obrolan'', ''utang'')');
begin
  if position('''utang''' in baru) = 0 then raise exception 'Daftar tabel di simpan() tidak ditemukan'; end if;
  execute baru;
end $$;
