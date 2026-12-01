-- Mula Shopee — diskaun fi SCP untuk seller MSME (Kalkulator Caj)
-- Jalankan sekali dalam Supabase: SQL Editor → New query → tampal → Run.
--
-- Mulai 14 Ogos 2026: seller Marketplace dengan ≤ 200 pesanan dan GMV ≤ RM3,000
-- (bulan lepas) mendapat diskaun 3% atas fi SCP. Ditafsir sebagai 3 mata peratus
-- sebelum SST (5.5% → 2.5%, 7.5% → 4.5%) — keputusan pemilik 1 Dis 2026.
-- Boleh diubah di Dashboard → Kadar Caj Shopee.

alter table public.fee_settings
  add column if not exists scp_msme_discount_pct numeric not null default 3
  check (scp_msme_discount_pct between 0 and 10);
