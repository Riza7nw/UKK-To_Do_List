-- Database TugasKu di Supabase. Login tetap di Firebase, jadi pemilik data = uid Firebase (teks).
-- Semua perubahan dari aplikasi lewat fungsi simpan() dan tambah_tugas(): berhasil semua atau gagal semua.

create table public.pengguna (
  id text primary key,
  nama text,
  email text,
  created_at timestamptz,
  nomor_terakhir integer not null default 0,
  batas_mingguan numeric,          -- jumlah batas belanja, apa pun periodenya
  batas_periode text,
  batas_persen integer,
  batas_diingatkan text,
  aset jsonb,                      -- { "BTC": { "unit": 0.1, "modal": 100000 } }
  rekor_uang numeric,
  capaian_level jsonb,
  asisten_lihat_data boolean,
  riwayat_obrolan jsonb,
  pengingat boolean,
  perangkat jsonb,                 -- alamat notifikasi tiap perangkat
  fokus jsonb,                     -- { judul, sampai } selama mode fokus berjalan
  dipindahkan timestamptz,         -- kapan data lamanya disalin dari Firestore
  versi bigint not null default 0  -- naik setiap ada perubahan, supaya perangkat lain tahu harus memuat ulang
);

create table public.tugas (
  pengguna text not null references public.pengguna (id) on delete cascade,
  id text not null,
  nomor integer,
  judul text not null check (char_length(judul) between 1 and 100),
  deskripsi text,
  prioritas text not null check (prioritas in ('rendah', 'sedang', 'tinggi')),
  kategori text not null check (kategori in ('Sekolah', 'Pribadi', 'Kerja', 'Lainnya')),
  deadline text,
  jam text,
  selesai boolean not null default false,
  dikerjakan boolean,
  subtugas jsonb,
  ulang text,
  ulang_tanggal integer,
  penerus text,
  modal numeric,
  modal_kantong text,
  modal_tercatat jsonb,
  dihapus boolean,
  dihapus_pada timestamptz,
  selesai_pada timestamptz,
  diingatkan text,
  created_at timestamptz default now(),
  updated_at timestamptz,
  primary key (pengguna, id)
);
create index tugas_jadwal on public.tugas (deadline, jam);

create table public.kantong (
  pengguna text not null references public.pengguna (id) on delete cascade,
  id text not null,
  nama text not null check (char_length(nama) between 1 and 40),
  ikon text,
  target numeric,
  saldo numeric not null default 0,
  created_at timestamptz default now(),
  primary key (pengguna, id)
);

-- kantong, ke_kantong, dan tugas sengaja tanpa foreign key: riwayatnya tetap ada setelah kantong atau tugasnya dihapus
create table public.transaksi (
  pengguna text not null references public.pengguna (id) on delete cascade,
  id text not null,
  jenis text not null check (jenis in ('masuk', 'keluar', 'pindah')),
  jumlah numeric not null check (jumlah > 0),
  kantong text not null,
  ke_kantong text,
  tanggal text not null check (char_length(tanggal) = 10),
  catatan text,
  tugas text,
  saldo_awal boolean,
  unit numeric,
  modal_aset numeric,
  created_at timestamptz default now(),
  primary key (pengguna, id),
  check (jenis <> 'pindah' or ke_kantong is not null)
);
create index transaksi_tanggal on public.transaksi (pengguna, tanggal);

-- Jatah asisten AI per hari. Hanya server yang boleh melihat dan mengubahnya.
create table public.jatah_asisten (
  id text primary key,             -- uid pengguna, atau "_semua" untuk jumlah seluruh pengguna
  hari text not null,
  jumlah integer not null default 0,
  token bigint not null default 0
);

-- ---------------- Siapa yang boleh ----------------
-- Token Firebase tidak membawa "role", jadi Supabase memperlakukannya sebagai anon. Yang menentukan
-- boleh atau tidaknya adalah isi tokennya (sub = uid), bukan nama perannya.
create schema privat;
grant usage on schema privat to anon, authenticated;

