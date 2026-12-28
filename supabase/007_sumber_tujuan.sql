-- Kantong dan aset yang dihitung untuk satu tujuan tabungan, contoh: ["idKantong", "aset:BTC"]. Kosong = semuanya. Aman dijalankan ulang.
alter table public.tujuan add column if not exists sumber jsonb
  check (case when jsonb_typeof(sumber) = 'array' then jsonb_array_length(sumber) between 1 and 100 else sumber is null end);
create or replace trigger batasi before insert or update on public.tujuan for each row execute function privat.batasi(200, 4000, 0);
notify pgrst, 'reload schema';
