# MUJAPRIME — Status implementasi

## Pemeriksaan pemulihan dan migrasi media

- PASS 51cd9232ae4062081bcd81ab3bf20a4923acaf73 operations/catalog-media.mjs dan tests/catalog-media.test.mjs. Uji lokal memverifikasi pembatasan jalur publik, checksum, deduplikasi, pembuatan tanpa penimpaan dan deteksi hasil baca ulang yang tidak cocok. Mode awal hanya memeriksa sumber. Detail produk dari observasi awal dihilangkan dari catatan publik.
- PASS pemeriksaan ketersediaan bookmark D1. NOT TESTED pemulihan D1 dan pemindahan gambar nyata. BLOCKED menunggu otorisasi dan bukti pemulihan produksi dari Colab. Tidak ada deployment baru.

## Kemajuan integrasi pemulihan dan cache

- PASS lokal 2d89b9d15e5b6fedbbfbfd92d357a596d8781870 operations/colab-catalog.mjs dan tests/colab-catalog.test.mjs. Uji lintas Python dan Node dengan data sintetis memverifikasi checksum asli, autentikasi arsip dan pemetaan produk dalam memori. Menolak checksum yang berbeda, arsip rusak, dan manifest gambar yang belum lengkap. Tidak ada impor live.
- PASS lokal f9478c929defe2bfda772b0e194bee7aa9d7574c edge/router.mjs, edge/worker.mjs dan tests/media-cache.test.mjs. Cache Workers hanya untuk gambar publik dengan nama berdasarkan hash. API, bukti pembayaran, query dan cookie tidak dibawa ke cache. Uji kegagalan cache tetap membaca R2. NOT TESTED di runtime Cloudflare.
- BLOCKED otorisasi notebook dan pemulihan produksi. Rilis tetap menunggu hasil pemulihan terverifikasi. Kandidat Neon tetap terpisah dan hanya mengubah tiga file backend. Tidak ada deployment baru.

## Alternatif tanpa Cloud Shell — Google Colab

- PASS 7abe2687e01517d4d93603147c7e04f905ad2077, operations/colab_backup.py dan tests/test_colab_backup.py. Tiga tes sintetis memeriksa paginasi dan satu waktu baca, restore dokumen bersubkoleksi, deteksi arsip rusak, kunci salah, duplikasi dan batas baca. Notebook privat milik pengguna di Drive. Akses terbatas diperiksa, runtime CPU berhasil memuat kode dengan verifikasi SHA-256. Tidak ada link privat atau kredensial dalam repositori.
- BLOCKED sebelum otorisasi pengguna dan frasa sandi baru. Jangan menulis frasa sandi dalam sel, chat atau repo. Sel kedua menjalankan recovery.colab() dengan akun berizin, memeriksa kuota penyimpanan, lalu membaca paling banyak 1500 dokumen pada satu readTime. Ini bukan jaminan saldo kuota. Tidak ada penulisan ke Firestore. Arsip terenkripsi dengan frasa sandi memakai format MP-COLAB-1, berbeda dari format Node. Pulihkan dengan recover(blob, password, expected) dari modul Python yang sama. Jangan pakai verifier Node untuk arsip ini.
- NOT TESTED backup dan restore produksi sampai hasil PASS sel kedua menunjukkan pembacaan ulang file privat di Drive, pemulihan SQLite di memori, pemeriksaan integritas dan checksum cocok. Belum memulihkan ke Firestore live. Bila BLOCKED periksa tahap dan status sebelum mengulang. Jangan mengulang jika PASS. Belum ada deployment, perubahan main, DNS, D1 atau impor Turso.


## 22 Desember 2026 WIB — pemeriksaan akses lewat browser

- PASS akses baca konsol Firebase melalui browser. Tidak ada perubahan data.
- BLOCKED eksekusi backup karena Cloud Shell tidak tersedia. NOT TESTED pemulihan produksi. Lanjutkan dengan [panduan backup](operations/FIRESTORE_BACKUP.md) pada terminal tepercaya yang sudah terotorisasi. Rilis Neon, impor Turso dan pengalihan hosting masih ditunda. Tidak ada deployment baru.

