# Reka bentuk: Susunan Panduan (kad panduan dahulu, bab kemudian)

Tarikh: 9 Dis 2026 · Status: **menunggu approve pemilik**

## 1. Tujuan

Halaman Panduan sekarang memaparkan setiap modul sebagai tajuk dan **semua bab** terus di bawahnya. Pemilik akan
menambah banyak lagi panduan, jadi muka depan akan jadi panjang dan sukar dilayari.

Pemilik mahu: **muka depan hanya kad panduan** (satu kad bagi setiap panduan/modul). Klik kad → baru nampak senarai bab.

## 2. Matlamat, bukan-matlamat, anti-matlamat

**Matlamat**
1. Muka depan `/ahli/panduan`: satu kad bagi setiap panduan — nama, label (Percuma / Berbayar / Dimiliki),
   penerangan 1–2 ayat, bilangan bab, ikon kunci jika belum dibeli. *(Cadangan pembina, dipersetujui pemilik.)*
2. Klik kad yang terbuka → halaman panduan dengan senarai bab (seperti senarai sekarang, untuk satu panduan sahaja).
3. Klik kad berkunci → terus nampak kotak beli (produk, harga, butang Buka/beli). *(Pilihan pemilik: tunjuk butang beli.)*
4. Penerangan & susunan kad ditulis dalam **Notion**, dalam database baru "Senarai Panduan". *(Pilihan pemilik: A.)*
5. Halaman bab: pautan kembali ke panduannya (bukan ke muka depan).

**Bukan matlamat:** gambar kulit kad; carian; kemajuan bacaan (bab dibaca/belum); perubahan halaman Video;
perubahan isi bab atau cara menulis bab.

**Anti-matlamat**
- Panduan berbayar terbuka kepada bukan pembeli (isi bab mesti kekal melalui `guide_body`).
- Bab yang sudah diterbitkan hilang dari app kerana Senarai Panduan belum diisi.
- Pemilik perlu menaip semula semua bab sedia ada.

## 3. Kekangan
- `CLAUDE.md`: jadual baru wajib RLS + policy ketat dalam migrasi yang sama; tiada `using (true)`; pemilik jalankan migrasi.
- Terbitan Cloudflare: had 50 subrequest bagi setiap request (pelan percuma).
- `NOTION_TOKEN` hanya dalam Cloudflare Functions.

## 4. Pendekatan (dipilih pemilik: A)

| | Di mana penerangan kad ditulis | Keputusan |
|---|---|---|
| **A** | **Database Notion baru "Senarai Panduan"** (Nama, Penerangan, Susunan), disalin ke jadual app `guide_modules` semasa terbit | **Dipilih** — kemas, senang ditambah (cth. gambar kulit) |
| B | "Ringkasan" bab pertama dijadikan penerangan kad | Ditolak — berubah sendiri bila bab disusun semula |
| C | Ditaip di dashboard admin app | Ditolak — kandungan berpecah dua tempat |

## 5. Reka bentuk

### 5.1 Notion
- Database baru **"Senarai Panduan"** di bawah halaman MulaShopee App:
  `Nama` (tajuk), `Penerangan` (teks, 1–2 ayat), `Susunan` (nombor, susunan kad).
- Database bab ("Panduan Mula Shopee") **tidak berubah**: lajur `Modul` kekal. Kad dipadankan dengan
  **nama yang sama** (`Modul` bab = `Nama` dalam Senarai Panduan). *(Keputusan pembina: tiada data bab perlu dipindah;
  dropdown Modul mengelak salah taip. Kos: bila menukar nama modul, tukar di kedua-dua tempat — dashboard memberi amaran.)*
- Pembina mengisi Senarai Panduan dengan modul sedia ada (1. Mula Jual, 2. Jualan Pertama, 2. Marketing Tools)
  dengan Penerangan kosong; pemilik menulis penerangan.
- Integrasi Notion app mesti diberi akses ke database baru (jika tidak diwarisi dari halaman induk).

### 5.2 Database app (`0009_senarai_panduan.sql`)
- Jadual `guide_modules`: `id bigint identity`, `notion_page_id text unique not null`, `title text unique not null`,
  `description text not null default ''`, `sort int not null default 0`, `updated_at timestamptz default now()`.
