# Kalkulator Caj Shopee — Fasa 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kos iklan (ROAS), tab Banding 2 senario dengan pesanan sebulan, simpan produk (daftar percuma) + halaman Produk saya, dan kongsi ke WhatsApp tanpa kos/untung.

**Architecture:** Logik tulen dalam `lib/kalkulator/` (ROAS dalam `calculate`, `compare.ts`, `share.ts`); produk tersimpan dalam jadual Supabase `saved_products` dengan RLS milik sendiri; UI dalam `src/` menggunakan semula InputPanel & hasil Fasa 1.

**Tech Stack:** Vite + React 19 + TypeScript, Supabase (Postgres RLS, Auth), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-05-kalkulator-fasa2-design.md`

## Global Constraints

- ROAS kosong/0 → semua hasil sama tepat seperti Fasa 1 (ujian oracle sedia ada kekal lulus tanpa diubah).
- Kos iklan sepesanan = `r2(selling / roas)`.
- Mesej kongsi (tepat): `Shopee potong {jumlah caj} ({caj%}) untuk jualan {harga jualan} saya 😮 Kira caj produk anda percuma di Mula Shopee: {asal}/kalkulator?ref=wa` — tiada kos barang, untung, margin atau kos iklan.
- `saved_products`: RLS `user_id = auth.uid()` untuk select/insert/update/delete; tiada akses awam; had 100 seorang; nama 1–80 aksara.
- `next` selepas log masuk hanya laluan dalaman yang bermula dengan satu `/` (bukan `//`).
- Teks BM, "anda"; jenama Mula Shopee; kunci pelayar produk sementara `mulashopee-kalkulator-pending`.

## Review Focus

1. ROAS 0, negatif atau kosong → tiada kos iklan, tiada `NaN`/`Infinity`. → Task 1 test `roas zero or negative means no ads`.
2. Pesanan sebulan 0, perpuluhan atau kosong di Banding → tiada pembahagian dengan 0; `needed` null bila untung sepesanan ≤ 0. → Task 2 tests `needed is null when the other scenario loses money`, `zero orders treated as blank`.
3. Pengguna klik Simpan dua kali / produk sementara wujud tapi log masuk gagal → tiada pendua, produk sementara kekal sehingga berjaya disimpan. → Task 5 test `pending product is removed only after a successful save`.
4. `next=//evil.com` atau `next=https://…` → diabaikan, pergi ke `/ahli`. → Task 5 test `safeNext rejects external targets`.
5. Produk tersimpan dari versi lama (tanpa `roas`/`msme`) → dibuka tanpa ralat. → Task 6 test `old saved input opens with defaults`.

---

### Task 1: Kos iklan (ROAS)

**Files:** Modify `lib/kalkulator/types.ts`, `lib/kalkulator/calc.ts`, `lib/kalkulator/calc.test.ts`, `src/components/calc/InputPanel.tsx`, `src/components/calc/ProfitTab.tsx`, `src/lib/calcStorage.ts`

**Interfaces:** Produces `CalcInput.roas?: number`; `CalcResult.adsCost: number` (0 bila tiada); `profit = payout − cost − adsCost`; `marginPct` ikut `profit` baharu.

- [ ] **Step 1: Test gagal:** `roas 8 costs 12.5% of selling` (selling 44.90 → adsCost 5.61, profit turun 5.61); `roas zero or negative means no ads` (0, −3, NaN → adsCost 0, semua nilai finite); `oracle cases still match with roas blank` (sedia ada — tidak diubah); `priceFor accounts for ads` (sasaran RM10 dengan ROAS 8 → harga lebih tinggi daripada tanpa ROAS).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Laksana dalam `calc.ts` (`sanitise`: roas bukan finite atau ≤ 0 → 0). InputPanel: fieldset **Iklan** dengan medan `roas` ("ROAS Shopee Ads (pilihan)", petunjuk "Dari Seller Centre > Shopee Ads. Cth: ROAS 8 = kos iklan 12.5% jualan"). ProfitTab: baris "Kos iklan (ROAS x)" selepas Kos barang bila `adsCost > 0`; warna bar `#7c3aed`. `START.input.roas = 0`.
- [ ] **Step 4:** `npm test`, `npm run build` → PASS. **Commit** `feat(kalkulator): kos iklan ROAS`

### Task 2: Logik banding senario

**Files:** Create `lib/kalkulator/compare.ts`, `lib/kalkulator/compare.test.ts`

