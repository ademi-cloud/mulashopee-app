-- ============================================================
-- 0008 — Dashboard Corong (Fasa 3)
-- Pelawat → daftar → baca panduan percuma → berbayar → coaching,
-- ikut sumber (?ref=), tempoh, aktiviti kalkulator, panduan popular.
-- Selamat dijalankan semula (idempotent).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Acara pelawat tanpa nama (ditulis oleh /api/track, service role)
--    Tiada IP / user agent / email. Satu baris sehari bagi
--    (pelawat, acara, halaman) — hari ikut waktu Malaysia.
-- ------------------------------------------------------------
create table if not exists public.site_events (
  id          bigint generated always as identity primary key,
  day         date not null default ((now() at time zone 'Asia/Kuala_Lumpur')::date),
  at          timestamptz not null default now(),
  visitor_id  uuid not null,
  event       text not null check (event in ('visit', 'calc_use', 'save', 'share_wa')),
  page        text not null check (page in ('kalkulator', 'landing', 'login', 'panduan', 'lain')),
  ref         text not null check (ref ~ '^[a-z0-9_-]{1,30}$')
);
create unique index if not exists site_events_daily_uniq on public.site_events (visitor_id, event, page, day);
create index if not exists site_events_day_idx on public.site_events (day);

alter table public.site_events enable row level security;
-- Tiada policy: anon/authenticated tiada akses langsung.
revoke all on public.site_events from anon, authenticated;
grant select, insert on public.site_events to service_role;

-- ------------------------------------------------------------
-- 2. Sumber daftar pada profil
-- ------------------------------------------------------------
alter table public.profiles add column if not exists signup_ref text;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  r text := lower(trim(coalesce(new.raw_user_meta_data ->> 'ref', '')));
begin
  insert into public.profiles (id, email, full_name, is_member, signup_ref)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    exists (select 1 from public.orders o
            where lower(o.email) = lower(new.email) and o.status = 'paid'),
    case when r ~ '^[a-z0-9_-]{1,30}$' then r else 'terus' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ------------------------------------------------------------
