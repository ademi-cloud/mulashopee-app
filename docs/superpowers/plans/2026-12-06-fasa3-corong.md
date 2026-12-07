# Fasa 3 — Dashboard Corong Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rekod lawatan & aktiviti tanpa nama, kaitkan sumber dengan daftar/bacaan/jualan, dan paparkan corong ikut sumber & tempoh dalam dashboard admin.

**Architecture:** Pelayar hantar acara ke Cloudflare Function `/api/track` yang menulis `site_events` dengan service role (sekali sehari setiap pelawat/acara/halaman). Sumber pertama disimpan dalam pelayar dan dihantar semasa daftar ke `profiles.signup_ref`. Bacaan panduan direkod melalui RPC `mark_guide_read`. Dashboard membaca satu RPC admin `funnel_summary`.

**Tech Stack:** Vite + React 19 + TS, Supabase Postgres (RLS, RPC), Cloudflare Pages Functions, Vitest, Playwright, PostgreSQL 16 tempatan.

**Spec:** `docs/superpowers/specs/2026-12-06-fasa3-corong-design.md`

## Global Constraints

- Tiada IP, user agent, nama atau email tetamu disimpan; `visitor_id` tidak disimpan pada profil.
- `site_events` & `guide_reads`: RLS hidup, **tiada policy**; tulis hanya service role / RPC; baca hanya `funnel_summary` (semak `is_admin()`).
- Ref: huruf kecil, `^[a-z0-9_-]{1,30}$`; tiada/tidak sah → `terus`; first-touch tidak ditimpa.
- Acara: `visit | calc_use | save | share_wa`; halaman: `kalkulator | landing | login | panduan | lain`.
- Satu baris sehari bagi `(visitor_id, event, page, day)`; `day` = tarikh Asia/Kuala_Lumpur.
- Dikecualikan di semua langkah: profil `is_admin` (dan jualan/bacaan berkaitan email admin) dan sumber bermula `test`.
- Kunci pelayar: `mulashopee-visitor`, `mulashopee-ref`, `mulashopee-no-track`.
- Rekod acara tidak pernah menyekat atau merosakkan UI (ralat diabaikan).
- Teks BM, "anda". Tempoh: 7 hari · 30 hari · Bulan ini.

## Review Focus

1. `?ref=TikTok`, `?ref=../x`, ref 40 aksara → `tiktok`, ditolak, ditolak (tidak pernah sampai DB tidak sah). → Task 1 `normalizeRef`.
2. `/api/track` tidak dapat dihubungi / disekat adblock → kalkulator, simpan & kongsi tetap berfungsi. → Task 4 test `track never throws`.
3. Langkah sebelumnya 0 → peratus `–`, bukan `NaN%`/`Infinity%`. → Task 5 `conversionPct`.
4. Admin buka app / baca panduan / beli dengan email admin → tidak masuk angka. → Task 3 SQL test `admin excluded`; Task 4 test `admin browser sends nothing`.
5. Sempadan tempoh mengikut waktu Malaysia (acara 00:30 MYT = 16:30 UTC hari sebelumnya) → masuk hari Malaysia yang betul. → Task 3 SQL test `day uses Malaysia date`; Task 5 `periodRange`.

---

### Task 1: Helper sumber & pelawat

**Files:** Create `lib/corong/ref.ts`, `lib/corong/ref.test.ts`

**Interfaces:**
- Produces:
  - `normalizeRef(raw: string | null | undefined): string | null` — trim, huruf kecil, padan `^[a-z0-9_-]{1,30}$` atau `null`.
  - `pageOf(pathname: string): Page` — `type Page = 'kalkulator' | 'landing' | 'login' | 'panduan' | 'lain'`; `/kalkulator*`→kalkulator, `/`→landing, `/login`→login, `/ahli/panduan*`→panduan.
  - `type TrackEvent = 'visit' | 'calc_use' | 'save' | 'share_wa'`; `EVENTS`, `PAGES` arrays.
  - `captureRef(kv: KV, search: string): string` — simpan ref sah dari `search` ke `mulashopee-ref` hanya jika kosong; pulangkan ref tersimpan atau `'terus'`.
  - `visitorId(kv: KV, uuid: () => string): string` — baca/jana `mulashopee-visitor`.
  - `type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`.