-- uid yang sedang login, atau null. Email harus terverifikasi, kecuali akun lama yang profilnya sudah ada.
create function privat.uid() returns text
language sql stable security definer set search_path = '' as $$
  select t.isi ->> 'sub'
  from (select auth.jwt() as isi) t
  where t.isi ->> 'iss' = 'https://securetoken.google.com/todolist-5d913'
    and t.isi ->> 'aud' = 'todolist-5d913'
    and (t.isi ->> 'email_verified' = 'true'
         or exists (select 1 from public.pengguna p where p.id = t.isi ->> 'sub'));
$$;
revoke execute on function privat.uid() from public;
grant execute on function privat.uid() to anon, authenticated;

alter table public.pengguna enable row level security;
alter table public.tugas enable row level security;
alter table public.kantong enable row level security;
alter table public.transaksi enable row level security;
alter table public.jatah_asisten enable row level security;   -- tanpa policy: tertutup untuk semua pengguna
revoke all on public.jatah_asisten from anon, authenticated;
revoke truncate, references, trigger on public.pengguna, public.tugas, public.kantong, public.transaksi from anon, authenticated;
revoke delete on public.pengguna from anon, authenticated;

create policy "milik sendiri" on public.pengguna for all to anon, authenticated
  using (id = (select privat.uid())) with check (id = (select privat.uid()));
create policy "milik sendiri" on public.tugas for all to anon, authenticated
  using (pengguna = (select privat.uid())) with check (pengguna = (select privat.uid()));
create policy "milik sendiri" on public.kantong for all to anon, authenticated
  using (pengguna = (select privat.uid())) with check (pengguna = (select privat.uid()));
create policy "milik sendiri" on public.transaksi for all to anon, authenticated
  using (pengguna = (select privat.uid())) with check (pengguna = (select privat.uid()));

