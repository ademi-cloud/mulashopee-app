# Kalkulator Caj Shopee — Fasa 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman awam `/kalkulator` (tanpa log masuk) yang mengira caj & untung pesanan Shopee, mencari harga jual minimum, dan membandingkan SCP — dengan kadar dari database yang admin kemas kini melalui dashboard.

**Architecture:** Kiraan tulen dalam `lib/kalkulator/` (diuji terhadap oracle salinan logik artifact). Kadar dalam 2 jadual Supabase yang boleh dibaca awam dan ditulis admin sahaja; frontend membaca kadar (dengan kadar lalai terbina jika gagal) dan mengira dalam pelayar.

**Tech Stack:** Vite + React 19 + TypeScript, Supabase (Postgres RLS), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-27-kalkulator-caj-fasa1-design.md`

## Global Constraints

- Tiada jadual ringkasan caj, tiada jadual kadar komisen, tiada butang Rendah/Tengah/Tinggi, tiada petunjuk julat pada halaman.
- Nilai lalai (`DEFAULT_SETTINGS`) = nilai awal migrasi: transaksi 3.78, platform 0.54, SST komisen 8, SCP 5.94, SCP kempen 8.10, had SCP 108, pre-order 2.16, SST pesanan gagal 6, fi pengeluaran 0.12, percuma 3/minggu, seller baru 120 hari / 200 pesanan, disemak `2026-11-26`.
- `default_pct` (mp SCP/bukan, mall SCP/bukan): Electronics 11/13.5, 14/16.5 · Fashion 12.5/15.5, 15.5/18 · FMCG 7.5/8.5, 11/14.5 · Lifestyle 12.5/15, 16/18.5.
- FSF = bundar ke atas(caj pos sebenar **+** rebat), RSF = bundar ke atas(caj pulangan), SST 6% atas FSF+RSF.
- Wajah Mula Shopee (CSS sedia ada, Montserrat); teks BM, "anda"; penafian "Anggaran sahaja. Bukan alat rasmi Shopee."
- `fee_settings` & `commission_rates`: `select` awam, tulis `is_admin()` sahaja. `CLAUDE.md` dikemas kini untuk kecualian ini.

## Review Focus

1. Medan kosong / bukan nombor / negatif → dianggap 0; kuantiti < 1 → 1; tiada `NaN` dipaparkan. → Task 1 test `sanitises empty and negative input`.
2. Baucar melebihi jumlah harga → harga jualan RM0, tiada caj negatif. → Task 1 test `voucher larger than items floors selling at 0`.
3. Sasaran mustahil di "Cari harga jual" (cth. margin 95%) → mesej jelas, bukan gelung/hang. → Task 2 test `priceFor returns null for impossible margin`.
4. Database kadar tidak dapat dibaca → kalkulator tetap berfungsi dengan kadar lalai + nota. → Task 4 test `useFeeRates falls back to defaults on error`.
5. Admin taip 378 untuk 3.78 → borang menolak sebelum simpan, dan database menolak jika terlepas. → Task 3 semakan SQL + Task 5 test `rejects out-of-range transaction pct`.

---

### Task 1: Jenis, kadar lalai, `calculate` + ujian oracle

**Files:**
- Create: `lib/kalkulator/types.ts`, `lib/kalkulator/defaults.ts`, `lib/kalkulator/calc.ts`, `lib/kalkulator/oracle.test-helper.ts`, `lib/kalkulator/calc.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  - `type SellerType = 'mp' | 'mall'`; `type Cluster = 'Electronics' | 'Fashion' | 'FMCG' | 'Lifestyle'`
  - `type FeeSettings = { transactionPct; platformFeeRm; commissionSstPct; scpPct; scpCampaignPct; scpCapRm; preorderPct; uofSstPct; withdrawFeeRm; withdrawFreePerWeek; newSellerDays; newSellerOrders: number; reviewedOn: string }`
  - `type CommissionRate = { sellerType: SellerType; cluster: Cluster; scp: boolean; defaultPct: number }`
  - `type CalcInput = { sellerType: SellerType; price; qty; voucher; ship; cogs; pack; ratePct: number; scp; campaign; preorder; newSeller; exempt: boolean }`
  - `type FeeLine = { key: 'commission' | 'transaction' | 'platform' | 'scp' | 'preorder'; label: string; amount: number; detail: string }`
  - `type CalcResult = { selling: number; qty: number; fees: FeeLine[]; totalFees: number; payout: number; cost: number; profit: number; feePct: number | null; marginPct: number | null }`
