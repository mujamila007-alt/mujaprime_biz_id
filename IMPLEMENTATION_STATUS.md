# MUJAPRIME • 21 Desember 2026
01 Audit parsial. Vercel mujaprime.biz.id = mujamila007-alt/mujaprime_biz_id main b65de68. Repo _2 9b56b30 tidak memuat google-member.js pada beranda. Alias lama 404 di tim aktif. Jangan pakai sebagai sumber.
Index, daftar, detail, admin, google-member, sw, firebase-config, package, vercel dan API db, store, auth, member-auth, google-member, catalog-recovery, firebase, r2-images ditinjau secara selektif. Belum ada inventaris penuh.
Google Identity Services → verifyIdToken (audience, email_verified, expiry, sub). Pertahankan Google binding dan sesi D1. Tidak ada bukti semua akun memakai Firebase Auth. Push memakai web-push. Store menulis success/automatic dan token saat menerima bukti sebelum confirmed. Wajib pisahkan konfirmasi penyedia dari unggah. Bukti lama di _mp_receipts. SW melewati API, tetapi cache halaman navigasi perlu audit.
Preview memiliki konfigurasi Firestore sementara dan variabel database lama, tanpa konfigurasi Turso, Google, D1 member, R2 image dan admin yang diperlukan. Jangan menyalin rahasia produksi. Cloudflare melihat bucket mujaprime2, D1 mujaprime-member-auth-backup, Workers muja-member-auth-backup dan muja-image-store-backup. Hubungan dengan produksi dan privasi bucket belum terbukti.
02 Cabang lokal dari subset berkas GitHub. Sumber asli dapat dirujuk via commit di atas. Belum ada backup data atau migrasi. Hanya data sintetis. Jangan merge konfigurasi preview ke main.
03 lab/schema.sql dan business.mjs. Kontrak SQL lokal satu produk, harga server, voucher, mutasi dan pembayaran simulasi. Belum adapter tulis Turso.
04–05 Identitas via subject terverifikasi di lab/business.mjs, belum disambungkan ke sesi. lab/catalog.mjs dan api/mp-catalog.mjs hanya baca preview, demo/index.html data contoh saat kosong. vercel.json khusus demo, tidak boleh dipromosikan.

06–08 Implementasi parsial. Lihat lab/OPERATIONS.md. lab/migrate.mjs, sample.json, backup.mjs, monitor.mjs, monitor.js, admin.html dan api/db.js. Dashboard dikunci sesi admin preview. Metrik selain koneksi baca belum tersedia. Belum ada notifikasi, jadwal R2, Turnstile, sinkronisasi atau integrasi transaksi live. Demo terpisah tidak mengganti storefront.
09 Bukti lab/results.txt dan lab/demo-results.txt. PASS hanya cakupan simulasi di sampingnya. Seluruh uji end-to-end platform masih tertunda.

No | Status | Lingkup
---|---|---
01 | BLOCKED | Registrasi, auth sandbox belum ada
02 | BLOCKED | Google sandbox
03 | BLOCKED | Email/password sandbox
04 | BLOCKED | Login lama, hanya mapping legacy diuji
05 | BLOCKED | Reset
06 | BLOCKED | Logout
07 | BELUM DIUJI | Profil
08 | PASS | Katalog mock
09 | BELUM DIUJI | Detail
10 | PASS | Pencarian dan filter teks kategori demo
11 | BELUM DIUJI | Variasi
12 | BELUM DIUJI | Keranjang
13 | PASS | Checkout SQL lokal satu item
14 | PASS | Konfirmasi sandbox lokal tanpa gateway
15 | BELUM DIUJI | Daftar riwayat
16 | PASS | Kredit dan debit poin lokal
17 | PASS | Voucher lokal dan rollback
18 | PASS | Stok SQL lokal
19 | BLOCKED | R2 uji belum terverifikasi
20 | BELUM DIUJI | CRUD produk
21 | BELUM DIUJI | Purge cache
22 | BELUM DIUJI | Limit Firestore pada storefront lama
23 | PASS | Turso offline mock
24 | PASS | Error gambar DOM mock
25 | BELUM DIUJI | D1 gagal
26 | BELUM DIUJI | Auth gagal
27 | PASS | Cold outage, contoh statis
28 | PASS | Dua worker SQLite untuk stok terakhir
29 | PASS | Replay event internal sandbox, HTTP signature belum diuji
30 | PASS | Abort timeout DOM mock
31 | PASS | SQLite lokal terenkripsi, checksum dan restore
32 | PASS | Pemilik order SQL lokal
33 | BLOCKED | Chromium lokal tidak tersedia
34 | PASS | Toggle class DOM mock saja
35 | BELUM DIUJI | Baseline produksi. Uji mock 50 panggilan paralel menghasilkan 1 request Turso dan 0 Firestore.

10 Preview awal bedaa33 ERROR Resource provisioning failed. Domain, DNS, OAuth, database produksi dan billing tidak diubah. Jangan promosikan branch ini. Periksa deployment terbaru berdasarkan SHA di Vercel. Tahap berikutnya memerlukan Turso uji read-only, auth sandbox, R2 privat dan publik terpisah serta sandbox pembayaran.

## Pembaruan Turso staging
Database mujaprime-staging sudah berisi 8 tabel dan 2 indeks sesuai lab/schema.sql. SELECT katalog di konsol Turso menghasilkan test-mp-001 (simulasi, Rp10.000, stok 1). MP_TEST_TURSO_URL dan MP_TEST_TURSO_TOKEN terverifikasi hanya pada Preview branch staging/turso-resilience-20261221. Token read-only 30 hari tersimpan sebagai Secret. Rotasi sebelum kedaluwarsa. Periksa build baru dan GET /api/mp-catalog. Hasil yang diharapkan mode database atau cache, id test-mp-001, checkout false. Mode snapshot belum membuktikan koneksi. Jangan promosikan konfigurasi demo ke produksi.
