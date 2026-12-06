# Reka bentuk: Fasa 3 — Dashboard Corong (lawatan → daftar → panduan → berbayar → coaching)

Tarikh: 6 Dis 2026 · Status: **menunggu approve pemilik**

## 1. Tujuan

Pemilik mahu tahu **berapa ramai yang masuk** dan berapa yang akhirnya menjadi:
1. peserta login (daftar akaun),
2. "student ebook percuma" = **pengguna yang membuka sekurang-kurangnya satu panduan percuma**,
3. student berbayar (AI Toolkit / rakaman Ads Advanced / Affiliate Advanced),
4. servis coaching.

Tujuannya menilai sama ada kalkulator dan **konten pemilik** (TikTok, IG, WhatsApp, dll.) membawa orang
sampai ke jualan, dan konten/sumber mana paling berkesan.

## 2. Matlamat, bukan-matlamat, anti-matlamat

**Matlamat** (pemilik pilih semua 1–5):
1. **Sumber:** pautan dengan `?ref=<kod>` (cth. `?ref=tiktok`, `?ref=ig`, `?ref=wa`). Corong dipecahkan ikut sumber.
2. **Tempoh:** 7 hari · 30 hari · bulan ini.
3. **Peratus tukar** antara setiap langkah corong.
4. **Aktiviti kalkulator:** mengira, simpan produk, kongsi WhatsApp.
5. **5 panduan paling banyak dibaca.**

**Bukan matlamat:** analitik penuh (masa di halaman, peranti, lokasi, laluan klik); data masa nyata;
eksport CSV; atribusi berbilang sentuhan; Google Analytics / alat luar.

**Anti-matlamat (gagal walaupun "berfungsi"):**
- Menyimpan data peribadi pelawat (IP, user agent, email, nama) untuk tetamu.
- Jadual dibuka untuk tulisan/bacaan awam (melanggar `CLAUDE.md`).
- Kalkulator jadi perlahan atau rosak jika rekod gagal (rekod mesti senyap & tidak menyekat).
- Angka admin sendiri mencemarkan data.

## 3. Kekangan
- `CLAUDE.md`: RLS wajib + policy ketat dalam migrasi sama; default tiada akses; `security definer` mesti semak `auth.uid()` / `is_admin()`; service key hanya dalam `functions/`.
- Pemilik jalankan migrasi sendiri (`0008_corong.sql`).
- Jualan dipadankan dengan email (`orders.email` ↔ `profiles.email`), produk dalam `orders.product`.

## 4. Pendekatan

| | Pendekatan | Keputusan |
|---|---|---|
| **A** | **Rekod sendiri dalam Supabase melalui Cloudflare Function `/api/track`** (service role menulis) | **Dipilih** (pemilik) — corong lengkap ikut sumber di satu tempat, jadual tidak dibuka awam |
| B | Pelayar tulis terus ke Supabase (policy insert awam) | Ditolak — melanggar "database jangan buka public", mudah diisi data palsu |
| C | Alat luar (Cloudflare Web Analytics / GA) untuk lawatan | Ditolak — tidak boleh disambung dengan daftar & jualan ikut sumber; cookie pihak ketiga (GA) |

## 5. Reka bentuk

### 5.1 Pengenalan pelawat & sumber (pelayar)
- `visitor_id`: UUID rawak dijana sekali, disimpan `localStorage` (`mulashopee-visitor`). Bukan data peribadi.
- **Sumber pertama (first touch):** bila URL ada `?ref=`, kod dinormalkan (huruf kecil, `a-z0-9-_`, maks 30 aksara;
  tidak sah → diabaikan) dan disimpan `localStorage` (`mulashopee-ref`) **hanya jika belum ada**. Tiada ref → `terus`.
  Semua acara pelawat itu membawa sumber pertama ini. *(Keputusan pembina: first-touch, konsisten untuk atribusi.)*
