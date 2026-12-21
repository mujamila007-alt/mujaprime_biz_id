# MUJA PRIME — Handover
Pembaruan 22 Desember 2026 (WIB). Dokumen kesinambungan lintas ChatGPT Plus/Business. Repository publik: jangan memasukkan rahasia atau data pelanggan.

## Lokasi dan batas
- Repository: mujamila007-alt/mujaprime_biz_id
- Branch kerja: staging/turso-resilience-20261221
- Produksi: mujaprime.biz.id; branch main. Jangan merge, promote, mengubah DNS, OAuth produksi, billing atau data pelanggan tanpa izin.
- Audit GitHub sebelum commit dokumen: staging diverged, 6 commit di depan dan 1 di belakang main. Main SHA 2c72cef42f458f22e6f00789d9cdd5e20a3788f4; merge base b65de683ec18589227daf44e6ded04b335b1d0da.
- vercel.json staging hanya menerbitkan demo/index.html dan /api/mp-catalog. Bukan storefront produksi. Jangan promosikan.

## Bukti dan status
Sumber yang dibaca langsung dari branch: [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), [lab/OPERATIONS.md](lab/OPERATIONS.md), [lab/results.txt](lab/results.txt), [lab/demo-results.txt](lab/demo-results.txt), [vercel.json](vercel.json).
- Bukti tersimpan: 5/5 tes backend lokal PASS, 3/3 skenario demo mock PASS (offline, slow, online). Tidak dijalankan ulang dalam audit ini. Bukan bukti E2E live.
- Lab mencakup migrasi sintetis, harga server, voucher, rollback, kepemilikan order, poin, pembayaran duplikat, stok terakhir, Turso mock, cache, timeout, fallback, backup SQLite terenkripsi dan restore.
- Catatan implementasi melaporkan DB Turso staging 8 tabel dan 2 indeks; satu produk sintetis; variabel MP_TEST_TURSO_URL dan MP_TEST_TURSO_TOKEN read-only hanya Preview branch. Token dilaporkan berlaku 30 hari; cek masa berlaku dan rotasi aman. Belum diverifikasi ulang pada layanan.
- Preview awal gagal provisioning. Status deployment terbaru belum diperiksa. Mode snapshot/fallback bukan bukti koneksi database.
- Auth sandbox, Google login, sesi member, R2, transaksi live, notifikasi, backup terjadwal dan migrasi data asli belum terbukti selesai.
- Riwayat chat: pengguna melaporkan upgrade Vercel; meminta optimasi Cloudflare, peringatan biaya, Turso dan Firebase staging. Pengguna menyetujui email dukungan pemilik untuk Firebase staging saja. Status konfigurasi aktual, billing dan login belum diverifikasi ulang. Jangan menganggap laporan chat sebagai bukti live.
- Nama proyek staging dari riwayat chat: Vercel mujaprime-turso-staging, Turso mujaprime-staging, Firebase mujaprime-cadangan. Verifikasi identitas resource sebelum perubahan.

## Urutan pekerjaan berikutnya
1. Audit read-only Vercel: cocokkan project, branch, SHA deployment dan environment Preview; cek status produksi tanpa mengubahnya. Verifikasi peringatan biaya dan penggunaan.
2. Uji GET /api/mp-catalog pada Preview: harapkan mode database atau cache, test-mp-001, checkout false. Selidiki fallback, timeout dan konfigurasi tanpa mencetak token. Jangan gunakan DB produksi.
3. Verifikasi Firebase Google Auth sandbox, domain yang diizinkan, consent dan sesi member terisolasi. Pertahankan Google subject terverifikasi dan binding sesi D1. Jangan menganggap seluruh akun lama memakai Firebase. Auth/API member belum lulus E2E; demo saat ini tidak menerbitkan jalur tersebut.
4. Audit Cloudflare cache, bandwidth, R2 publik/privat, D1 dan Workers secara read-only. Rancang perubahan staging; jangan cache respons autentikasi atau transaksi. Jangan ubah DNS produksi.
5. Lengkapi sandbox pembayaran: unggah bukti tidak sama dengan pembayaran terkonfirmasi. Verifikasi event penyedia, idempotensi, stok, ledger, notifikasi admin, laporan dan riwayat pelanggan. Tidak ada transaksi nyata.
6. Inventaris sumber data lama (termasuk Neon bila benar digunakan), skema dan mapping; backup terenkripsi serta restore terbukti sebelum migrasi. Ikuti lab/OPERATIONS.md. Jangan migrasi atau memindai data produksi tanpa izin. Adapter tulis Turso belum selesai.
7. Uji E2E browser dan API, kegagalan auth/D1/R2, cache, keamanan, akses admin dan pembayaran sandbox. Gunakan matriks 35 skenario pada IMPLEMENTATION_STATUS.md. Jangan klaim PASS tanpa bukti.
8. Evaluasi kesiapan rilis dan rollback; minta persetujuan terpisah sebelum perubahan produksi.