**Interfaces:**
- Consumes: `calculate`, `defaultRate`, `compareScp` (logik kadar SCP).
- Produces:
  - `type Scenario = { label: string; input: CalcInput; cluster: Cluster }`
  - `toggleScp(a: Scenario, rates): Scenario` (label "Dengan SCP"/"Tanpa SCP"; kadar ikut peraturan `compareScp`)
  - `toMall(a: Scenario, rates): Scenario` (label "Shopee Mall"; `sellerType 'mall'`, `newSeller/msme false`, kadar `defaultRate(mall, cluster, scp)`)
  - `withPrice(a: Scenario, price: number): Scenario` (label "Harga RMx")
  - `compareScenarios(a: Scenario, b: Scenario, ordersA: number | null, ordersB: number | null, s: FeeSettings): CompareResult`
  - `type CompareResult = { a: CalcResult; b: CalcResult; monthlyA: number | null; monthlyB: number | null; winner: 'a' | 'b' | 'sama'; diffPerOrder: number; diffMonthly: number | null; needed: { who: 'a' | 'b'; orders: number | null } | null }` — `winner` ikut sebulan jika kedua-dua diisi, jika tidak ikut sepesanan; `needed` hanya bila tepat satu pesanan diisi: `ceil(sebulanDiketahui / untungSepesananSatuLagi)`, `null` jika untung itu ≤ 0.
- [ ] **Step 1: Test gagal** (contoh pemilik, Fashion, RM50, kos 20+1, pos 0, baucar 0):
  - `marketplace 200 vs mall 250 → mall wins by 572.50` (untung 18.20 / 16.85; sebulan 3640 / 4212.50).
  - `only A orders → mall needs 217`.
  - `product A 300 vs B 40` (A RM25 kos 15+1 Lifestyle 15% → 3.46 → 1038; B RM80 kos 40+1 → 22.47 → 898.80; winner a).
  - `needed is null when the other scenario loses money`.
  - `zero orders treated as blank`, `no orders compares per order`.
  - `toMall turns off new seller and msme`, `toggleScp twice returns to the original rate`.
- [ ] **Step 2:** FAIL → **Step 3:** laksana → **Step 4:** PASS → **Commit** `feat(kalkulator): banding senario`

### Task 3: Tab Banding (UI)

**Files:** Create `src/components/calc/CompareTab.tsx`; Delete `src/components/calc/ScpTab.tsx`; Modify `src/pages/Calculator.tsx`, `lib/kalkulator/extras.ts` (`suggest`: `#scp` → `#banding`, label "Banding"), `src/styles.css`

**Interfaces:** Consumes Task 2. `CompareTab({ a: Scenario, rates, settings, saved: SavedProduct[] | null, initialB?: Scenario })` — butang **Tukar SCP · Tukar ke Mall · Tukar harga** (medan harga) **· Produk tersimpan** (senarai; jika tidak log masuk → pautan "Log masuk untuk guna produk tersimpan"), medan pesanan sebulan A & B, dua lajur, ayat keputusan, nota anggaran. Lalai B = Tukar SCP.
- [ ] **Step 1:** Laksana. Tab ketiga = "Banding" (`#banding`; `#scp` dipetakan ke `#banding` untuk pautan lama). Pesanan sebulan A disimpan dalam keadaan kalkulator (`ordersA`, `ordersB`).
- [ ] **Step 2:** `npm test`, `npm run build` lulus. Playwright: setiap butang menukar lajur B; contoh Marketplace 200 vs Mall 250 memaparkan "RM572.50"; kosongkan B → "217 pesanan". **Commit** `feat(kalkulator): tab Banding`

### Task 4: Migrasi `0006_produk_simpanan.sql`

**Files:** Create `supabase/migrations/0006_produk_simpanan.sql`

**Interfaces:** Produces `public.saved_products` seperti Global Constraints + spec §5.3; trigger `before insert` menolak jika pengguna sudah ada 100 produk (`raise exception 'Had 100 produk'`); `updated_at` dikemas kini oleh trigger `before update`.
- [ ] **Step 1:** Tulis SQL (idempotent).
- [ ] **Step 2: Postgres tempatan:** 0001→0006 lulus; 0006 boleh diulang; pengguna X insert/select/update/delete produk sendiri; pengguna Y tidak nampak/ubah/padam produk X; anon tiada akses (`select` → 0 baris, `insert` → ralat); insert ke-101 ditolak; nama kosong ditolak. **Commit** `feat(kalkulator): migrasi produk simpanan`

### Task 5: Simpan produk + aliran daftar

**Files:** Create `src/lib/savedProducts.ts`, `src/lib/savedProducts.test.ts`, `src/components/calc/SaveProduct.tsx`; Modify `src/pages/Login.tsx` (sokong `?next=`), `src/pages/Calculator.tsx`