- **Tangkap `?ref=` di semua halaman** (sekali di peringkat app, bukan hanya `/` dan `/kalkulator`), supaya pautan konten ke
  `/login`, `/ahli/panduan/…` dsb. tetap merekod sumber. *(Keputusan pembina.)*
- Admin tidak dikira: bila admin log masuk, pelayar tandakan `mulashopee-no-track`; pelayar bertanda tidak menghantar acara.

### 5.2 Acara yang direkod (`/api/track`)
| Acara | Bila | Halaman |
|---|---|---|
| `visit` | buka mana-mana halaman awam (sekali sehari setiap halaman) | `kalkulator`, `landing` (`/`), `login`, `panduan` (`/ahli/panduan*`), `lain` |
| `calc_use` | pertama kali pengguna mengubah sebarang input kalkulator dalam lawatan | `kalkulator` |
| `save` | produk/banding berjaya disimpan (atau disimpan sementara sebagai tetamu) | `kalkulator` |
| `share_wa` | tekan Kongsi ke WhatsApp atau Salin mesej | `kalkulator` |

- Pelayar hantar `POST /api/track` `{ visitor_id, event, page, ref }` dengan `navigator.sendBeacon`/`fetch keepalive`;
  ralat diabaikan (tidak menyekat UI).
- Function: sahkan bentuk (UUID, senarai acara/halaman tetap, ref dinormalkan), saiz badan ≤ 1 KB, kemudian tulis
  dengan service role. **Satu baris sehari bagi setiap (pelawat, acara, halaman)** — indeks unik + `on conflict do nothing`.
  Ini mengira *pelawat unik yang melakukan X setiap hari* dan menghadkan kesan spam.
- Tiada IP, user agent atau cookie disimpan.

### 5.3 Pautan pelawat → akaun
- Semasa daftar, `Login` hantar `ref` dalam metadata daftar. `handle_new_user` menyalin ke lajur baru
  `profiles.signup_ref` (dinormalkan; tiada → `terus`).
- **`visitor_id` tidak disimpan pada profil** — tidak diperlukan oleh corong, dan elak sejarah tetamu dikaitkan dengan email.
  *(Keputusan pembina.)*
- Pembelian dipadankan ke profil melalui email → mewarisi `signup_ref`. Pembeli tanpa akaun → sumber `tanpa akaun`.
- Pengguna sedia ada (sebelum Fasa 3) → `signup_ref` kosong → dipaparkan sebagai `sebelum rekod`.

### 5.4 Bacaan panduan
- Jadual `guide_reads (user_id, lesson_id, first_read_at)`, PK `(user_id, lesson_id)`.
- RPC `mark_guide_read(p_id)` (`security definer`): semak `auth.uid()` tidak kosong dan pelajaran wujud, `kind='panduan'`,
  diterbitkan dan boleh dibaca pengguna itu (logik sama seperti `guide_body`); `insert … on conflict do nothing`.
  Dipanggil oleh `GuidePage` selepas isi panduan berjaya dimuat.

### 5.5 Database (`0008_corong.sql`)
- `site_events`: `id bigint identity`, `day date not null default current_date (Asia/Kuala_Lumpur)`, `at timestamptz default now()`,
  `visitor_id uuid not null`, `event text check in (4 acara)`,
  `ref text not null check (ref ~ '^[a-z0-9_-]{1,30}$')`, `page text check in ('kalkulator','landing','login','panduan','lain')`; unik `(visitor_id, event, page, day)`; indeks `(day)`.
- `profiles`: tambah `signup_ref text`; kemas kini `handle_new_user`.
- `guide_reads` seperti 5.4.
- **RLS:** `site_events` dan `guide_reads` — RLS hidup, **tiada policy** (tiada akses terus untuk anon/authenticated).
  Tulis: service role (`site_events`) dan RPC `mark_guide_read` (`guide_reads`). Baca: hanya melalui RPC admin.
