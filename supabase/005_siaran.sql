-- Sinkronisasi seketika: setiap versi datanya naik, perangkat lain yang sedang terbuka diberi tahu lewat Supabase Realtime.
-- Yang dikirim hanya nomor versinya. Isinya tetap diambil lewat aturan akses di 001_awal.sql.
-- kanal = alamat siaran acak milik satu akun, hanya bisa dibaca pemiliknya. Aman dijalankan ulang.
alter table public.pengguna add column if not exists kanal text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

create or replace function privat.siarkan_versi() returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  begin
    perform realtime.send(jsonb_build_object('versi', new.versi), 'versi', new.kanal, false);
  exception when others then
    raise warning 'Siaran gagal: %', sqlerrm;   -- datanya tetap tersimpan
  end;
  return null;
end $f$;
revoke all on function privat.siarkan_versi() from public, anon, authenticated;

create or replace trigger siarkan_versi after update of versi on public.pengguna
  for each row when (new.versi is distinct from old.versi) execute function privat.siarkan_versi();
