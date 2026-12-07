# Harga coaching baru (RM997 / RM1,997 / RM4,997)

Diluluskan pemilik: 7 Dis 2026.

## Kenapa
Tambah pakej masuk yang lebih rendah (RM997, fokus Ads & Affiliate) dan sesuaikan harga pakej sedia ada.

## Pakej
| Pakej | Harga | Isi |
|---|---|---|
| Personal Coaching Ads & Affiliate | RM997 | 2 jam + 1 jam bonus semak progress (2–4 minggu kemudian), WhatsApp 3 bulan |
| Personal Coaching Full Marketing | RM1,997 | Sama seperti pakej RM2,000 lama: 8 jam, 4 modul, pelan 30 hari, WhatsApp 3 bulan |
| Group Coaching | RM4,997 | Sama seperti pakej RM5,000 lama: 20 jam, pelan 90 hari, WhatsApp 6 bulan |

Semua pakej membuka semua kandungan berbayar dalam app (webhook `product=coaching`, tiada perubahan kod/database).

## Pendekatan
- Dipilih: tambah pilihan dalam borang BCL sedia ada (15144). Satu webhook untuk semua pakej sudah cukup kerana semua pakej dapat akses penuh.
- Ditolak: borang BCL berasingan + produk baru dalam app. Ia hanya perlu jika RM997 tidak dapat akses penuh, dan pemilik memutuskan RM997 juga dapat semua kandungan.

## Perubahan
- BCL: 3 pilihan baru (tiada had stok, tiada label bulan; pemilik matikan jika penuh). 4 pilihan lama NOV/DEC dimatikan, tidak dipadam.
- BCL: redirect berjaya & gagal → `wasap.my/60195105101/coaching`. Pautan "pending" ditukar manual oleh pemilik.
- App: kad coaching di halaman utama → "Dari RM997" + 3 pakej.

## KIV
- Caj BCL (pembeli tanggung caj gateway) — pemilik akan putuskan kemudian.
- Quick Audit (RM0).
- Landing page coaching baru dalam HTML (ganti laman Canva), selepas pemilik beri contoh.

## Tambahan: landing page coaching di BCL (8 Dis 2026)
- Pemilik pilih landing page di atas borang BCL Personal Coaching (15144), dibina dengan pembina blok BCL. Borang bayaran kekal di bawah, tanpa butang tambahan.
- Kandungan ikut laman Canva lama (`mulashopee.my.canva.site/personalcoaching`) dengan harga baru. Quick Audit dan "Bermula RMXXX" tidak dimasukkan.
- Gambar dari Drive pemilik, dimampatkan ke `public/coaching/` dan dimuat naik ke media BCL.
- Dibina dan disemak dahulu pada borang draf 24257 (webhook, homepage dan affiliate dimatikan), kemudian disalin ke 15144. Borang draf telah dinyahaktifkan.
- Ditolak: landing page dalam bentuk gambar sahaja (sukar dibaca di telefon, lambat dimuat, perlu buat semula bila harga berubah).
