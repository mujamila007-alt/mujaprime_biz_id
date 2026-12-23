# MUJA PRIME · Cloudflare preview

Cabang ini untuk uji migrasi. Jangan terbitkan ke domain produksi.

## Uji lokal

Dari folder cloudflare, jalankan `python3 bundle.py`, `node --check cloudflare.mjs`, dan `node mock.mjs` dengan Node 24. Pengujian memakai respons simulasi dan tidak memerlukan kunci. Skrip membaca modul API dari cabang ini. Jangan menjalankan build jika versi sumber berubah sebelum adapter diperiksa ulang.

## Batas pengujian

- Hanya halaman informasi, status, dan katalog publik yang diuji. Worker mengunci transaksi. Domain toko belum dialihkan.
- Gunakan Pages production bindings DB (D1) dan IMAGES (R2) yang sudah ada. Jangan salin binding produksi ke preview. Gunakan data fiktif untuk pengujian transaksi.
- Firestore utama tetap shoppe-muja-prime. Gunakan secret FIREBASE_SERVICE_ACCOUNT_JSON dari akun khusus muja-cf-runtime. Jangan masukkan file JSON atau kredensial ke repositori.
- Periksa kecocokan snapshot, saldo, riwayat, stok dan data akses sebelum aktivasi. Pastikan pemulihan cadangan sudah diuji di lingkungan terpisah.
- Perlu menguji scrypt pada batas CPU paket gratis, sesi lama dan tautan Google yang bergantung pada AUTH_SECRET, duplikasi transaksi, konsistensi D1 dan Firestore, unggahan R2, media lama Neon, push, Telegram, AI, dan endpoint audit serta replika. Worker ini belum mendukung semua layanan itu.
- Jangan unggah root repo sebagai aset. Hanya gunakan file frontend publik yang ditinjau. Hapus integrasi Telegram sisi klien sebelum unggah dan ganti token lama. Jangan pakai fallback Vercel yang dinonaktifkan.
- Alihkan DNS setelah uji produksi aman dan rencana pemulihan siap.
