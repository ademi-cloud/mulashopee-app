-- Mula Shopee — kadar caj Shopee untuk Kalkulator Caj (awam)
-- Jalankan sekali dalam Supabase: SQL Editor → New query → tampal → Run.
--
-- Kadar caj Shopee ialah maklumat awam: boleh dibaca tanpa log masuk
-- (kecualian yang diluluskan pemilik, 30 Nov 2026). Hanya admin boleh mengubah.

-- ============================================================
-- 1. Tetapan caj (satu baris sahaja)
-- ============================================================
create table if not exists public.fee_settings (
  id                     int primary key default 1 check (id = 1),
  transaction_pct        numeric not null check (transaction_pct between 0 and 20),
  platform_fee_rm        numeric not null check (platform_fee_rm between 0 and 10),
  commission_sst_pct     numeric not null check (commission_sst_pct between 0 and 20),
  scp_pct                numeric not null check (scp_pct between 0 and 30),
  scp_campaign_pct       numeric not null check (scp_campaign_pct between 0 and 30),
  scp_cap_rm             numeric not null check (scp_cap_rm between 0 and 1000),
  preorder_pct           numeric not null check (preorder_pct between 0 and 20),
  uof_sst_pct            numeric not null check (uof_sst_pct between 0 and 20),
  withdraw_fee_rm        numeric not null check (withdraw_fee_rm between 0 and 10),
  withdraw_free_per_week int     not null check (withdraw_free_per_week between 0 and 20),
  new_seller_days        int     not null check (new_seller_days between 0 and 1000),
  new_seller_orders      int     not null check (new_seller_orders between 0 and 10000),
  reviewed_on            date    not null,
  updated_at             timestamptz not null default now()
);

insert into public.fee_settings (id, transaction_pct, platform_fee_rm, commission_sst_pct, scp_pct, scp_campaign_pct,
  scp_cap_rm, preorder_pct, uof_sst_pct, withdraw_fee_rm, withdraw_free_per_week, new_seller_days, new_seller_orders, reviewed_on)
values (1, 3.78, 0.54, 8, 5.94, 8.10, 108, 2.16, 6, 0.12, 3, 120, 200, '2026-11-26')
on conflict (id) do nothing;

-- ============================================================
-- 2. Kadar komisen anggaran (diisi bila pengguna memilih kluster)
-- ============================================================
create table if not exists public.commission_rates (
  seller_type text    not null check (seller_type in ('mp', 'mall')),
  cluster     text    not null check (cluster in ('Electronics', 'Fashion', 'FMCG', 'Lifestyle')),
  scp         boolean not null,
  default_pct numeric not null check (default_pct between 0 and 40),
  primary key (seller_type, cluster, scp)
);

insert into public.commission_rates (seller_type, cluster, scp, default_pct) values
  ('mp', 'Electronics', true, 11),    ('mp', 'Electronics', false, 13.5),
  ('mp', 'Fashion', true, 12.5),      ('mp', 'Fashion', false, 15.5),
  ('mp', 'FMCG', true, 7.5),          ('mp', 'FMCG', false, 8.5),
  ('mp', 'Lifestyle', true, 12.5),    ('mp', 'Lifestyle', false, 15),
  ('mall', 'Electronics', true, 14),  ('mall', 'Electronics', false, 16.5),
  ('mall', 'Fashion', true, 15.5),    ('mall', 'Fashion', false, 18),
  ('mall', 'FMCG', true, 11),         ('mall', 'FMCG', false, 14.5),
  ('mall', 'Lifestyle', true, 16),    ('mall', 'Lifestyle', false, 18.5)
on conflict (seller_type, cluster, scp) do nothing;

-- ============================================================
-- 3. Keselamatan: baca awam, tulis admin sahaja
-- ============================================================
alter table public.fee_settings     enable row level security;
alter table public.commission_rates enable row level security;

drop policy if exists "semua boleh baca tetapan caj" on public.fee_settings;
create policy "semua boleh baca tetapan caj" on public.fee_settings for select using (true);
drop policy if exists "admin urus tetapan caj" on public.fee_settings;
create policy "admin urus tetapan caj" on public.fee_settings
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "semua boleh baca kadar komisen" on public.commission_rates;
create policy "semua boleh baca kadar komisen" on public.commission_rates for select using (true);
drop policy if exists "admin urus kadar komisen" on public.commission_rates;
create policy "admin urus kadar komisen" on public.commission_rates
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- SEMAKAN SELEPAS RUN (pilihan)
-- ============================================================
-- select * from public.fee_settings;                 → 1 baris, transaction_pct 3.78
-- select count(*) from public.commission_rates;      → 16