## Pengujian lokal
Node 24: node --test lab/test.mjs; node lab/check-demo.mjs; node lab/migrate.mjs lab/sample.json. Gunakan data sintetis. Jangan menerapkan monitor.patch dua kali. Lihat lab/OPERATIONS.md untuk batasan dan prosedur.

## Aturan kelanjutan
Baca dokumen ini dan sumber terkait, cek kondisi aktual sebelum menulis. Lanjutkan tugas staging yang belum selesai; jangan ulang pekerjaan yang terbukti berhasil kecuali perlu verifikasi. Jangan membuat resource berbayar, menghapus data, mengubah main, DNS, deployment produksi atau memindahkan rahasia tanpa persetujuan. Commit kecil dan terisolasi; perhatikan bahwa commit staging dapat memicu Preview otomatis. Jangan merge konfigurasi demo ke main.
Setelah setiap tahap, perbarui dokumen dengan tanggal, perubahan, SHA/link bukti, hasil tes, status (PASS/BLOCKED/BELUM DIUJI), kendala dan langkah berikutnya. Jangan menyimpan kredensial, email pribadi, token atau data pelanggan.

## Log handover
- 2026-12-22: audit GitHub dan dokumen bukti di atas; dibuat handover dokumentasi saja. Tidak ada pengujian ulang, perubahan aplikasi atau verifikasi langsung layanan eksternal pada tahap ini.

- 2026-12-22 WIB 01–02, 04 | Audit 4dcce43. Produksi main 2c72cef READY (metadata saja). Preview branch pada mujaprime-biz-id dpl_n5mgHMTamurNJkX6muzHe53uu3mt ERROR Resource provisioning failed, events kosong. Pasangan MP_TEST_TURSO_URL/TOKEN terdaftar khusus branch tersebut. Proyek berbeda mujaprime-turso-staging dpl_7uCLvZNfTVyK8YjPY8i9zeLNNXqp READY tanpa SHA pada metadata, GET /api/mp-catalog HTTP 200 snapshot kosong checkout=false no-store. URL dan MP_STAGING_PROJECT_ID terlihat di Preview umum, token tidak terlihat. BLOCKED koneksi DB. Jangan salin token. Periksa provisioning dan kredensial read-only terpisah di target yang disepakati. Tagihan Vercel 1–21 Des tanpa record, belum memastikan biaya atau alert. Cloudflare akun terhubung: 0 zone terlihat, 2 Worker backup, D1 backup dan bucket sesuai IMPLEMENTATION_STATUS.md, managed domain R2 mati, custom kosong, akses Worker belum terbukti privat. Default budget alert terlihat. Cache dan bandwidth BELUM DIUJI. Pisahkan staging, bypass cache untuk sesi, admin dan transaksi, gunakan bucket privat terpisah untuk bukti.

- 2026-12-22 WIB 03 dan 05 | 4ebc0fd + 930e73b. Firebase mujaprime-cadangan Spark Google dan Email/Password aktif, hanya localhost dan domain bawaan Firebase diizinkan. OAuth Preview, consent dan D1 live BLOCKED. PASS lokal Node 24 node --test lab/sandbox.test.mjs 2/2. Sesi Google via verifier dan lookup tiruan, gagal tertutup. Referensi bukti privat tidak mengubah status. HMAC simulasi IDR, batas waktu, replay, rollback outbox, poin, riwayat dan laporan event. Belum ada gateway, pengiriman notifikasi, R2 upload, admin HTTP atau perubahan skema remote. Lanjutkan setelah verifikasi domain staging stabil, D1 khusus uji dan spesifikasi penyedia.