- Produces (`defaults.ts`): `DEFAULT_SETTINGS: FeeSettings`, `DEFAULT_RATES: CommissionRate[]` (16), `defaultRate(rates, sellerType, cluster, scp): number`.
- Produces (`calc.ts`): `calculate(input: CalcInput, s: FeeSettings): CalcResult`, `r2(x)`, `up2(x)`, `sanitise(input: CalcInput): CalcInput`.

- [ ] **Step 1:** `oracle.test-helper.ts` = salinan tepat formula `calc()` artifact (tanpa DOM): selling = max(0, price×qty − voucher); komisen r2(selling×rate/100×1.08) (0 jika seller baru & Marketplace, atau dikecualikan); transaksi up2((selling+ship)×0.0378); platform 0.54; SCP r2(min(unit×(kempen?0.081:0.0594),108)×qty); pre-order r2(selling×0.0216); payout r2(selling−total); untung r2(payout−(cogs×qty+pack)). Gunakan `r2`/`up2` artifact persis.
- [ ] **Step 2: Test gagal** `calc.test.ts`:
  - `matches the artifact for <case>` untuk 8 kes: lalai artifact (49.90×1, baucar 5, pos 4.90, kos 20, lain 1, kadar 14), Mall, SCP, SCP+kempen, pre-order, seller baru (mp), seller baru (mall → komisen dikenakan), dikecualikan, kuantiti 3, baucar 0 → `payout`, `totalFees`, `profit` dan setiap `fees[].amount` sama dengan oracle (`toBeCloseTo(x, 2)`).
  - `transaction fee is rounded up`: harga 10.01, pos 0, baucar 0 → transaksi 0.38.
  - `sanitises empty and negative input`: price `NaN`, qty 0, voucher −5 → selling 0, qty 1, tiada `NaN` dalam hasil.
  - `voucher larger than items floors selling at 0`.
  - `feePct and marginPct are null when selling is 0`.
- [ ] **Step 3:** `npm test` → FAIL (modul tiada).
- [ ] **Step 4:** Laksana `types.ts`, `defaults.ts` (nilai Global Constraints), `calc.ts`.
- [ ] **Step 5:** `npm test` → PASS. **Commit** `feat(kalkulator): kiraan caj + ujian oracle`

### Task 2: Cari harga jual, banding SCP, fi lain, cadangan