-- ---------------- Menyimpan ----------------
-- perubahan = daftar { aksi, tabel, id, data, tambah, gabung, buang, aset }
--   baru   : tulis baris utuh, yang lama dengan id sama diganti
--   ubah   : ubah kolom di "data"; gagal jika barisnya tidak ada. "tambah" = kolom angka yang ditambah
--   hapus  : hapus baris
--   profil : ubah kolom di "data" pada profil sendiri; gabung = isi JSON yang digabung,
--            buang = kunci JSON yang dibuang, aset = { kode: { unit, modal } } yang ditambahkan
-- Hasilnya versi terbaru.
create function public.simpan(perubahan jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  saya text := (select privat.uid());
  p jsonb;
  tabel text;
  kolom text;
  ubahan text;
  kode text;
  isi jsonb;
  kena integer;
  hasil bigint;
begin
  if saya is null then raise exception 'Silakan login ulang' using errcode = '42501'; end if;
  insert into public.pengguna (id) values (saya) on conflict do nothing;
  -- Kunci dulu, supaya dua perangkat yang menyimpan bersamaan berjalan bergantian
  update public.pengguna set versi = versi + 1 where id = saya returning versi into hasil;

  for p in select * from jsonb_array_elements(perubahan) loop
    tabel := p ->> 'tabel';
    isi := coalesce(p -> 'data', '{}') - 'pengguna' - 'id' - 'versi' - 'dipindahkan';

    if p ->> 'aksi' = 'profil' then
      if isi <> '{}' then
        select string_agg(format('%I', k), ', ') into kolom from jsonb_object_keys(isi) k;
        execute format('update public.pengguna set (%s) = (select %s from jsonb_populate_record(null::public.pengguna, $1)) where id = $2', kolom, kolom)
          using isi, saya;
      end if;
      for kode in select jsonb_object_keys(coalesce(p -> 'gabung', '{}')) loop
        execute format('update public.pengguna set %I = coalesce(%I, ''{}'') || $1 where id = $2', kode, kode) using p -> 'gabung' -> kode, saya;
      end loop;
      for kode in select jsonb_object_keys(coalesce(p -> 'buang', '{}')) loop
        execute format('update public.pengguna set %I = %I - $1 where id = $2', kode, kode) using p -> 'buang' ->> kode, saya;
      end loop;
      for kode in select jsonb_object_keys(coalesce(p -> 'aset', '{}')) loop
        update public.pengguna set aset = coalesce(aset, '{}') || jsonb_build_object(kode, jsonb_build_object(
          'unit', coalesce((aset -> kode ->> 'unit')::numeric, 0) + coalesce((p -> 'aset' -> kode ->> 'unit')::numeric, 0),
          'modal', coalesce((aset -> kode ->> 'modal')::numeric, 0) + coalesce((p -> 'aset' -> kode ->> 'modal')::numeric, 0)))
        where id = saya;
      end loop;
      continue;
    end if;

    if tabel is null or tabel not in ('tugas', 'kantong', 'transaksi') then raise exception 'Tabel tidak dikenal'; end if;
    if p ->> 'aksi' in ('hapus', 'baru') then
      execute format('delete from public.%I where pengguna = $1 and id = $2', tabel) using saya, p ->> 'id';
    end if;
    if p ->> 'aksi' = 'baru' then
      select string_agg(format('%I', k), ', ') into kolom from jsonb_object_keys(isi) k;
      execute format('insert into public.%I (pengguna, id, %s) select $1, $2, %s from jsonb_populate_record(null::public.%I, $3)', tabel, kolom, kolom, tabel)
        using saya, p ->> 'id', isi;
    elsif p ->> 'aksi' = 'ubah' then
      select string_agg(u, ', ') into ubahan from (
        select format('%I = (jsonb_populate_record(null::public.%I, $3)).%I', k, tabel, k) as u from jsonb_object_keys(isi) k
        union all
        select format('%I = coalesce(%I, 0) + ($4 ->> %L)::numeric', k, k, k) from jsonb_object_keys(coalesce(p -> 'tambah', '{}')) k
      ) semua;
      if ubahan is null then continue; end if;
      execute format('update public.%I set %s where pengguna = $1 and id = $2', tabel, ubahan)
        using saya, p ->> 'id', isi, p -> 'tambah';
      get diagnostics kena = row_count;
      if kena = 0 then raise exception 'Data ini sudah tidak ada'; end if;
    elsif p ->> 'aksi' is distinct from 'hapus' then
      raise exception 'Perubahan tidak dikenal';
    end if;
  end loop;
  return hasil;
end $$;

-- Tugas baru dengan nomor berurutan: 0001, 0002, ... asal = tugas berulang yang baru selesai.
-- Hasilnya { id, versi }, dengan id null jika tugas asal sudah punya penerus.
create function public.tambah_tugas(isi jsonb, asal text default null) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  saya text := (select privat.uid());
  nomor_baru integer;
  id_baru text;
  v bigint;
begin
  if saya is null then raise exception 'Silakan login ulang' using errcode = '42501'; end if;
  insert into public.pengguna (id) values (saya) on conflict do nothing;
  select versi into v from public.pengguna where id = saya for update;
  if asal is not null and not exists (
    select 1 from public.tugas t where t.pengguna = saya and t.id = asal and t.selesai and t.penerus is null
  ) then
    return jsonb_build_object('id', null, 'versi', v);
  end if;

  update public.pengguna set nomor_terakhir = nomor_terakhir + 1 where id = saya returning nomor_terakhir into nomor_baru;
  id_baru := case when nomor_baru < 10000 then lpad(nomor_baru::text, 4, '0') else nomor_baru::text end;
  v := public.simpan(jsonb_build_array(jsonb_build_object('aksi', 'baru', 'tabel', 'tugas', 'id', id_baru,
    'data', isi || jsonb_build_object('nomor', nomor_baru, 'selesai', false, 'dikerjakan', false, 'created_at', now()))));
  if asal is not null then
    update public.tugas set penerus = id_baru where pengguna = saya and id = asal;
  end if;
  return jsonb_build_object('id', id_baru, 'versi', v);
end $$;

revoke execute on function public.simpan(jsonb), public.tambah_tugas(jsonb, text) from public;
grant execute on function public.simpan(jsonb), public.tambah_tugas(jsonb, text) to anon, authenticated;

-- ---------------- Khusus server ----------------
-- Kurangi jatah asisten hari ini. Hasilnya sisa jatah pengguna, atau null jika sudah habis.
create function public.pakai_jatah(uid text, hari_ini text, batas_pengguna integer, batas_semua integer, batas_token bigint) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  semua public.jatah_asisten;
  milikku public.jatah_asisten;
begin
  insert into public.jatah_asisten (id, hari) values ('_semua', hari_ini), (uid, hari_ini) on conflict do nothing;
  update public.jatah_asisten set hari = hari_ini, jumlah = 0, token = 0 where id in ('_semua', uid) and hari <> hari_ini;
  select * into semua from public.jatah_asisten where id = '_semua' for update;
  select * into milikku from public.jatah_asisten where id = uid for update;
  if milikku.jumlah >= batas_pengguna or semua.jumlah >= batas_semua or semua.token >= batas_token then return null; end if;
  update public.jatah_asisten set jumlah = jumlah + 1 where id in ('_semua', uid);
  return batas_pengguna - milikku.jumlah - 1;
end $$;

-- Setelah AI menjawab: token dijumlahkan, dan jatah pengguna dikembalikan jika asistennya gagal
create function public.catat_pemakaian(uid text, hari_ini text, token_baru bigint, gagal boolean) returns void
language sql security invoker set search_path = '' as $$
  update public.jatah_asisten set token = token + token_baru where id = '_semua' and hari = hari_ini;
  update public.jatah_asisten set jumlah = greatest(jumlah - 1, 0) where id = uid and hari = hari_ini and gagal;
$$;

-- Salin data lama satu pengguna dari Firestore, sekali saja. Hasilnya true jika baru disalin sekarang.
create function public.pindahkan(uid text, profil jsonb, daftar_tugas jsonb, daftar_kantong jsonb, daftar_transaksi jsonb) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  kolom text;
begin
  insert into public.pengguna (id) values (uid) on conflict do nothing;
  perform 1 from public.pengguna where id = uid and dipindahkan is null for update;
  if not found then return false; end if;
  profil := profil - 'id' - 'versi' - 'dipindahkan';
  if profil <> '{}' then
    select string_agg(format('%I', k), ', ') into kolom from jsonb_object_keys(profil) k;
    execute format('update public.pengguna set (%s) = (select %s from jsonb_populate_record(null::public.pengguna, $1)) where id = $2', kolom, kolom)
      using profil, uid;
  end if;
  insert into public.tugas select (jsonb_populate_record(null::public.tugas, x || jsonb_build_object('pengguna', uid))).* from jsonb_array_elements(daftar_tugas) x;
  insert into public.kantong select (jsonb_populate_record(null::public.kantong, x || jsonb_build_object('pengguna', uid))).* from jsonb_array_elements(daftar_kantong) x;
  insert into public.transaksi select (jsonb_populate_record(null::public.transaksi, x || jsonb_build_object('pengguna', uid))).* from jsonb_array_elements(daftar_transaksi) x;
  update public.pengguna set dipindahkan = now(), versi = versi + 1 where id = uid;
  return true;
end $$;

revoke execute on function public.pakai_jatah(text, text, integer, integer, bigint), public.catat_pemakaian(text, text, bigint, boolean),
  public.pindahkan(text, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.pakai_jatah(text, text, integer, integer, bigint), public.catat_pemakaian(text, text, bigint, boolean),
  public.pindahkan(text, jsonb, jsonb, jsonb, jsonb) to service_role;