- RPC `funnel_summary(p_from date, p_to date)` (`security definer`, **semak `is_admin()`**, selainnya ralat) → jsonb:
  - `stages`: pelawat unik (`visit`, mana-mana halaman), daftar (profil bukan admin dicipta dalam tempoh), baca panduan
    percuma (pengguna dengan `first_read_at` pertama bagi panduan percuma dalam tempoh), berbayar (email unik dengan jualan
    `paid` produk `toolkit|ads-advanced|affiliate-advanced` dalam tempoh), coaching (email unik jualan `paid` `coaching`).
  - `by_source`: angka yang sama bagi setiap sumber.
  - `calc`: pelawat unik `calc_use`, `save`, `share_wa`; dan pelawat unik ikut halaman.
  - **Data pemilik/ujian dikecualikan di semua langkah** *(keputusan pembina)*: profil `is_admin` (dan jualan/bacaan yang
    emailnya milik admin), serta sumber yang bermula dengan `test` (cth. `?ref=test` semasa uji preview).
  - `top_guides`: 5 panduan dengan pembaca unik terbanyak dalam tempoh (tajuk + bilangan).
- Peratus tukar dikira di UI: langkah ÷ langkah sebelumnya. **Nota pada skrin:** "Anggaran: setiap langkah dikira dalam tempoh
  dipilih (bukan mengikut kumpulan orang yang sama)". *(Keputusan pembina: kiraan ikut aktiviti dalam tempoh — mudah difahami
  dan cukup untuk banding sumber/konten.)*

### 5.6 Dashboard (AdminDashboard, bahagian baru "Corong")
```
Corong  [7 hari] [30 hari] [Bulan ini]
Pelawat        1,240  ███████████████████
Daftar           96   ██  7.7%
Baca panduan     58   █   60.4%
Berbayar          6       10.3%
Coaching          1       16.7%
Nota: anggaran ikut tempoh.

Ikut sumber      Pelawat  Daftar  Panduan  Berbayar  Coaching
tiktok             620      52       31        4        1
wa                 210      18       12        1        0
terus              410      26       15        1        0

Kalkulator: 530 mengira · 74 simpan · 41 kongsi WhatsApp
Panduan popular: 1. … (34)  2. … (21) …
```
- Juga kad kecil "Pautan untuk konten": contoh `…/kalkulator?ref=tiktok` dengan butang salin (kod bebas ditaip pemilik).

## 6. Ujian
- Vitest: normalkan ref (`TikTok` → `tiktok`, `../x` / terlalu panjang → ditolak), first-touch tidak ditimpa, admin tidak
  hantar acara, pengesahan badan `/api/track` (UUID, acara/halaman tidak sah → 400, > 1 KB → 413), peratus tukar (÷0 → `–`).
- Migrasi 0008 pada PostgreSQL tempatan: anon/authenticated tiada akses terus ke `site_events`/`guide_reads`;
  `funnel_summary` ditolak untuk bukan admin; acara berulang sehari → satu baris; `mark_guide_read` menolak panduan berbayar
  yang tidak dibeli; `handle_new_user` menyimpan ref (visitor_id tidak disimpan); angka corong betul untuk data contoh.
- Playwright (data palsu): `?ref=tiktok` → acara dihantar dengan ref; Kongsi/Simpan menghantar acara; dashboard memaparkan
  corong, sumber, tempoh dan panduan popular.
- Preview: pemilik buka pautan `?ref=test`, daftar akaun ujian, baca panduan, semak dashboard.

## 7. Diserahkan kepada pembina
Susun atur tepat dashboard, warna bar, teks kecil, cara memanggil acara dalam komponen, nama fail helper.

## 8. Bahagian pemilik
Jalankan `0008_corong.sql`; tiada rahsia baru (guna `SUPABASE_SERVICE_ROLE_KEY` sedia ada di Cloudflare); mula guna
pautan `?ref=` dalam konten; uji di preview; merge.