**Files:**
- Create: `lib/kalkulator/extras.ts`, `lib/kalkulator/extras.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `priceFor(target: { kind: 'rm' | 'pct'; value: number }, input: CalcInput, s: FeeSettings): number | null` — harga **seunit** minimum (RM0.01) supaya `profit ≥ value` (rm) atau `marginPct ≥ value` (pct); carian binari sen dalam [0, 100000]; `null` jika tak tercapai.
  - `compareScp(input, s, rates: CommissionRate[], cluster: Cluster): { without: CalcResult; with: CalcResult; diff: number }` — `with` guna `scp: true` dan kadar `defaultRate(…, true)` jika pengguna belum menukar kadar daripada `defaultRate(…, false)`; selainnya kadar pengguna; `diff = with.profit − without.profit`.
  - `failedOrderFee(actual: number, rebate: number, returnFee: number, s): { fsf; rsf; sst; total: number }` (formula Global Constraints).
  - `withdrawFee(perWeek: number, s): { paid: number; weekly: number; yearly: number }`.
  - `type Suggestion = { id: 'loss' | 'low-margin' | 'high-fees' | 'big-voucher' | 'new-seller'; text: string; action?: { label: string; to: string } }`
  - `suggest(r: CalcResult, input: CalcInput): Suggestion[]` — peraturan spec §5.2 (rugi; margin < 15%; caj > 20% harga jualan; baucar > 10% jumlah harga; seller baru). Maksimum 3, ikut susunan itu. `to`: `'#harga'` (tab Cari harga jual), `'#scp'`, `'/ahli/panduan'`.
- [ ] **Step 1: Test gagal:**
  - `priceFor reaches the RM target`: sasaran RM10 → `calculate({...input, price: p})` untung ≥ 10 dan `price: p − 0.01` < 10.
  - `priceFor reaches the margin target` (20%).
  - `priceFor returns null for impossible margin` (95%).
  - `compareScp diff equals with minus without`.
  - `failedOrderFee adds the rebate and rounds up`: (10.50, 4.50, 6) → fsf 15, rsf 6, sst 1.26, total 22.26.
  - `withdrawFee charges only after free withdrawals`: 5/minggu → paid 2, weekly 0.24, yearly 12.48.
  - `suggest flags a loss first`, `suggest caps at three`, `suggest is empty for a healthy order` (margin 30%, caj 15%, baucar 0).
- [ ] **Step 2:** FAIL → **Step 3:** laksana → **Step 4:** PASS → **Commit** `feat(kalkulator): cari harga, banding SCP, cadangan`

### Task 3: Migrasi `0004_kadar_caj.sql` + `CLAUDE.md`

**Files:**
- Create: `supabase/migrations/0004_kadar_caj.sql`
- Modify: `CLAUDE.md` (Peraturan 3: bacaan awam dibenarkan untuk `products`, `fee_settings`, `commission_rates`)

**Interfaces:**
- Produces: `public.fee_settings` (satu baris `id = 1 check (id = 1)`; lajur snake_case sepadan `FeeSettings`, `reviewed_on date`, setiap lajur nombor dengan `check` had spec §5.1), `public.commission_rates (seller_type text check in ('mp','mall'), cluster text check in (4 kluster), scp boolean, default_pct numeric check 0–40, unique (seller_type, cluster, scp))`. RLS: policy `select using (true)`; policy `all using (is_admin()) with check (is_admin())`. Seed nilai Global Constraints, `on conflict do nothing`.
- [ ] **Step 1:** Tulis SQL (idempotent).
- [ ] **Step 2: Semakan Postgres tempatan** (tiruan auth seperti PR #2): 0001→0004 lulus dan 0004 boleh diulang; `anon` boleh `select` kedua-dua jadual; `authenticated` bukan admin **tidak** boleh `update`; admin boleh; `update fee_settings set transaction_pct = 378` ditolak oleh `check`. Catat hasil dalam mesej commit.
- [ ] **Step 3:** Kemas kini `CLAUDE.md`. **Commit** `feat(kalkulator): migrasi kadar caj`

### Task 4: Halaman awam `/kalkulator`

**Files:**
- Create: `src/lib/feeRates.ts`, `src/lib/feeRates.test.ts`, `src/pages/Calculator.tsx`, `src/components/calc/ProfitTab.tsx`, `src/components/calc/PriceTab.tsx`, `src/components/calc/ScpTab.tsx`, `src/components/calc/OtherFees.tsx`
- Modify: `src/App.tsx` (route awam `/kalkulator`), `src/pages/Landing.tsx` (pautan header + kad "Alat percuma: Kalkulator Caj Shopee"), `src/components/MemberLayout.tsx` (tab **Kalkulator** → `/kalkulator`), `src/styles.css`

**Interfaces:**
- Consumes: Task 1–2; jadual Task 3.
- Produces:
  - `loadFeeRates(client): Promise<{ settings: FeeSettings; rates: CommissionRate[]; fallback: boolean }>` — baca kedua-dua jadual, petakan snake_case → camelCase; mana-mana ralat → `DEFAULT_*` dengan `fallback: true`.
  - `useFeeRates()` — hook React yang memanggil `loadFeeRates(supabase)` sekali.
- [ ] **Step 1: Test gagal** `feeRates.test.ts`: `loadFeeRates maps database rows` (klien palsu); `useFeeRates falls back to defaults on error` (klien palsu yang memulangkan `error`) → `fallback: true`, `settings` = `DEFAULT_SETTINGS`.
- [ ] **Step 2:** FAIL → laksana `feeRates.ts` → PASS.
- [ ] **Step 3:** Laksana halaman: header Mula Shopee (Logo + Log masuk/Ruang Ahli ikut sesi); tab **Kira untung** · **Cari harga jual** (`#harga`) · **Banding SCP** (`#scp`); input disimpan `localStorage` kunci `mulashopee-kalkulator`; pilih kluster/jenis kedai/SCP → isi `ratePct` dengan `defaultRate`; resit (payout besar, bar "ke mana RM pergi", baris caj, untung) + kotak cadangan (`suggest`); `OtherFees` (fi pesanan gagal & pengeluaran); "Kadar disemak: <tarikh>"; nota jika `fallback`; pautan sumber Shopee (artikel 3503, 6799, 16038, 1094, 5161); penafian. `document.title = 'Kalkulator Caj Shopee — Mula Shopee'`.
- [ ] **Step 4:** `npm test`, `npm run build` lulus. Playwright (`page.route` memalsukan `rest/v1/fee_settings` & `rest/v1/commission_rates`; satu larian dengan 500 untuk fallback): screenshot 3 tab di 390px dan 1280px, tanpa log masuk; semak tiada teks "Rendah", "Tengah", "Tinggi" atau "Ringkasan".
- [ ] **Step 5: Commit** `feat(kalkulator): halaman awam /kalkulator`