- [ ] **Step 1: Test gagal:** `normalizeRef` (`' TikTok '`→`'tiktok'`, `'ig_2026'`→`'ig_2026'`, `'../x'`→null, `'a'.repeat(31)`→null, `''`→null); `pageOf` (`/kalkulator/produk`→kalkulator, `/`→landing, `/ahli/panduan/12`→panduan, `/admin`→lain); `captureRef keeps first touch` (`?ref=tiktok` lalu `?ref=ig` → `'tiktok'`); `captureRef without ref` → `'terus'` dan tiada simpan; `captureRef ignores invalid`; `visitorId is stable` (panggilan kedua tidak menjana baru).
- [ ] **Step 2:** `npx vitest run lib/corong` → FAIL (modul tiada).
- [ ] **Step 3:** Laksana.
- [ ] **Step 4:** PASS. **Commit** `feat(corong): helper sumber & pelawat`

### Task 2: Function `/api/track`

**Files:** Create `lib/corong/track.ts`, `lib/corong/track.test.ts`, `functions/api/track.ts`

**Interfaces:**
- Consumes: Task 1 `EVENTS`, `PAGES`, `normalizeRef`; `serviceHeaders` dari `lib/panduan/supabase.ts`.
- Produces:
  - `parseTrack(text: string): { ok: true; row: { visitor_id: string; event: TrackEvent; page: Page; ref: string } } | { ok: false; status: 400 | 413 }` — > 1024 bait → 413; bukan JSON / UUID tidak sah / acara atau halaman bukan dalam senarai → 400; ref tidak sah → `'terus'`.
  - `onRequestPost` → 204 bila berjaya (atau bila Supabase gagal — log sahaja), 400/413 bila ditolak. Tulis `POST {SUPABASE_URL}/rest/v1/site_events?on_conflict=visitor_id,event,page,day` dengan `Prefer: resolution=ignore-duplicates,return=minimal`.
  - Env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (sedia ada).

- [ ] **Step 1: Test gagal** (`parseTrack`): sah → row; `ref: 'TikTok'` → `'tiktok'`; `ref: '<script>'` → `'terus'`; `visitor_id: 'abc'` → 400; `event: 'buy'` → 400; `page: 'admin'` → 400; badan 2000 bait → 413; `'not json'` → 400.
- [ ] **Step 2:** FAIL → **Step 3:** laksana `lib/corong/track.ts` dan `functions/api/track.ts` (hanya POST; sumber nilai rahsia daripada `env`, tiada dalam kod).
- [ ] **Step 4:** `npm test`, `npx tsc -p functions` → PASS. **Commit** `feat(corong): function /api/track`

### Task 3: Migrasi `0008_corong.sql`

**Files:** Create `supabase/migrations/0008_corong.sql`

