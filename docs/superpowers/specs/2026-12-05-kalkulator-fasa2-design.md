# Reka bentuk: Kalkulator Caj Shopee — Fasa 2 (banding, simpan produk, kos iklan, kongsi)

Tarikh: 5 Dis 2026 · Status: **menunggu approve pemilik**

## 1. Tujuan

Fasa 2 menjadikan kalkulator **funnel** (orang daftar untuk simpan produk) dan **marketing percuma**
(kongsi ke WhatsApp), sambil menjawab tiga soalan "berbaloi ke?" pemilik:

1. **SCP atau tidak** — untung dengan vs tanpa Cashback Programme.
2. **Marketplace atau tukar ke Mall** — berbaloi ke tukar, dengan jangkaan jualan.
3. **Produk laris vs produk margin tinggi** — mana patut di-push selepas semua caj & iklan.

Pemilik akan membuat konten cara guna kalkulator untuk menarik peniaga Shopee masuk ke app.

## 2. Matlamat, bukan-matlamat, anti-matlamat

**Matlamat**
- **Kos iklan (ROAS):** input pilihan; kos iklan sepesanan = harga jualan ÷ ROAS; masuk dalam untung
  di semua tab (Kira untung, Cari harga jual, Banding).
- **Tab Banding** (ganti "Banding SCP"): Senario A = produk semasa; Senario B dari butang cepat
  **Tukar SCP · Tukar ke Mall · Tukar harga · Produk tersimpan**. Pesanan sebulan (pilihan) untuk A & B:
  - kedua-dua diisi → untung sebulan setiap satu + pemenang + beza;
  - satu diisi → **pesanan diperlukan** oleh satu lagi untuk sama untung;
  - kosong → banding untung sepesanan sahaja.
- **Simpan produk** (perlu daftar percuma) ke database; halaman **Produk saya** `/kalkulator/produk`:
  senarai disusun ikut untung sebulan (jika pesanan sebulan diisi), dengan Buka · Banding · Padam.
- **Kongsi ke WhatsApp (pilihan A):** mesej caj Shopee sahaja + pautan kalkulator. **Tiada kos atau untung.**

**Bukan matlamat (Fasa 2)**
- Banding lebih daripada 2 senario. Kongsi kiraan penuh. Gambar untuk kongsi.
- Statistik penggunaan / pendaftaran di dashboard (Fasa 3).
- Import jualan dari Shopee.

**Anti-matlamat**
- Mesej kongsi mendedahkan kos barang, untung atau margin seller.
- Seller nampak produk tersimpan seller lain.
- Produk yang diisi sebelum daftar hilang selepas daftar/log masuk.
- Angka Kira untung sedia ada berubah apabila ROAS kosong (mesti sama seperti Fasa 1).

## 3. Kekangan

- `CLAUDE.md`: RLS wajib; jadual baru tidak boleh `using (true)`; satu PR; ujian wajib.
- Pendaftaran perlu pengesahan email (Supabase) — pengguna mungkin kembali melalui pautan email.
- Kalkulator tetap boleh digunakan tanpa log masuk (Fasa 1 tidak berubah untuk tetamu).

## 4. Pendekatan

**Simpan produk:**

| | Pendekatan | Keputusan |
|---|---|---|
| **A1** | **Database app (Supabase), ikut akaun** | **Dipilih** (pemilik) — berfungsi merentas peranti; nilai sebenar untuk daftar |
| A2 | Pelayar sahaja | Ditolak — tiada sebab untuk daftar |

**Bentuk banding:**

| | Pendekatan | Keputusan |
|---|---|---|
| **B1** | **Tab Banding (2 senario, butang cepat) + halaman Produk saya** | **Dipilih** (pemilik) — jelas di telefon, mudah dibuat konten |
| B2 | Banding 3–5 senario | Ditolak — sesak di telefon |

## 5. Reka bentuk

### 5.1 Kos iklan (ROAS)
- `CalcInput.roas?: number` (0 / kosong = tiada iklan). Medan dalam InputPanel bahagian baru **Iklan**:
  "ROAS Shopee Ads (pilihan)", petunjuk "Dari Seller Centre > Shopee Ads. Cth: ROAS 8 = kos iklan 12.5% jualan".
- `adsCost = roas > 0 ? r2(selling / roas) : 0`. `CalcResult.adsCost`; `profit = payout − kos barang − adsCost`;
  `marginPct` ikut untung baru. Baris resit "Kos iklan (ROAS x)" di bawah Kos barang; warna bar sendiri.
- `priceFor` dan `suggest` automatik mengambil kira (kos iklan naik dengan harga).
- ROAS kosong → hasil sama tepat seperti Fasa 1 (ujian oracle sedia ada kekal lulus).

### 5.2 Banding (`lib/kalkulator/compare.ts`)
- Pembina senario B: `toggleScp(a, rates, cluster)` (logik kadar seperti `compareScp`), `toMall(a, rates, cluster)`
  (Mall, kadar anggaran Mall, seller baru & MSME dimatikan), `withPrice(a, price)`, produk tersimpan (input penuh).