-- 3. Bacaan panduan (pertama kali sahaja)
-- ------------------------------------------------------------
create table if not exists public.guide_reads (
  user_id        uuid not null references auth.users (id) on delete cascade,
  lesson_id      bigint not null references public.lessons (id) on delete cascade,
  first_read_at  timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index if not exists guide_reads_first_read_idx on public.guide_reads (first_read_at);
-- Status percuma pada masa dibaca, supaya kiraan tidak berubah jika panduan kemudian ditukar percuma ↔ berbayar.
alter table public.guide_reads add column if not exists was_free boolean;
update public.guide_reads g set was_free = (l.product is null)
from public.lessons l where l.id = g.lesson_id and g.was_free is null;

alter table public.guide_reads enable row level security;
-- Tiada policy: tulis hanya melalui mark_guide_read, baca hanya melalui funnel_summary.
revoke all on public.guide_reads from anon, authenticated;

-- Rekod bacaan jika pengguna memang boleh membaca panduan itu (syarat sama seperti guide_body).
create or replace function public.mark_guide_read(p_id bigint)
returns void
language sql volatile security definer set search_path = public
as $$
  insert into public.guide_reads (user_id, lesson_id, was_free)
  select auth.uid(), l.id, (l.product is null)
  from public.lessons l
  where l.id = p_id
    and auth.uid() is not null
    and l.kind = 'panduan'
    and (
      public.is_admin()
      or (l.published and (l.product is null or public.has_product(l.product)))
    )
  on conflict do nothing;
$$;

revoke execute on function public.mark_guide_read(bigint) from public, anon;
grant execute on function public.mark_guide_read(bigint) to authenticated;

-- ------------------------------------------------------------
-- 4. Ringkasan corong untuk admin
--    Setiap langkah dikira dalam tempoh (tarikh Malaysia).
--    Admin dan sumber 'test…' dikecualikan di semua langkah.
-- ------------------------------------------------------------
create or replace function public.funnel_summary(p_from date, p_to date)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  tz constant text := 'Asia/Kuala_Lumpur';
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin sahaja' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'tempoh tidak sah' using errcode = '22023';
  end if;

  with
  admin_emails as (
    select lower(email) as e from public.profiles where is_admin
  ),
  ev as (
    select visitor_id, event, page, ref
    from public.site_events
    where day between p_from and p_to and ref not like 'test%'
  ),
  -- Satu sumber bagi setiap pelawat: sumber bukan 'terus' yang pertama dalam tempoh, jika ada.
  s_visit as (
    select distinct on (e.visitor_id) e.visitor_id, e.ref
    from public.site_events e
    where e.event = 'visit' and e.day between p_from and p_to and e.ref not like 'test%'
    order by e.visitor_id, (e.ref = 'terus'), e.at
  ),
  s_signup as (
    select p.id, coalesce(p.signup_ref, 'sebelum rekod') as ref
    from public.profiles p
    where not p.is_admin
      and (p.created_at at time zone tz)::date between p_from and p_to
  ),
  s_read as (
    select g.user_id, coalesce(p.signup_ref, 'sebelum rekod') as ref
    from public.guide_reads g
    join public.lessons l on l.id = g.lesson_id and l.kind = 'panduan'
    join public.profiles p on p.id = g.user_id and not p.is_admin
    where coalesce(g.was_free, l.product is null)
    group by g.user_id, p.signup_ref
    having (min(g.first_read_at) at time zone tz)::date between p_from and p_to
  ),
  buyers as (
    select distinct lower(o.email) as e,
           (o.product = 'coaching') as is_coaching
    from public.orders o
    where o.status = 'paid'
      and o.email is not null
      and o.product in ('toolkit', 'ads-advanced', 'affiliate-advanced', 'coaching')
      and (o.paid_at at time zone tz)::date between p_from and p_to
      and lower(o.email) not in (select e from admin_emails)
  ),
  buyers_ref as (
    select b.e, b.is_coaching,
           coalesce((select coalesce(p.signup_ref, 'sebelum rekod')
                     from public.profiles p where lower(p.email) = b.e
                     order by p.created_at limit 1), 'tanpa akaun') as ref
    from buyers b
  ),
  s_paid as (select distinct e, ref from buyers_ref where not is_coaching),
  s_coach as (select distinct e, ref from buyers_ref where is_coaching),
  all_rows as (
    select ref, 1 as v, 0 as s, 0 as r, 0 as p, 0 as c from s_visit
    union all select ref, 0, 1, 0, 0, 0 from s_signup
    union all select ref, 0, 0, 1, 0, 0 from s_read
    union all select ref, 0, 0, 0, 1, 0 from s_paid
    union all select ref, 0, 0, 0, 0, 1 from s_coach
  ),
  by_src as (
    select ref, sum(v)::int as visitors, sum(s)::int as signups, sum(r)::int as readers,
           sum(p)::int as paid, sum(c)::int as coaching
    from all_rows
    where ref not like 'test%'
    group by ref
    order by visitors desc, signups desc, ref
    limit 20  -- jadual ringkas; sumber kecil/palsu tidak memenuhi skrin
  ),
  guides as (
    select l.id, l.title, count(*)::int as readers
    from public.guide_reads g
    join public.lessons l on l.id = g.lesson_id and l.kind = 'panduan'
    join public.profiles p on p.id = g.user_id and not p.is_admin
    where (g.first_read_at at time zone tz)::date between p_from and p_to
      and coalesce(p.signup_ref, '') not like 'test%'
    group by l.id, l.title
    order by readers desc, l.title
    limit 5
  )
  select jsonb_build_object(
    'stages', jsonb_build_object(
      'visitors', (select count(distinct visitor_id) from s_visit),
      'signups',  (select count(*) from s_signup where ref not like 'test%'),
      'readers',  (select count(*) from s_read where ref not like 'test%'),
      'paid',     (select count(distinct e) from s_paid where ref not like 'test%'),
      'coaching', (select count(distinct e) from s_coach where ref not like 'test%')
    ),
    'by_source', coalesce((select jsonb_agg(to_jsonb(b) order by b.visitors desc, b.signups desc, b.ref) from by_src b), '[]'::jsonb),
    'calc', jsonb_build_object(
      'calc_use', (select count(distinct visitor_id) from ev where event = 'calc_use'),
      'save',     (select count(distinct visitor_id) from ev where event = 'save'),
      'share_wa', (select count(distinct visitor_id) from ev where event = 'share_wa'),
      'pages', jsonb_build_object(
        'kalkulator', (select count(distinct visitor_id) from ev where event = 'visit' and page = 'kalkulator'),
        'landing',    (select count(distinct visitor_id) from ev where event = 'visit' and page = 'landing'),
        'login',      (select count(distinct visitor_id) from ev where event = 'visit' and page = 'login'),
        'panduan',    (select count(distinct visitor_id) from ev where event = 'visit' and page = 'panduan'),
        'lain',       (select count(distinct visitor_id) from ev where event = 'visit' and page = 'lain')
      )
    ),
    'top_guides', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title, 'readers', g.readers)
                                             order by g.readers desc, g.title) from guides g), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke execute on function public.funnel_summary(date, date) from public, anon;
grant execute on function public.funnel_summary(date, date) to authenticated;

-- ============================================================
-- SEMAKAN SELEPAS RUN (pilihan — jalankan satu demi satu)
-- ============================================================
-- (a) Jadual baru:  select count(*) from public.site_events;   → 0 (atau lebih)
-- (b) Lajur baru:   select column_name from information_schema.columns
--                   where table_name = 'profiles' and column_name = 'signup_ref';  → 1 baris
-- (c) Data uji preview (?ref=test):
--                   select event, page, ref from public.site_events
--                   where ref like 'test%' order by at desc limit 20;
