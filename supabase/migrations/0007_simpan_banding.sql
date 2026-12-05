-- Mula Shopee — simpan banding (pilihan B) bersama produk Kalkulator
-- Jalankan sekali dalam Supabase: SQL Editor → New query → tampal → Run. Selamat diulang.
--
-- Menambah lajur `compare` pada saved_products. Keselamatan (RLS) tidak berubah:
-- pengguna hanya boleh melihat/mengubah produk sendiri.

alter table public.saved_products add column if not exists compare jsonb;

-- Had saiz data (elak data besar disimpan): input & compare masing-masing < 16 KB.
alter table public.saved_products drop constraint if exists saved_products_compare_check;
alter table public.saved_products add constraint saved_products_compare_check
  check (compare is null or (jsonb_typeof(compare) = 'object' and pg_column_size(compare) < 16384));

alter table public.saved_products drop constraint if exists saved_products_input_size_check;
alter table public.saved_products add constraint saved_products_input_size_check
  check (pg_column_size(input) < 16384);

-- ============================================================
-- SEMAKAN SELEPAS RUN (pilihan)
-- ============================================================
-- select column_name from information_schema.columns where table_name = 'saved_products' and column_name = 'compare';  → 1 baris