## 22 Desember 2026 WIB — lanjutan backup Spark, Neon dan migrasi

- PASS konfigurasi Vercel produksi menunjukkan FIREBASE_BACKEND primary dan FIREBASE_PROJECT_ID shoppe-muja-prime. Deployment produksi terakhir dpl_2KDvNn56LhnF2gy1GzsY9SB8P5bu READY pada main 2a55ae4ec5036771d07cfc91aea454811ddc639a. Tidak membuat deployment baru atau mengubah DNS, billing, data, main maupun secret.
- BLOCKED backup produksi. Konsol Firebase Spark menunjukkan 34K pembacaan selama 24 jam, bukan saldo harian. Panel Cloud Shell menampilkan Site Unavailable. Tidak ada konektor Firebase aktif, gcloud, kredensial Google lokal atau akses jaringan Firestore di executor. Service account Vercel tetap sensitif. Jangan mengekstrak atau mencetak nilainya.
- 0b0829683dbc0e8fea1819606c345bd21c5014c2 operations/firestore-snapshot.mjs dan tests/firestore-snapshot.test.mjs. PASS 2 tes sintetis untuk halaman rekursif, tipe nilai, snapshot terenkripsi, pemulihan SQLite memori, pemeriksaan integritas, batas baca dan penolakan arsip rusak. NOT TESTED terhadap Firestore nyata. Ikuti [panduan backup](operations/FIRESTORE_BACKUP.md) pada terminal tepercaya. Jangan menganggap pemulihan offline sebagai uji tulis balik Firestore. Backup ini tidak mencakup D1 atau R2.
- PASS pemeriksaan kandidat Neon aaf059a4ef65d11f1b4ab5e09622507d30e9e5b3 tanpa ref rilis. Hanya api/db.js, api/_firebase-auto.js dan api/_neon-pool.js berasal dari branch pengembangan. Jika objek Git kedaluwarsa, bentuk kembali dari tiga blob itu dan basis main yang sama. BLOCKED aktivasi sampai arsip produksi, pemulihan dan kelengkapan hasil diverifikasi. Verifikasi ulang SHA main sebelum fast-forward tanpa force. Periksa build, log POST /api/db, katalog, detail, gambar dan error idle setelah rilis. Rollback ke deployment Vercel di atas bila terjadi regresi. Jangan rilis branch penuh.
- 5ea4c5e4f7f2b115a3d02df5a8be4c64fc445cff operations/import-catalog.mjs, edge/catalog.mjs dan tests/import-catalog.test.mjs. PASS 1 tes integrasi lokal. Admin menyimpan direct, collection dan collection2, sedangkan transaksi membutuhkan single. Pemetaan dua arah, variasi, harga, stok, grup, rute pascapembelian dan pemeriksaan relasi diterapkan. Impor menolak tujuan berisi data serta gambar tanpa manifest dan membatalkan transaksi bila rekonsiliasi tidak cocok. NOT TESTED Turso live. R2 mujaprime-images memiliki 5 objek JSON catalog/products/ dan 4 catalog/collection_items/. Jangan menyimpulkan cakupan gambar dari jumlah berkas. Cocokkan dengan arsip, R2 dan sumber lama per ID.
- d38a53716de4faf9b5d1fd693109ac8f4b383c31 edge/router.mjs, edge/legacy.mjs, tests/legacy-routes.test.mjs. PASS 5 tes lokal termasuk 4 regresi karena router berubah. Delapan redirect lama beserta query dan kebijakan header statis dipertahankan. NOT TESTED runtime Workers, ekspor aset lengkap, API lain, pembayaran nyata dan pengalihan trafik. Jangan menjadikan root repo sebagai direktori publik.


## 22 Desember 2026 WIB — implementasi langsung

Bagian ini menggantikan instruksi staging lama di bawah dan di lab/OPERATIONS.md. Gunakan branch staging/turso-resilience-20261221 untuk kode toko utama. Jangan terbitkan demo atau membuat storefront kedua. Riwayat di bawah dipertahankan untuk audit.

