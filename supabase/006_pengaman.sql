-- Pengaman supaya satu akun tidak bisa memenuhi database atau menguras saldo AI. Aman dijalankan ulang.

-- ---------------- Batas isi per akun ----------------
-- Batasnya jauh di atas pemakaian biasa. byte_baris = besar satu baris, byte_semua = jumlah untuk satu akun.
create or replace function privat.batasi() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  maks_baris integer := tg_argv[0]::integer;
  byte_baris integer := tg_argv[1]::integer;
  byte_semua bigint := tg_argv[2]::bigint;
  isi jsonb := to_jsonb(new);
  banyak bigint;
begin
  -- Memendekkan atau menghapus selalu boleh, juga saat sudah penuh
  if tg_op = 'UPDATE' and octet_length(isi::text) <= octet_length(to_jsonb(old)::text) then return new; end if;
  if octet_length(isi::text) > byte_baris then raise exception 'Isinya terlalu panjang'; end if;
  if maks_baris > 0 and tg_op = 'INSERT' then
    execute format('select count(*) from public.%I where pengguna = $1', tg_table_name) into banyak using isi ->> 'pengguna';
    if banyak >= maks_baris then raise exception 'Datanya sudah penuh, hapus yang lama dulu'; end if;
  end if;
  if byte_semua > 0 then
    execute format('select coalesce(sum(pg_column_size(%s)), 0) from public.%I t where pengguna = $1',
      case tg_table_name when 'obrolan' then 't.pesan' else 't.*' end, tg_table_name) into banyak using isi ->> 'pengguna';
    if banyak >= byte_semua then raise exception 'Datanya sudah penuh, hapus yang lama dulu'; end if;
  end if;
  return new;
end $$;
revoke all on function privat.batasi() from public, anon, authenticated;

create or replace trigger batasi before insert or update on public.pengguna  for each row execute function privat.batasi(0, 300000, 0);
create or replace trigger batasi before insert or update on public.tugas     for each row execute function privat.batasi(5000, 60000, 5000000);
create or replace trigger batasi before insert or update on public.kantong   for each row execute function privat.batasi(200, 2000, 0);
create or replace trigger batasi before insert or update on public.transaksi for each row execute function privat.batasi(30000, 3000, 0);
create or replace trigger batasi before insert or update on public.obrolan   for each row execute function privat.batasi(1000, 1000000, 20000000);
create or replace trigger batasi before insert or update on public.utang     for each row execute function privat.batasi(2000, 3000, 0);
create or replace trigger batasi before insert or update on public.kategori  for each row execute function privat.batasi(200, 1000, 0);
create or replace trigger batasi before insert or update on public.tujuan    for each row execute function privat.batasi(200, 1000, 0);

-- ---------------- Jatah asisten ----------------
-- Token baru diketahui setelah AI menjawab. Tanpa cadangan, puluhan pesan yang dikirim bersamaan bisa lolos semua
-- sebelum satu pun terhitung. Jadi perkiraannya dipotong di awal, lalu diganti pemakaian aslinya di catat_pemakaian().
drop function if exists public.pakai_jatah(text, text, integer, integer, bigint);
create or replace function public.pakai_jatah(uid text, hari_ini text, batas_pengguna integer, batas_semua integer, batas_token bigint, cadangan bigint default 0) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  semua public.jatah_asisten;
  milikku public.jatah_asisten;
begin
  insert into public.jatah_asisten (id, hari) values ('_semua', hari_ini), (uid, hari_ini) on conflict do nothing;
  update public.jatah_asisten set hari = hari_ini, jumlah = 0, token = 0 where id in ('_semua', uid) and hari <> hari_ini;
  select * into semua from public.jatah_asisten where id = '_semua' for update;
  select * into milikku from public.jatah_asisten where id = uid for update;
  if milikku.jumlah >= batas_pengguna or semua.jumlah >= batas_semua or semua.token + cadangan > batas_token then return null; end if;
  update public.jatah_asisten set jumlah = jumlah + 1 where id in ('_semua', uid);
  update public.jatah_asisten set token = token + cadangan where id = '_semua';
  return batas_pengguna - milikku.jumlah - 1;
end $$;

drop function if exists public.catat_pemakaian(text, text, bigint, boolean);
create or replace function public.catat_pemakaian(uid text, hari_ini text, token_baru bigint, gagal boolean, cadangan bigint default 0) returns void
language sql security invoker set search_path = '' as $$
  update public.jatah_asisten set token = greatest(token + token_baru - cadangan, 0) where id = '_semua' and hari = hari_ini;
  update public.jatah_asisten set jumlah = greatest(jumlah - 1, 0) where id = uid and hari = hari_ini and gagal;
$$;

revoke execute on function public.pakai_jatah(text, text, integer, integer, bigint, bigint), public.catat_pemakaian(text, text, bigint, boolean, bigint) from public, anon, authenticated;
grant execute on function public.pakai_jatah(text, text, integer, integer, bigint, bigint), public.catat_pemakaian(text, text, bigint, boolean, bigint) to service_role;
