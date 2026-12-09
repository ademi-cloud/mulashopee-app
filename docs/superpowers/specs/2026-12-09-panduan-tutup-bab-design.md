# Reka bentuk ringkas: Panduan — tajuk dahulu, bab bila ditekan

Tarikh: 9 Dis 2026 · Status: **diapprove pemilik**

- **Tujuan:** muka depan Panduan terlalu panjang bila panduan bertambah. Pemilik mahu nampak tajuk panduan sahaja dahulu.
- **Matlamat:** setiap modul dipapar sebagai baris tajuk (▸ nama, label Percuma/Dimiliki, bilangan bab), tertutup.
  Tekan → bab (dan kotak beli bagi berbayar, seperti sekarang) terbuka di bawahnya. Tekan lagi → tutup.
- **Bukan matlamat:** database/Notion baru, penerangan panduan, perubahan halaman Video atau isi bab.
- **Pendekatan:** (A, dipilih) tutup/buka dalam halaman yang sama; (B, ditolak) halaman berasingan + database
  "Senarai Panduan" — terlalu besar untuk permintaan ini (pemilik: "cuma tutup bab").
- **Keputusan pembina:** "← Panduan" dari bab membuka semula modul bab itu (`/ahli/panduan?buka=<modul>`);
  jika hanya ada satu modul, ia terus terbuka; boleh buka lebih daripada satu modul serentak.
- **Ujian:** Vitest untuk logik modul terbuka awal; Playwright: tertutup pada mula, tekan buka/tutup, berkunci tunjuk
  kotak beli bila dibuka, kembali dari bab membuka modulnya, telefon 390px, halaman Video tidak berubah.