### Task 5: Borang Kadar Caj di dashboard admin

**Files:**
- Create: `lib/kalkulator/validate.ts`, `lib/kalkulator/validate.test.ts`, `src/components/FeeRatesForm.tsx`
- Modify: `src/pages/AdminDashboard.tsx` (kad di bawah Panduan)

**Interfaces:**
- Consumes: Task 1 (`FeeSettings`, `CommissionRate`), Task 4 (`loadFeeRates`).
- Produces: `validateSettings(s: FeeSettings, rates: CommissionRate[]): string[]` — senarai ralat BM (kosong = sah), had sama spec §5.1, `reviewedOn` tarikh sah `YYYY-MM-DD`.
- [ ] **Step 1: Test gagal:** `rejects out-of-range transaction pct` (378 → ralat menyebut "Fi transaksi"), `rejects commission above 40`, `rejects bad date`, `accepts defaults` (`DEFAULT_SETTINGS`, `DEFAULT_RATES` → `[]`).
- [ ] **Step 2:** FAIL → laksana → PASS.
- [ ] **Step 3:** `FeeRatesForm`: muat dengan `loadFeeRates`, medan untuk setiap tetapan + jadual 16 kadar (Marketplace/Mall × kluster × SCP), tarikh disemak (lalai hari ini bila diubah); **Simpan** → `validateSettings`; jika sah `update fee_settings … where id = 1` dan `upsert commission_rates` melalui Supabase; mesej berjaya/ralat.
- [ ] **Step 4:** Playwright (data & PATCH palsu): screenshot; isi 378 → mesej ralat, tiada panggilan PATCH. **Commit** `feat(kalkulator): borang kadar caj admin`

### Task 6: Pengesahan & PR

- [ ] **Step 1:** `npm test`, `npm run build`, `npx tsc -p functions` lulus; semakan rahsia `git diff origin/main | grep -E "sb_secret_|eyJhbGci|secret=[0-9a-f]{20}|ntn_"` kosong.
- [ ] **Step 2:** Push; buka PR dengan langkah pemilik: jalankan `0004_kadar_caj.sql`; di preview semak angka sama dengan artifact (contoh lalai), ubah satu kadar di dashboard → kalkulator berubah; buka `/kalkulator` dalam incognito (tanpa log masuk).