- `compareScenarios(a, b, ordersA?, ordersB?, s)` → `{ a: CalcResult, b: CalcResult, monthlyA?, monthlyB?,
  winner: 'a' | 'b' | 'sama', diffPerOrder, diffMonthly?, needed?: { who: 'a' | 'b', orders: number | null } }`.
  - `needed`: bila hanya satu pesanan diisi → `ceil(untungSebulanYangDiketahui ÷ untungSepesananSatuLagi)`;
    `null` jika untung sepesanan satu lagi ≤ 0 ("tidak untung").
- UI `CompareTab`: label senario (cth. "A: Marketplace", "B: Mall"), dua lajur ringkas (untung sepesanan,
  sebulan), ayat keputusan, dan nota "Anggaran; jualan sebenar bergantung pada banyak faktor".
- Lalai B = **Tukar SCP** (kekalkan perangai tab lama). Pautan cadangan `#scp` → `#banding`.

### 5.3 Simpan produk (migrasi `0006_produk_simpanan.sql`)
- `saved_products`: `id uuid pk default gen_random_uuid()`, `user_id uuid not null default auth.uid()
  references auth.users on delete cascade`, `name text check (length 1–80)`, `input jsonb not null`,
  `cluster text check in (4 kluster)`, `monthly_orders int null check (0–1000000)`,
  `created_at`, `updated_at`. Indeks pada `user_id`.
- RLS: `select / insert / update / delete` hanya `user_id = auth.uid()` (insert `with check`). Tiada akses awam.
  Had 100 produk seorang (trigger `before insert`).
- `lib`/`src`: `listProducts()`, `saveProduct(name, input, cluster, orders)`, `updateProduct`, `deleteProduct`
  melalui Supabase (RLS menjaga akses).

**Aliran funnel:**
1. Kalkulator → butang **Simpan produk** → minta nama produk.
2. Tetamu: simpan sementara dalam pelayar (`mulashopee-kalkulator-pending`), mesej
   "Daftar percuma untuk simpan produk anda di mana-mana peranti" → `/login?daftar=1&next=/kalkulator`.
3. Selepas log masuk (terus, atau melalui pautan pengesahan email kemudian kembali ke `/kalkulator`),
   produk sementara disimpan automatik + mesej "Produk disimpan". Kemudian dibuang dari pelayar.
- Log masuk menyokong `next` (hanya laluan dalaman bermula `/`, untuk elak redirect luar).

**Halaman Produk saya** `/kalkulator/produk` (perlu log masuk): senarai (nama, harga, untung sepesanan,
pesanan sebulan boleh diubah terus, untung sebulan), disusun ikut untung sebulan (yang kosong di bawah),
butang **Buka** (muat ke kalkulator), **Banding** (jadi Senario B), **Padam** (dengan pengesahan).
Pautan dari header kalkulator ("Produk saya" bila log masuk).

### 5.4 Kongsi ke WhatsApp
- Butang **Kongsi ke WhatsApp** dalam tab Kira untung → `https://wa.me/?text=<mesej>`:
  > "Shopee potong {jumlah caj} ({caj%}) untuk jualan {harga jualan} saya 😮 Kira caj produk anda percuma di Mula Shopee: {asal}/kalkulator?ref=wa"
- Butang **Salin mesej** sebagai sandaran. Fungsi tulen `shareMessage(result, origin)` — ujian memastikan
  tiada kos barang, untung, margin atau kos iklan dalam mesej.

## 6. Ujian
- Vitest: ROAS (kosong = Fasa 1 sama; ROAS 8 → 12.5%; masuk `priceFor`), `compareScenarios` (contoh pemilik:
  Marketplace RM18.20 × 200 vs Mall RM16.85 × 250 → Mall +RM572.50; hanya A diisi → Mall perlu 217;
  Produk A RM3.46 × 300 vs B RM22.47 × 40; B tidak untung → null), pembina senario, `shareMessage`,
  `next` selamat.
- Migrasi 0006 pada PostgreSQL tempatan: pengguna nampak/ubah/padam produk sendiri sahaja; anon tiada akses;
  had 100.
- Playwright (data palsu): Banding (4 butang), aliran tetamu Simpan → login dengan `next`, produk sementara
  disimpan selepas log masuk, Produk saya (susunan, Buka, Banding, Padam), pautan WhatsApp tanpa kos.
- Preview: pemilik uji dengan akaun sebenar.

## 7. Diserahkan kepada pembina
Susun atur tepat, teks kecil, warna kos iklan dalam bar, cara meminta nama produk (prompt kecil dalam halaman).

## 8. Bahagian pemilik
Jalankan `0006_produk_simpanan.sql`, uji di preview, merge.

## 9. Tambahan selepas ujian pemilik (5 Dis 2026, diluluskan)
- **Simpan banding:** Simpan di tab Banding menyimpan A + B + pesanan sebulan kedua-dua (lajur `compare jsonb`, migrasi `0007_simpan_banding.sql`, had saiz 16 KB untuk `input` & `compare`).
  Produk saya memaparkan rekod banding (⚖️) dengan A & B, pesanan sebulan boleh diubah, dan keputusan. Buka → tab Banding dengan A, B dan pesanan yang sama.
- **Mesej WhatsApp:** emoji dibuang (dipaparkan sebagai "�" di WhatsApp): `… untuk jualan {harga jualan} saya. Kira caj produk anda …`.