- RLS hidup. Policy: **baca** untuk pengguna log masuk (`auth.uid() is not null`) — sama tahap dengan senarai tajuk
  bab (`lesson_catalog`); **admin** urus semua (`is_admin()`). Tulis sebenar dibuat oleh Function (service role).
- `revoke all` dari `anon`; `grant select` kepada `authenticated`.

### 5.3 Terbit dari Notion
- Function baru `POST /api/panduan/modul` (admin sahaja): baca Senarai Panduan dari Notion, `upsert` ke `guide_modules`
  (ikut `notion_page_id`), padam baris yang sudah tiada di Notion. Pulangkan `amaran` bagi modul bab yang tiada padanan
  dalam Senarai Panduan dan nama berulang.
- Butang "Terbitkan dari Notion" di dashboard memanggil `/api/panduan/modul` dahulu, kemudian bab seperti sekarang.
  Amaran dipaparkan bersama keputusan.
- Pemboleh ubah Cloudflare baru `NOTION_SENARAI_DB_ID` (bukan rahsia — ID database). Jika belum ditetapkan, terbitan bab
  tetap berjalan dan dashboard memberi amaran.

### 5.4 Halaman app
- `/ahli/panduan` — grid kad. Data: `lesson_catalog` (bab, sedia ada) + `guide_modules` (penerangan & susunan).
  Kumpul bab ikut `module`. Susunan kad: `guide_modules.sort`, kemudian nama. **Modul tanpa padanan tetap dipaparkan**
  (penerangan kosong, di hujung) supaya tiada bab hilang.
  - Label: tiada produk → **Percuma**; berbayar & dibeli → **Dimiliki**; berbayar & belum → **🔒 Berbayar**.
  - Bilangan bab = bab yang diterbitkan dalam modul itu.
  - Produk kad = produk bab dalam modul itu (seperti sekarang, satu modul = satu produk). *(Keputusan pembina.)*
- `/ahli/panduan/modul/:nama` — tajuk panduan, penerangan, kemudian:
  - terbuka → senarai bab (sama gaya kad senarai sekarang);
  - berkunci → kotak beli produk (sama seperti kotak "upsell" sekarang) dan bilangan bab; tiada senarai bab.
  - nama tidak wujud → "Panduan tidak dijumpai" + pautan ke semua panduan.
- `/ahli/panduan/:id` (bab) — pautan "← {nama panduan}" ke halaman panduannya; butang sebelum/seterusnya kekal
  dalam panduan yang sama.
- Halaman Video kekal guna `LessonList` sedia ada.
- Rekod Dashboard Perjalanan Pelanggan: semua laluan `/ahli/panduan…` kekal dikira halaman `panduan`.

```
Panduan
┌──────────────────────────────┐  ┌──────────────────────────────┐
│ 1. Mula Jual        Percuma  │  │ 🔒 Shopee Ads       Berbayar │
│ Dari buka akaun hingga...    │  │ Cara guna iklan...           │
│ 6 bab                      → │  │ 4 bab                Beli →  │
└──────────────────────────────┘  └──────────────────────────────┘
```

## 6. Ujian
- Vitest: kumpul bab → kad (susunan ikut `sort`, modul tanpa padanan di hujung, label Percuma/Dimiliki/Berbayar,
  bilangan bab); pemetaan baris Notion Senarai Panduan; amaran modul tanpa padanan / nama berulang; pautan nama modul
  dengan aksara khas (`&`, `/`, ruang).
- PostgreSQL tempatan: anon tiada akses `guide_modules`; pengguna log masuk boleh baca; bukan admin tidak boleh tulis.
- Playwright (data palsu): kad dipapar & disusun; klik kad terbuka → senarai bab; klik kad berkunci → kotak beli;
  bab → pautan kembali ke panduan; telefon 390px.
- Preview: pemilik isi Penerangan, tekan Terbitkan, semak kad.

## 7. Diserahkan kepada pembina
Gaya kad (warna, saiz grid), teks kecil, nama fail/komponen, ikon, cara memaparkan amaran di dashboard.

## 8. Bahagian pemilik
1. Jalankan `0009_senarai_panduan.sql`.
2. Cloudflare → Variables: tambah `NOTION_SENARAI_DB_ID` (nilai diberi pembina; bukan rahsia).
3. Jika perlu, beri akses integrasi Notion ke database Senarai Panduan.
4. Tulis Penerangan & Susunan; tekan "Terbitkan dari Notion"; semak preview; merge.