### Produksi dan diagnosis

- PASS observasi awal beranda, daftar produk, detail dan gambar melalui browser. Permintaan melalui firebase-config.js dan POST /api/db. NOT TESTED konsistensi sumber setiap dokumen dan stabilitas jangka panjang.
- FAILED log produksi Vercel dpl_2KDvNn56LhnF2gy1GzsY9SB8P5bu, main 2a55ae4ec5036771d07cfc91aea454811ddc639a. POST /api/db pada 15.54 WIB mencatat Neon idleListener, Uncaught Exception, exit 129 dan peringatan arsip gambar. Ini bukti kegagalan proses, bukan bukti kuota Firebase habis. Vercel masih melayani trafik. Tidak ada deployment baru yang diminta.
- PASS inventaris Cloudflare utama. Worker mujaprime-member-auth (deployment 34c93a83-f02c-4d5d-a0d4-64a6711564c3) terikat D1 mujaprime-member-auth, 58 baris muja_member_auth. Worker mujaprime-image-store (3d5907ba-276f-4a9a-a1ce-093ef07b5b50) terikat R2 mujaprime-images. Akun lain memuat D1 staging/backup, Worker cadangan dan R2 mujaprime2. Daftar zone dan Workers custom domain yang terlihat di kedua akun kosong. Jangan menganggap kontrol DNS tersedia.
- FAILED GET tanpa cookie ke /api/mp-session pada deployment lama dpl_J6W7USKJvtNd6Zh45XRJC7orsWCF masih 503 bridge-secret. Worker staging b68501c5-e260-4453-a93f-e8606f1f7b55 mencantumkan binding secret, tidak membuktikan isi atau kecocokan. D1 staging 0 anggota aktif, 0 sesi. Tidak merotasi secret atau mengulang login Google.
- BLOCKED backup sumber dan OAuth produksi. Firebase shoppe-muja-prime (Spark) menunjukkan 34K baca, 108 tulis dalam 24 jam, pengaturan PITR/backup terjadwal perlu upgrade. Host utama dan www tidak terlihat pada Authorized Domains proyek itu maupun mujaprime-cadangan. Pastikan proyek yang benar dari konfigurasi produksi dan periksa origin klien Google sebelum perubahan apa pun. Tidak ada upgrade.

### Perubahan dan bukti

- 45610a6efc54be4909668cfb37cb4eb3921a6cb1 menyatukan main dengan branch awal e885b8c56b602da7df99c67371ef2bb21da5e55f. vercel.json memulihkan rute utama, menonaktifkan Git deployment branch ini. .vercelignore mengecualikan demo, lab, API Preview dan bahan pengembangan. admin.html dan api/db.js kembali ke basis main sebelum perbaikan. Perubahan checkout dan adminuser-aktif mengikuti main.
- 2f5ced3b5244eaa7636ed600cac534a9724436da api/_neon-pool.js, api/db.js, api/_firebase-auto.js dan tests/neon-idle.test.mjs menangani error koneksi idle di kedua pool tanpa mengulang transaksi. PASS dua tes lokal. NOT TESTED di runtime Vercel.
- c9b48c4b741c604629841caf3c9d43124498d71c edge/business.mjs, edge/catalog.mjs dan operations/business.sql menambahkan proyeksi katalog aktif, kategori, pengaturan, indeks, transaksi keranjang dan checkout internal melalui kontrak libSQL. Belum dibuka ke HTTP. Pemetaan produk, voucher dan nilai poin produksi belum disahkan.
- a69b24d7ea2de7a6747cde5b272f665d18e8c237 edge/{worker,router,session}.mjs, edge/package.json, operations/sessions.sql dan tests/direct.test.mjs. Worker parsial untuk www, verifikasi Google langsung, allowlist D1, cookie terotasi lewat POST dengan token valid, DELETE, katalog, ASSETS dan media publik R2. PASS empat tes SQLite lokal dengan binding dan identitas simulasi. Tes transaksi awal FAILED karena dua kolom points bertabrakan di hasil tes, diperbaiki dengan alias dan PASS. NOT TESTED bundling, Google nyata, D1 baru, R2 nyata dan cache edge. Skema D1 belum diterapkan. Jangan arahkan trafik ke router parsial, API lain masih 503.
- d60fd1804e8453903567bcb64b9d1513944f9dc0 operations/check-restore.mjs dan tests/restore.test.mjs. PASS backup dan pemeriksaan restore SQLite sintetis, termasuk perubahan harga dengan total sama. Pemeriksaan ini khusus dua snapshot SQLite offline, tidak membuktikan backup Firestore.
- 4e5ab71de0d1a81cc501411cf0befa16f7def34e edge/worker.mjs dan operations/verify-target.sql. PASS satu database baru mujaprime-production, Turso Starter Free, default aws-ap-southeast-1. Hanya DDL lab/schema.sql dan operations/business.sql. Run tanpa seleksi awal tidak menerapkan seluruh batch. Seleksi eksplisit dan Run All berhasil, verifikasi langsung 12 tabel, 5 indeks eksplisit, 0 relasi rusak, 0 produk, 0 pengguna, 0 pesanan. Jangan ulangi pembuatan. Belum ada token produksi baru, pengalihan aplikasi atau impor.
- Reproduksi lokal bila kode terkait berubah dengan Node 24 dan perintah node --test tests/neon-idle.test.mjs tests/direct.test.mjs tests/restore.test.mjs. Total akhir PASS 7 tes lokal.