**Interfaces:**
- `type SavedProduct = { id: string; name: string; input: CalcInput; cluster: Cluster; monthlyOrders: number | null; updatedAt: string }`
- `listProducts(client) / saveProduct(client, p: { name; input; cluster; monthlyOrders }) / updateProduct(client, id, patch) / deleteProduct(client, id)` — klien Supabase sebagai parameter (mudah diuji).
- `safeNext(next: string | null): string` — laluan dalaman sahaja, selainnya `'/ahli'`.
- `readPending() / writePending(p) / clearPending()` — kunci `mulashopee-kalkulator-pending`.
- `savePendingIfAny(client): Promise<'saved' | 'none' | 'error'>` — simpan, kemudian `clearPending()` hanya bila berjaya.
- [ ] **Step 1: Test gagal:** `safeNext rejects external targets` (`//evil.com`, `https://x`, `javascript:` → `/ahli`; `/kalkulator` dikekalkan); `pending product is removed only after a successful save` (klien palsu gagal → pending kekal, `'error'`; berjaya → dibuang, `'saved'`); `saveProduct maps to snake_case row`; `listProducts maps rows and fills missing input fields`.
- [ ] **Step 2:** FAIL → laksana → PASS.
- [ ] **Step 3:** UI `SaveProduct`: butang **Simpan produk** → medan nama (lalai "Produk RMx") → log masuk: `saveProduct` + mesej "Disimpan"; tetamu: `writePending` + mesej daftar + butang "Daftar percuma" → `/login?daftar=1&next=/kalkulator`. `Calculator` memanggil `savePendingIfAny` sekali bila ada sesi. Login: selepas berjaya pergi ke `safeNext(next)` (keutamaan: `next` → `state.from` → `/ahli`); pautan pengesahan email kekal ke Site URL.
- [ ] **Step 4:** Playwright (data palsu): tetamu Simpan → `/login?daftar=1&next=%2Fkalkulator`; sesi palsu + pending → POST `saved_products` sekali, mesej "Produk disimpan". **Commit** `feat(kalkulator): simpan produk`

### Task 6: Halaman Produk saya

**Files:** Create `src/pages/SavedProducts.tsx`; Modify `src/App.tsx` (`/kalkulator/produk` dalam `RequireAuth`, tanpa MemberLayout), `src/pages/Calculator.tsx` (pautan header "Produk saya" bila log masuk; terima `location.state` `{ load?: SavedProduct; compareWith?: SavedProduct }`), `src/lib/calcStorage.ts`

**Interfaces:** Consumes Task 5 & `calculate`. `sortProducts(list, settings): { product; result; monthly: number | null }[]` dalam `src/lib/savedProducts.ts` — ikut `monthly` menurun, yang `null` di bawah ikut nama.
- [ ] **Step 1: Test gagal:** `sortProducts puts monthly profit first and blanks last`; `old saved input opens with defaults` (input tanpa `roas`/`msme`/`campaign` → dimuat tanpa ralat melalui `parseSaved`-gaya penggabungan dengan `START.input`).
- [ ] **Step 2:** FAIL → laksana → PASS.
- [ ] **Step 3:** Halaman: senarai (nama, harga, untung sepesanan, medan pesanan sebulan → `updateProduct` bila berubah, untung sebulan), **Buka** → `/kalkulator` dengan `state.load`, **Banding** → `/kalkulator#banding` dengan `state.compareWith`, **Padam** (pengesahan `confirm`), keadaan kosong dengan pautan ke kalkulator.
- [ ] **Step 4:** Playwright: susunan betul, Buka memuat harga, Banding memaparkan produk sebagai B, Padam menghantar DELETE. **Commit** `feat(kalkulator): halaman Produk saya`

### Task 7: Kongsi ke WhatsApp

**Files:** Create `lib/kalkulator/share.ts`, `lib/kalkulator/share.test.ts`; Modify `src/components/calc/ProfitTab.tsx`

**Interfaces:** `shareMessage(r: CalcResult, origin: string): string` (teks tepat Global Constraints; caj% 1 titik perpuluhan; harga jualan = `r.selling`); `whatsappUrl(text): string` = `https://wa.me/?text=` + `encodeURIComponent`.
- [ ] **Step 1: Test gagal:** `message has fees and link only` (mengandungi jumlah caj, caj%, harga jualan, `/kalkulator?ref=wa`); `message never contains cost, profit, margin or ads` (kes kos 20, ROAS 8 → tiada "untung", "kos", nilai untung, nilai kos iklan); `whatsapp url encodes the text`.
- [ ] **Step 2:** FAIL → laksana → PASS.
- [ ] **Step 3:** ProfitTab: butang **Kongsi ke WhatsApp** (pautan `target=_blank`) + **Salin mesej** (`navigator.clipboard`, mesej "Disalin").
- [ ] **Step 4:** Playwright: href butang = `whatsappUrl(...)` dan tiada nilai untung di dalamnya. **Commit** `feat(kalkulator): kongsi ke WhatsApp`

### Task 8: Pengesahan & PR

- [ ] **Step 1:** `npm test`, `npm run build`, `npx tsc -p functions` lulus; semakan rahsia `git diff origin/main | grep -E "sb_secret_[A-Za-z0-9]|eyJhbGci[A-Za-z0-9]|ntn_[A-Za-z0-9]"` kosong.
- [ ] **Step 2:** Push; buka PR (gh api) dengan langkah pemilik: jalankan `0006_produk_simpanan.sql`; di preview cuba ROAS, Banding (4 butang), Simpan sebagai tetamu → daftar/log masuk → produk muncul di Produk saya, Kongsi ke WhatsApp. Ringkasan mudah baca dalam Notion (di bawah MulaShopee App).