**Interfaces:** Produces seperti spec §5.5:
- `site_events` (lajur & check dalam Global Constraints; `day date not null default (now() at time zone 'Asia/Kuala_Lumpur')::date`; unik `(visitor_id, event, page, day)`; indeks `(day)`).
- `profiles.signup_ref text`; `handle_new_user` menyalin `raw_user_meta_data->>'ref'` yang lulus regex (huruf kecil), selainnya `'terus'`. Kekalkan logik sedia ada (`is_member`).
- `guide_reads (user_id uuid references auth.users on delete cascade, lesson_id bigint references lessons on delete cascade, first_read_at timestamptz default now(), primary key (user_id, lesson_id))`.
- `mark_guide_read(p_id bigint) returns void` — `security definer`; tiada kesan jika `auth.uid()` null atau panduan tidak boleh dibaca (syarat sama seperti `guide_body`); `on conflict do nothing`. `grant execute` kepada `authenticated` sahaja.
- `funnel_summary(p_from date, p_to date) returns jsonb` — `security definer`; `raise exception` jika bukan `is_admin()`. Bentuk:
  `{ stages: {visitors, signups, readers, paid, coaching}, by_source: [{ref, visitors, signups, readers, paid, coaching}], calc: {calc_use, save, share_wa, pages: {kalkulator, landing, login, panduan, lain}}, top_guides: [{id, title, readers}] }`.
  Pelawat/calc = `count(distinct visitor_id)` dalam `day between p_from and p_to`, ref tidak bermula `test`. Daftar = profil bukan admin `created_at` (tarikh MYT) dalam tempoh, sumber = `coalesce(signup_ref,'sebelum rekod')`. Pembaca = pengguna bukan admin yang bacaan panduan **percuma** pertama dalam tempoh. Berbayar = email unik jualan `paid`, `product in ('toolkit','ads-advanced','affiliate-advanced')`, `paid_at` (MYT) dalam tempoh, email bukan admin; sumber = profil sama email atau `'tanpa akaun'`. Coaching sama dengan `product='coaching'`. Sumber bermula `test` dikecualikan di semua langkah. `top_guides` = 5 teratas pembaca unik (semua panduan) dalam tempoh.
- RLS hidup pada `site_events` & `guide_reads`, tiada policy; `revoke all` dari `anon, authenticated` pada kedua-dua jadual.

- [ ] **Step 1:** Tulis SQL (idempotent: `if not exists`, `create or replace`, `drop … if exists`).
- [ ] **Step 2: PostgreSQL tempatan** 0001→0008 lulus & 0008 boleh diulang. Ujian SQL:
  - anon & authenticated: `select`/`insert` `site_events` dan `guide_reads` → ralat permission.
  - `funnel_summary` sebagai pengguna biasa → ralat; sebagai admin → jsonb.
  - insert acara sama dua kali sehari (service role) → 1 baris; `day uses Malaysia date` (`at` 16:30 UTC → hari MYT berikutnya melalui default dengan `set timezone`/masa ditetapkan).
  - daftar dengan metadata `ref='TikTok'` → `signup_ref='tiktok'`; `ref='../x'` → `'terus'`.
  - `mark_guide_read`: panduan percuma → 1 baris (ulang → masih 1); berbayar tidak dibeli → 0; anon → 0.
  - data contoh: 3 pelawat (tiktok×2, terus), 2 daftar (tiktok, terus), 1 pembaca, 1 jualan toolkit (tiktok), 1 coaching, plus admin yang baca & beli dan pelawat `test` → angka tepat; `admin excluded`.
- [ ] **Step 3: Commit** `feat(corong): migrasi 0008`

### Task 4: Rekod dalam app

**Files:** Create `src/lib/track.ts`, `src/lib/track.test.ts`, `src/components/Tracker.tsx`; Modify `src/App.tsx` (letak `<Tracker />`), `src/pages/Calculator.tsx` (`calc_use` sekali bila `patch`/`rateContext` pertama), `src/components/calc/SaveProduct.tsx` (`save` selepas berjaya/pending), `src/components/calc/ProfitTab.tsx` (`share_wa` pada Kongsi & Salin), `src/pages/Login.tsx` (signUp `options.data.ref = currentRef()`), `src/lib/auth.tsx` (bila `profile.is_admin` → set `mulashopee-no-track`), `src/pages/GuidePage.tsx` (`supabase.rpc('mark_guide_read', { p_id })` selepas isi berjaya dimuat; ralat diabaikan).

**Interfaces:**
- Consumes: Task 1 helpers, Task 2 endpoint, Task 3 RPC.
- Produces: `track(event: TrackEvent, page: Page, deps?: { kv?: KV; send?: (url: string, body: string) => void }): void` — tidak hantar jika `mulashopee-no-track`; badan `{visitor_id, event, page, ref}`; `send` lalai = `navigator.sendBeacon` atau `fetch(…, {method:'POST', keepalive:true})`; semua ralat ditelan. `currentRef(kv?): string`.
- `Tracker`: pada setiap perubahan `location.pathname` → `captureRef(location.search)` dan `track('visit', pageOf(pathname))`; tiada visit untuk `/admin`.

