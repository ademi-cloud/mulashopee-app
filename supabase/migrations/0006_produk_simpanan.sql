-- Mula Shopee — produk simpanan Kalkulator Caj (Fasa 2)
-- Jalankan sekali dalam Supabase: SQL Editor → New query → tampal → Run. Selamat diulang.
--
-- Setiap pengguna hanya boleh melihat, menambah, mengubah dan memadam produk sendiri.
-- Tiada akses awam. Had 100 produk seorang.

create table if not exists public.saved_products (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 80),
  input          jsonb not null check (jsonb_typeof(input) = 'object'),
  cluster        text not null check (cluster in ('Electronics', 'Fashion', 'FMCG', 'Lifestyle')),
  monthly_orders int  check (monthly_orders between 0 and 1000000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists saved_products_user_id_idx on public.saved_products (user_id);

-- ============================================================
-- Had 100 produk seorang & masa kemas kini
-- ============================================================
create or replace function public.saved_products_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('saved_products:' || new.user_id::text));
  if (select count(*) from public.saved_products where user_id = new.user_id) >= 100 then
    raise exception 'Had 100 produk';
  end if;
  return new;
end $$;

drop trigger if exists saved_products_limit on public.saved_products;
create trigger saved_products_limit before insert on public.saved_products
  for each row execute function public.saved_products_limit();

create or replace function public.saved_products_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.user_id := old.user_id; -- pemilik produk tidak boleh ditukar
  new.created_at := old.created_at;
  return new;
end $$;

drop trigger if exists saved_products_touch on public.saved_products;
create trigger saved_products_touch before update on public.saved_products
  for each row execute function public.saved_products_touch();

-- ============================================================
-- Keselamatan: pengguna urus produk sendiri sahaja
-- ============================================================
alter table public.saved_products enable row level security;

drop policy if exists "baca produk sendiri" on public.saved_products;
create policy "baca produk sendiri" on public.saved_products
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "tambah produk sendiri" on public.saved_products;
create policy "tambah produk sendiri" on public.saved_products
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "ubah produk sendiri" on public.saved_products;
create policy "ubah produk sendiri" on public.saved_products
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "padam produk sendiri" on public.saved_products;
create policy "padam produk sendiri" on public.saved_products
  for delete to authenticated using (user_id = auth.uid());

-- ============================================================
-- SEMAKAN SELEPAS RUN (pilihan)
-- ============================================================
-- select relrowsecurity from pg_class where relname = 'saved_products';   → true
-- select count(*) from pg_policies where tablename = 'saved_products';    → 4