- 4fe5c57061dd849994f9a6070ea282fb2cc1ac00 edge/business.mjs, edge/session.mjs, tests/direct.test.mjs. Adapter internal memeriksa sesi D1 dan binding aktif sebelum transaksi dan menjelang commit, tanpa bergantung pada identities di Turso. PASS empat tes integrasi lokal setelah perubahan termasuk penolakan perubahan keranjang sesudah pencabutan. D1 dan Turso tidak berbagi transaksi atomik. Deployment Preview terbaru yang sudah ada dpl_8L4wo31NtgiH3QFpEoGmjGNLkhjm dikonfirmasi FAILED 503 bridge-secret. Tidak ada deployment dari SHA dokumentasi f9667585e0b42dd55dfb26ebe0e37dc732b81fd7 saat diperiksa.

### Batas rilis dan pemulihan

1. BLOCKED sampai ada snapshot sumber konsisten dan terenkripsi, uji restore terpisah, pemetaan backend aktif, D1 dan media, serta pemeriksaan deployment Vercel. Setelah itu rilis perbaikan Neon terlebih dahulu, verifikasi halaman, POST /api/db dan laju exit 129. Bila gagal, rollback ke deployment main di atas. Tidak ada perubahan DNS, main, kredensial, pembayaran, Firestore atau D1 dalam pekerjaan ini.
2. BLOCKED impor bisnis. Cocokkan seluruh koleksi dan subkoleksi, akun, stok, status, nominal, poin, ledger dan event per ID. Jangan menjalankan lab/migrate.mjs pada produksi. Jangan menyalin identitas ke Turso baru. Biarkan tabel legacy identities kosong. Isi binding D1 hanya setelah mencocokkan ID member dan subjek terverifikasi. Pastikan hanya satu sistem menerima tulisan. Pertahankan database lama, bekukan tulisan dan rekonsiliasi delta sebelum rollback setelah cutover.
3. NOT TESTED integrasi frontend sesi dengan akun aktual, keranjang, checkout, gateway, riwayat, admin, poin dan pemulihan lintas penyedia. Lengkapi API dan ekspor aset publik terpilih, uji runtime Workers, rute lama dan batas ukuran, pisahkan bukti pembayaran dari gambar publik. Pertahankan CATALOG_READY nonaktif sampai data lengkap dan hak akses disahkan. Cutover DNS dan pemantauan stabilitas masih BLOCKED.

## Arsip sebelum implementasi langsung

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