- [ ] **Step 1: Test gagal:** `track sends ref and visitor`; `admin browser sends nothing`; `track never throws` (`send` melempar ralat → tiada ralat keluar); `currentRef defaults to terus`.
- [ ] **Step 2:** FAIL → laksana → PASS.
- [ ] **Step 3:** Playwright (data palsu, pintas `**/api/track`): buka `/kalkulator?ref=tiktok` → 1 `visit` ref tiktok; ubah harga → `calc_use` sekali; Kongsi → `share_wa`; Simpan → `save`; buka `/?ref=ig` kemudian → ref kekal `tiktok`; daftar → metadata `ref: 'tiktok'`; `/api/track` membalas 500 → UI tiada ralat. **Commit** `feat(corong): rekod lawatan & aktiviti`

### Task 5: Dashboard Corong

**Files:** Create `src/lib/funnel.ts`, `src/lib/funnel.test.ts`, `src/components/FunnelCard.tsx`; Modify `src/pages/AdminDashboard.tsx`, `src/styles.css`

**Interfaces:**
- Consumes: Task 3 `funnel_summary` jsonb.
- Produces: `type Period = '7d' | '30d' | 'month'`; `periodRange(p: Period, todayMyt: string): { from: string; to: string }` (7d = hari ini dan 6 hari sebelum; month = 1hb hingga hari ini); `todayMyt(now?: Date): string`; `conversionPct(cur: number, prev: number): string` (`prev<=0` → `'–'`, selainnya 1 titik perpuluhan + `%`); `loadFunnel(client, p): Promise<FunnelData>` (`FunnelData` = bentuk jsonb Task 3, camelCase tidak perlu).
- `FunnelCard`: butang tempoh; 5 baris corong dengan bar & peratus; nota "Anggaran: setiap langkah dikira dalam tempoh dipilih (bukan mengikut kumpulan orang yang sama)."; jadual ikut sumber (disusun ikut pelawat); baris kalkulator (mengira · simpan · kongsi); 5 panduan popular; kad "Pautan untuk konten" (medan kod sumber → `${origin}/kalkulator?ref=<kod dinormalkan>` + butang Salin); keadaan ralat "Data corong belum tersedia (jalankan 0008_corong.sql)".

- [ ] **Step 1: Test gagal:** `periodRange` (`'7d','2026-12-06'` → `2026-11-30..2026-12-06`; `'month'` → `2026-12-01..2026-12-06`; `'30d'` → `2026-11-07..2026-12-06`); `todayMyt` (`2026-12-05T16:30:00Z` → `'2026-12-06'`); `conversionPct(58, 96)` → `'60.4%'`, `(5, 0)` → `'–'`; `loadFunnel` memanggil `rpc('funnel_summary', {p_from, p_to})`.
- [ ] **Step 2:** FAIL → laksana → PASS.
- [ ] **Step 3:** Playwright (admin palsu, RPC palsu): corong, peratus, sumber, tempoh menukar parameter RPC, panduan popular, butang salin pautan, telefon 390px tidak melimpah. **Commit** `feat(corong): dashboard corong`

### Task 6: Pengesahan & PR

- [ ] `npm test`, `npm run build`, `npx tsc -p functions` lulus; semakan rahsia `git diff origin/main | grep -E "sb_secret_[A-Za-z0-9]|eyJhbGci[A-Za-z0-9]|ntn_[A-Za-z0-9]"` kosong.
- [ ] Reviewer bebas akhir (model paling berkebolehan); betulkan Critical/Important dengan TDD.
- [ ] Push; PR (gh api) dengan langkah pemilik: jalankan `0008_corong.sql`; di preview buka `…/kalkulator?ref=test`, daftar akaun ujian, baca panduan percuma; semak dashboard terbuka tanpa ralat (angka `test` sengaja dikecualikan kerana preview & live berkongsi database) dan sahkan rekod dengan SQL `select event, page, ref from site_events where ref like 'test%' order by at desc limit 20;`; merge. Ringkasan mudah baca di Notion.