- 2026-12-22 WIB 06–08 | ed85af4 + 02dc340. api/db.js memuat runNeonCatalogRead, Firestore dan _mp_receipts. Keaktifan Neon dan kelengkapan sumber belum diverifikasi. Tidak ada pembacaan data pelanggan. lab/migrate.mjs kini memeriksa ID lintas produk/varian, referensi, nilai uang, stok dan status sebelum batch pertama. Asumsi input produk ternormalisasi active/inactive, order pending/paid/cancelled. PASS 8/8 Node 24 node --test lab/test.mjs lab/sandbox.test.mjs termasuk 103 pengguna sintetis, rollback, restore lokal dan penolakan automatic. Matriks 15/25/26/29 parsial lokal. Chrome langsung di Preview dpl_7uCLvZNfTVyK8YjPY8i9zeLNNXqp (SHA belum terikat) PASS fallback 3 contoh, belajar → 1, belajarxyz → kosong, reset → 3, tema light (10/27/33/34 parsial). Chromium lokal tidak tersedia. Preview GitHub ed85af4 masih ERROR provisioning. NO-GO produksi. Pertahankan main dan konfigurasi saat ini. Bila regresi, revert commit lab terkait hanya pada staging. Berikutnya pulihkan provisioning Preview dan verifikasi SHA + test-mp-001. Belum ada adapter tulis Turso, restore remote, E2E OAuth, admin, pembayaran penyedia, notifikasi dan pengujian lengkap 35 skenario.

- 2026-12-22 WIB Turso | DB mujaprime-staging Active. Token baru Read Only 30 hari dibuat untuk mujaprime-turso-staging. Host MP_TEST_TURSO_URL Preview cocok dengan dashboard. BLOCKED saat menyimpan Secret khusus branch karena proyek Vercel ini tidak tertaut ke Git. Token belum terpasang saat catatan ini dibuat. Jangan membuat ulang atau membatalkan semua token. Tunggu keputusan cakupan Preview. Empat file demo dan API diverifikasi pada 06b7752 untuk deployment Preview terisolasi.

- 2026-12-22 WIB 02 PASS API | Secret read-only 30 hari tersimpan hanya untuk semua Preview mujaprime-turso-staging sesuai izin. Tidak ada tautan Git proyek ini. Rotasi sebelum 21 Januari 2027. Deployment manual dpl_AYzr4mahXsSbTeNiBDs8S7wwo8wQ dari empat berkas 06b7752 READY. GET /api/mp-catalog HTTP 200 database test-mp-001 Rp10000 checkout false, GET kedua x-vercel-cache HIT age 11. Browser masih fallback dua kali. Periksa credentials omit pada fetch di Preview terlindungi. Jangan nonaktifkan proteksi.

- 2026-12-22 WIB 02/07 PASS katalog live | 0252bba memperbaiki fetch same-origin dan menolak redirect. Preview manual dpl_6ryNXHH9g4axPFWp7vwSxa86eHuo READY [demo](https://mujaprime-turso-staging-8xuni7532-mujahiid.vercel.app/). GET HTTP 200 mode database test-mp-001 checkout false. Chrome menampilkan Paket Uji MUJAPRIME Rp10.000 Simulasi, filter dan reset PASS. node lab/check-demo.mjs 3/3 PASS. Proteksi Vercel tetap aktif. Untuk deploy ulang kirim hanya demo/index.html, api/mp-catalog.mjs, lab/catalog.mjs dan vercel.json ke proyek staging sebagai Preview. Jangan deploy kode tak tepercaya karena Secret berlaku di semua Preview proyek itu. Berikutnya domain stabil untuk OAuth, verifikasi isolasi Firebase/D1 dan akses admin. Checkout tetap nonaktif, belum layak rilis.

- 2026-12-22 WIB 03 sesi | 00c7e2f 4880139 PASS lokal node --test lab/d1-session.test.mjs lab/sandbox.test.mjs 4/4. Token acak, digest, TTL maksimum 30 menit, logout dan kegagalan binding. Verifier dan D1 tiruan. firebase-config.js menunjuk proyek berbeda dari sandbox. Hanya D1 backup terlihat. Jangan gunakan backup untuk tes. OAuth, isolasi Firebase, D1 khusus dan admin live belum terverifikasi.
