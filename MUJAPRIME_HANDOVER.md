# MUJAPRIME V6.11 — Indikator proses bukti pembayaran

27 Desember 2026, 15:07:25 WIB · aplikasi 68e6406f04dc1293503d3ed6ab0babe37ef44509 · basis 44264e4ce92d8282969e060ceb984b52af784cfa

- Klik Verifikasi Pembayaran mengirim bukti segera dan menampilkan indikator “Memeriksa pembayaran…” minimal 3 detik sebelum membuka akses. Jika server lebih lambat, tunggu hasilnya. Jika gagal, tampilkan kesalahan tanpa menunggu 3 detik dan aktifkan kembali kontrol selama pesanan belum kedaluwarsa. Kartu pembayaran terkunci selama proses. Animasi mengikuti preferensi pengurangan gerakan.
- Tidak ada perubahan aturan persetujuan otomatis, mutasi bank, data atau API. Indikator hanya menunjukkan pemrosesan bukti. Pengujian lokal memakai Chromium, SQLite terisolasi, dan simulasi respons cepat, lambat serta gagal di 360 dan 950 px. Tidak ada transaksi uji produksi. Regresi Chromium 360, 390, 452, 1366, 1440, 1816 px termasuk pemeriksaan waktu sebelum pengalihan dan klik berulang.
- Node 22, sintaks Worker dan app.js, build Pages, check.mjs, git diff --check dan node --test lulus. Lokal dan CI cabang 52078692296 serta main 52078860287 masing-masing 142 lulus tanpa gagal atau dilewati.
- Pages produksi c43518a4-fc96-4e53-9cec-cd90c3bd6189. Worker mujaprime-clean-api deployment b317ec48-6f70-4c6c-a2bd-8692e454a8c0 versi c32e6157-c039-4996-b37c-2ad8799dbd22 aktif 100%. Binding CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH tetap.
- Kode Worker identik dengan commit. HTTPS 52079105277 lulus 48 GET termasuk hash app.js b261cd5a7fea2ad6c7035f3507b342c334f5cfb2f2b8f8e87f0866dc6a6f45e2, rute status dan penolakan anonim API privat. D1 sebelum dan sesudah aktivasi 4 pelanggan, 5 produk, 14 pesanan, 7 entri ledger. Workers Analytics 5 menit sampai 2026-12-27T08:07:24.351Z mencatat 1 permintaan dan 0 error.
- Rollback ke Worker f66f237c-dc21-4634-b653-54b76f1bf14a (deployment 44286da4-914b-4cff-a79f-49a27414f56a) dan Pages c17464a3-22fa-4e65-a832-8a42dbd80dda. Revert 68e6406 melalui CI. Bookmark D1 tersedia sebelum rilis. Pertahankan data dan binding.

# MUJAPRIME V6.10 — Detail produk, pemilihan pembayaran dan unggahan pelanggan

27 Desember 2026, 14:32:53 WIB · aplikasi d5f907c5f3f0e901161becda982bea4cf4c378dd · basis cbd89d9a078702b6f5b7ee36d7ff5685749d1042

- Halaman produk merapikan gambar, kategori, nama paket, harga, diskon, proyeksi poin, stok dan tombol pembelian. Pilihan GoPay, DANA, Bank BSI dan QRIS menampilkan biaya dari penawaran server saat pembayaran tersedia. Rincian jumlah, biaya, total bayar, waktu tersisa dan unggahan bukti lebih jelas. Pertahankan aturan V6.8, status V6.9, pembatasan keranjang, kode QR dan semua tujuan pembayaran.
- Foto profil saat daftar dan pengaturan, serta bukti pembayaran, menerima JPG, PNG atau WebP hingga 2,5 × 1024² byte (2.621.440 byte), mengikuti konvensi sebelumnya. Browser memeriksa file asli sebelum kompresi. Ketika bukti diganti dengan file tidak valid, pratinjau lama dihapus dan tombol verifikasi dinonaktifkan. Gambar produk admin tetap 1,5 MB. Batas hasil kompresi WebP dan validasi backend tetap. Tidak ada perubahan skema atau data D1 oleh operator.
- Chromium lokal 360 dan 950 px untuk tinjauan visual dengan data simulasi. Regresi pada 360, 390, 452, 1366, 1440 dan 1816 px termasuk file tepat batas, satu byte di atas batas, penggantian bukti dan biaya metode. Tanpa pembayaran asli atau uji perangkat fisik. Node 22, sintaks Worker dan app.js, build Pages, check.mjs, git diff --check dan node --test lulus. Lokal dan CI cabang 52075148587 serta main 52075342643 masing-masing 142 lulus tanpa gagal atau dilewati.
- Pages produksi c17464a3-22fa-4e65-a832-8a42dbd80dda. Worker mujaprime-clean-api deployment 44286da4-914b-4cff-a79f-49a27414f56a versi f66f237c-dc21-4634-b653-54b76f1bf14a aktif 100%. Binding CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH tetap.
- Kode Worker identik dengan commit. HTTPS 52075560699 lulus 48 GET termasuk hash app.js 6109c4e019bcb520baa562fd2eb00331e76202dc524507fc3fa8bde01f5f0935, rute status dan penolakan anonim API privat. D1 sebelum dan sesudah aktivasi 4 pelanggan, 5 produk, 11 pesanan, 6 entri ledger. Tidak ada transaksi uji produksi. Sampel Analytics kosong.
- Rollback ke Worker 9573555f-605c-4c74-a03c-6d2e4651aba3 (deployment e0a0a4d9-dd18-4170-abf3-8ca0f97730f8) dan Pages 31245935-262b-407e-a11e-44a3de185958. Revert d5f907c melalui CI. Bookmark D1 tersedia sebelum rilis. Pertahankan data dan binding.

# MUJAPRIME V6.9 — Paket yang dibeli, akses dan koleksi

27 Desember 2026, 14:20:08 WIB · aplikasi 83033a386de05553511e450f338f1158f79ab350 · basis f365a86a5117d0be52eafb1367a4ab3225a14281

- Nama paket pada halaman pembayaran ditampilkan lebih besar. Status Aktif memakai nama yang disimpan di order_items saat pemesanan sebagai judul. Jumlah, total, poin, dan nomor pesanan tampil terpisah. Tombol Gabung Canva memakai tautan undangan dari API untuk pesanan lunas milik pelanggan. Jika tautan belum ada, tampilkan kontak. Dua tujuan WhatsApp tetap memakai admin sesuai konfigurasi.
- Kartu koleksi menampilkan jumlah poin di posisi Lihat Detail tanpa duplikasi. Foto, nama dan poin membuka detail. Tombol keranjang tetap terpisah. Judul detail sekarang di atas harga. Tidak mengubah logika Worker untuk pembayaran otomatis V6.8, tujuan produk, data D1 atau izin akses.
- Pemeriksaan visual Chromium lokal dengan data simulasi pada 360 dan 950 px untuk Status Aktif serta koleksi. Tes browser 360, 390, 452, 1366, 1440 dan 1816 px mencakup posisi poin, tautan, judul detail, kesesuaian nama pesanan, akses dan riwayat. Tidak menguji undangan Canva asli, login pelanggan produksi atau transaksi nyata.
- Node 22, build Pages, pemeriksaan sintaks, check.mjs, git diff --check, node --test dan Actions cabang 52073784249 serta main 52073994525 lulus 142 tes tanpa gagal atau dilewati. Pages produksi 31245935-262b-407e-a11e-44a3de185958. Worker mujaprime-clean-api deployment e0a0a4d9-dd18-4170-abf3-8ca0f97730f8 versi 9573555f-605c-4c74-a03c-6d2e4651aba3 aktif 100%. Binding CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH tetap.
- Kode Worker identik dengan commit. HTTPS 52074233378 lulus 48 GET termasuk hash app.js 7cb2411a65735f12213a06c25de53ab5b71ea0631ddcd1d110f4e583485eeab3, rute status dan penolakan anonim API privat. D1 awal 3 pelanggan, 5 produk, 8 pesanan, 5 entri ledger. Setelah rilis 4 pelanggan, 5 produk, 9 pesanan, 5 entri ledger. Tidak ada migrasi, penulisan oleh operator atau transaksi uji. Workers Analytics 5 menit sampai 2026-12-27T07:20:06.976Z mencatat 105 permintaan dan 0 error.
- Rollback ke Worker e2f2ebf6-de3e-4c25-bae0-f9741aeef1c8 (deployment 91bc6da5-c154-403f-9a25-07359e134ed3) dan Pages 895fda22-b3e1-4a71-b3f3-e8e5894d6cb0. Revert 83033a3 melalui CI. Bookmark D1 tersedia sebelum rilis. Pertahankan seluruh data dan binding.

# MUJAPRIME V6.8 — Lunas otomatis setelah bukti diterima

27 Desember 2026, 13:50:26 WIB · aplikasi 7fe18c843cec5fce27062620dd3fa000d9930157 · basis deccc8935b803773f4f6f1b13fda0f99dcdaeaac

- Pemilik memilih opsi A. Sejak versi ini, unggahan baru yang lolos pemeriksaan format gambar langsung melunasi pesanan tanpa keputusan admin. Server memeriksa pemilik, tenggat, status, pembayaran dan stok. Satu batch D1 menyimpan gambar, menandai pesanan paid dan pembayaran confirmed dengan provider_ref auto-proof/…, mengurangi stok, menambah sold dan mengkredit poin sekali sesuai nilai yang tersimpan. Keranjang tetap ditahan. Bukti yang telah dikirim sebelum rilis tetap dalam antrean manual.
- Risiko yang diterima pemilik: gambar yang bukan bukti transfer juga dapat membuka produk dan memberikan poin. Sistem tidak memeriksa keaslian gambar atau dana masuk. Tidak ada referensi mutasi bank buatan. Pesanan otomatis ikut total pesanan lunas, tetapi tidak masuk angka dana dikonfirmasi atau peringkat terverifikasi. Admin dapat melihat gambar privat dan label Lunas otomatis · mutasi belum diperiksa. Notifikasi Web Push dan nada tab mengikuti pengaturan admin.
- Status Aktif dan kedua tujuan WhatsApp mengikuti tujuan pesanan. Percobaan unggah ulang tidak memberi akses atau poin tambahan. Uji lokal SQLite dan Node 22, sintaks Worker dan app.js, build Pages, check.mjs, git diff --check dan node --test lulus. Chromium 360, 390, 452, 1366, 1440, 1816 px. Unggah dari 390 px tanpa admin, muat ulang, akses riwayat, privasi, stok, replay, notifikasi simulasi dan keputusan manual untuk data lama diuji. Tidak ada simulasi transaksi di produksi atau uji notifikasi HP fisik.
- CI cabang 52070768620 dan main 52070960144 masing-masing 142 lulus, 0 gagal, 0 dilewati. Pages produksi 895fda22-b3e1-4a71-b3f3-e8e5894d6cb0. Worker mujaprime-clean-api deployment 91bc6da5-c154-403f-9a25-07359e134ed3, versi e2f2ebf6-de3e-4c25-bae0-f9741aeef1c8 aktif 100%. Binding CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH dipertahankan.
- Kode Worker identik dengan commit. HTTPS 52071161392 lulus 48 GET termasuk hash app.js f2767f780db11d9359abde826706715e69c9db268123d01f98a4523de5d25569, rute status dan penolakan anonim API privat. D1 sebelum dan setelah aktivasi 3 pelanggan, 1 produk, 3 pesanan menunggu, 0 ledger. Tidak ada migrasi atau persetujuan atas pesanan lama. Sampel Analytics kosong.
- Rollback ke Worker 10a7dae0-e1a7-48c8-975c-aa3f9e76f657 (deployment bd37ddde-25fa-4ea1-a767-3d015c760bfe) dan Pages a947ea0e-e257-4194-9492-e433216500a0. Revert perubahan aplikasi 7fe18c8 melalui CI. Jangan pulihkan database. Bookmark D1 tersedia sebelum rilis. Rollback kode tidak membatalkan pesanan yang sudah otomatis lunas. Pertahankan pemisahan catatan auto-proof/… dari dana terkonfirmasi dalam laporan bila kembali ke kode lama.

# MUJAPRIME V6.7 — Status pesanan setelah unggah bukti

27 Desember 2026, 13:34:34 WIB · aplikasi cb4025b2c4e92cdd460822c8a67f918b033d7820 · basis 9fbed8203cb57f973a19cc816df14bb719a1a97c

- V6.6 hanya membuka tujuan produk setelah lunas. V6.7 mengirim status dan tujuan pesanan dari Worker setelah bukti diterima. Untuk Status Aktif, pelanggan langsung masuk ke /status-aktif/?order=… dengan pesan “Menunggu verifikasi admin”. Kedua tujuan WhatsApp mengikuti pilihan produk. Membuka ulang Detail pembayaran dari Akun Saya juga membaca status terbaru. Jika tujuan tidak dikenal, tampilan status tetap tersedia tanpa membuka tautan.
- Akses dan poin tetap menunggu persetujuan manual. Halaman menunggu memeriksa status otomatis, termasuk setelah kembali ke tab. Pembatalan menampilkan status tanpa akses. Keranjang tetap ditahan. Tidak ada migrasi, penulisan D1 oleh operator, transaksi uji di produksi atau keputusan atas pembayaran pelanggan.
- Node 22 dan SQLite terisolasi, build Pages, pemeriksaan sintaks Worker dan app.js, check.mjs, node --test dan git diff --check lulus. Chromium 360, 390, 452, 1366, 1440, 1816 px. Uji bukti pada 390 px, lebar kartu menunggu di enam ukuran, buka ulang lewat /payment/ dan URL status, pembatasan sebelum lunas dan simulasi persetujuan lokal. Uji API mencakup pemilik berbeda, unggah berulang, tujuan tersimpan dan tiga tujuan akses. CI cabang 52069067684 dan main 52069242635 masing-masing 142 lulus, 0 gagal, 0 dilewati.
- Pembandingan lokal 390 dan 1366 px memakai ZIP asli dengan skrip lama dinonaktifkan dan Worker lokal. Navigasi, katalog, akun, pembayaran, status, peringkat, tukar poin dan 14 menu admin diperiksa. Beberapa templat ZIP hanya menampilkan pemuat atau panel kosong. Perbedaan tersisa pada judul, ikon, kartu dan formulir lama. Pertahankan pemeriksaan manual, privasi chat dan statistik agregat. Belum membuktikan kesamaan setiap halaman, notifikasi HP, login pemilik atau transaksi nyata.
- Pages produksi a947ea0e-e257-4194-9492-e433216500a0 · Worker mujaprime-clean-api versi 10a7dae0-e1a7-48c8-975c-aa3f9e76f657 · deployment bd37ddde-25fa-4ea1-a767-3d015c760bfe (100%). CLEAN_DB tetap mujaprime-clean-20261226, ADMIN_PASSWORD dan MP_WEB_PUSH dipertahankan.
- Modul Worker identik dengan commit. HTTPS 52069446490, percobaan pertama masih menerima app.js V6.6. Percobaan kedua lulus 48 GET termasuk ketiga rute status, katalog, rute lama, akses anonim ditolak pada API privat dan SHA-256 app.js 848355cc0ff17ab02d535096be9930a831330d30a0f740f5027932d208f3e700. D1 sebelum dan sesudah rilis 3 pelanggan, 1 produk, 2 pesanan menunggu verifikasi, 0 entri ledger. Sampel Workers Analytics 5 menit sampai 2026-12-27T06:34:33.370Z berisi 22 permintaan dan 0 error.
- Rollback bila perlu ke Worker 509af8fd-31a7-426a-acd8-c5c083608c85 (deployment a6ec1b74-fa26-4382-9808-24fd7d744584) dan Pages 74e9c613-f7bb-4ee6-9d93-7b7b9e2a3772. Kembalikan perubahan aplikasi dengan git revert pada cb4025b lalu 24aec36 melalui CI. Bookmark D1 tersedia sebelum rilis. Pertahankan seluruh data dan binding. Periksa ulang katalog, riwayat, status dan autentikasi.

# MUJAPRIME V6.6 — Tampilan toko dan navigasi admin

27 Desember 2026, 12.17.04 WIB · aplikasi d63019a5c0ebc6987ee3163d4d2c1e2caf6482c0 · basis 552a1d7e8a5413e78c0a6f56ba2623e416a5f443

- .github/clean/clean.mjs mengadaptasi index.html, toko.css dan admin.html dari ZIP dcc884d. Sampul Produk digital untuk kebutuhanmu memakai ilustrasi kartu SVG dari ZIP dan logo lokal. Jelajahi produk menuju /semua-produk/. Jika ada Section Header aktif di D1, banner admin tetap diutamakan. Promosi instalasi dipindahkan ke bawah katalog. Navigasi desktop enam pilihan, navigasi bawah lima pilihan, menu samping, pencarian mobile, tema lewat menu atau footer dan bantuan tetap tersedia.
- Login admin dengan satu kolom kata sandi. Bilah ikon memuat 14 menu dan mulai dalam posisi ringkas. Klik logo untuk membuka atau menciutkan, Escape untuk menutup. Pada layar sempit, menu terbuka di atas konten dan menutup saat klik di luar. Toolbar, statistik, ekspor dan tabel yang lebih lengkap dari V6.5 tetap tersedia. Tidak ada perubahan API transaksi, autentikasi atau skema D1.
- Pemeriksaan visual lokal beranda dan daftar produk admin pada 390 serta 1366 px melalui Chromium. Referensi ZIP memakai HTML, CSS dan aset lokal dengan skrip data lama dinonaktifkan. Konten dinamis memakai data SQLite terisolasi. Layout, judul dan navigasi dibandingkan secara visual. Belum diverifikasi identik setiap piksel, setiap halaman, font jaringan atau perangkat fisik.
- .github/clean/browser.mjs menguji sampul, tombol, pencarian, menu toko, login, 14 menu admin, buka-tutup dan lebar dokumen. .github/workflows/admin-product-security.yml mencakup patch/v66-source-ui. Node 22 lokal serta Actions cabang 52061395219 dan main 52061556428 masing-masing 142 lulus, 0 gagal, 0 dilewati. Browser 360, 390, 452, 1366, 1440, 1816 px.
- Pages 74e9c613-f7bb-4ee6-9d93-7b7b9e2a3772 sukses. Worker mujaprime-clean-api deployment a6ec1b74-fa26-4382-9808-24fd7d744584 versi 509af8fd-31a7-426a-acd8-c5c083608c85 aktif 100%. CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH tetap. Bookmark Time Travel tersedia sebelum rilis.
- Rollback ke Git 552a1d7e8a5413e78c0a6f56ba2623e416a5f443, Pages 2ba3bd5b-9ff9-4c9f-ab19-911222f3f59a dan Worker versi 70615fec-5a5b-40b5-8415-b530a9cf4541 dari deployment 5c3d5dad-16e9-45e9-ac61-bf4b7390e015. Pertahankan binding dan D1 lalu periksa beranda, navigasi, login dan katalog.
- Modul Worker aktif identik dengan commit. Run 52061750106 di verify/v66-readonly lulus 45 GET HTTPS termasuk HTML, lima tombol mobile, hash app.js dan penolakan akses privat. Sampel Workers Analytics sampai 12.17.58 WIB berisi 13 permintaan dan 0 error.
- D1 saat awal 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger. Setelah rilis 3 pelanggan, 1 produk, 2 pesanan, 0 entri ledger. Kedua pesanan pending dengan bukti masuk, terakhir dibuat 12.16.23 WIB sebelum aktivasi Worker. Periksa secara manual di Pesanan. Tidak ada penulisan uji ke D1, migrasi, persetujuan atau pembatalan. Keranjang dan penukaran tetap ditahan, pembelian langsung satu item dengan syarat yang berlaku tetap memakai verifikasi manual. Login pemilik, pembayaran riil dan push HP belum diuji.

---

# MUJAPRIME V6.5 — Audit 14 menu, laporan dan hadiah

27 Desember 2026, 12.05.36 WIB · aplikasi e66931c0812b4edde3952a02cbaea5c373160945 · commit yang dirilis d84c759e96555f1833630507d7a74f58d701f35b · basis c4613bf515252c4b77545f36f0ab218a6b4fd984

Pembandingan dengan ZIP dcc884d pada admin.html, akun-saya, user-join, tukar-point, top-pembeli, katalog dan alur toko. Implementasi pada .github/clean/clean.mjs. Ringkasan baru di 10 menu mengikuti hasil pencarian dan filter. Komponen visual dan struktur navigasi V6.4 dipertahankan.

| Menu | Hasil audit dan perubahan |
| --- | --- |
| Dashboard | Pemeriksaan stok, tujuan, poin, laporan mingguan, notifikasi dan pintasan V6.4 dipertahankan. |
| Produk | Statistik, formulir, gambar, edit cepat, filter dan CSV tetap tersedia. |
| Section Header | Pulihkan jumlah aktif dan nonaktif, ikon dan tipe Terbaru, Best Seller, Diskon atau Custom. Tipe mengisi label banner bila label kosong, tanpa mengubah urutan katalog. |
| Pendaftar | Pencarian, statistik WIB, foto, ekspor terbatas dan reset dengan konfirmasi tetap. Hapus massal dan inisialisasi poin dikunci. |
| Member Canva | Tambah total member, aktif, terjadwal, selesai, sisa bulan untuk periode berjalan atau terjadwal serta hari hingga tanggal akhir WIB pada tabel dan CSV. |
| Member CapCut | Perhitungan sama dengan Canva. Perubahan bulan tetap melalui konfirmasi dan pemeriksaan revisi. |
| Top Pembeli | Jumlah entri manual, VIP dan pembelian manual. Peringkat transaksi terverifikasi tetap terpisah. Halaman publik menyamarkan nama dan tidak menerbitkan daftar VIP manual. |
| Tukar Poin | Total hadiah dan biaya poin minimum, maksimum, rata-rata. |
| User Tukar Poin | Jumlah permintaan per status. Persetujuan tidak dianggap pengiriman. Review produksi tetap terkunci. |
| Item Koleksi | Pemilihan induk, tambah, edit, hapus terkontrol, stok, gambar, demo serta panduan tetap. |
| Pesanan | Jumlah pesanan hari dan bulan WIB, pendapatan pesanan lunas, metode dan penerimaan bukti pada daftar dan CSV. Bukti tidak mengubah status lunas. |
| Log Poin | Jumlah mutasi, kredit, debit dan nama produk historis untuk referensi paid/ atau refund/ yang cocok dengan pesanan milik akun tersebut. |
| Install APK | Jumlah klik pasang, pemasangan, pembukaan mandiri dan tanggal terakhir dibuka berdasarkan kejadian agregat WIB. Tidak mengidentifikasi perangkat. |
| Chat AI | Jumlah FAQ aktif dan nonaktif. Percakapan pribadi tidak direkam. Riwayat chat dan identitas perangkat lama tidak tersedia di D1. |

Pelanggan dapat memakai URL lama /tukar-point/ menuju /tukar-poin/. Hadiah aktif diurutkan dari biaya poin terendah dan kekurangan poin ditampilkan untuk akun masuk dengan stok tersedia. USER JOIN menampilkan sisa hari sampai tanggal akhir. Registrasi, sesi, profil, riwayat, katalog, keranjang, pembayaran, FAQ, tutorial dan PWA memakai alur aktif. Tanpa pengaktifan transaksi baru. Keranjang dan penukaran tetap ditahan. Pembelian langsung satu item yang memenuhi syarat tetap memerlukan verifikasi manual.

- .github/clean/check.mjs dan browser.mjs memperluas pengujian SQLite, akses, tampilan serta filter. .github/workflows/admin-product-security.yml mencakup patch/v65-reports. Run cabang 52059899218 gagal pada tes lama karena percobaan keenam melintasi batas menit. tests/legacy-login-integration.test.js membekukan Date.now selama tes tersebut. Tidak ada perubahan batas produksi atau penghapusan asersi. Node 22 lokal dan Actions cabang 52060170052 serta main 52060360882 masing-masing 142 lulus tanpa gagal atau dilewati. Browser 360, 390, 452, 1366, 1440, 1816 px. CRUD memakai data terisolasi.
- Rollback ke Git c4613bf515252c4b77545f36f0ab218a6b4fd984, Pages 7888d0a4-4e7a-4897-bee7-ee5838fca737 dan Worker versi dc43e4a0-7217-4cae-bfdd-84a7225416ca dari deployment 99739a2b-8157-47ba-85ba-60669f1a392f. Pertahankan data dan binding, lalu periksa ulang HTTPS, sesi, laporan dan hadiah.
- Pages aplikasi 2ba3bd5b-9ff9-4c9f-ab19-911222f3f59a sukses. Worker mujaprime-clean-api deployment 5c3d5dad-16e9-45e9-ac61-bf4b7390e015 versi 70615fec-5a5b-40b5-8415-b530a9cf4541 aktif 100%, modul identik dengan commit. CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH dipertahankan. Bookmark Time Travel tersedia sebelum rilis.
- Verifikasi produksi 52060565876 di verify/v65-readonly lulus 45 GET HTTPS termasuk hash app.js, pengalihan produk aktif dan halaman hadiah, serta penolakan akses anonim ke laporan privat. D1 sebelum dan sesudah 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger. Tanpa migrasi atau penulisan uji produksi.
- Batas pengujian meliputi login pemilik, pembayaran nyata, notifikasi HP, instalasi perangkat dan data produksi dengan beberapa paket. Kesesuaian visual setiap halaman dengan ZIP belum diverifikasi piksel demi piksel.
- Sampel Workers Analytics sampai 12.06.43 WIB mencatat 12 permintaan dan 0 error. Agregat dapat tertinggal dari pemeriksaan HTTPS.

---

# MUJAPRIME V6.4 — Pemeriksaan dashboard dan riwayat pesanan

27 Desember 2026, 11.50.09 WIB · aplikasi 8ec216235d405e070e45ea5fa96958dc8b729758 · basis 382b4051198144bd151bfd8a02635b259efb832c

- Acuan ZIP dcc884d, admin.html dan akun-saya/index.html. .github/clean/clean.mjs memulihkan bagian Yang Perlu Dicek Admin beserta tautan ke Produk, Item Koleksi dan User Tukar Poin. Pemeriksaan stok nol, tujuan tidak valid, poin nol dan hitungan produk WA Admin hanya mencakup produk langsung dan paket yang aktif dengan induk aktif. Pemeriksaan tujuan memeriksa nilai konfigurasi, bukan keaktifan layanan eksternal.
- Dashboard dan CSV menampilkan permintaan hadiah menunggu, disetujui dan jumlah biaya poin permintaan disetujui. Persetujuan tidak membuktikan pengiriman. Permintaan batal dan menunggu tidak dihitung sebagai poin disetujui. Tidak ada mutasi poin.
- Akun Saya dan Pengaturan → Pesanan menampilkan nama produk, detail baris historis, metode bila tersedia dan keterangan verifikasi. Dana dikonfirmasi membutuhkan pesanan paid dan pembayaran confirmed dengan nominal cocok. Bukti diterima tetap menunggu verifikasi. Beli lagi membuka detail produk aktif melalui pengalihan V6.2 tanpa membuat pesanan atau menambah keranjang. Pembatasan berdasarkan sesi pelanggan dan 50 pesanan terakhir tetap berlaku.
- .github/clean/check.mjs dan browser.mjs menguji isolasi akun, pemisahan bukti dan konfirmasi, item nonaktif, riwayat, CSV serta angka dashboard. Tes awal lokal disesuaikan dengan preferensi bahasa akun. .github/workflows/admin-product-security.yml mencakup patch/v64-overview. Node 22 lokal dan Actions cabang 52058705271 serta main 52058851786 masing-masing 142 lulus tanpa gagal atau dilewati. Browser 360, 390, 452, 1366, 1440 dan 1816 px.
- Rollback ke Git 382b4051198144bd151bfd8a02635b259efb832c, Pages 01c4a605-a0ae-4072-a007-1c56b14bccab dan Worker versi 521cd577-c307-4ba9-b3eb-c3aedb442ce3 dari deployment 50ea36f7-1695-4c4a-93ce-e19959207e11. Pertahankan data dan binding. Periksa kembali dashboard, sesi, riwayat dan keranjang.
- Pages aplikasi 7888d0a4-4e7a-4897-bee7-ee5838fca737 sukses. Worker mujaprime-clean-api deployment 99739a2b-8157-47ba-85ba-60669f1a392f versi dc43e4a0-7217-4cae-bfdd-84a7225416ca aktif 100%, modul identik dengan commit. CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH dipertahankan. Bookmark Time Travel tersedia sebelum rilis.
- Run 52059058289 di verify/v64-readonly lulus 31 GET HTTPS termasuk hash app.js, pengalihan produk aktif, dan 403 anonim untuk overview serta redeems. D1 sebelum dan sesudah 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger. Tanpa migrasi atau penulisan uji produksi.
- Keranjang tetap ditahan. Pembelian langsung satu item yang memenuhi syarat tetap menggunakan verifikasi manual. Login pemilik, transaksi riil dan notifikasi HP belum diuji. Dashboard serta riwayat terautentikasi diuji lokal dan di CI. Periksa tampilan saat tersedia riwayat nyata dengan beberapa produk.
- Sampel Workers Analytics sampai 11.51.23 WIB mencatat 12 permintaan dan 0 error. Agregat dapat tertinggal dari pengujian HTTPS.

---

# MUJAPRIME V6.3 — Keranjang dan status produk tersimpan

27 Desember 2026, 11.40.58 WIB · aplikasi 52386563d0ac0dca5e215ddbf427c101afec3d5c · basis 8533699010370f86be84d827bb83454265a8458b

- Acuan ZIP dcc884d, theme.js, list-produk.html dan detail-produk.html. Di .github/clean/clean.mjs, tombol Simpan pada kartu dan detail membuka kembali keranjang jika ID sudah ada. Klik berulang tidak menambah jumlah. Tombol + dan −, Hapus, batas stok serta penyimpanan mp-v4-cart tetap berlaku. Penanda tersimpan mengikuti perubahan antartab, muat ulang dan penghapusan.
- Nama dan gambar produk di keranjang membuka detail beserta konteks koleksi. /api/quote membaca parent_id dan image dari produk D1 aktif. Gambar hanya ditampilkan jika tersedia. Baris tersembunyi tidak mengirim metadata produk. Tidak ada perubahan alur pembayaran. Keranjang tetap ditahan. Pembelian langsung satu item yang memenuhi syarat tetap memakai verifikasi manual.
- .github/clean/check.mjs menguji sumber gambar, induk nonaktif dan privasi. .github/clean/browser.mjs menguji penyimpanan berulang, tautan paket, perubahan jumlah, sinkronisasi, penghapusan dan hold. .github/workflows/admin-product-security.yml mencakup patch/v63-cart. Node 22 lokal dan Actions cabang 52057792131 serta main 52057947957 masing-masing 142 lulus, 0 gagal, 0 dilewati. Browser 360, 390, 452, 1366, 1440 dan 1816 px.
- Pages aplikasi 01c4a605-a0ae-4072-a007-1c56b14bccab sukses. Worker mujaprime-clean-api deployment 50ea36f7-1695-4c4a-93ce-e19959207e11 versi 521cd577-c307-4ba9-b3eb-c3aedb442ce3 aktif 100%, modul sama dengan commit. CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH tetap. Bookmark Time Travel tersedia sebelum rilis.
- Rollback ke Git 8533699010370f86be84d827bb83454265a8458b, Pages c0ae07b4-2804-4784-b511-3241b34b61ee dan Worker versi b7600a2a-0ddc-4e9e-ba01-1251b7b64c94 dari deployment 9fb7806a-dec8-4c0c-880d-310750908227. Pertahankan binding dan data. Periksa kembali tautan, keranjang, akses privat dan HTTPS.
- Run HTTPS 52058141353 semula mengharapkan 405 untuk GET /api/quote. Worker mensyaratkan POST, origin dan JSON, dengan penolakan 403 yang dikonfirmasi lokal. Setelah koreksi tes di verify/v63-readonly, run 52058219116 lulus 29 GET termasuk hash app.js, redirect produk aktif dan penolakan anonim. Sampel Workers Analytics sampai 11.42.32 WIB berisi 10 permintaan dan 0 error. Data analitik dapat tertinggal.
- D1 sebelum dan sesudah 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger. Tanpa migrasi atau penulisan uji produksi. Keranjang dan checkout diuji terisolasi. Login pemilik, push HP, transaksi nyata dan beberapa varian di produksi belum diuji.

---

# MUJAPRIME V6.2 — Tautan produk lama dan ekspor Pendaftar

27 Desember 2026, 11.32.45 WIB · aplikasi 01faa8e3947f4ebacde82c636607d07df8ec0612 · basis 838c81c8f55de98ef4f076bda7b234dbed66bf23

- .github/clean/clean.mjs memetakan list-produk.html dan list-produk-2.html dengan group serta detail-produk.html dengan id ke halaman aktif. Mendukung URL tanpa ekstensi. Validasi produk dan induk di CLEAN_DB. ID ambigu, hilang atau nonaktif kembali ke katalog. Detail paket punya tautan kembali ke koleksi dan dapat memakai demo induk bila demo paket kosong. Urutan harga katalog memakai harga paket aktif termurah untuk koleksi yang memiliki paket.
- Pendaftar mencari nama, email dan nomor WA termasuk format lokal dan +62. CSV mengikuti filter dan hanya berisi Nama, WhatsApp, Email, Tanggal WIB dan Poin. Kontrol reset, foto privat, statistik WIB, larangan penghapusan massal dan mutasi poin dipertahankan.
- .github/clean/check.mjs dan browser.mjs menambah pengujian terisolasi. .github/workflows/admin-product-security.yml menguji patch/v62-links. Run awal 52056810992 gagal karena tes CSV menerapkan ekspektasi filter pada ekspor penuh. Tes diperbaiki untuk kedua kondisi. Node 22 lokal, Actions cabang 52056934154 dan main 52057106250 masing-masing 142 lulus, 0 gagal, 0 dilewati. Browser 360, 390, 452, 1366, 1440 dan 1816 px. Termasuk 14 menu, sesi, CRUD, keranjang, penolakan transaksi ganda dan reset terisolasi.
- Pages aplikasi c0ae07b4-2804-4784-b511-3241b34b61ee sukses. Worker mujaprime-clean-api deployment 9fb7806a-dec8-4c0c-880d-310750908227 versi b7600a2a-0ddc-4e9e-ba01-1251b7b64c94 aktif 100%, modul identik dengan commit. CLEAN_DB, ADMIN_PASSWORD dan MP_WEB_PUSH dipertahankan. D1 sebelum dan sesudah 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger. Tanpa migrasi atau penulisan uji produksi. Bookmark Time Travel tersedia sebelum rilis.
- Keranjang tetap ditahan. Pembelian langsung satu item valid dengan konfigurasi dan pengguna yang memenuhi syarat tetap melalui verifikasi manual. Tanpa perluasan izin pembayaran, penukaran atau pemenuhan.
- Batas uji produksi meliputi login pemilik, penerimaan push HP, reset akun, transaksi riil dan perbandingan beberapa paket. Uji kembali tautan koleksi dengan ID D1 saat paket riil tersedia. Tidak ada pemetaan ID database lama yang tidak ditemukan di D1.
- Rollback aplikasi ke Git 838c81c8f55de98ef4f076bda7b234dbed66bf23, Pages d315006b-b9f0-45f3-949e-1fb51aa839c0 dan Worker versi 620af0aa-c700-4869-a758-bcc282b1e4ca dari deployment 50d52449-3552-4809-b956-49394c9bdd0b. Pertahankan data dan binding lalu periksa HTTPS, katalog dan akses privat.
- Run 52057316795 pada verify/v62-readonly lulus 26 GET HTTPS termasuk hash app.js, katalog, penolakan anonim dan tiga redirect tanpa ID. Sampel Workers Analytics sampai 11.34.08 WIB mencatat 18 permintaan dan 0 error. Jumlah sampel analitik dapat tertinggal dari GET pengujian.

---

# MUJAPRIME V6.1 — Katalog dan panduan koleksi

27 Desember 2026, 11.15.17 WIB · aplikasi 62aff17e6b74d679eabd97bdcf288fbebe263a3f

- .github/clean/clean.mjs mengikuti semua-produk/index.html dan list-produk-2.html dari ZIP. Halaman /semua-produk/ mendukung kategori, rekomendasi, harga naik/turun, stok tersedia, jumlah hasil, pencarian nama paket, dan Atur ulang. Beranda tetap berkelompok. API GET /api/catalog?listing=1 menampilkan hingga 500 induk aktif, menghitung stok koleksi dari paket aktif dan hanya menyertakan nama varian untuk pencarian. Koleksi list2 menampilkan pengingat dan Alur Singkat. Tautan panduan memakai data yang tersedia. Jika belum diisi, pembeli diarahkan menghubungi admin.
- .github/clean/check.mjs dan browser.mjs menambah pemeriksaan SQLite terisolasi, paket nonaktif, filter, reset dan dialog panduan. .github/workflows/admin-product-security.yml menjalankan cabang patch/v61-catalog. Lokal Node 24 syntax, build Pages, check.mjs dan 4 tes autentikasi lulus. Actions Node 22 cabang 52055252873 dan main 52055413652 masing-masing 142 lulus, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440 dan 1816 px.
- Worker mujaprime-clean-api deployment 50d52449-3552-4809-b956-49394c9bdd0b versi 620af0aa-c700-4869-a758-bcc282b1e4ca aktif 100% dan modul cocok dengan GitHub. Pages d315006b-b9f0-45f3-949e-1fb51aa839c0. Verifikasi HTTPS 52055538543 di cabang verify/v61-readonly lulus 22 GET termasuk hash app.js, format API katalog dan penolakan akses privat anonim. Sampel Workers Analytics hingga 11.16.51 WIB mencatat 22 permintaan dan 0 error.
- CLEAN_DB tetap sama, ADMIN_PASSWORD dan MP_WEB_PUSH dipertahankan. D1 sebelum dan sesudah 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger. Tanpa migrasi, impor atau penulisan uji produksi. Aturan V6.0 tetap berlaku. Keranjang ditahan, pembelian langsung satu item valid untuk pengguna yang memenuhi syarat dengan konfigurasi pembayaran tersedia tetap memakai verifikasi manual. Tidak mengaktifkan transaksi baru.
- Keterbatasan pengujian produksi mencakup katalog satu produk, sehingga perbandingan harga beberapa produk dan panduan koleksi perlu diverifikasi saat data riil tersedia. Login pemilik dan penerimaan push pada HP belum diuji dalam rilis ini.
- Rollback ke Git 5f854f2a1a4e3f41857f9613922fa4fe11ba4570, Pages b6ded439-9da3-4c21-a00c-f3317e6f4e92 lalu Worker versi 391fd5f5-af13-4dd4-8de5-8bad1b2837f7 dari deployment 4b7bffb7-1639-4b0a-8f65-ab4dfb259ca1. Pertahankan binding, secret dan D1. Periksa kembali katalog, sesi dan akses privat melalui HTTPS.

---

# MUJAPRIME V6.0 — Notifikasi perangkat dan panduan pelanggan

27 Desember 2026, 11.03.47 WIB · aplikasi 973a9624cc84e1bd44f4b38cb985b0bc9d2b540f · perbaikan Pages 7af17f863cc52f332252bfb000b9aad83d537338

- .github/clean/clean.mjs dan pages.mjs memulihkan Web Push dari alur admin-pesanan.js dan sw.js dalam ZIP. Setelah login admin buka Dashboard → Notifikasi pesanan → Aktifkan notifikasi HP. Izinkan notifikasi di perangkat. Pada iPhone gunakan aplikasi web dari layar utama. Daftarkan ulang setelah sesi admin berakhir. Nada di dashboard tetap terpisah. Tidak ada layanan Firebase aplikasi yang diaktifkan. Pengiriman memakai endpoint push yang disediakan browser.
- Service worker /admin/push.js dibatasi ke /admin/ tanpa penyimpanan cache aplikasi. Hanya unggahan bukti yang diterima pertama kali yang memicu pengiriman asinkron tanpa isi pesanan. Notifikasi generik membuka Pesanan dan tetap meminta sesi admin. Tidak ada persetujuan otomatis. Pendaftaran per sesi di admin_records area admin_push. Logout atau sesi kedaluwarsa menghentikan pengiriman baru. Maksimal 20 langganan aktif terbaru, tanpa jaminan penerimaan jika izin perangkat ditolak atau browser dihentikan.
- Secret baru MP_WEB_PUSH dibuat di lingkungan Cloudflare. Pertahankan saat rilis berikutnya bersama ADMIN_PASSWORD dan CLEAN_DB. Jangan menyalin nilai atau mengganti kunci pada setiap deploy. Tidak ada migrasi, impor atau transaksi uji di produksi. D1 sebelum dan sesudah menunjukkan 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger.
- /tutorial/ menampilkan Baca panduan untuk lima judul bawaan tanpa URL. Pengaturan judul dan video asli tetap melalui editor admin. ZIP tidak menyediakan tautan video siap tayang.
- Pengujian .github/clean/check.mjs dan browser.mjs serta .github/workflows/admin-product-security.yml. Lokal Node 24 syntax, build Pages dan SQLite lulus. Provider push disimulasikan untuk menguji persetujuan, logout, penolakan sesi pelanggan, penghapusan endpoint kedaluwarsa, validitas tanda tangan, isi kosong dan unggahan berulang. Pengiriman aktual ke HP belum diuji. Actions patch 52054089727 lulus 141 tes. Run main 52054239541 gagal pada tes sesi lama. functions/_admin-auth.js kini menerima format cookie kanonis saja. tests/cloudflare-admin-auth.test.mjs ditambah tanpa mengurangi tes sebelumnya.
- Setelah perbaikan, Actions Node 22 cabang 52054457518 dan main 52054593871 lulus masing-masing 142 tes, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440 dan 1816 px. Pemeriksaan akhir 52054668141 lulus 20 GET termasuk no-store dan penolakan API push anonim.
- Worker mujaprime-clean-api deployment 4b7bffb7-1639-4b0a-8f65-ab4dfb259ca1 versi 391fd5f5-af13-4dd4-8de5-8bad1b2837f7 aktif 100%, modul sesuai GitHub. Pages aplikasi 71f38c73-6455-454b-b173-2f2951e92c6d dan Pages sesudah perbaikan b6ded439-9da3-4c21-a00c-f3317e6f4e92. HTTPS 52054338538 lulus 20 GET anonim. Sampel Workers Analytics 36 permintaan dan 0 error.
- Rollback aplikasi V5.9 dengan Worker 3c74c142-384a-4370-aa1a-54431004d19e dari deployment 5bee6a0e-a41e-4b3d-ba17-da3841fa2c6d dan Pages 392abe4f-4eee-4527-aa20-f7fb2eb433c6. Acuan Git 4c3d846832bcc83b7b854da769cf6087f4d6b472. Pertahankan D1 dan binding. Pastikan kunci push tersedia saat kembali ke V6.0. Pertahankan perbaikan validasi cookie saat membangun ulang. Periksa isolasi akses, pembayaran dan pesanan tanpa transaksi uji produksi.

---

# MUJAPRIME V5.9 — Pemulihan fitur dari ZIP

27 Desember 2026, 10.55.29 WIB · main · aplikasi 1b5142f9f7d6f0845141c1257af6f36d25cc83ca · sebelumnya dcc884d826f38a65f7704be37d1b29970b9bb178

- Pemilik mengonfirmasi Cloudflare D1 aktif dipertahankan tanpa impor data lama. ZIP mujaprime_biz_id-main (3).zip sesuai commit sebelumnya, mencakup sumber historis dan aplikasi aktif. Jangan membangun ulang dari index.html lama. Lihat juga MUJAPRIME_HANDOVER_V5.8.md, MUJAPRIME_HANDOVER_V5.7.md dan MUJAPRIME_HANDOVER_V5.6.md sebelum catatan V5.5 di bawah.
- .github/clean/clean.mjs dan pages.mjs memulihkan /tutorial/ dengan tampilan, pencarian, pemutar dan editor dari tutorial/index.html serta tutorial/videos.js. Dashboard → Video Tutorial menyimpan judul dan ID YouTube dengan pemeriksaan revisi di admin_records. Tidak ada tautan yang diimpor. Lima judul bawaan tampil sebagai Segera hadir sampai dikonfigurasi.
- Dashboard menampilkan penjualan lunas tujuh hari WIB, total dan dana terkonfirmasi bulan berjalan berdasarkan tanggal pesanan, produk terlaris menurut unit, CSV dan jumlah bukti tertunda. Nada opsional memeriksa bukti baru tiap 30 detik selama tab dashboard aktif. Web Push saat tab tertutup belum dikonfigurasi. Periksa pesanan baru membuka detail untuk ditinjau manual.
- Member Canva dan CapCut memiliki Perbarui +1 Bulan sesuai fungsi lama untuk mencatat pemakaian. Durasi dihitung dari tanggal mulai dan akhir, sisa dibatasi, revisi basi ditolak. Tanggal akhir tidak diperpanjang dan tidak ada pemotongan saldo. Riwayat penggunaan lama tidak diimpor. Jangan mengubah transaksi atau status anggota untuk uji produksi.
- Tidak ada migrasi. CLEAN_DB e08752a0-a57a-4798-97ff-4a6ce493f911 dan secret dipertahankan. Sebelum dan sesudah 3 pelanggan, 1 produk, 1 pesanan, 0 entri ledger. Perilaku pembayaran langsung dan persetujuan manual V5.7–5.8 tetap seperti sebelumnya. Tidak ada perubahan keuangan maupun pengaktifan layanan basis data historis.
- .github/clean/check.mjs, browser.mjs dan .github/workflows/admin-product-security.yml mencakup pengujian tambahan. Lokal sintaks, build Pages dan SQLite terisolasi lulus. Actions cabang 52052821282, 52052993841, 52053243796 serta main 52053402568 masing-masing 141 lulus, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440, 1816 px. HTTPS 52053507217 lulus 18 GET anonim termasuk hash app.js dan penolakan endpoint admin. Sampel Workers Analytics 18 permintaan, 0 error.
- Pages 392abe4f-4eee-4527-aa20-f7fb2eb433c6. Worker mujaprime-clean-api deployment 5bee6a0e-a41e-4b3d-ba17-da3841fa2c6d versi 3c74c142-384a-4370-aa1a-54431004d19e aktif 100%. Isi modul sesuai GitHub. Pemutaran tautan nyata, nada pada perangkat pemilik dan penulisan produksi belum diuji. Pemulihan ini mencakup fitur di atas, belum seluruh fungsi sumber historis.
- Rollback V5.8 melalui Worker 51516ab4-84c1-4fdb-9f8c-79fa2eec903f dari deployment 6afc164c-c6d1-4bc7-bdb8-b4e040a167bd dan Pages a0cabc30-b610-457c-a3a0-c679bb2d0ce7. Pertahankan D1, secret dan binding. Hindari mengedit keanggotaan dari versi lama karena kolom pemakaian baru belum dikenali. Periksa HTTPS, pesanan, isolasi sesi dan poin.

---

# MUJAPRIME V5.5 — Jumlah pembelian dan validasi ulang checkout

26 Desember 2026, 22.29.56 WIB · main · aplikasi cfb95624cd4d3e14a7bfa9be62be339baebbaec0 · implementasi 4360e68d7bcd43ef3f1c6019a43eea2ed829c381

- .github/clean/clean.mjs memisahkan jumlah Beli Sekarang dari keranjang tersimpan. Jumlah dibatasi stok dan maksimum 99 per produk. Perubahan jumlah, pembukaan pratinjau dan kembali ke pilihan metode mengambil ulang harga, ketersediaan serta poin tanpa menghilangkan pilihan metode. Perubahan keranjang lintas tab menutup pratinjau keranjang lama dan memuat ulang isi terkini. Coba lagi mempertahankan konteks pembelian.
- /api/quote mengembalikan transactionHold true. Klien tetap terkunci saat status tidak ada. Hanya server pengujian lokal yang menyimulasikan status terbuka. Tidak ada aktivasi transaksi, migrasi, perubahan secret atau binding. D1 CLEAN_DB tetap 2 pelanggan, 1 produk dan 0 pesanan.
- .github/clean/check.mjs, .github/clean/browser.mjs dan .github/workflows/admin-product-security.yml memperluas pemeriksaan hold, penghitungan jumlah, pilihan BSI serta keranjang lintas tab. Lokal Node 24 syntax, build Pages dan check.mjs SQLite lulus. Actions 51967891869 gagal pada selector tombol minus dan diperbaiki dengan label aksesibilitas. Node 22 cabang 51968008732 dan main 51968325673 masing-masing 141 lulus, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440 dan 1816 px.
- Pages 06b32be9-9ef0-490f-91f8-c003fc25ef67. Worker mujaprime-clean-api deployment 4d0e76fc-a218-43c2-9d5f-e3d18cf3d28b versi 893e7b73-6610-47a3-958d-32bdf2b195df aktif 100%. Kode aktif cocok dengan GitHub. Actions 51968467120 pada verify/v55-readonly lulus 19 GET HTTPS dan 1 POST baca saja /api/quote. Produk valid, nominal dan poin sesuai katalog, hold aktif tanpa metode pembayaran aktif. Sampel Workers Analytics 21 permintaan, 0 error.
- Tersisa uji visual perangkat pemilik. Pembayaran riil, unggah bukti, verifikasi admin, pemenuhan, refund dan penukaran poin tetap menunggu persetujuan terpisah.
- Rollback ke V5.4 dengan Worker 2d57531c-9f94-4a10-b58a-0d02709d3a78 dari deployment 5594f095-8238-4991-9802-5eb44f56bf9a dan Pages 4f9666fe-3132-4a96-af50-5426b87dff1b. Acuan Git 320d76cd25ae60cf10def27aa643ff60a59a8b11. Pertahankan D1, binding, secret dan hold. Uji kembali katalog, akses sesi dan penolakan transaksi. V5.4 belum mengirim field transactionHold.

---

# MUJAPRIME V5.4 — Pilih dan Detail Pembayaran

26 Desember 2026, 22.16.57 WIB · main · aplikasi 510c06baffa354728a153036c225bcd36115ecd2

- .github/clean/clean.mjs mengikuti alur video 1226(4).mp4. Pilih Pembayaran menampilkan ringkasan produk, GoPay, DANA, Bank BSI dan QRIS, subtotal, biaya admin, total, tombol bayar dan batal. Pratinjau detail menampilkan paket, potensi poin, petunjuk metode, area QRIS, waktu dan formulir bukti. Pilihan metode dipertahankan saat kembali. Penanda metode menggunakan teks bergaya.
- Transaction hold tetap aktif. Produksi hanya menampilkan subtotal aktual. Biaya dan total final belum tersedia. Bayar, kode QR, hitung mundur, unggah dan verifikasi tetap nonaktif. Tidak ada nomor tujuan, QR atau biaya yang disalin dari video. Tanpa migrasi, gateway atau perubahan finansial. D1 CLEAN_DB tetap 2 pelanggan, 1 produk dan 0 pesanan. Secret dan binding tetap.
- .github/clean/check.mjs memperbaiki simulasi BRI menjadi BSI. .github/clean/browser.mjs menambah uji preview, navigasi kembali, kontrol terkunci dan metode. .github/workflows/admin-product-security.yml mencakup patch/v54-payment. Lokal Node 24 syntax, build Pages dan check.mjs terisolasi lulus. Actions Node 22 branch 51966603351 dan main 51966787285 masing-masing 141 lulus, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440, 1816 px. Simulasi terisolasi memeriksa timer 15 menit, pembatalan dan unggah bukti dengan status Menunggu verifikasi.
- Pages 4f9666fe-3132-4a96-af50-5426b87dff1b. Worker mujaprime-clean-api deployment 5594f095-8238-4991-9802-5eb44f56bf9a versi 2d57531c-9f94-4a10-b58a-0d02709d3a78 aktif 100%. Modul cocok dengan GitHub. Actions 51966938354 pada verify/v54-readonly lulus 19 GET HTTPS termasuk hash app.js dan 404 untuk checkout, payment/proof, payment/cancel. Sampel Workers Analytics 19 permintaan, 0 error.
- Belum diverifikasi visual pada perangkat pemilik. Konfigurasi nominal resmi, tujuan pembayaran, QRIS privat dan alur verifikasi manual produksi tetap menunggu izin terpisah. Jangan membuka transaksi melalui perubahan UI saja.
- Rollback V5.3 dengan Worker 2ccd3f87-edcb-4a99-b600-2bbbea3cf218 dari deployment 7337debe-2670-4138-a650-6031cbb6de7a dan Pages 7a42323a-4cb9-4430-a0fd-172f9117382c. Acuan Git 9793051fe2c5ee39e5e24da91f0756d1deebbc24. Pertahankan D1, binding, secret dan hold. Periksa ulang HTTPS, isolasi sesi, katalog dan penolakan transaksi.

---

# MUJAPRIME V5.3 — Data Pendaftar

26 Desember 2026, 22.00.38 WIB · aplikasi 9497507722342009de6d097d6bc34920a42cef05 · main

- .github/clean/clean.mjs mengembalikan susunan Data Pendaftar berdasarkan gambar pemilik. Pencarian, CSV, refresh, panel reset, statistik total/hari/minggu/bulan WIB (Senin awal minggu), foto privat atau inisial, waktu daftar, nama, WhatsApp, email, poin dan detail akun. Tombol bintang membuka detail dan pilihan mengisi alamat email. Hapus, Hapus Semua dan Init Poin dinonaktifkan. Transaction hold tetap aktif.
- Reset anggota menggunakan sesi admin, pemeriksaan Origin, ID dan email yang harus sesuai, dua isian password 12–128 karakter serta konfirmasi verifikasi identitas oleh admin. Verifikasi identitas dilakukan manual. Hanya password baru yang diketik dapat ditampilkan atau disalin sebelum penyimpanan. Setelah reset, sesi anggota terkait dicabut dalam batch yang sama. Pergantian password setelah masuk dianjurkan, belum dipaksakan.
- Tanpa migrasi. CLEAN_DB tetap mujaprime-clean-20261226 dan ADMIN_PASSWORD dipertahankan. D1 sebelum/sesudah 2 pelanggan, 1 produk, 0 pesanan. Tidak ada reset, perubahan poin atau penghapusan anggota produksi.
- .github/clean/check.mjs dan .github/clean/browser.mjs menambah uji otorisasi foto, reset, pencabutan sesi dan kontrol Pendaftar. .github/workflows/admin-product-security.yml mencakup patch/v53-people. Lokal Node 24 syntax, build Pages dan SQLite terisolasi lulus. Actions Node 22 cabang 51964651984 dan main 51964808809 masing-masing 141 lulus, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440, 1816 px.
- Pages 7a42323a-4cb9-4430-a0fd-172f9117382c. Worker mujaprime-clean-api deployment 7337debe-2670-4138-a650-6031cbb6de7a versi 2ccd3f87-edcb-4a99-b600-2bbbea3cf218 aktif 100%. Modul aktif cocok dengan GitHub. Actions verify/v53-readonly 51964984301 lulus 17 GET HTTPS termasuk hash app.js dan 403 anonim untuk people, member-photo dan member-reset. Sampel Workers Analytics 17 permintaan, 0 error.
- Tersisa tinjauan visual pemilik setelah login ulang ke /admin/?tab=people. Angka dan identitas di gambar tidak disalin. Pengujian reset hanya di database terisolasi.
- Rollback ke V5.2 dengan Worker e8978aeb-79cb-4ce9-b850-567e0e1128b0 (deployment 5c0d1d51-10cb-47b3-bb08-9664a76f4a96) dan Pages e591d763-8304-4314-8bbd-11a8e74bbbbf. Acuan Git 56f4c36c968b55f37240ff52f1e6da4f9881a2d4. Pertahankan D1, secret, binding dan hold. Verifikasi HTTPS dan isolasi sesi setelah rollback.

---

# MUJAPRIME V5.2 — Verifikasi sesi produksi dengan pemilik

26 Desember 2026, 21.53.59 WIB · aplikasi 55b502d4d351b86566325220fe0b1e833cba61af · acuan main 06aeec5ba5dc224f0552677c05cc7587cc7494fb

- Pemilik berhasil masuk di /admin/. Dashboard menunjukkan 1 produk, 2 pendaftar dan 0 pesanan. Keempat belas menu terbuka dengan sesi admin aktif. Pendaftar memuat dua baris detail. Formulir Member Canva dan Member CapCut masing-masing menawarkan dua akun. Formulir Chat AI terbuka. Semua formulir dibatalkan tanpa disimpan.
- Sesi pelanggan juga aktif di browser yang sama. Setelah logout admin, akses langsung ke Pendaftar dan Dashboard kembali menampilkan Masuk Admin. Akun pelanggan tetap menampilkan profil, saldo, poin dan riwayat kosong. Keranjang terbuka dalam keadaan kosong. Sesi pelanggan dibiarkan aktif. Tidak ada data pribadi yang dicatat.
- D1 CLEAN_DB tetap 2 pelanggan, 1 produk, 0 pesanan. Transaction hold aktif. Tidak ada migrasi atau perubahan kode. Hanya MUJAPRIME_HANDOVER.md yang diperbarui. Worker deployment 5c0d1d51-10cb-47b3-bb08-9664a76f4a96 versi e8978aeb-79cb-4ce9-b850-567e0e1128b0 aktif 100%. Pages terverifikasi e591d763-8304-4314-8bbd-11a8e74bbbbf. Actions 51963332592 pada acuan main lulus 141 tes, 0 gagal, 0 dilewati.
- Hasil ini memperbarui catatan uji pemilik di bawah. Logout pelanggan saat admin aktif, registrasi, perubahan profil dan CRUD tulis hanya diuji secara terisolasi. Instalasi PWA pada perangkat fisik belum diverifikasi. Prosedur rollback V5.1 tetap seperti di bawah.

---

# MUJAPRIME V5.2 — Bantuan, keanggotaan dan pemisahan sesi

26 Desember 2026, 21.44.48 WIB · main · aplikasi 55b502d4d351b86566325220fe0b1e833cba61af · implementasi a27d5573ef99b0b6cb1b5155a4d5ec43510194d2

## Perubahan dan batas operasi

- .github/clean/clean.mjs menambahkan pengelolaan FAQ di menu Chat AI. Admin dapat menambah, mengedit, menonaktifkan dan menghapus FAQ dengan pemeriksaan revisi. GET /api/faq hanya mengirim pertanyaan dan jawaban aktif dari admin_records area faq. Pesan pelanggan tetap di browser. Bantuan memakai aturan bawaan, pencocokan pertanyaan dan katalog. Belum ada model AI generatif. Aturan pembayaran, akun dan perlindungan data pribadi tetap didahulukan. Buka ulang halaman untuk memuat perubahan FAQ.
- Formulir Member Canva dan Member CapCut memakai daftar Pendaftar untuk memilih ID dan mengisi nama, email serta WhatsApp. Pemilihan akun tidak memberikan hak admin. Perubahan sesi lintas tab dipisahkan per peran. Sesi admin yang berakhir saat membuka data memicu pemuatan ulang halaman masuk. Cookie dan otorisasi V5.1 dipertahankan. Tidak ada perubahan desain atau jumlah menu.
- Tidak ada migrasi. CLEAN_DB tetap mujaprime-clean-20261226 (e08752a0-a57a-4798-97ff-4a6ce493f911). Pemeriksaan baca sebelum dan setelah rilis menunjukkan 2 pelanggan, 1 produk dan 0 pesanan. Setelah rilis ada 1 sesi admin belum kedaluwarsa dan 0 FAQ. Tidak ada penulisan data uji ke produksi. Transaction hold aktif. Pembayaran, refund, pemenuhan dan penukaran poin tetap terkunci.

## Pengujian dan produksi

- .github/clean/check.mjs dan .github/clean/browser.mjs menambahkan pengujian FAQ, privasi, revisi, publikasi dan pengisian akun. .github/workflows/admin-product-security.yml mencakup branch patch/v52-support. Lokal Node 24 lulus pemeriksaan sintaks, build Pages dan check.mjs SQLite terisolasi. Chromium lokal tidak memiliki biner. Actions 51962688090 gagal pada referensi ID uji, diperbaiki dalam 55b502d.
- GitHub Actions Node 22 branch 51962883539 dan main 51963056026 sukses. Masing-masing 141 lulus, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440 dan 1816 px mencakup 14 menu. Pengujian autentikasi, profil, CRUD, katalog dan simulasi transaksi memakai basis data terisolasi.
- Pages mujaprime-biz-id deployment aplikasi 12f33635-61d6-462f-a0ea-9786ce48da54. Push dokumentasi dapat memicu build Pages berikutnya. Worker mujaprime-clean-api deployment 5c0d1d51-10cb-47b3-bb08-9664a76f4a96 versi e8978aeb-79cb-4ce9-b850-567e0e1128b0 menerima 100% trafik. Isi modul aktif cocok dengan GitHub. ADMIN_PASSWORD dan CLEAN_DB terverifikasi tanpa membaca nilai secret.
- Actions 51963153003 pada verify/v52-readonly menjalankan 15 GET HTTPS di www.mujaprime.biz.id. Halaman utama, admin, akun, daftar, app.js dengan SHA-256 sesuai build, manifest, katalog dan FAQ 200. Akun dan sesi admin anonim 401. Produk admin, pendaftar dan pengaturan FAQ anonim 403. GET admin-review dan checkout 404. Sampel Workers Analytics 21.44.49–21.45.48 WIB mencatat 5 permintaan, 0 error.
- Tersisa uji pemilik di /admin/ dengan password asli, pemeriksaan Pendaftar dan logout lintas tab saat akun pelanggan tetap aktif. Pengujian produksi anonim tidak membuktikan login pemilik, registrasi pelanggan, perubahan profil, pemasangan PWA di perangkat atau CRUD produksi. Integrasi Vercel lama melaporkan status gagal pada commit cabang, tidak digunakan untuk rilis.

## Rollback V5.1

Pertahankan hold. Pulihkan Worker versi d9b25688-4d77-43f2-bffe-651dcee46080 dari deployment e674ef3e-16d0-4586-9051-c431389af473 ke 100% trafik dan pulihkan Pages cf6aa2ae-facb-4393-adbb-97bb81b9925c. Acuan Git 170f17cbaee16bab53c153557a9b5cc5ce0d9f1f. Gunakan revert commit aplikasi bila perlu agar build berikutnya konsisten. Jangan ubah D1, binding atau secret. Periksa ulang HTTPS, katalog, isolasi sesi dan hold. Data FAQ tetap tersimpan meski V5.1 tidak menampilkannya.

---

# MUJAPRIME V5.1 — Konfigurasi aktif

26 Desember 2026, 21.10.57 WIB · main · commit aplikasi 40de4c17c8f3c37a3cf5a0990d58c1ee2545c732

## Implementasi dan batas operasi

- .github/clean/clean.mjs memisahkan login, pemeriksaan sesi dan logout admin melalui POST /api/admin-login, GET /api/admin-session dan POST /api/admin-logout. Halaman /admin/ hanya meminta password. Worker memverifikasi ADMIN_PASSWORD dengan Web Crypto dan menolak akses bila secret tidak tersedia. Pembatasan atomik 8 percobaan per IP dalam 10 menit, validasi Origin, metode dan isi permintaan.
- Cookie __Host-mpadmin berlaku 8 jam, Secure, HttpOnly, SameSite=Strict, Path=/ tanpa Domain. D1 hanya menyimpan digest SHA-256 token acak 256 bit. Operasi admin, cakupan SQL dan media privat memeriksa sesi admin. catalog_admins tersimpan sebagai arsip tanpa hak akses.
- Registrasi dan login email pelanggan tetap memakai sessions dan __Host-mpnew. Tidak ada isAdmin pada akun. Kedua sesi dapat aktif bersamaan dan logout terpisah.
- Desain V5.0 dan 14 menu dipertahankan — Dashboard, Produk, Section Header, Pendaftar, Member Canva, Member CapCut, Top Pembeli, Tukar Poin, User Tukar Poin, Item Koleksi, Pesanan, Log Poin, Install APK, Chat AI. Transaction hold tetap aktif. Pembayaran, pemenuhan, refund dan penukaran poin tetap terkunci.
- .github/clean/006.sql diterapkan sekali pada CLEAN_DB, D1 mujaprime-clean-20261226 (e08752a0-a57a-4798-97ff-4a6ce493f911). Dua tabel admin_sessions dan admin_login_limits serta dua indeks kedaluwarsa terverifikasi. Hitungan sebelum dan sesudah sama, 2 pelanggan, 1 produk, 0 pesanan. Tidak ada data uji yang dimasukkan ke produksi.

## Bukti verifikasi dan rilis

- .github/clean/check.mjs, .github/clean/browser.mjs dan .github/workflows/admin-product-security.yml diperbarui. GitHub Actions Node 22 patch 51958843429 dan main 51959079285 berhasil. Syntax check clean.mjs dan build pages.mjs berhasil. node --test 141 lulus, 0 gagal, 0 dilewati. Chrome 360, 390, 452, 1366, 1440 dan 1816 px. Basis data terisolasi untuk registrasi, login, pemisahan sesi, logout, kedaluwarsa, percobaan serentak, 14 menu, CRUD, media dan hold.
- Pages mujaprime-biz-id deployment aplikasi 77693729-90aa-4496-a907-daf240ea95a1. Worker mujaprime-clean-api deployment e674ef3e-16d0-4586-9051-c431389af473, versi d9b25688-4d77-43f2-bffe-651dcee46080 menerima 100% trafik www.mujaprime.biz.id/*. SHA-256 kode aktif cocok dengan berkas aplikasi. Binding CLEAN_DB dan secret ADMIN_PASSWORD tetap tersedia.
- Pemeriksaan produksi hanya baca melalui Actions 51959486391 pada branch sementara. HTTPS /, /admin/, /app.js dan /api/catalog menghasilkan 200. Chrome menampilkan Masuk Admin dengan satu password tanpa email. Tanpa sesi, /api/admin-session dan /api/account menghasilkan 401, /api/admin-products dan /api/admin-panel?area=people menghasilkan 403. Seluruh respons tersebut no-store.
- Sampel Workers Analytics sejak deployment hingga sekitar 21.14 WIB mencatat 23 permintaan dan 0 error runtime. Query log peristiwa kosong sehingga detail log belum dapat diverifikasi. Pemilik perlu menguji login dan logout di /admin/ secara langsung. Registrasi, login pelanggan dan operasi dashboard yang membutuhkan sesi belum diuji di produksi.

## Rollback

Jika terjadi kegagalan kritis, tutup akses admin termasuk API dan media privat sebelum kembali ke kode lama yang memakai hak pelanggan. Pertahankan hold. Di Cloudflare Workers pilih mujaprime-clean-api dan pulihkan versi f7896990-621f-4403-a0de-abb93ba5e439 dari deployment 58effbbc-3774-4100-8579-c15489881de5 bila diperlukan. Untuk regresi Pages pulihkan 38b83351-b8f4-4959-b6ff-37bdb48eeb29. Acuan Git sebelum patch 4c857c04f00d927c823decbd43412afcf354e2c0. Pertahankan D1, tabel tambahan, binding dan secret. Verifikasi rute, HTTPS, katalog, penolakan akses tanpa sesi dan hold. Buka kembali akses admin hanya setelah versi dengan isolasi sesi lulus regresi dan aktif.

---

# Arsip sebelum V5.1 — instruksi di bawah tidak berlaku untuk produksi aktif

# MUJAPRIME — V5.0 · Arsitektur aktif
26 Desember 2026 · main · rilis bertahap · penerimaan lengkap masih terbuka

## Rilis aktif 26 Desember 2026 · 19.10 WIB

- Kode 05c38ed002eed5490d8801b490bd7e0797d363eb, revisi teruji 1b3d1181799bd8a886cf81651ded19f14d0f4673. Actions 51945488027 lulus 141/141. Pages 30ed6720-90f7-4e98-b84e-500e3bb9de47 berhasil. Deployment a64de336-68c6-4125-b52c-66189811bd3b, versi Worker 5e05df28-6812-427d-b024-1b8496d64425 100%. SHA-256 sumber aktif sama dengan clean.mjs. Binding tunggal CLEAN_DB dan rute www tetap. Tidak ada migrasi atau pemulihan data. Jumlah akun, admin, produk dan pesanan sebelum dan sesudah sama.
- Edit cepat urutan, stok dan terjual dengan pemeriksaan revisi. Filter dan CSV peringkat terpisah dari VIP. Rincian item dan riwayat pembayaran menggunakan data tercatat. Profil memiliki formulir ubah password dengan verifikasi password saat ini dan pengakhiran sesi. Detail produk menampilkan proyeksi poin, stok dan deskripsi terpisah. Pilihan pembayaran memerlukan metode dari server.
- Chrome terisolasi pada 360, 390, 452, 1366, 1440 dan 1816 px menguji 14 menu termasuk tambah, batal, simpan, edit, hapus pada tujuh menu pengelolaan di semua lebar, CSV, perpindahan induk, gambar, pengaturan kontak dan akses laporan. Logout pada 1816 px. Pemeriksaan formulir keamanan meliputi ketidakcocokan konfirmasi. Pengujian perubahan password yang berhasil hanya melalui API lokal. Satu tes sesi admin lama pernah gagal pada putaran 51945345318 lalu lulus pada putaran penuh. Kode autentikasi arsip tidak dipakai atau diubah.
- Bukti privat dan persetujuan atau penolakan klaim melalui browser hanya pada server uji lokal di memori. Penanganan transaksi finansial diuji terpisah pada SQLite. Produksi tetap terkunci. Jangan mengaktifkan transaksi dari UI. Login pemilik produksi dan kesamaan visual menyeluruh masih memerlukan verifikasi. Catatan di bawah menjelaskan rilis sebelumnya.

## Rilis 26 Desember 2026 · 18.55 WIB

- Commit d48d0872db80841d84d717e4fde3699a8de65441 · GitHub Actions 51943985095 PASS 141/141 · Pages 3e79ad37-5206-4d18-8874-fdd0e84daa73 · Worker deployment 38f477f3-3395-49ca-823c-1076789a345e · versi 14dfb854-eb8a-4027-90b0-e6a0bf260bfa 100%. Sumber Worker cocok dengan main. Route www dan CLEAN_DB tetap. Jumlah akun, admin, produk dan pesanan sama sebelum dan sesudah. Tidak ada migrasi atau pemulihan data.
- Statistik penukaran dan stok diperbaiki, peringkat sesuai pembelian, detail dan filter laporan, CSV, gambar hadiah, diskon terhitung, panduan dan demo terpisah. Chrome menambahkan ICCP pada WebP. Kanvas kini menghapus metadata sebelum validasi ketat. Kartu produk, tombol keranjang, daftar, pengaturan, pengakhiran sesi lain dan navigasi informasi diperbarui.
- Chrome lokal melalui CI pada 360, 390, 452, 1366, 1440 dan 1816 px. Keempat belas menu diuji termasuk refresh, pencarian atau kondisi kosong sesuai menu. Pada 390 dan 1440 px diuji tambah, batal, simpan, edit dan hapus untuk Produk, Item Koleksi, Section Header, Member Canva, Member CapCut, VIP dan Hadiah. Uji CSV memeriksa pemicu unduhan. Cek logout pada 1816 px. Uji akses bukti, persetujuan dan pembatalan klaim menggunakan SQLite memori saja.
- HTTPS tamu menampilkan beranda, kartu produk, pendaftaran, daftar isi privasi dan gerbang admin. Belum ada uji sesi pemilik versi ini, pembandingan visual menyeluruh atau pengujian setiap kombinasi tombol. Laporan pesanan terbatas pada catatan pembayaran. Bukti privat, pemenuhan, persetujuan klaim dan transaksi nyata belum aktif. Batasan di bawah tetap berlaku.

## Produksi

Hanya www.mujaprime.biz.id/* melalui mujaprime-clean-api. Binding tunggal CLEAN_DB ke mujaprime-clean-20261226. Pages mujaprime-biz-id membangun .github/clean dengan node pages.mjs ke dist. Perubahan Pages saja tidak menerbitkan Worker. Domain tanpa www masih pending pada pemeriksaan Pages. Pertahankan data baru dan kunci transaksi. Tidak ada koneksi ke arsip.

- Basis 75b78a8. Migrasi aditif .github/clean/005.sql PASS pada SQLite dan D1, quick_check ok dan foreign_key_check kosong. Tabel baru customer_settings, install_counts dan reward_requests. Tidak perlu menjalankan schema.sql pada produksi.
- d245d17382840f0becbabf2f20589226969564f7 · Actions 51941296820 PASS 141/141 · Pages 1c1cc9f0-db19-47de-967d-0cca69ca488c · deployment e64be8e1-242b-4aa6-a5d8-7b49ba1d4ff9 · versi a3dce7a3-e57b-4b01-ad2d-91d828164f8b 100%. Sumber cocok. Pemeriksaan HTTPS tamu PASS beranda, detail, formulir akun, gerbang admin, privasi, peringkat dan hadiah kosong. Metrik 18.30.21–18.31.17 WIB menunjukkan 28 sukses, satu koneksi klien terputus, nol error Worker.

## Fungsi dan batasan

Katalog dan pencarian induk dan item aktif, banner geser, ringkasan satu paket, keranjang lokal, profil dan foto privat, tema, bahasa parsial Indonesia/Inggris, peringkat berdasarkan jumlah pesanan lunas, hadiah dan halaman informasi tersedia. Simpan membuka keranjang. Login email tetap baca-saja dalam profil. Dashboard admin mengatur kontak dan pilihan jenis keanggotaan USER JOIN. Penautan paket menggunakan ID akun dari Pendaftar. Admin harus memverifikasi pemilik sebelum penautan. FAQ menggunakan katalog, percakapan tidak diarsipkan. Statistik pemasangan adalah laporan peristiwa browser tanpa identitas perangkat.

Belum terverifikasi di produksi untuk login pemilik versi ini, perubahan data, instalasi, dan kesamaan visual menyeluruh. Kebijakan final, kontak tambahan, arti USER JOIN dan tujuan privat perlu konfirmasi. Layanan AI generatif belum dikonfigurasi. Pembayaran, pemenuhan, refund dan penukaran poin produksi dikunci. Jangan membuka sebelum integrasi resmi, persetujuan pemilik dan uji D1 atomik termasuk konkurensi. Tes SQLite dan penyedia lokal tidak membuktikan kesiapan transaksi nyata.

## Pengujian

Node 24 dari root repositori. Jalankan node --check .github/clean/clean.mjs, node .github/clean/pages.mjs dan node --test. CI memakai Chrome di enam lebar layar. Test server hanya loopback dengan SQLite memori. Jangan publikasikan fixture, server tes, skema atau kode internal ke dist.


- 8d6b4a941c6c51a503f0c848c5b16951e8f54bcb · Actions 51941706445 PASS 141/141 · Pages bb1a6dc5-b4a3-409d-9367-7854b3966bf0 · deployment d1d56e0e-7a78-43b4-9cb8-8e49a70de100 · versi 335f083d-e369-4ead-9b00-d4cb334275b3 100% saat rilis. Sumber cocok. Chrome menguji pembukaan 14 menu admin, pengaturan akun, pilihan pembayaran simulasi dan pembatalan. Uji bukti menggunakan data lokal saja. Pembukaan menu tidak membuktikan setiap aksi tulis.

- 6e8bc5b70cf87a7ddec631534dfa7cf80a413977 · Actions 51942030180 PASS 141/141 · Pages f00900df-0b19-4497-ba5a-e2cdb4ccfd3b · deployment c4a17963-0c03-4c47-b6c8-444dab509184 · versi 4786bb1e-1a7c-4f34-90e0-09d05140e850 100%. Sumber Worker diunduh dan cocok. Uji overflow beranda, bantuan, detail, pengaturan, pembayaran simulasi pada 360, 390, 452, 1366, 1440 dan 1816 px PASS. Refund simulasi diuji terpisah. Perubahan dokumentasi sesudahnya tidak mengubah kode runtime.

## Rollback

Jika ada regresi, pilih versi Worker bersih sebelumnya 14dfb854-eb8a-4027-90b0-e6a0bf260bfa dan Pages fc936e7e-0872-4c92-beed-1c270ef01674 setelah memeriksa ulang sumber, rute dan binding. Pertahankan tabel baru serta semua data. Jangan mengaktifkan Functions lama atau memulihkan basis data historis.

---

# Arsip historis nonaktif

Semua bagian di bawah ini hanya untuk riwayat. Instruksi dan konfigurasi lama tidak berlaku untuk produksi.

# MUJA PRIME — Handover

## 22 Desember 2026 — local proxy and bridge regression

- PASS Node v22.16.0: manually transcribed non-secret modules from connector results into isolated /tmp/mpcheck, no git clone. node --test lab/*.test.mjs: 2/2 focused tests, 0 failed, 239.108464 ms. Proxy regression committed 563fdfd (lab/proxy.test.mjs); bridge case already in lab/preview-worker.test.mjs was run separately. Mock fetch and DB guard only; no live credentials. Full SQLite suite and Node 24 not run; no byte-for-byte checkout verification. No new runtime fix or deployment. Live 503 bridge-secret and backup/restore remain unresolved. Production and billing unchanged.

## 22 Desember 2026 — runtime audit Instant

- LIVE 10:50 UTC: deployment dpl_8L4wo31NtgiH3QFpEoGmjGNLkhjm GET /api/mp-session 503 bridge-secret; GET /api/mp-auth-check 200 ready; keduanya private,no-store. Vercel authenticated fetch dapat membuat share link sementara 23 jam; tidak ada link dicatat. Cloudflare settings mencantumkan MP_VERCEL_BRIDGE_TOKEN secret_text, D1, scope, Google client dan Firebase project; nilai tidak dibaca atau diubah. Runtime tetap gagal. Tidak ada deployment baru.
- LOCAL BLOCKED: Node v22.16.0 tersedia, git ls-remote gagal DNS github.com, repo tidak tersedia lokal. Node 24 suite belum dijalankan; tidak ada klaim PASS. Backup/restore tetap belum terverifikasi. Tidak ada perubahan produksi, data, billing atau secret. Berikutnya salin modul non-secret dari GitHub untuk tes lokal atau gunakan checkout terautentikasi, kemudian uji runtime dengan jalur secret yang didukung.

## 22 Desember 2026 — staging bridge code checkpoint

- Commit 6a6e55a menyelaraskan alias proxy Vercel dengan origin member-handler dan meneruskan origin kanonis setelah pemeriksaan origin browser. Commit 3856430 memperbarui fixture bridge dan menambah regresi fail-closed. NOT RUN: tes lokal dan endpoint live belum dijalankan; jangan klaim PASS. 503 bridge-secret masih unresolved; jangan melemahkan pemeriksaan token atau mengubah secret tanpa jalur aman. Backup/restore masih belum terverifikasi. Tidak ada deployment manual, perubahan produksi, data atau billing. Berikutnya jalankan Node 24 tests, verifikasi binding runtime dan endpoint staging terproteksi.

## 22 Desember 2026 WIB — audit API Instant lanjutan

- PASS metadata Vercel: produksi dpl_2KDvNn56LhnF2gy1GzsY9SB8P5bu READY main 2a55ae4, isRollbackCandidate=true; deployment sebelumnya dpl_5FamWXP9Hom1bUorWwLosWtZuTUr juga kandidat rollback. Manual staging dpl_8L4wo31NtgiH3QFpEoGmjGNLkhjm READY, target null, meta kosong. Tidak membuktikan SHA atau sesi live.
- PASS inventaris akun Cloudflare staging: Worker mujaprime-member-auth-staging deployment b68501c5-e260-4453-a93f-e8606f1f7b55 versi 91dc3094-cfee-4593-b140-64e301d9bebb 100%; D1 staging d0634939-6c90-48b6-b26e-8ef9213bac16 terdaftar terpisah dari backup. R2 hanya mujaprime2 pada akun ini; jangan gunakan sebagai sandbox. Metadata bukan bukti secret runtime atau restore.
- NO-GO: belum ada bukti baru Colab, backup/restore, sesi live atau migrasi. Tidak ada perubahan runtime, kode aplikasi, data, secret, DNS atau billing. Audit berikutnya: verifikasi endpoint staging terproteksi dan binding secret tanpa membaca nilainya, kemudian uji lokal sebelum perubahan staging.

## 22 Desember 2026 WIB 17:32 — checkpoint Instant

- PASS audit GitHub: HEAD staging 3607d50e61a47def4bf865ae5ca726e2c87a7734 sebelum commit dokumentasi ini. Handover dibaca kembali. Tidak ada konektor langsung Firestore, Colab, Neon atau Turso yang terlihat pada sesi ini; bukti PASS backup/restore produksi belum diperoleh. Jangan mengulang backup tanpa memeriksa hasil Colab sebelumnya.
- NO-GO produksi: pertahankan kandidat Neon tiga file, jangan merge branch penuh. Login Google/Firebase identity-check historis PASS, sesi member masih belum terbukti. D1/R2 dan impor Turso live belum diverifikasi ulang. Tidak ada perubahan aplikasi, deployment, data, DNS, secret atau billing pada checkpoint ini.
- Berikutnya: peroleh bukti Colab PASS dan rekonsiliasi cakupan sumber, audit metadata Vercel dan Cloudflare, lalu uji staging dan rollback sebelum rilis. Kerjakan bertahap tanpa upgrade atau pergantian model.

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

- 2026-12-22 WIB 07 katalog dan keranjang | 8488d20 + 6d667f9. [Alias Preview tetap](https://mujaprime-turso-preview-mujahiid.vercel.app/) → dpl_HHDP9PdxAVcCoT5whmsk6GZ5hKVQ READY, target Preview. GET / dan /api/mp-catalog HTTP 200, HTML identik, database test-mp-001, checkout false. PASS Node 24 node --test lab/*.test.mjs lab/test.mjs 9/9, node lab/check-demo.mjs 3/3 dan node lab/check-cart.mjs 3/3. Matriks 09/11/12 parsial. DOM simulasi memakai HTML dan JSON live, tambah satu unit Rp10.000 lalu hapus PASS. Variasi hanya fixture. Belum E2E browser untuk keranjang. Setiap deploy manual berikutnya perbarui alias hanya setelah cek target Preview. Belum mengizinkan alias di Firebase. Verifikasi pemisahan akun backup sebelum OAuth. Jangan aktifkan checkout atau hubungkan database pelanggan. Rollback UI dengan alihkan alias Preview kembali ke dpl_6ryNXHH9g4axPFWp7vwSxa86eHuo.

- 2026-12-22 WIB 07 Chrome | PASS pada alias Preview 8488d20. Detail Paket Uji MUJAPRIME tersedia, tambah satu unit Rp10.000, tombol ganda disabled, Hapus mengosongkan keranjang. Matriks 09 dan 12 untuk produk tunggal. Variasi masih simulasi. Tidak ada transaksi.

- 2026-12-22 WIB 03 HTTP member | 091a21e 2bb6b3d. PASS 10/10 node --test lab/*.test.mjs lab/test.mjs. Handler Fetch terisolasi untuk alias Preview, cookie HttpOnly Secure SameSite Strict, no-store, cek binding aktif, logout dan rotasi. Verifier Google tiruan, D1 SQLite lokal, admin route tidak diterbitkan. BLOCKED live. Cloudflare D1 hanya backup, akses subscriptions ditolak, dashboard perlu login. Pastikan paket gratis dan DB khusus uji sebelum binding. Firebase cadangan belum terbukti terpisah. Jangan menerbitkan verifier tiruan. 

- 2026-12-22 WIB 03 D1 live | 5070395 lab/preview-d1.sql diterapkan ke DB baru mujaprime-member-auth-staging. Hint apac. PASS SQL live 1 anggota sintetis, 2 sesi sintetis, 1 valid, 0 setelah logout, 0 anggota dan 0 sesi setelah pembersihan fixture. Tidak mengubah backup atau billing. Akses D1 sudah berfungsi, tidak perlu login untuk tahap ini. Berikutnya hubungkan binding terbatas dan verifier Google dengan daftar anggota uji eksplisit. Belum E2E OAuth.

- 2026-12-22 WIB 03 Worker privat | 45416ad 1632f6b. Worker mujaprime-member-auth-staging terpasang dengan lab/preview-worker.mjs, lab/member-http.mjs dan lab/d1-session.mjs. GET settings memverifikasi MP_PREVIEW_DB cocok UUID D1 baru, MP_SCOPE staging dipasang. workers.dev dan previews_enabled false. Tidak ada rute publik yang dibuat. PASS 11/11 node --test lab/*.test.mjs lab/test.mjs. Pengujian handler lokal memakai verifier tiruan. POST terkunci 503 sampai tersedia MP_GOOGLE_VERIFIER via service binding dan MP_GOOGLE_CLIENT_ID khusus staging. Belum ada anggota aktif, akses dari Vercel, login E2E atau checkout live. Jangan pasang verifier tiruan. Lanjutkan dengan OAuth sandbox terisolasi dan gateway autentikasi tanpa menonaktifkan proteksi Preview.

- 2026-12-22 WIB 02 | Audit lanjutan lintas layanan (read-only), untuk kesinambungan Plus/Business. GitHub mengonfirmasi branch `staging/turso-resilience-20261221` ada dan file handover ini berada di branch tersebut. Vercel team `Mujahiid` (Pro) menghubungkan repository ke proyek `mujaprime-biz-id` (`prj_78jduq8yWX3EtWx0KoF6McqV386w`). Deployment terbaru untuk branch kerja pada proyek ini: `dpl_HxCzpXN1xbDP9pdV7baKfGzDEmKf`, commit `69b0915f64bbb4353524a219c5f4e12db9f36e65`, status ERROR, pesan `Resource provisioning failed`; event build yang tersedia kosong. Ini masih blocker provisioning Preview pada proyek Git-linked, bukan bukti kegagalan aplikasi. Proyek terpisah `mujaprime-turso-staging` (`prj_rbGJx0LYZCwA3OY164sTrRrpDBYx`) memiliki deployment terbaru `dpl_HHDP9PdxAVcCoT5whmsk6GZ5hKVQ` status READY, tetapi metadata deployment tidak mengembalikan commit SHA, branch atau target environment (target null). Lima deployment terakhir proyek terpisah tercatat READY. Jangan menyamakan proyek manual ini dengan proyek Git-linked atau menganggap deployment READY sebagai bukti bahwa branch Git telah terpasang. Tidak ada deployment, secret, resource, DNS, database, billing, main atau produksi yang diubah. Audit file juga mengonfirmasi `vercel.json` branch ini hanya mempublikasikan demo dan `/api/mp-catalog`; Worker member tetap menolak POST bila verifier Google/client ID tidak tersedia. STATUS: audit metadata PASS; provisioning branch BLOCKED; hubungan source SHA proyek manual BELUM DIVERIFIKASI. Berikutnya: selidiki provisioning deployment Git-linked melalui event/konfigurasi build; verifikasi SHA dan GET katalog pada proyek staging manual yang sudah READY; lanjutkan OAuth sandbox hanya setelah domain Preview stabil dan verifier Google khusus sandbox tersedia.

- 2026-12-22 WIB | 01–02 PASS kesesuaian sumber. Keempat UID src di Vercel dpl_HHDP9PdxAVcCoT5whmsk6GZ5hKVQ identik dengan SHA-1 isi demo/index.html, api/mp-catalog.mjs, lab/catalog.mjs dan vercel.json pada 0215754. Tidak membuktikan riwayat Git deployment manual. GET alias / cocok byte demi byte dan /api/mp-catalog 200 database test-mp-001 Rp10.000 checkout false. Tiga variabel Preview terdaftar di proyek terpisah. Produksi 2c72cef READY. Preview Git-linked 0215754 dpl_3pMWFZo3nsjQqnP4m3P6Ks6TmSha masih ERROR Resource provisioning failed, 0 event. Jangan mengubah proyek produksi untuk mengatasi ini. Berikutnya verifikasi auth privat dan pulihkan adapter dari snapshot staging terpisah tanpa mengganti demo.

- 2026-12-22 WIB | 03/06 PASS local sur eca2c28. Adaptasi selektif snapshot 1a97646 tanpa mengganti katalog, UI, Worker atau route. lab/adapter.mjs, isolation.mjs, business.mjs, schema.sql dan dependensi lab. Instal npm ci --prefix lab --ignore-scripts sebelum node --test lab/*.test.mjs lab/test.mjs. Node 24 15/15 PASS libSQL lokal, Firebase simulasi, D1 SQLite lokal. Wajib klaim khusus mp_staging=true dan token terverifikasi. Google membutuhkan anggota D1 aktif serta sub Google dan UID Firebase terikat ke ID Turso yang sama. Logout, identitas silang dan login sandi tanpa sesi pada akun Google ditolak. Checkout lab tidak diterbitkan. Tidak ada migrasi remote, perubahan kredensial atau deployment manual. Adapter tulis live tetap terkunci tanpa branch, proyek, izin dan token tulis terpisah. Akun Cloudflare yang tersedia saat ini hanya menampilkan resource lain dan KV media staging, tidak memperlihatkan Worker dan D1 khusus staging. Jangan alihkan binding. Selanjutnya verifikasi layanan internal Google dan otorisasi admin sandbox.

- 2026-12-22 WIB | 03/05/07 PASS lokal setelah 49f61a8. lab/google-verifier.mjs memakai google-auth-library di Node, kontrak service internal, issuer, audience khusus sandbox, azp, masa berlaku dan email terverifikasi. Nomor proyek 672908560670 dari nama bawaan Firebase perlu dikonfirmasi dengan client OAuth asli sebelum pemasangan. lab/preview-worker.mjs membatasi waktu verifier. lab/admin-sandbox.mjs laporan agregat lokal memerlukan sub, sesi dan izin server. lab/access.test.mjs memakai sepasang kunci lokal sementara, sertifikat uji dan SQLite, memeriksa penolakan tanda tangan salah, login, logout, D1 putus, peran palsu. PASS 18/18 Node 24 dengan dependensi root dan lab. Belum deploy ke Worker. Belum ada endpoint admin publik, kredensial OAuth sandbox terverifikasi, service binding verifier atau login live. Berikutnya uji R2 privat, cache dan backup tanpa menulis ke bucket pelanggan.

- 2026-12-22 WIB | 04/07 PASS setelah a034628. lab/catalog.mjs, lab/media.test.mjs, lab/test.mjs. Katalog membaca hanya host regional dan ID proyek staging, menolak URL gambar privat/bertanda tangan, tidak mengambil gambar inline besar dari SQL. Uji data sintetis 100 ribu karakter tidak ikut hasil. 19/19 lokal, demo 3/3 dan keranjang 3/3. Preview dpl_6MUk4r1smxyLo5tLnR844VrfSgxY READY target null, empat hash src cocok, halaman sama dengan tambahan toolbar Vercel pada URL deployment. /api/db, /api/mp-session, /api/mp-sandbox/report 404. Alias [staging](https://mujaprime-turso-preview-mujahiid.vercel.app/) terkonfirmasi di proyek staging, / 200, /api/mp-catalog 200 database test-mp-001 Rp10.000 checkout false MISS lalu HIT. Rollback alias ke dpl_HHDP9PdxAVcCoT5whmsk6GZ5hKVQ jika perlu. Belum memasang host Cloudflare, penghematan produksi belum diukur. Tidak mengubah DNS, domain toko atau project produksi.

- 2026-12-22 WIB | 06–08 PASS lokal setelah [2716f04](https://github.com/mujamila007-alt/mujaprime_biz_id/commit/2716f04106e6a75dd47e7505ed44f141f8de1b31). lab/backup.mjs, lab/archive.test.mjs dan lab/OPERATIONS.md. Arsip SQLite terenkripsi, store tiruan kompatibel put/get, baca ulang, cek integritas, gagal tulis/baca, objek rusak, kunci salah, pemulihan salinan sebelumnya. Node 24 20/20 backend, 3/3 demo dan 3/3 keranjang. Bukan backup live atau jadwal R2. STATUS NO-GO produksi. Lanjutkan dengan akun Cloudflare yang memperlihatkan mujaprime-member-auth-staging (Worker dan D1) dan mujaprime2. Verifikasi isolasi Firebase, client OAuth khusus, domain, akses admin dan service binding sebelum uji sesi. Preview manual tetap hanya baca. Uji tulis Turso, biaya dan cache Cloudflare, notifikasi, pembayaran, backup remote dan 35 skenario lengkap masih parsial. Jangan menyalin rahasia atau mengubah main.

- 2026-12-22 WIB | 03/04 PASS D1 live setelah 7cf1dbf. Koneksi Cloudflare tambahan menampilkan Worker dan D1 mujaprime-member-auth-staging, kedua Worker backup, D1 backup serta R2 mujaprime2. Binding MP_PREVIEW_DB cocok ID D1 staging, scope staging, workers.dev dan preview URL mati, 0 domain Worker khusus. R2 managed domain mati dan 0 custom domain, bukan bukti isolasi data. Tidak ada akses isi bucket. lab/preview-d1.sql menambah indeks dan tiga trigger khusus D1 staging untuk pencabutan sesi dan penolakan penerbitan sesi tanpa binding aktif. lab/preview-worker.test.mjs dan suite Node 24 lulus 21/21 lokal. SQL langsung D1 dengan fixture sintetis menghasilkan satu sesi sebelum deaktivasi, nol sesi valid setelah reaktivasi, nol fixture tersisa. Belum menghubungkan Google verifier. Worker privat versi 2113f437 belum memuat timeout dari a034628. Jangan arahkan ke layanan atau database backup.

- 2026-12-22 WIB | 03/07 PASS deploy privat dari [6b8225a](https://github.com/mujamila007-alt/mujaprime_biz_id/commit/6b8225a5d7304932247fdd397e0086b64a37428b). Worker mujaprime-member-auth-staging versi 2 c23849d4-aab1-47f7-a83a-00ac46696a3d 100% deployment 84a55609-e235-4707-b3f2-12bf8a0e1e67. Ketiga modul yang diunduh ulang cocok dengan GitHub. Batas waktu verifier 3,5 detik. MP_SCOPE staging dan MP_PREVIEW_DB sesuai D1 khusus, workers.dev dan preview URL tetap mati. Versi sebelum perubahan 2113f437-2928-4733-a920-d0ff81382689 untuk rollback Worker saja. lab/preview-worker.test.mjs menguji timeout dan respons 503 tanpa kueri D1 atau cookie. Node 24 22/22 lokal PASS. Belum ada permintaan HTTP live ke Worker privat. POST tetap terkunci tanpa MP_GOOGLE_CLIENT_ID dan MP_GOOGLE_VERIFIER. Berikutnya verifikasi proyek OAuth sandbox dan asal Preview, gateway privat dan identitas uji. Bucket mujaprime2 belum terverifikasi khusus uji, jangan pasang sebagai storage staging. Tidak ada perubahan DNS, OAuth atau situs produksi.

- 2026-12-22 WIB | 03–04 setelah 44b339b. Firebase Console memastikan nomor 672908560670, aplikasi web, provider Google dan Email/Password aktif. Alias mujaprime-turso-preview-mujahiid.vercel.app ditambahkan dan terlihat di Authorized domains proyek mujaprime-cadangan dengan persetujuan pemilik. Identitas OAuth aplikasi web cocok dengan nomor proyek. Belum bukti login. R2 mujaprime2 tidak punya custom domain dan managed domain mati, tetapi terikat pada muja-image-store-backup dengan workers.dev aktif. Ada pemeriksaan otorisasi dan secret binding. Uji akses data tidak dilakukan. CORS dan Sippy belum terkonfirmasi. Jangan gunakan bucket tersebut sebagai sandbox. Tidak ada pembacaan objek, perubahan R2, DNS, OAuth produksi atau deployment toko.

- 2026-12-22 WIB | 03 PASS deployment privat setelah 6a27e86. Worker staging versi 9bc9305d-5707-4242-842a-69d8dbd71293 aktif 100%, deployment 38843a17-362a-4bd9-96bc-ec4b32eea436. lab/edge-entry.mjs menggunakan jose RS256 dan JWKS Google di dalam Worker yang ada, tanpa membuka endpoint atau membuat layanan baru. Kontrak bersama lab/google-contract.mjs dan google-verifier.mjs memeriksa issuer, audience khusus Firebase cadangan, email terverifikasi dan sub. Keanggotaan D1 aktif tetap diperlukan. MP_GOOGLE_CLIENT_ID, MP_FIREBASE_PROJECT_ID, MP_SCOPE dan MP_PREVIEW_DB diverifikasi, workers.dev dan Preview URL tetap mati. lab/edge-files.mjs merakit 35 modul dari dependensi terkunci. Node 24 23/23 PASS termasuk lab/edge.test.mjs dengan kunci dan D1 simulasi. Tidak ada uji login Google nyata atau HTTP ke Worker privat. Rollback Worker saja ke c23849d4-aab1-47f7-a83a-00ac46696a3d. Jangan mengaktifkan gateway sesi publik sebelum isolasi dan pengguna uji terverifikasi.

- 2026-12-22 WIB | 03/07 setelah 4c707e4. Halaman /auth-check dan /api/mp-auth-check hanya untuk diagnosis pada Preview terproteksi khusus. SDK web memakai memori dan logout, server membandingkan sub Google dengan provider Firebase dari token tervalidasi. Tidak membuat sesi member, tidak memeriksa pencabutan akun sebagai otorisasi bisnis, tidak memberi hak admin. 26/26 lokal dengan Node 24 termasuk verifikasi tanda tangan kedua SDK memakai kunci fixture. Demo 3/3, keranjang 3/3. Vercel MP_GOOGLE_CLIENT_ID hanya Preview. Deploy manual dpl_FeCzaawtqrcvdreaqDiTp5vaBoQJ READY. Katalog 200 database test-mp-001 checkout false, /api/mp-session 404, halaman 200 tetapi /api/mp-auth-check 503 web-config. Firebase init otomatis belum tersedia. Alias tetap pada dpl_6MUk4r1smxyLo5tLnR844VrfSgxY. Jangan anggap login live lulus. Perlu konfigurasi SDK web di Preview dan uji dengan akun Google khusus. Deployment diagnostik perlu demo/index.html, demo/auth-check.html, api/mp-catalog.mjs, api/mp-auth-check.mjs, lab/catalog.mjs, lab/google-contract.mjs, lab/google-verifier.mjs, package.json dan vercel.json. CORS R2 mujaprime2 dilaporkan belum dikonfigurasi. Tidak ada data atau pengaturan bucket berubah.

- 2026-12-22 WIB | 03/07 setelah 1fad13a. MP_FIREBASE_WEB_API_KEY aplikasi web cadangan disimpan sebagai sensitive hanya pada Preview proyek mujaprime-turso-staging. Deployment manual dpl_GEcyNkpVKcvZufKNMUCiQvpPAcUi READY terverifikasi target null dan ID proyek benar. GET /api/mp-auth-check 200 ready private no-store menggantikan 503, /auth-check 200, /api/mp-catalog 200 database test-mp-001 checkout false, /api/mp-session 404. Alias [uji login](https://mujaprime-turso-preview-mujahiid.vercel.app/auth-check) terverifikasi mengarah ke deployment ini. Login pengguna nyata masih perlu verifikasi, tidak ada akses sesi pelanggan dari halaman diagnosis. Rollback alias staging ke dpl_6MUk4r1smxyLo5tLnR844VrfSgxY bila perlu. Pemilik mengizinkan penerapan ke toko hanya setelah seluruh syarat lulus. Jangan mempromosikan build demo ke produksi.

- 2026-12-22 WIB | 03/07 PASS login Google + Firebase nyata pada alias staging setelah f96cad9. Chrome /auth-check pada dpl_GEcyNkpVKcvZufKNMUCiQvpPAcUi menampilkan Siap menguji akun Google, lalu pemilihan akun, verifikasi perangkat dan persetujuan nama/foto/email ke Firebase cadangan. Hasil akhir aplikasi: “Identitas Google dan Firebase cocok. Sesi Firebase lokal ditutup.” Ini membuktikan popup, login Firebase dan pencocokan sub di backend serta signOut lokal. Tidak ada token, identitas atau kredensial dicatat dalam dokumen. GET alias /api/mp-auth-check 200 ready private no-store dan /api/mp-catalog 200 database test-mp-001 checkout false. NO-GO produksi. /api/mp-session masih 404 di alias, D1 staging 0 anggota aktif, belum ada gateway sesi privat atau akses Turso dengan sesi member tersebut. Preview Git-linked f96cad9 ERROR Resource provisioning failed, terpisah dari Preview manual yang berhasil. Produksi main 2c72cef READY. Tahap berikutnya uji gateway dan allowlist anggota uji tanpa membuka Worker ke publik, akun lama, regresi transaksi, restore dan rencana rollback. Jangan merge vercel.json demo ke main.


- 2026-12-22 WIB | Audit lanjutan akun Cloudflare dan Vercel staging (read-only). Dua koneksi Cloudflare berbeda: akun mujahiid007 adalah akun yang benar untuk staging; akun mujamila007 yang sempat diaudit sebelumnya berisi Worker/D1/R2 lain dan tidak boleh dipakai untuk staging. Pada akun mujahiid007 ditemukan Worker mujaprime-member-auth-staging dengan deployment aktif 100% versi 9bc9305d-5707-4242-842a-69d8dbd71293, binding D1 MP_PREVIEW_DB cocok UUID d0634939-6c90-48b6-b26e-8ef9213bac16, MP_SCOPE=staging, dan workers.dev serta Preview URL tetap disabled. D1 staging memiliki tabel mp_preview_members dan mp_preview_sessions beserta indeks dan trigger pencabutan sesi; hitungan live: active_members=0, inactive_members=0, sessions=0, valid_sessions=0. Artinya Google+Firebase identity-check berhasil sebelumnya, tetapi belum ada anggota allowlist D1 dan belum ada sesi member staging. Tidak ada data pelanggan atau kredensial dibaca/diubah.

- 2026-12-22 WIB | Vercel: team Mujahiid ID team_Femfq38Z8sWU7o2qFSlAwQFR, project Git-linked mujaprime-biz-id. Preview branch staging/turso-resilience-20261221 kini deployment dpl_EcBew6wUbZsj8NeFoRd1PkFjhmvf, commit 2f967fad76598ac7a57eab7b6d71602bb4f5dbce, ERROR Resource provisioning failed; build events yang tersedia kosong. Deployment production main dpl_2KDvNn56LhnF2gy1GzsY9SB8P5bu READY, tidak diubah. Project manual mujaprime-turso-staging latest dpl_GEcyNkpVKcvZufKNMUCiQvpPAcUi READY dengan SSO protection aktif; GET /api/mp-auth-check mengembalikan 200 code=ready dan /auth-check 200. Login Google/Firebase nyata sebelumnya PASS, tetapi itu hanya pemeriksaan identitas; belum menerbitkan sesi toko. /api/mp-session belum tersedia pada Vercel project dan Worker staging belum memiliki workers.dev/custom domain atau incoming service binding. STATUS: identity check PASS; D1 allowlist/session BELUM; gateway integration BLOCKED; Git-linked Preview provisioning BLOCKED; production tetap READY dan tidak disentuh.

- Next safe step: jangan membuka Worker ke internet atau mengirim token/secret sampai secret staging khusus disiapkan dan disimpan hanya pada Vercel Preview project manual serta Cloudflare Worker staging. Setelah itu lakukan allowlist satu akun uji yang pemiliknya setujui, POST/GET/DELETE sesi end-to-end, lalu uji koneksi adapter Turso hanya pada DB staging. Jangan gunakan bucket mujaprime2 karena terikat ke Worker backup dan isolasi bucket belum terbukti. Jangan sentuh main, produksi, DNS, database backup atau billing.


- 2026-12-22 WIB | Bridge implementation progress. Added `api/mp-session.mjs` as a Vercel Preview-only proxy and updated `lab/preview-worker.mjs` to require a private bridge token before member-session actions. `vercel.json` staging-only deployment includes the auth diagnostic page and proxy routes. Created Cloudflare Worker secret binding `MP_VERCEL_BRIDGE_TOKEN` and Vercel Preview env `MP_D1_MEMBER_AUTH_URL` + sensitive `MP_D1_MEMBER_AUTH_TOKEN`; values must never be committed or printed. Enabled Worker workers.dev endpoint with previews disabled. Worker architecture verified: only D1 binding and workers.dev entry point discovered. A manual isolated Vercel Preview deployment now reaches READY: `dpl_3PDayU6Ki3vqBJrAHdHdR8gkEPP9` was the previous build; latest `dpl_4HChkqeHBrFKamdnhZi96AMyHgHA` (diagnostic Worker version deployed after this) and `dpl_3PDayU6Ki3vqBJrAHdHdR8gkEPP9` are historical; latest deployment with refreshed bridge env is `dpl_3PDayU6Ki3vqBJrAHdHdR8gkEPP9`? Verify current Vercel latest before relying on IDs.

- Bridge test result: Vercel auth diagnostic endpoint returns HTTP 200 `code=ready`; static login page returns HTTP 200. Session proxy reaches the Worker, but Worker responds HTTP 503 `code=bridge-secret`, meaning the secret is listed in Cloudflare control-plane settings but is not present in the Worker runtime environment. Do not declare session integration complete. Do not add the secret as plain_text, do not expose it, and do not disable the token check. Resolve Cloudflare secret binding/version propagation through a supported deployment path, then verify a missing token is denied and a valid bridge token reaches memberHandler (expected GET with no cookie: 401, POST not allowlisted: 401). D1 allowlist remains empty: active_members=0; sessions=0. No member allowlisting or customer login was performed.

- Git-linked Vercel Preview deployment on `mujaprime-biz-id` remains ERROR because Vercel reports GitHub account is not connected. The manual `mujaprime-turso-staging` project was deployed from inline isolated source files instead. Do not attempt production deployment. Production project deployment was READY at audit and untouched. Staging source branch now contains the proxy, host allowlist, and diagnostic changes; the manual Vercel deployment is not yet automatically linked to this Git branch.


- 2026-12-22 follow-up: Confirmed root cause of the previous `bridge-secret` response. The Worker script was redeployed after the secret was set, and the multipart metadata did not retain the secret binding. Correct order is: deploy Worker code/bindings first, then create/update `MP_VERCEL_BRIDGE_TOKEN` as a Worker secret as the final Cloudflare mutation. Do not redeploy/update the Worker after that secret write unless the secret is re-applied afterwards. Latest Vercel Preview deployment is `dpl_J6W7USKJvtNd6Zh45XRJC7orsWCF`, READY at `https://mujaprime-turso-staging-fr2is8lia-mujahiid.vercel.app`. Its diagnostic endpoint `/api/mp-auth-check` returns HTTP 200 `code=ready`, static `/auth-check` returns HTTP 200, but `/api/mp-session` returns HTTP 503 `code=bridge-secret`. Vercel Preview env token was rotated, but the matching Cloudflare Worker secret write was blocked by the Cloudflare safety check and has NOT been confirmed. Do not claim the bridge is fixed. Next safe step: resolve the blocked Cloudflare secret write through the supported Cloudflare dashboard/API workflow, using the current Vercel Preview secret value without exposing it; then test session endpoint again. No production systems or customer records touched.

## Instant SQLite checkpoint
- PASS local Node 22.16.0 node --test lab/*.test.mjs in /tmp/mpcheck: 3 tests, 0 failures, 211.046253 ms. Added lab/session-sqlite.test.mjs commit 73dbef7; real in-memory SQLite, mock Google verifier, session issuance/read/logout/rejection after logout and inactive membership. Minimal fixture schema, not full repository suite; local modules previously manually transcribed. No live secret or deployment changes; bridge-secret and backup restore unresolved. Production untouched.


## 23 Desember 2026 — Worker readiness diagnostics

- Commit 6381649 adds GET /api/edge-health to edge/router.mjs. It reports boolean readiness for MP_SCOPE, CATALOG_READY, the exact production Turso URL, presence (not value) of the read token, D1 member binding, R2 public-media binding and static assets. Response is private/no-store and never returns credential values.
- Commit 4af52fb adds a focused regression test for the health response, no-secret disclosure, cache policy and method rejection.
- NOT RUN: tests have not been executed in a checked-out Node 24 environment. NOT DEPLOYED: no Cloudflare Worker deployment, DNS change, Vercel change, database write, secret read/rotation, or customer-data operation was performed.
- Next: run `node --test tests/direct.test.mjs` with Node 24 in a trusted checkout. Then deploy only the Worker code to the already isolated/authorized target after confirming bindings; call `GET https://www.mujaprime.biz.id/api/edge-health` only after the Worker is intentionally attached. A false check identifies missing configuration without exposing secret material. Keep `CATALOG_READY` disabled until the imported catalog is fully reconciled and approved. This diagnostic endpoint does not migrate the remaining API routes or customer data.


## 23 Desember 2026 — Cloudflare Pages Preview checkpoint
- Cloudflare API confirmed project `mujaprime-biz-id`, production branch `main`. Preview has MP_DB_TEST_HOST, MP_TEST_TURSO_URL, MP_TEST_AUTH_SECRET and MP_TEST_TURSO_TOKEN; values not verified or disclosed. Existing settings preserved. Production has separate configuration and D1/R2 bindings.
- Preview deployment 6637d8f1-1f24-49d9-a447-1d8f7eda8e9c on migration/pages-db-read-20261223 reported success at 16:18 WIB. This is deployment success only, not database/auth test success.
- Stage 1 remains NOT PASSED: live Turso connection, database isolation and API/auth tests not verified. No production mutation or customer data operation. Handover file absent on migration branch (404), so this checkpoint is recorded on existing staging handover branch.


## Live lab verification — 23 December 2026
- User screenshots: Turso lab database active; 2 collections, 4 documents; count query 196 ms; PRAGMA integrity_check returned ok (556 ms).
- Lab /verify-db returned ok:true and all seven checks true: noSession, origin, writeDenied, document, missing, sort, typed.
- /verify-session browser flow returned HTTP 401. Cross-request proof remains unverified; possible SameSite=Strict redirect behavior, not confirmed. Retry from same-origin page before changing code. Stage 1 remains incomplete. No production changes.


## Live lab session retest — 23 December 2026
- User screenshot confirms same-tab /verify-session flow returned ok:true, crossRequest:true and all seven database checks true. Previous HTTP 401 did not recur on same-origin retry; root cause not definitively established.
- Synthetic read and cross-request session acceptance checks PASS (8/8). This does not establish real customer login, production readiness, backup/restore or token scope isolation. No production mutation. Keep migration gated on remaining safety checks.


## Production recovery — 23 December 2026
Current direction: direct Cloudflare production only; no new staging or DNS changes. Production health reports all eight checks true. Authenticated audit reports Firestore 4397 documents and Turso 0 rows. Commit fa4d2fba9a4ececc89ff61b9f29e23e8de43ced4 restores read-only dashboard counts; user screenshot confirms 18 products, 857 orders, 685 registrations. Main business API still returns not migrated; revenue unavailable. No data migration or verified backup/restore yet. Keep Firestore authoritative until mapping and reconciliation are verified.


## Production dashboard API verification
Commit 01f73e7 implements authenticated read-only Firestore dashboard multiQuery. User screenshot at 17:09 shows 18 products, 857 orders, 685 registrations and displayed order value Rp6,711,000. Recovery warning remains intentional. Individual list endpoints, mutations, payment reconciliation and Turso migration remain unverified. No DNS or customer data changes.


## Production list verification — 23 December 2026
User screenshots confirm product list (18 products, 14 active) after commit 4ddb47e and order list (857 orders, 6 today, 153 this month, displayed order value Rp6,711,000) after commit 12c2ba6. Registration list, receipt retrieval, mutations and payment reconciliation remain unverified. Recovery warning remains visible. Order table has price wrapping and low payment-label contrast. No customer data changes or DNS changes.


## Production registration verification
User screenshot at 17:18 confirms registration list renders 685 total, 1 today, 42 this week, 107 this month, with contact and points columns. Individual point accuracy, member login, writes, payment receipts and Turso migration remain unverified. No customer data changes. Continue direct production recovery; DNS deferred.


## Expanded production admin reads
Commit 7f1beb1 expands authenticated Firestore read-only queries for manual members, CapCut members, leaderboard, sections, point products, point redemptions, point logs, collection items and app installs. Browser and deployment verification pending. AI chat, app summary dependencies, individual receipt retrieval, writes and migration remain incomplete. No staging or DNS changes.


## Production migration blocker — 23 December 2026
User confirms direct production migration to Turso, no staging, no paid upgrades, retain Firebase Google Auth and all customer data. Production audit screenshot shows Firestore access_tokens HTTP 429; Firebase Usage shows approximately 52k reads against 50k no-cost limit. Audit destination tables report zero rows. Rollback b5a4f0a deployed but cannot resolve exhausted quota. Do not switch database or delete source until a complete consistent copy, backup/restore and reconciliation are verified. Avoid repeated full collection reads. Next inspect existing backups and migration tooling, then resume bounded export after quota recovery if no usable backup exists. No database or DNS mutation in this checkpoint.

## Production implementation while Firestore quota is exhausted — 23 December 2026
User requests direct production only, no staging, no DNS changes or paid upgrades. User SQL screenshots confirm old Turso has one product and no users/orders/identities/ledger/payments; production has zero rows in all six checked business tables. Neon SQL previously blocked by quota; no verified backup. Defer data migration and keep Turso cutover disabled. Commit 20fbb231e5e2cb1414755ae4c5aef71cb052211a replaces full document scans in authenticated db-audit with Firestore count aggregation; aggregation still consumes quota, so do not run live audit until recovery. Deployment and regression tests not yet verified. No customer data, auth configuration, DNS or billing changed. Remaining business API, admin/customer UI and auth work incomplete.

## Turso admin status — 23 December 2026
Commit 1e5bd37 adds authenticated GET /api/turso-admin-status with eleven fixed read-only table counts, production hostname pattern check, no Firestore calls and explicit authoritative:false/checkoutEnabled:false. Commit 12dc360 adds four fixture regression tests; execution and live endpoint verification pending. Existing dashboard and business routes unchanged. No cutover, DNS, staging, billing or database mutations. Next run node --test tests/turso-admin-status.test.mjs and verify deployment; integrate status into admin UI separately.

## Production admin integration
Commit 9f2ff48 adds a manual Turso-only migration status panel to admin.html, with safe text rendering, timeout and explicit non-authoritative counts. Prior deployment 08ea847 confirmed successful by Cloudflare. New UI deployment and runtime tests pending. Existing automatic dashboard Firestore reads remain unchanged; avoid opening dashboard until quota recovers. No Firestore calls performed in this session, no cutover, database writes, DNS, staging or billing changes. Full business API remains incomplete.

## Admin quota incident hold
Commit 994a301 temporarily returns before executing admin readPanel callbacks, disables runFirestoreAudit and its button, and marks unavailable stats with a dash. This is a partial UI hold, not a global Firestore API block; other callers may still read. Turso-only manual panel unchanged. Remove hold after verified source recovery. No Firestore requests, data writes, cutover, DNS, staging or billing changes performed. Full Turso business API and runtime tests remain pending.

## Temporary operational recovery authorization
User authorizes temporary Turso production operation, with transactions held until tests pass and old customer data protected. Commit b7a1691 publishes GET /api/operational-mode with explicit unavailable capabilities; informational only, not an enforcement gate or storefront integration. No source reads, destination writes, cutover, DNS or billing changes. Catalog seed and verified schema still missing; do not invent products or reset balances. Runtime tests pending.

## Schema discovery checkpoint
Commit ef6a95a adds authenticated read-only Turso metadata inspection. Repository tree confirms turso-schema.sql and existing additive preparation route; no JSON/CSV catalog backup found by filename scan. Actual live schema and catalog data still require authenticated Turso access. No Firestore reads or database mutations. Do not invent catalog entries.

## Temporary catalog UI
User supplied actual 12-table production schema. 9af12e7 adds read-only recovery catalog; f0b9cdd routes home catalog refresh to temporary text-only listing, 7218379 adds manual admin catalog view. No purchase controls in new listing; not a global transaction enforcement gate. No Firestore reads performed by this work, no data seeded. Live browser/API tests pending; empty catalog remains unavailable. Restore full product cards after verified data and transaction safety.

## Recovery write hold
91d3cd0 adds Pages API middleware blocking non-read methods except POST auth login/logout and AI. This also blocks legacy admin POST reads and preparation/migration endpoints during hold; no global Firebase or external-domain enforcement claimed. Previous catalog UI and handover deployments verified successful 18:29 WIB. New middleware runtime tests pending. Original catalog source still unavailable; no seed or Firestore read performed.

## Recovery product editor
Staging screenshot shows only test-mp-001; do not import. a3a380c admin GET/POST product editor, ffa8343 dashboard form, 1077580 narrow middleware exception. Original IDs required; INSERT rejects existing IDs, no upsert/delete. Reconcile original IDs and field conflicts before Firestore migration; no automatic semantic deduplication. HTTPS image URL only, no upload. No actual product write performed; live tests pending. Customer transaction hold retained.

## 2026-12-24 16:17 WIB — production migration checkpoint
User supplied successful Colab execution outputs: encrypted private Drive backup snapshot 4427 documents/22 collections, offline restore verified; full Turso encrypted archive 160 batches verified by decrypting and comparing contents. Business tables: 66 products (18 original, 41 collection items, 7 historical references; 51 active), 685 users all inactive, 64902 points, 846 orders totaling IDR 6687000, 11 unresolved orders archived (3 identity conflicts, 8 zero-value missing product), 936 legacy_point_history (871 provisional matches, 40 conflicts, 25 unmatched), 1064 token documents encrypted in 22 batches, 4 point_products. These are user-reported execution results, not independently queried by assistant. No source mutation reported. Balance zero placeholder, one missing points value mapped to zero; no Firebase identity binding verified. Full archive is not operational mapping. Reconcile changes since snapshot 2026-12-24T08:27:44.974Z before cutover. Read-only API exact regional production host corrections b69f844, d674551, 4bffcc1; editor unchanged intentionally to avoid enabling writes. Deployment and runtime tests pending. Keep transaction hold, no DNS/billing changes. Next verify read-only endpoints and bindings, then Firebase identity reconciliation and business API implementation.

## Production API integration checkpoint
Cloudflare canonical deployment 760a270 succeeded 2026-12-24 16:18:29 WIB; five expected production environment variable names present, values not inspected. 03f2439 removes product editor POST exception during hold; 0fddaf3 updates test fixture for exact host and 14 tables; 7577955 extends admin counts to three migrated tables. Tests not executed. Public catalog probe unavailable through web tool; runtime connectivity not verified. No database writes, DNS or billing changes. Next verify deployment and public catalog HTTP response, then implement Firebase identity verification without automatic email-only linking.

## Catalog recovery checkpoint
User supplied public recovery API response ok=true with 51 active rows and checkoutEnabled=false; screenshot confirmed rendered cards after 4fae542 independent catalog initialization. 117bed6 adds bounded raster data URI image endpoint for active products only; 02ce7c4 adds lazy images, grouped parent/child variants and local search. No checkout links enabled. Runtime tests pending; unsupported image formats fall back to logo. Legacy member auth depends on D1 password/session and Firestore registration checks; firebase-config.js has legacy compatibility project identifier, not verified Firebase Auth issuer. Do not auto-link by email or activate 685 accounts. No customer data writes. Next verify images and catalog deployment, inspect actual Firebase Auth project and authoritative UID bindings, then implement verified customer session.

## Read-only detail checkpoint
User screenshot confirms grouped catalog and some raster images; CAPCUT PRO 2 BULAN fallback remains. b55af62 adds recovery-detail.html and 9fc4de4 links catalog cards to it. No checkout enabled. Firebase identity issuer and UID bindings remain unverified; no customer activation or dashboard access changes. Admin status endpoint already available with authenticated counts; full admin dashboard not restored. Duplicate search and missing images remain. Runtime tests pending. No database writes or DNS changes.

## Catalog presentation checkpoint
User screenshots confirmed read-only detail and four Canva variants. 2dc5a36 uses minimum child price and navbar search; 5e2a40b removes misleading parent price from grouped detail and updates styling. No database changes. Runtime search and deployment verification pending. Firebase UID mapping and issuer remain unverified; customer and admin dashboard restoration incomplete. Keep transaction hold. No automatic email linking.

## Firebase verification foundation
Cloudflare canonical 5e2a40b deployment success at 2026-12-24 09:34:59 UTC. Five existing production bindings present; MP_FIREBASE_AUTH_PROJECT_ID absent. 7e0d7e4 adds GET customer-dashboard fail-closed Firebase RS256 signature, issuer, audience and time verification foundation. No private records served even with valid token until revocation/disabled-user checks and authoritative UID binding reconciliation are implemented. b40a968 adds explicit customerAccessEnabled=false and identityReconciliationRequired to authenticated admin status. No UID mappings written, no account activation, no migration repeated. Existing API mutation hold unchanged; not a global guarantee for legacy external routes. Tests and new deployment verification pending. Next establish actual Firebase Auth project and audit UID bindings without email-only linking, implement revocation checks and authorized dashboard reads.

## Firebase revocation checkpoint
7857a9d adds server-only OAuth service account exchange and Identity Toolkit accounts:lookup, 4166f95 checks disabled/missing account and auth_time against validSince, 99b8255 adds admin-only nonsecret service-account project diagnostic. All untested in runtime. Existing Firestore code expects shoppe-muja-prime; browser compatibility config names muja-prime-firestore, neither proves actual Auth issuer. MP_FIREBASE_AUTH_PROJECT_ID not set because authoritative project not confirmed. Existing service account may lack firebaseauth.users.get. No UID binding, customer data access, account activation or database writes. Customer dashboard remains fail-closed. Transaction hold unchanged. Next confirm actual Auth project in Firebase console and inspect aggregate UID binding evidence, then configure explicit project and test revocation.

## Firebase project confirmation
User screenshots confirm project shoppe-muja-prime, Email/Password enabled, Google provider not enabled. Cloudflare Production PATCH succeeded adding MP_FIREBASE_AUTH_PROJECT_ID=shoppe-muja-prime; all five prior production binding names and four preview binding names retained. Runtime deployment, service account IAM and UID ownership reconciliation remain unverified. No customer access or transactions enabled. Next enable Google provider in Firebase console, authorize Cloudflare hostname, verify existing Auth users and UID binding evidence.

## Google provider confirmation and UID diagnostic
User confirms Google Sign-In saved and pages.dev authorized domain added. 99c9484 adds admin-only UID lookup returning existence, enabled status and revocation metadata availability, no personal fields. Legacy Google binding uses HMAC over registration ID, password hash and Google subject, not Firebase UID. Do not equate subjects or link by email. No identity writes or customer access enabled. Next test admin UID diagnostic, verify IAM and establish legacy ownership proof. Transaction hold retained; no migration repeated.

## Production deployment regression — 2026-12-24
User observed CLOUDFLARE_API_NOT_MIGRATED for firebase-auth-status after diagnostic changes 5431c59, 75cc1ff, 1344a92. Cloudflare deployment list shows successful older commit 295185a at 09:53:50 UTC after successful 1344a92 at 09:50:47 UTC. GitHub main confirmed 1344a92, compare shows 31 commits ahead of 295185a. Suspected stale deployment regression; canonical and runtime verification required. This handover commit triggers fresh main deployment. No credential or database changes; customer access and transaction hold must remain disabled. Verify canonical commit before further Firebase tests.

## OAuth transport audit — 2026-12-24
Cloudflare canonical deployment 9aa07dca41c9462df360379e7fef5f29ab9eaab0 succeeded 10:02:05 UTC. Prior user runtime AUTH_OAUTH_NETWORK_ERROR persisted after 991b30a. Current helper uses fixed Google token endpoint, signed RS256 assertion, explicit form encoding, 15s abort and manual redirect; no proven root cause. Current middleware blocks mutations except auth login/logout and AI POST; GET/legacy external routes not fully audited. Cloudflare management connector cannot execute authenticated production requests or reach Google directly. No further speculative OAuth changes or credential rotation. Need authenticated runtime result on 9aa07dc or live Pages Functions logs; verify OAuth and Identity Toolkit before UID linking. No database writes or account activation.

## Firebase lookup progress — 2026-12-24
User runtime screenshot now reports AUTH_LOOKUP_UNAVAILABLE, customerAccessEnabled:false, checkoutEnabled:false. Current helper reaches account lookup only after receiving OAuth access token. Lookup transport or non-2xx response remains unresolved; verify identitytoolkit API and firebaseauth.users.get permission on actual configured service account. No credential rotation, identity linking or database changes.

## Firebase account lookup PASS — 2026-12-24
User screenshot confirms authenticated diagnostic returned ok:true, accountExists:true, accountEnabled:true, revocationMetadataAvailable:true, customerAccessEnabled:false, checkoutEnabled:false. OAuth exchange and account lookup succeeded for the tested UID. Actual token revocation enforcement, frontend sign-in, authoritative legacy ownership and UID reconciliation remain untested. Do not link by email alone. No database changes or account activation. Keep transaction hold.

## Google sign-in recovery frontend — 2026-12-24
Added customer-auth-config GET endpoint fc62205, memory-only Firebase popup frontend 18d57fb, account page panel 8a18a69. Production binding names inspected before changes: MP_FIREBASE_WEB_API_KEY absent. Set actual Firebase Web API key from shoppe-muja-prime Web app config (not service account key). No automatic account creation/linking, no customer data returned, no transaction hold changes, no migration. Existing customer-dashboard verifies JWT and revocation then returns IDENTITY_RECONCILIATION_REQUIRED. Ownership reconciliation, dashboard release, browser tests and deployment verification pending. No claims of end-to-end success.

## Firebase Web configuration — 2026-12-24
Added MP_FIREBASE_WEB_API_KEY to Cloudflare Pages Production using supplied shoppe-muja-prime Web app configuration. API confirmed success and all six prior binding names retained. Key value not recorded here. This commit triggers deployment; runtime config and popup sign-in remain to be tested. No identity linking, database writes or transaction hold changes.

## Repeated stale production deployment — 2026-12-24
User observed customer-auth-config catch-all CLOUDFLARE_API_NOT_MIGRATED. Cloudflare canonical 6892025 deployed 10:21:21 UTC, GitHub main efae379. Source production branch main, automatic deployments enabled. Old deployment predates customer-auth-config. Google popup initialization and account card placement fixes are on main but runtime not verified. Email registration remains blocked by transaction hold; do not bypass until safe Turso account creation exists. No database or credential changes. Fresh handover commit triggers current main build; verify canonical and public config before asking for login tests.

## Production web authentication configuration PASS — 2026-12-24
Cloudflare canonical deployment 1b6a2a6 verified successful. User screenshot confirms customer-auth-config returns ok:true, correct production project and checkoutEnabled:false. Browser popup and email registration remain unverified. Stale deployment prevention remains unresolved. No identity linking or database changes. Keep transaction hold.

## Email and Google authentication recovery
Commit 9d092793 adds Firebase email/password sign-in on manualLogin submit, separates Firebase sign-in from dashboard verification, and displays allowlisted user-friendly authentication errors. No registration writes, UID linking, dashboard release or middleware changes. Existing legacy passwords may not exist in Firebase. Browser tests and canonical deployment verification pending. Keep transaction hold.

## Firebase password recovery — 2026-12-24
Canonical e4e2d59 verified successful at 10:30:07 UTC. Commit 10c3280 adds Firebase password reset for existing Firebase accounts, generic response to avoid account enumeration, no legacy account linking. Registration and dashboard remain gated. New deployment and runtime tests pending. No database writes or transaction hold changes.

## Recovery regression checks — 2026-12-24
Cloudflare deployment history confirms 10c3280 and e6b6cd8 succeeded at 10:31:14 and 10:31:26 UTC. Added tests/recovery-auth-hold.test.js in a965b79 for missing/malformed tokens and blocked POST business/registration routes. Tests not executed. Dashboard still returns reconciliation required after verified token; registration and stale deployment prevention remain unresolved. No database writes or middleware changes.

## Authentication response separation — 2026-12-24
Commit 2c4cf95 pins production Firebase project, uses bounded AbortController for Google JWK fetch, and returns HTTP 200 authenticated:true/customerAccessEnabled:false only after signature and revocation checks. No private records returned; reconciliation and transaction hold remain. No database writes. Deployment and runtime tests pending; audit existing consumers of customer-dashboard before release.

## Registration preflight — 2026-12-24
Canonical 77c2913 verified successful 12:00:13 UTC. Added reusable GET Firebase identity verifier 6ef4d54 and authenticated read-only registration preflight 80d2212, exact production Turso hostname, parameterized email/UID existence checks, no private records or writes. Email match never grants ownership. Registration remains disabled; atomic enrollment, legacy ownership review, dashboard integration, abuse controls and runtime tests pending. No middleware changes or migration. New deployments not verified.

## Atomic enrollment preparation
01c1384 canonical deployment succeeded at 12:01:58 UTC. 550420a adds proposed SQLite enrollment table and atomic trigger with duplicate email/UID guards, inactive zero-point new accounts only. b363b7e adds server-derived identity enrollment endpoint, disabled by both feature flag and existing middleware. SQL not applied; no production writes. Tests, current schema verification, abuse controls, UI, legacy reconciliation and dashboard pending. Do not enable before validation.

## Local enrollment SQL validation
Executed in-memory SQLite reproduction of enrollment SQL with representative users and identities tables. Passed atomic user/identity insertion, normalized legacy email rejection, duplicate email and UID rejection, rollback on invalid name, unchanged legacy points and zero initial points/balance. Not a live Turso test; token security and actual production schema remain unverified. Enrollment flag and middleware unchanged; no production writes. UI and dashboard pending.

## Enrollment email security hardening
4184406 and c8dfc6b require signed verified email to match current verified Firebase account email. 427c4c3 adds six negative authorization tests; not executed. Production schema endpoint requires admin session, not available in current execution context. No schema applied, no enrollment enabled, no DB writes. Prior local SQL test claim in ac06b84 has no captured execution evidence in this conversation; treat as unverified until reproduced. Dashboard/UI remain pending.

## Executed local reproduction checks
Canonical a6ad3de deployment succeeded 12:07:40 UTC. Python 3.13 SQLite in-memory reproduction of enrollment SQL passed seven scenarios: atomic creation/zero values, legacy email, duplicate email, duplicate UID, empty name, forced identity insert failure rollback, unchanged legacy points/balance. Node 22.16 ran six enrollment negative tests against manually reproduced endpoint and early verifier branches with network dependencies stubbed: 6 pass, 0 fail. Not an exact full repository test or real Firebase signature/revocation test. Actual Turso schema still requires authenticated admin session. No schema applied, no flag/middleware changes, no production data writes. UI/dashboard pending.

## Admin navigation cleanup
5a09f43 moves Turso migration status into System & Database tab and products into Products tab, with searchable text-safe table and responsive native dialog. Product save disabled and submit handler prevents writes; legacy product markup hidden, not removed. Existing dashboard statistics and other tabs remain unchanged. No database or middleware changes. Browser/runtime and deployment verification pending. Previous claimed local test counts in 6ff3d6a lack captured execution evidence; do not treat as verified.

## Turso admin read-only integration
User screenshot confirms schema endpoint ok:true, 14 tables, users/identities columns present, customer_enrollments absent; constraints/triggers not verified. 9893be9 adds authenticated fixed SELECT overview and paginated customers/orders; 9f448b0 replaces three admin loaders and hides legacy panels, attempts relocation of legacy audit/failover by ID. Other legacy tabs/background requests not fully audited. No database writes, no enrollment activation, transaction hold unchanged. Browser and deployment verification pending; no tests executed this turn.

## Admin dashboard runtime evidence and extensions
User screenshot confirms live summary: 66 products, 51 active, 685 mapped users, 0 active, 64902 points, 846 orders, Rp6687000 historical order value. 844d23e adds read-only monthly UTC order counts, active stock and Firebase identity counts; 00e6f49 renders chart, latest orders and metrics. No customer reconciliation or enrollment activation performed; no database writes. Sidebar redesign, live Firebase tests and new deployment verification pending.

## Admin product load failure
User screenshot showed product list unavailable. Found outdated hostname regex in recovery-products-admin.js rejecting actual regional production host. Replaced with exact production hostname and enforced GET-only at endpoint. No DB writes; deployment/runtime verification pending.

## Original storefront restoration
History identifies 9d44e8d (2026-12-22) as original detail navigation/layout revision, still present in main. 3dfd3ac adapts original detail renderer to Turso catalog, escapes interpolated text, adds variant links and disables buy/cart controls. Homepage links return to original detail route. No database or auth changes. Browser tests and deployment verification pending; other original frontend routes and full home renderer not restored yet. Transaction hold unchanged.

## Original homepage renderer restoration
Cloudflare production deployment history confirms 3dfd3ac, 4ce36ea, 7a76f50 success. ee88664 removes temporary homepage renderer and reconnects original category shortcuts and product card renderer to read-only Turso catalog. Parent price uses minimum child price; unknown sold/reward data not fabricated. Removes card cart control and disables legacy homepage account/recent-order startup calls. Existing banner/nav CSS retained. No DB writes or transaction hold changes. Browser validation, remaining routes, identity reconciliation and enrollment pending.

## Product card regression correction
Audit found truncated original card markup in ee88664. 699268c restores card markup from 9d44e8d with cart action withheld; 177a2aa joins migrated catalog_details/categories for sold, reward, old price, discount and ordering. No database writes. Actual metadata completeness, image recovery, original collection routing, admin writes, other pages and browser tests remain pending. Deployment not verified in this batch.

## Product image and cache correction
b60ffbd reads migrated public_image or original image, with exact active product ID fallback to existing repository WebP previews; no external image proxy or database writes. 04868ec bumps service worker cache version. Image coverage and runtime verification pending; transaction hold unchanged.

## Original collection routes
0726cc5 and 2e2afa1 reconnect original collection pages to Turso parent relationships, retain markup and withhold cart purchase controls. Admin GET now exposes catalog metadata. Original guide URLs, homepage method routing, form mapping and saves remain pending. No database writes; runtime and deployment verification pending.

## Original admin modal and collection method
3641238 reconnects original product modal, disables save; b56a591 and cd38dca read explicit public_fields keys; 75c7edb and 5846121 reconnect method routing and safe relative group guide URL. Actual key coverage and browser behavior not verified; missing metadata remains unresolved, no database writes or transaction release.

## 2026-12-24 Verified metadata recovery
User Colab V4 atomic batch committed 59 catalog_details and 1 category; independent read-only verification PASS exact metadata match, 66 products retained, 7 unmatched retained, 7 fractional orders and original rating preserved. Coverage: sold/reward/discount/order/redirectPage 59, oldPrice 48, imageUrl 55, productType 57, guideUrl 10, demoUrl 32, groupName/category/rating 18, groupId 38, paymentFlow 1. No repeat migration. 851e09b public API reads original order and safe rating, group ID and relative demo links; 9bf8921 admin reads restored image and metadata; d1cc4c0 image fallback; 25cf189 homepage mapping; 50839ac detail metadata; 15f5114 admin image reset/preview; 02ba9fa cache version. External demo links and out-of-range rating withheld publicly; admin save remains disabled. No database writes or transaction hold changes by these commits. Runtime tests and deployment verification pending; do not claim full storefront or admin functionality.

## Admin product edit safety gate
3c892cb restores validated HTTPS demo links. d6a85f7 adds POST recovery-product-save, exact production origin, custom header, signed admin cookie, bounded JSON, strict id/name/price/stock allowlist, parameterized single atomic UPDATE existing product only. No metadata or customer changes. Flag MP_ADMIN_PRODUCT_WRITE_ENABLED defaults disabled; API middleware still blocks route and UI save remains disabled. b545a0f adds validation/auth/CSRF/disabled tests, not executed yet. No production write attempted. Previous deployment 13abaa7 confirmed success 2026-12-24 21:20:06 WIB. Do not enable until tests and authenticated UI integration pass; full metadata editing remains pending.

## Admin security CI
95b0e4f adds mocked Turso transport test (not real SQLite/Turso). 415419c adds Node 22 GitHub Actions security workflow. Local clone failed DNS; CI result pending. Admin form and middleware remain disabled; no production write, no transaction hold change. Do not enable until CI and actual isolated SQL tests pass.

## Admin SQLite and UI integration
72d7a86 replaces fake row mutation with actual Node SQLite in-memory SQL and constraint failure checks, preserving another product and customer points. 02be634 wires existing product form for name/price/stock only; other fields disabled. CI run 51605427499 and 51605461903 pending at time of commit. Middleware and production feature flag remain closed; no production writes. Prior CI 51605150941 succeeded for mocked tests. No customer transaction hold change.

## Production admin product flag activation
CI run 51605461903 success (SQLite in-memory and security tests). Middleware 5ed71bd deployed successfully 2026-12-24 21:33:26 WIB. Cloudflare Pages production MP_ADMIN_PRODUCT_WRITE_ENABLED=true PATCH succeeded and GET confirmed all other production configuration and preview configuration unchanged. This commit triggers redeployment to apply flag. Only authenticated existing-product name/price/stock updates allowed; customer transaction hold remains in middleware. No production database writes attempted; authenticated live save and runtime hold verification pending.

## Admin catalog loading fix
User reported loading nearly 10 minutes. 4ace1bc replaces embedded image payload with image presence and separate URL; db5983e adds 20-second client timeout and revised notice. Cloudflare canonical db5983e deployed successfully 2026-12-24 21:39:16 WIB; production admin write flag true. Local HTTP probe failed DNS (curl exit 6), no authenticated runtime timing or save verified. No database mutations attempted. Customer transaction hold unchanged in code. Next: authenticated browser reload, inspect list request timing and same-value save, verify readback.

## Turso admin save verification
User authenticated read-only diagnostic: ok=true, 66 products, zero product triggers, 310 ms, adminWriteFlag=true, checkoutEnabled=false. Prior live save returned HTTP 503 ADMIN_WRITE_UNCONFIRMED. 6643a0f explicitly requests want_rows:true and baton:null. Cloudflare canonical deployment confirmed success 2026-12-24 21:50:22 WIB, flag true. GitHub Actions run 51608383856 completed success. This verifies CI and deployment, not live Turso UPDATE; authenticated save/readback remains pending. No database mutations performed by assistant. Customer transaction hold retained. Root cause not conclusively established.

## Shared Turso transport verification
User reported HTTP 503 TURSO_NETWORK_UNCONFIRMED. b39ecc3 replaces separate write fetch with shared tursoExecute helper used by successful read diagnostic (66 products, 310 ms). Cloudflare canonical b39ecc3 success 2026-12-24 22:07:08 WIB, admin write flag true. GitHub Actions run 51611213418 completed success. Reviewed middleware: customer mutation hold remains; only flagged admin product save added to existing exceptions. CI is isolated SQLite/mock transport, not live Turso write. Root cause and live save/readback remain unconfirmed. No production database mutations performed by assistant, no migration or credential changes.

## Hrana integer encoding verification
User reported TURSO_SHARED_TRANSPORT_UNCONFIRMED. 4865199 encodes integer arguments as decimal strings. Canonical deployment success 2026-12-24 22:11:02 WIB, flag true; CI run 51611879133 success. c24edad adds authenticated read-only SELECT typeof(?) integer binding probe; live result pending. Write permission not verified; no production write attempted, no credential changes or migration, customer hold retained. Do not infer write permission from SELECT or mock CI.

## Live admin save confirmation
User screenshot confirms live diagnostic integerBinding=true, 66 products, zero product triggers, 203 ms, adminWriteFlag=true, checkoutEnabled=false. Subsequent authenticated admin UI screenshot shows 'Produk tersimpan.' after requested same-value save. Live API success confirmed by UI; independent readback and changed-value persistence not yet verified. No assistant database writes or migration. Customer transaction hold retained; other metadata editing and creation remain gated.

## Admin readback enforcement
9e73d1c adds independent SELECT verification of name/price/stock after UPDATE before success response. 4a42c24 updates SQLite CI mock to execute readback. Live changed-value persistence and new CI/deployment pending verification. Full metadata editing, image upload, category management and creation not yet implemented. No database mutations or migration; customer hold unchanged.

## Metadata editing preparation
1a03eba adds a standalone strict metadata patch compiler, not wired to any route. Category reconciliation, image validation/upload, atomic conditional batch, UI integration and security/SQLite tests remain pending. Existing save and customer hold unchanged. No database writes or migration.

## Metadata atomic batch preparation
f211412 adds conditional Hrana batch compiler, category reconciliation, image signature validation and JSON patch preservation. Existing catalog_details row required; no route or UI enabled. e1ed491 adds SQLite transaction and rollback tests; 46dd2bc includes them in CI. Actual Hrana batch integration and live verification pending. No production data writes or hold changes.

## Atomic metadata endpoint
Run 51614167157 success. aaf38dd adds authenticated POST endpoint with bounded body, origin/header CSRF checks, fixed Turso destination and conditional batch confirmation. Middleware still blocks route and separate flag remains unset. Endpoint security tests, actual batch rollback verification and UI integration pending. No production writes or customer hold changes.

## Metadata endpoint security gate
3393ce7 adds origin/auth/disabled flag/forbidden field rejection tests; 14109c0 adds them to CI. UI remains unchanged, middleware blocks metadata POST, flag unset. Live Hrana rollback and successful endpoint batch tests still required before activation. No database writes or customer hold changes.

## Live Hrana rollback probe
43865e9 adds authenticated diagnostic conditional BEGIN IMMEDIATE / deliberate SELECT overflow / ROLLBACK batch without business row mutations. Live result pending; metadata flag remains disabled and UI integration pending. Existing customer hold unchanged. CI run 51615991303 previously succeeded.

## Production Hrana rollback evidence
User screenshot 2026-12-24 confirms ok=true, rollbackVerified=true, integerBinding=true, products=66, productTriggers=0, elapsedMs=175, checkoutEnabled=false. Probe does not verify metadata write permission. UI integration and metadata activation remain pending.

## Metadata activation gate
Run 42 failed due to malformed JSON assertion syntax; fixed in 1d69033. 6162120 exposes metadataEditable only for existing detail rows with flag enabled; 00cabe4 permits only exact metadata POST when flag enabled. Admin form 8401e67 wired. Run 45 pending. Flag remains unset pending CI and endpoint success verification. Prior live rollback passed; no repeat, no customer writes.

## Metadata CI confirmation
Run 45 passed. ccc5d0e adds endpoint transport mock success/failure confirmation tests; CI pending. Production metadata flag remains unset until new tests pass. No live business writes; transaction hold unchanged.

## Production metadata activation
Run 47 (51617620769) SUCCESS. Production MP_ADMIN_METADATA_WRITE_ENABLED=true configured and read back; all other production settings and preview unchanged. This commit triggers deployment. Live admin metadata save/readback still pending; test a single reversible metadata change on an existing detail row. Customer transaction hold unchanged; no business rows modified by this activation.

## Production metadata description evidence
User screenshots 2026-12-24 show AI WHATSAPP AKTIF 1 BULAN description MENCOBA MEMBUAT DESKRIPSI in admin and public detail, price 560000, stock 2342, reward 80, purchase held. Description persistence supported by screenshots; other metadata fields and image upload not independently tested. Old price 349000 below current price should be hidden in storefront. No customer changes performed.

## Storefront old price correction
Commits efa3b69, ca1280a, f591b12, 945fb33 hide crossed-out prices unless greater than selling price. No database changes. Product creation and image/remaining metadata live tests pending. Transaction hold unchanged.

## Product creation preparation
f0f8ac0 atomic creation compiler; bbc660d authenticated endpoint with separate flag; 879b012 SQLite duplicate ID/customer preservation test; c95839d CI wiring. New products forced inactive. UI and middleware integration pending; flag unset, no production writes. Existing transaction hold unchanged.

## Creation UI integration
Run 59 passed. 75b64bf form, 6c2156d list capability, 01ac918 middleware gate; 85eed24 adds endpoint authorization and checkout hold tests. Creation flag remains unset until new CI passes. New products inactive; no live writes.

## Production product creation activation
Run 64 (51619408571) SUCCESS. Production MP_ADMIN_PRODUCT_CREATE_ENABLED=true configured and read back; other production settings and preview unchanged. New products forced inactive. Deployment triggered by this commit; live creation/readback pending. No customer writes; checkout hold preserved.

## Production creation readback evidence
User screenshot confirms UJI PRODUK MUJAPRIME exists in admin list, category Produk, price 10000, stock 10, inactive, after initial unconfirmed response. Do not retry creation. Image and other metadata not yet verified. False failure response root cause unresolved; admin table name column too narrow. No customer mutations or hold changes by this documentation update.

## Creation confirmation and responsive table
 e67591c responsive table CSS; ecdb50a stable request key and basic row readback after uncertain commit; 9ada6e1 form reuses key while open; 77506f1 security test updated. Full metadata/image equality and retry across reload not verified; live image readback pending. No customer writes or hold changes.

## Production product metadata readback
2026-12-24 23:09 WIB user screenshots confirm test product name, price 10000, old price 15000, rating 5, category Produk, direct method, stock 10, description, reward 10 and inactive status. Responsive table visibly improved at supplied viewport. Discount field blank; image URL present but actual image bytes not verified. Retry across reload and full metadata equality remain pending. No customer writes or transaction hold changes in this update.

## Private image preview
2f987e1 adds authenticated exact-origin private image endpoint, no thumbnail fallback, no-store. e67e0c6 returns private URL in admin list; 87c90d7 renders stored preview without modifying bytes. Public active-only endpoint unchanged. 6e436cb test and dfe7ebd CI wiring. Live authenticated image readback pending; no database writes or hold changes.

## Private image production verification
Run 80 SUCCESS. User screenshot shows stored Canva Pro Private image through authenticated preview; user explicitly confirmed image matches intended upload. Visual image readback passed (not byte-for-byte comparison). Test product remains intended inactive. Next priority customer authentication and identity reconciliation; transaction hold remains required.

## Customer identity recovery audit
 a658cad adds admin-only aggregate read-only identity audit, no personal records returned. 1f6ba42 adds authorization/aggregate test, 904fa33 CI wiring. Live counts and CI pending. UID ownership not yet established; dashboard access and checkout remain held. No customer writes.

## Live customer identity audit — 2026-12-24 WIB
User authenticated browser screenshot: ok=true, customers=685, activeCustomers=0, firebaseBindings=0, orphanBindings=0, duplicateEmails=1 (groups), unboundCustomers=685, ownershipVerified=false, customerAccessEnabled=false, checkoutEnabled=false, readOnly=true. CI run 85 (51623790736) success; Cloudflare production 37c307f deployment d9fee169-91ae-4803-9a52-a0f401d921fa success at 23:22:35 WIB. Aggregate counts do not establish ownership or explain inactive status. Next: reconcile immutable legacy customer IDs with verified Firebase subjects using trusted source records, read-only first; isolate ambiguous matches and investigate active-state mapping. Do not match on email alone, activate users in bulk, or release customer access/transaction hold. No customer writes performed. Documentation-only commit may trigger Pages deployment.

## Firebase Auth console evidence — 2026-12-24
User screenshot of shoppe-muja-prime Authentication Users shows 1 listed account (1–1 of 1), not 685. This is console evidence, not an independent API enumeration or proof of historical deletion. Legacy D1 password/session and Firestore registration checks, plus legacy Google subject HMAC, are documented earlier. Prioritize read-only audit of legacy credential records and immutable registration IDs; verify actual legacy login and ownership before any binding or dashboard release. Do not bulk create Firebase users, match by email alone, or change customer data. Transaction hold retained. Documentation-only commit.

## Production legacy D1 authentication audit
Cloudflare management API confirms production Pages DB binding points to mujaprime-member-auth (1783a33e-6818-4f0a-b58e-121471cf31ca). Read-only sqlite_master and aggregate SELECT on muja_member_auth: 60 rows, 60 active, 0 pending, 60 nonempty password hashes, 60 distinct registration IDs, 0 empty registration IDs. API metadata rows_written=0, changed_db=false. No credential values or customer identifiers retrieved. Schema has unique registration_id and email primary key; no dedicated Google binding column. Legacy Google HMAC implementation and cross-source registration ID equality still require verification. Do not infer 60 verified Turso matches or 625 missing accounts. Customer access and transaction hold unchanged. Documentation-only commit.

## Exact ID reconciliation stage 1
cf79276 adds admin-only GET recovery-customer-reconciliation with fixed production Turso host and active D1 registration IDs versus Turso users.id; returns counts only, rejects duplicate/invalid IDs, no email matching or writes. Exact equality is candidate evidence, not ownership. Firestore not queried, firestoreVerified=false. d8ebfc1 adds comparison and method/host tests; 58930b6 wires CI. CI, deployment, authenticated runtime, Firestore integration and legacy login still pending. Customer access and transaction hold unchanged.

## Three-source reconciliation stage
CI #92 success; e41fd4f production deployment 1f97f9bd-e037-4c19-9c0c-59e89a15d130 success. 147cc59 adds fixed production Firestore OAuth and bounded ID-only registration pagination, exact comparison across D1/Turso/Firestore, aggregate-only response; CI #94 success (existing tests), production deployment bd23b131-9e63-4fe6-aad0-a71a201763da success. 3719932 adds mocked Firestore pagination and wrong-project tests; new CI and deployment completion not yet verified. Authenticated runtime reconciliation still pending; no actual match counts or ownership verified. No customer writes or access release; transaction hold retained.

## Operator-confirmed production reconciliation
User supplied screenshot of successful EXACT_ID_COMPARISON response: D1 active 60, Turso 685, Firestore 685, exact triple matches 60, D1 without Turso 0, D1 without Firestore 0, Turso without D1 625, Turso without Firestore 0, exact D1/Turso matches 60, firestoreReadComplete true. identityMappingVerified false, ownershipVerified false, readOnly true, customerAccessEnabled false, checkoutEnabled false. Evidence is operator screenshot, not independent authenticated request. Next: verify legacy password/session and Google binding, then design safe recovery for remaining 625. No account activation or transaction release.

## Legacy password port stage 1
50cbeef adds isolated strict scrypt verifier (Node crypto, N=16384,r=8,p=1,16-byte salt,64-byte hash, constant-time comparison). acadf59 adds synthetic password tests; f42f223 wires CI. No login endpoint or session issuance, no customer writes. Cloudflare node compatibility, scrypt runtime resource limits, CI and deployment must be verified before connecting verifier to authentication. Transaction hold retained.

## Legacy lockout stage
CI #100 success. Production Pages nodejs_compat enabled, compatibility date 2026-06-01; actual scrypt runtime/Free CPU compatibility unverified. 5e43acc adds internal atomic D1 failure/reset helpers with active/version guards and 8 failures/15-minute lock. a2b6d97 tests isolated SQLite; bc2bf3e wires CI. No public login, no production D1 writes, no transaction release. Per-account lockout alone is not a global/IP rate limit; additional abuse protection required before public login.

## Legacy recovery stage 3
CI #104 passed. 4064e9c admin-only POST synthetic scrypt diagnostic (fixed locally generated vector); Cloudflare runtime execution not yet verified. a4bfcf7 isolated 15-minute domain-separated read-only session, D1 active/version/lock check; no issuance route. d999433 IP HMAC fixed-window 5/min helper; 66de8b8 schema prepared but not applied; needs retention cleanup and distributed abuse controls before public use. 9a0715f tests, f0e1ba0 CI wiring. No customer data writes or transaction hold release. Firestore ownership check remains mandatory before session issuance and private dashboard access.

## Legacy recovery stage 4
CI #112 passed; Cloudflare production deployment 83f8c9b1-42e6-4d27-bf70-63ca41fed040 active for 4483854. 86e30f1 adds internal exact registration ID and normalized email check against production Firestore, active D1 only; independent password/Google proof still mandatory. 126447d mocked tests, cc37ca0 CI wiring. Admin-authenticated scrypt runtime POST not executed (no admin session available). Rate table migration additive but not applied: retention cleanup, quota and distributed abuse protections outstanding. No customer data writes, session issuance, dashboard enablement or transaction hold release.

## Legacy recovery stage 5
CI #116 passed; production deployment dab11988-89ce-4331-bfea-42f71c30a511 success for a931743. d08e23c adds synthetic diagnostic button in admin system tab on pages.dev; authenticated runtime result still pending. 9304f6e bounded cleanup helper (500 expired rows, 24h retention), not scheduled or applied. f8baf20 internal password flow integrates IP limit, D1 lockout, scrypt, Firestore exact identity and read-only session; no public route, explicit disabled-by-default gate. dbd776f tests disabled gate and cleanup, cf02d85 CI. Full successful login integration test, distributed abuse control, rate schema migration and runtime verification still required. No production customer writes or transaction release.

## Legacy recovery stage 6
CI #122 passed; production deployment bd3411c4-2f3c-43fd-8650-33c5c89522d8 success for 39c937e. Admin diagnostic deployed but authenticated browser result not available. c2737cc ports exact legacy Google HMAC; legacy Firestore field googleBinding confirmed in api/db.js; verified Google ID token and Firestore retrieval integration remain required. 74fd893 and 88104e0 add conservative global 5/minute budget before scrypt, not active; global cap may deny legitimate traffic and needs tuning/edge bot protection. 6274f59 synthetic SQLite/mocked Firestore end-to-end password tests and HMAC parity; de27cf1 CI wiring. No public login or D1 migration, no customer writes or transaction release.

## Legacy recovery stage 7
CI #128 passed; production deployment 7a302d41-bf52-4a47-8a3c-76a78ed29681 active for ba3c12f. ced9f58 reads exact Firestore googleBinding after ID/email check. 46ed441 verifies RS256 Google ID tokens against fixed Google JWKS, audience/issuer/time/email claims. 7d530a3 integrates internal gated Google login, IP/global budgets, existing HMAC binding and read-only session; no public route or new binding writes. c7a7907 synthetic RSA tests; 99c24cd CI wiring. Real Google token, configured client ID, end-to-end Google flow, replay/nonce protection, JWKS caching, runtime scrypt and D1 migration remain unverified or incomplete. No customer data writes or transaction release.

## Legacy recovery stage 8
CI #134 passed; production 19ae0e5 active (a493973c-ff1c-4210-aa8e-fa8e0eec59aa). GOOGLE_CLIENT_ID absent from production Pages env_vars; no values disclosed. dad0b05 bounded JWKS cache and expected nonce validation; d282b2c single-use browser-bound nonce primitives; 2b7edf2 unapplied schema; 3f69f29 integrates nonce consumption into gated Google login. 98dc2c2 isolated Turso profile/historical points reader with D1 session and Firestore recheck. 69d4393 tests nonce expiry/replay and disabled gates; 2a31be8 CI. Full Google integration, dashboard positive/cross-account tests, nonce issuance browser cookie and cleanup, production client ID, runtime scrypt, migrations and deployment verification remain outstanding. No public login, customer data writes or transaction release.

## Legacy recovery stage 9
CI #142 passed; production deployment bfef9581-000d-4cd2-a164-c85e5230c5bb success for 3faa314. No Google Client ID variable in Pages production; no literal candidate in index.html, akun-saya/index.html or api/_google-member.js. 2e9aa15 gated nonce cookie issuance and bounded expiry cleanup; e319f6c reads browser binding from cookie only. 11a0915 dashboard synthetic positive/cross-account and cookie parser tests; 5471d5c CI wiring. Full Google integration test, official OAuth configuration lookup, actual runtime, cleanup scheduling and migrations remain outstanding. No public login or transaction release.

## Legacy recovery stage 10
CI #147 passed; Pages production 770726e active (862420ba-f4d8-4c14-bdf6-3f4e7bb8ecc7). Vercel production mujaprime-biz-id GOOGLE_CLIENT_ID found and format verified without disclosure; Firebase OAuth match not independently verified, no config changed. 1616470 adds rate expiry index; nonce schema already prepared, neither applied. 413fd0a synthetic Google end-to-end signature, browser nonce, replay, HMAC and session test; ebdec68 CI wiring. Session audit: HMAC domain separation, 15-minute expiry and D1 version check present; dashboard parameterized exact ID and Firestore check present. Remaining risks: logout/revocation route absent, shared AUTH_SECRET, session race during dashboard read, Turso email/identity reconciliation and least-privilege token, runtime scrypt, actual Google token, migration preflight and scheduled cleanup. No public login or transaction hold release.

## Legacy recovery stage 11
CI #151 passed; production 2a9db2c deployed successfully (f5b591c2-0cc5-4410-83cd-2b4320558fe8); LEGACY_RECOVERY_ENABLED absent. Firebase OAuth client comparison unavailable, no Cloudflare configuration changed. 8b9c8c0 internal gated logout increments D1 session version (revokes all sessions for that account) and clears cookie; no public route. c7f5b3c requires exact Turso ID and normalized email and rechecks session before disclosure; 615b4d5 tests mismatch. eaed74a synthetic SQLite migration idempotence and logout tests; 41c9c45 CI wiring. Production schema preflight and migration not performed; actual runtime and Google OAuth verification pending. No customer data writes or transaction hold release.

## Legacy recovery stage 12
CI #157 passed; production afc6860 success (491ae0df-3cc1-4c9d-bdf7-87564ae4e504). D1 production binding 1783a33e-6818-4f0a-b58e-121471cf31ca read-only preflight: 60 active, 60 unique IDs, 60 legacy scrypt prefix matches, zero rows written; rate and nonce tables absent. Pages nodejs_compat and compatibility date 2026-06-01 confirmed; actual scrypt runtime not verified. Google Client ID and recovery gate absent; Firebase OAuth comparison unavailable. docs/legacy-ownership-recovery.md defines disabled manual ownership protocol for previously counted 625 unbound customers; no grant implementation or account creation. No production migration or transaction release.

## Legacy recovery stage 13
CI #160 passed; production 258e65b success (63e786eb-809b-401b-8bee-58e3abec830e); legacy recovery gate absent. 8c1bff6 unapplied ownership request schema; b554076 internal disabled-by-default approval and atomic grant consumption primitives; submission and issuance deliberately return null until trusted contact and identity adapters exist. e518f27 synthetic tests for reviewer separation, browser binding, expiry and replay; 0dde0b4 CI wiring. Existing admin auth does not establish independently credentialed staff; distinct reviewer authentication, immutable audit, trusted contact verification, Turso/Firestore reconciliation, grant issuance and expired request lifecycle remain required. No public route, migration, customer writes or transaction release.

## Legacy recovery stage 14
CI #164 passed; production 5d0ba93 success (17c6b613-4b40-4f1e-873e-bf82a75de1d1), recovery gates absent. 49a48f6 separate Google reviewer audience and subject allowlist; 722c6f7 approval requires signed identity and single-use browser nonce, adds bounded cleanup of unreviewed expired requests; 5262311 unapplied audit triggers; b4e2719 read-only exact Firestore/Turso/D1 reconciliation helper; 6ba3b73 synthetic reviewer and audit tests. Reviewer OAuth provisioning, nonce issuance, trusted contact adapters, integration of reconciliation into submission/issuance, cleanup/reconciliation tests and external tamper-resistant audit remain outstanding. Reviewed expired requests retained and require lifecycle resolution. No migration, public activation or transaction release.

## Legacy recovery stage 15
CI #170 passed; production 59b6929 active (33ed0f26-dd3e-415a-9db5-d873778af683), recovery gates absent. e5c6239/c1b8429 distinguish unavailable scrypt from wrong password; only mismatch increments account failures. 4c9917b adds gated reviewer challenge and submission reconciliation, still refuses all submissions pending trusted contact/consent adapters. Reviewer challenge shares existing nonce table/cookie and rate limits; purpose-specific binding and provisioning remain outstanding. 5b55e79 malformed hash test; 8d14274 synthetic reconciliation and cleanup tests; 7b7b819 CI wiring. Actual runtime, full submission/grant issuance, Firebase OAuth verification, migration and production activation remain pending. No production data writes or transaction release.

## Legacy recovery stage 16
CI #177 passed; production 6dadf92 success (4567f49b-8dbb-4d36-99a5-42d774ad5c30), recovery gates and Google client keys absent. e8e3f9e/8045fe7 separate reviewer nonce storage and cookie; 3ddf7b2 unapplied schema; 9f444f0/f51da53 tests; 2ba07d6 CI wiring. Firebase OAuth console and authenticated scrypt runtime unavailable in current session; operator can run existing synthetic diagnostic from admin.html System tab on pages.dev. Migration remains blocked pending runtime, OAuth, review of shared rate limits, backup and explicit approval. No migration, public login or transaction release.

## Legacy recovery stage 17
CI #184 passed; production d25ed30 active (4f6e735f-1331-4a78-83c4-35a4c993910d), nodejs_compat present, recovery gates and OAuth client keys absent. d47d260/116b9a0 separate reviewer rate budgets for challenge and approval; 98b5901 unapplied schema; ca24740/a53ae3a tests; 7fd180f CI wiring. Fixed-window global cap remains five per minute per purpose; tune availability before activation. Actual authenticated scrypt runtime and Firebase OAuth comparison remain unavailable; no production migration, configuration change, public login or transaction release.

## Legacy recovery stage 18
CI #191 passed; production b68b693 active (e48fe9ce-2031-4dfa-a28d-bcda65ec450f), nodejs_compat present, recovery/OAuth keys absent. ca494cf rejects OAuth assertion redirects; 6551569 honors JWKS no-cache/no-store. docs/recovery-release-audit.md records code review and theoretical capacity (5 global requests/min, 137 min password or 274 min Google for 685 customers). Actual runtime and Firebase console access unavailable; no claim of full security certification. No migration, public login or transaction release.

## Production runtime evidence
Operator screenshot shows admin System synthetic scrypt diagnostic BELUM LULUS — HTTP 503. This is operator evidence, not an independently authenticated request. Root cause unconfirmed; Node CI success does not establish Pages compatibility. Keep recovery disabled and transaction hold; do not weaken scrypt parameters. Investigate runtime error classification and CPU limits before selecting an alternative.

## Stage 19
Operator HTTP 503 root cause still unknown. Cloudflare official crypto docs list scrypt as supported; Free CPU limit 10 ms per request (https://developers.cloudflare.com/workers/platform/limits/). e56ed7f adds admin-only synthetic diagnostic v2 with allowlisted reason codes, no raw errors or credentials; fbbf8cd displays reason; 4e59f6e tests successful vector. CPU termination may prevent any JSON response; elapsed wall time is not CPU time. Keep legacy parameters unchanged. Alternatives: existing Google binding with verified OAuth, or Firebase managed authentication after independent ownership recovery; standard scrypt hashes must not be assumed compatible with Firebase modified scrypt. No paid service or migration. Actual runtime retest required; no public login or transaction release.

## Diagnostic middleware correction
Operator screenshot: HTTP 503 — DIAGNOSTIK BELUM TERSEDIA. CI #200 passed. Source inspection confirmed API middleware blocked diagnostic POST before handler with RECOVERY_WRITE_HOLD. 524f02d allows only exact diagnostic path, pages.dev origin and diagnostic header; handler still requires admin authentication. 872d77c tests middleware traversal, unauthenticated denial and checkout hold. Actual scrypt compatibility remains unverified until operator retest. No migration or public login activation.

## Production scrypt retest
Operator screenshot after middleware correction shows LULUS — 0 ms in admin System tab. Synthetic runtime vector passed according to operator evidence; not an independently authenticated request. Zero displayed elapsed time does not establish CPU usage or throughput. Actual customer authentication, OAuth verification, migration approval and load readiness remain outstanding. Preserve recovery gates and transaction hold.

## Stage 20
Production f8c6b16 success (4169f242-55fc-489a-91f5-d438c51a2a71); D1 binding confirmed, read-only schema preflight zero rows written, security tables absent, recovery/OAuth keys absent. Firebase console verification blocked by unavailable authenticated browser and no Firebase connector. 8f3d085 documents controlled pilot gates; 67526cf extends synthetic dashboard duplicate and outage rejection tests. No pilot endpoint, migration, customer writes or transaction release. Fresh backup/restore and full schema rehearsal still required.

## Stage 20 OAuth evidence
Operator screenshot confirms Google enabled in shoppe-muja-prime and masked client secret; client ID field clipped. Comparison of visually transcribed candidate with legacy Vercel GOOGLE_CLIENT_ID did not match; exact comparison remains pending full copied public client ID. Do not install OAuth configuration or change provider. CI #207 completed successfully. Recovery and transaction hold remain unchanged.

## Confirmed OAuth mismatch
Operator supplied full Firebase Web Client ID. Exact comparison against legacy Vercel production GOOGLE_CLIENT_ID returned false; numeric project prefixes also differ. Do not substitute either audience blindly, change provider, or assume legacy Google subject bindings remain compatible. Verify legacy OAuth client ownership, authorized origins and consent configuration before selecting an audience. No configuration or customer data changes; transaction hold retained.

## Stage 21
Legacy OAuth project number 425426360584 identified from Vercel client ID; Firebase 830168173910. Source audit confirms HMAC binding excludes audience but requires same AUTH_SECRET, registration ID, password hash and Google sub. Ownership/origins of legacy project and actual binding continuity remain unverified. See docs/recovery-oauth-audience.md. No configuration change, migration, public login or transaction release.

## OAuth branding legal pages
Existing main files kebijakan-privasi/index.html and syarat-ketentuan/index.html contain Indonesian legal content, canonical www URLs, contact links and homepage footer links. No duplicate pages created. Privacy text covers identity, transactions, storage, sharing, cookies and rights; explicit Google sign-in data handling and retention should be reviewed by operator before publication. Public URL fetch unavailable in current environment; HTTP status not verified. No authentication, database or transaction changes.

## Cloudflare custom domain cutover — 2026-12-25 WIB
Operator screenshot confirms storefront and product images visible at apex, with purchase hold notice. Cloudflare API confirms zone active, assigned coco/mack nameservers, www Pages active, apex Pages HTTP validation pending, DNSSEC disabled, universal Let's Encrypt certificate active (expires 2027-03-25), GET/HEAD apex-to-www 302 rule enabled preserving path/query. Latest observed deployment 3748d4f success. Public HTTP fetch failed in inspection tool; actual redirect, public DS, legal pages and API responses not independently verified. Source audit confirms diagnostic middleware and handler still restricted to pages.dev; do not assume custom-domain admin diagnostics or customer authentication work. Production Google client and recovery enable keys absent. Operator screenshots identify legacy OAuth project MUJAPRIME, existing apex/www origins, consent Testing and incomplete Branding; exact client ID comparison and real binding continuity remain required. Keep Vercel, recovery gates and transaction hold; no DNS, OAuth or customer data changes in this audit.

## Stage 22
b85d9b1, f9a7b62, d59d81b extend synthetic admin diagnostic to exact canonical www origin while retaining pages.dev, same-origin header and admin session checks. f797ae4 adds negative origin, unauthenticated and checkout hold regression; b2e049b adds CI invocation. CI not yet observed. Public web fetch for apex and both legal URLs unavailable; authenticated browser test outstanding. Admin cookie remains host-only Secure HttpOnly SameSite=Lax; separate login needed on www. No public customer login, database migration or transaction release.

### Stage 22 operator verification
2026-12-25: operator screenshot at https://www.mujaprime.biz.id/admin shows authenticated admin UI and synthetic scrypt diagnostic LULUS — 0 ms. This is operator evidence, not independent runtime measurement or customer login verification. Operator checklist marks both legal pages checked; HTTP status not independently verified. CI #219 (51746159213) completed success; Cloudflare deployment 9b6bb45a-db5c-4702-b7bd-4e225dd77582 active at f5ee635. Firebase backup panel still checking; no failover or sync authorized by this observation. Keep customer login disabled and transaction hold. Next: legacy OAuth branding and controlled identity verification.

## Stage 23
Source audit: legacy api/firebase-replica.js is Vercel-only and depends on old failover control; Pages endpoint absent. ba0a8bf adds admin-only GET status reporting REPLICA_NOT_VERIFIED, no DB access, no readiness claim. 98b6049 adds read-only refresh and status label. 2c497a7 tests admin gate, unknown readiness and mutation denial; 37f7dc7 adds CI. ab391a1 documents OAuth pilot gates. Actual Firebase backup parity and OAuth console changes not performed. Pilot remains disabled; no migration, customer writes or transaction release. UI runtime and CI/deployment verification pending.

## Stage 24 — single production site
Operator requests one public site www.mujaprime.biz.id, no routine staging or live failover; encrypted offline backups retained. Cloudflare account lists one Pages project mujaprime-biz-id, main, www and platform pages.dev alias. Preview still has four test environment keys; not removed without dependency audit. Vercel lists mujaprime-biz-id and mujaprime-turso-staging. Legacy api/db.js imports Neon and Firebase auto backend; api/firebase-replica.js retains mutation handlers on legacy Vercel, so do not claim global retirement or delete resources. Pages functions/api/db.js and _legacy-ownership.js retain production Firebase service account support. 841b1f0 removes obsolete admin failover panel and browser handlers; 19f79fd adds regression, 44c6a3b adds CI. Pages replica API remains read-only, transaction middleware unchanged. Operator screenshot shows OAuth Branding populated with logo, support/contact, canonical homepage, privacy and terms, authorized domain; Testing remains. No real OAuth token verified. Pilot remains disabled pending exact audience/binding and migration prerequisites. No customer data, backup, DNS or OAuth settings changed. CI and deployment to be checked.

## Stage 25
CI #230 completed success. Cloudflare Pages source previously allowed preview branch migration/pages-db-read-20261223; PATCH confirmed preview_deployment_setting=none, production_deployments_enabled=true. Existing preview credentials/resources retained pending dependency verification. Commit 483b209 retires legacy Vercel api/firebase-replica.js with HTTP 410 for all methods, no database calls. Existing Vercel deployments not verified or deleted; other legacy api/db.js Neon and auto-backend imports remain. Regression d56f538, CI c678a1d. Google verifier still requires exact GOOGLE_CLIENT_ID, nonce, existing binding; production Pages variable absent, no real OAuth token tested. No login activation, D1 migration, customer changes, or transaction hold release. Backups retained. CI and deployment verification pending.

## Stage 26
CI #234 success; Pages deployment 6394f70 success. Vercel production GOOGLE_CLIENT_ID exact match to operator legacy OAuth console screenshot (project 425426360584). Installed only GOOGLE_CLIENT_ID in Pages production; GET confirms exact match, no previous env keys missing, recovery gate not true. No client secret copied. Binding uses HMAC of registration ID, password hash and verified Google sub with AUTH_SECRET; historical secret parity and actual token/binding not yet verified. Dashboard rechecks exact D1/Firestore/Turso identity and session; historical points not spendable. c571de2 adds internal single-account pilot policy, dd1f53a tests, 0a936e7 CI. Policy not wired to routes, no pilot enabled. Legacy api/db.js still imports Neon archived media and Firebase auto backend; Pages api/db.js has no matching imports. Retain resources pending complete dependency audit. No migrations, customer writes or hold release. Latest CI/deployment pending.

## Stage 27
CI #238 success; Pages 3f8d8b9 success. Production GOOGLE_CLIENT_ID exact match to legacy OAuth client; AUTH_SECRET is secret_text, value parity not verifiable via management API. No secret changed. Pilot gate enforced in password (1c7703a), Google (3411115) and dashboard (8035566); synthetic fixtures updated 7f2fc78, 50a6faf, 880c6f5. Internal OAuth diagnostic prepared, returns boolean only, requires independent admin authentication and consumed browser nonce at future caller; no route or session issuance. Real token and historical binding not tested. No production migration, public login, pilot activation, customer writes or hold release. CI/deployment pending verification.

## Stage 28
CI #247 success; Pages 415bd04 active. f1983ee requires canonical POST origin, diagnostic header, distinct reviewer OAuth audience, reviewer rate limits, verified allowlisted reviewer and consumed reviewer nonce. 4d28fcc additionally consumes separate customer browser nonce before existing binding comparison; pilot ID gate retained. Internal only, no public endpoint or session issuance. aab9239 adds negative guard tests; aa15c83 CI. Positive dual-token integration test and challenge orchestration still required; reviewer OAuth configuration and nonce schemas not activated. Historical AUTH_SECRET parity not established. No migrations, customer changes, login activation or hold release. Latest CI and deployment pending.

## Stage 29
CI #251 success; Pages fd57884 active; no reviewer/pilot/diagnostic environment keys present. 58a7903 adds synthetic RSA dual-token integration, distinct audiences, reviewer and customer nonce replay denial and unchanged session version; 27d9966 adds CI. docs/reviewer-oauth-setup.md documents separate reviewer client and verified subject allowlist. No real OAuth tokens or production data used. No configuration activation, migration, public login or hold release. New CI and deployment pending verification.

## Stage 30
CI #254 completed success; Pages 944f05f active. 7a67fa6 adds valid dual-token non-allowlisted pilot rejection with isolated rate budget. Reviewer OAuth operator checklist updated; no Google Console changes or real tokens. Historical binding and AUTH_SECRET parity remain unverified; no diagnostic route, migration, public login or transaction hold release. Latest CI and deployment pending.

## Stage 31 reviewer OAuth configuration
Operator created separate Web OAuth client in existing MUJAPRIME Google project, exact www JavaScript origin, Testing. Installed OWNERSHIP_REVIEWER_CLIENT_ID only in Pages production; API readback matches supplied ID, no existing env keys missing, customer client unchanged, all four recovery/pilot/diagnostic gates not true. CI #257 completed success; Pages 1148298 success. No secret copied; operator advised to rotate exposed new client secret. Reviewer subject allowlist, actual token proof and runtime deployment of new configuration remain unverified. No migration, customer writes or hold release.

## Stage 32
Pages 1e56b7e success; reviewer client matches supplied ID, distinct from customer, no recovery/pilot/diagnostic flags true. da0fccb internal reviewer enrollment proof requires separate disabled gate, existing admin session, canonical POST origin, rate limits, verified reviewer audience and consumed browser nonce. Returns subject internally only; no automatic allowlist, session or public endpoint. 32e2940 negative guard tests; 33318af CI. Real GIS UI/challenge, positive proof test, reviewer allowlist and historical D1 binding still pending; no migrations or customer writes. Exposed new OAuth secret rotation not confirmed. No hold release.

## Stage 33
CI #263 completed success; Pages 2797242 active, no recovery/pilot/diagnostic/enrollment flags true. 40be23b internal enrollment challenge requires admin session, canonical POST, separate audience, rate limits, 32-byte browser secret and 5-minute HttpOnly nonce cookie. 56ea30a dormant GIS adapter uses popup and one callback, no token persistence; not wired to admin UI or any route. b03a211 synthetic RSA/SQLite proof and replay tests plus GIS mock; 118b312 CI. Actual GIS, reviewer enrollment and D1 historical binding remain untested; no migration, activation, customer writes or hold release. Latest CI/deployment pending.

## Stage 34
CI #268 success; Pages 4097b63 success; no activation flags true. 25de39f adds admin-only reviewer endpoint with GET readiness, gated POST challenge/verify, bounded body, generic boolean proof, no subject returned or enrollment writes. 2c270cb narrowly permits canonical gated POST in middleware; checkout hold unchanged. 864cb9e adds locked readiness panel in admin.html, no GIS script loaded or token submitted yet. 1af3b3d route/middleware tests; ab715ce CI. No production migration, flags enabled, customer writes or hold release. Actual browser and latest CI/deployment pending. Secret rotation still unconfirmed.

## Stage 35
CI #274 success; Pages 0690273 success, no activation flags true. D1 sqlite_master read-only audit returned only _cf_KV and muja_member_auth; rows_written=0, changed_db=false. Reviewer nonce/rate schemas absent. 0ed1eaf wires admin GIS only after authenticated enabled readiness and challenge; no persistent token storage or display. Updated synthetic flow exercises actual middleware and endpoint, signed proof, missing browser cookie and replay, boolean response. Latest CI and deployment pending. Real browser/CSP and secret rotation unverified. No production migration, activation, customer writes or hold release.

## Stage 36
CI #278 completed success; Pages 216d87e success. Reviewer SQL additive tables and indexes reviewed; global 5/min budget permits two complete flows. 87427f2 adds isolated SQLite repeatable migration/rollback test, 4758fa7 CI. docs/reviewer-d1-rollout.md documents backup, preflight and disable-first rollback. Actual browser popup, service worker behavior and secret rotation unverified. No production DDL, activation, customer writes or hold release. New CI pending.

## Stage 37
CI #280 success, Pages f8fc96f success, all gates off, production DB binding verified. D1 aggregate 60 total/active, rows_written=0, changed_db=false. 50c96c9 hardens SW cache, bumps version, bypasses external scripts and sensitive routes, rejects private/no-store/no-cache responses. 86910d3 VM regression; 4690b86 CI. 1ba1a87 preflight documents blocker: fresh encrypted D1 backup and isolated restore not verified. No hashes exported. Actual browser cache and secret rotation unverified. No migration, activation, customer writes or hold release.

## Stage 38
CI #285 success, Pages 39d19ee active, gates off. D1 production version confirmed; GET time_travel/bookmark succeeded without returning bookmark value to chat. Time Travel Free 7 days; restore overwrites source. Independent encrypted backup and isolated restore not executed: no verified private export transfer path. docs/reviewer-d1-backup.md records offline procedure and evidence requirements. No migration, restore, customer writes, activation or hold release.

## Stage 39
Operator screenshot 2026-12-25 confirms D1 export, DPAPI encryption/decryption verification, in-memory SQLite restore integrity_check ok, 60 total and 60 active accounts, temporary files cleaned. Backup filename D1-20261225-150738.encrypted. Evidence is operator supplied, not independently inspected archive. DPAPI tied to Windows user; portable encrypted copy recommended. Screenshot contained temporary signed export URL; do not reproduce or use it, wait for expiry before migration. No production migration or activation authorized. Transaction hold remains. OAuth secret rotation remains unconfirmed.

## Stages 40–41
CI #290 success and Pages 1120399 success. Production D1 read-only aggregate: 60 total, 60 active, 60 distinct registration IDs, zero writes; only _cf_KV and muja_member_auth. Remote PRAGMA integrity_check rejected SQLITE_AUTH; local restore integrity passed per operator evidence. Operator screenshots confirm reviewer OAuth secret rotated, old secret disabled then removed, one new secret enabled, reviewer client ID and authorized origin unchanged. Google propagation not independently verified. No secret values recorded. Signed export URL expected expiry 2026-12-25 16:07:49 WIB; not accessed. No migration approval or activation; transaction hold remains.

## Stage 42
2026-12-25 16:13 WIB: CI #291 success (51753738042), Pages d0e55d1 success. Production DB binding confirmed, reviewer Client ID matches and distinct from customer ID, all recovery gates off. Read-only D1: 60 total/active/distinct registration IDs, zero writes, no reviewer schema objects. Reviewed both SQL files: two additive tables and two indexes only. Signed export URL expected expiry 16:07:49 WIB elapsed; URL not accessed. Backup/restore and OAuth rotation based on operator screenshots; Google propagation and live D1 integrity_check not independently verified. Ready for explicit approval of additive DDL only, with immediate preflight recheck. No migration, public login activation, customer writes or hold release.

## Stage 43
Explicit operator approval received for two reviewer tables and two indexes only. Preflight CI #292 success, Pages 0f753d2 success, recovery gates off, 60 active/distinct accounts, no reviewer objects. Executed four approved CREATE statements on production D1; all four returned success. Postflight sqlite_master confirms exact reviewer table/index definitions; 60 total, active, distinct IDs and nonempty password hashes; both reviewer tables empty. Postflight queries zero writes. DDL metadata reports schema writes, no customer DML issued. No flags changed, no public login or hold release. Aggregate checks do not establish byte-for-byte equality or live OAuth success. New CI pending.

## Stage 44
CI #293 success (51761428828), Pages 70c9480 success, recovery flags off, distinct reviewer/customer clients. Read-only D1 audit confirms both tables and indexes match repository SQL, zero nonce/rate rows, 60 historical accounts, zero writes. Reviewed reviewer-enrollment route and admin UI: admin session required, exact www origin, diagnostic header, gate, no-store, browser-bound nonce, signed token, boolean proof only; no reviewer authorization or enrollment. Global and IP budgets each five requests/minute, challenge and verify each consume one. Controlled test after separate approval: enable only OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED, verify deployment and other gates off, operator signs into existing admin and uses System panel on www with consenting Google test account, one challenge and verify, report only result, disable gate immediately and verify disabled deployment. Do not send credentials or token. Actual HTTP/browser and Google consent test-user configuration not verified. No flags or DB changed this stage.

## Stages 45–46
Operator live Google proof failed after deployment 9199d31 success; D1 aggregate showed 3 nonce rows, 2 rate rows, max attempts 3, 60 accounts. Exact cause unknown. Enrollment flag set false and redeployment 884aefc2 verified success. Added bounded diagnostic reason codes to authenticated reviewer proof, UI reporting, JWKS refresh for unknown kid, and regression assertions for missing cookie/replay. No validation bypass, no customer DML or flag activation. CI and latest deployment pending; live proof not passed.

## Stage 47
CI #300 completed success (51762410709), Pages c4146d1 success, enrollment false and no recovery gates enabled. Reviewed actual verifier, route and admin UI: admin session, exact origin, gate, nonce, signature and rate checks retained; proof response exposes fixed reason codes only, no subject/token. UI uses textContent; challenge failures remain generic HTTP codes, and browser exception messages are not fully normalized. Unknown-kid refresh can increase JWKS fetches; reviewer rate limits mitigate but shared verifier needs separate review before public activation. No live Google proof yet. No customer DML or configuration changes; hold not released. Latest documentation commit CI/deployment not yet verified.

## Stages 48–49
CI #301 passed; operator screenshot live proof failed JWKS_UNAVAILABLE. Enrollment disabled and deployment 534f3231 verified success; no recovery flags enabled, runtime compatibility date 2026-06-01 nodejs_compat. Replaced AbortSignal.timeout with AbortController and bounded timer, two attempts to same fixed official Google JWKS URL, redirect denied, fixed network/timeout/HTTP/JSON/format codes, admin allowlist updated. No alternative endpoint or signature bypass. Added synthetic retry and fail-closed regression tests. Exact original runtime failure unknown; live network and proof not verified. No customer DML, flag activation or hold release. CI/deployment pending.

## Stage 50
CI #305 success (51763061681), Pages production commit 10e719e success, compatibility date 2026-06-01 and nodejs_compat, no recovery gates enabled. Reviewed regression tests: retry after network error, HTTP 503, malformed JSON, empty JWKS, invalid signature/audience/expiry/algorithm rejected. Explicit timeout regression absent; real Cloudflare-to-Google fetch and live proof not verified. No code repair required by CI. No customer DML, configuration change or hold release. Documentation commit CI/deployment pending. Recommend authenticated read-only runtime JWKS probe before another enrollment activation.

## Stage 51
Added GET /api/recovery-jwks-runtime requiring canonical www origin, diagnostic header and existing admin session, no database access or user Google token. Shared verifier fetch forced fresh at fixed Google URL, RSA key import, fixed reason/status/elapsed only, no-store. Admin System button with cooldown; explicit two-attempt abort regression added to existing CI test. No recovery flags changed, no customer DML or hold release. Probe does not verify actual Google user signature; live authenticated browser test pending. CI and deployment pending.

## Stages 52–53
CI #311 and Pages 62730ea succeeded; operator screenshot JWKS_NETWORK, no HTTP status, 0 ms. Exact exception unknown; Workers clock may not advance before I/O. Added fixed alternate Google oauth2/v2/certs endpoint after v3 failure, same JWK structure and RS256 checks, no redirects, bounded timeout. Probe reports allowlisted exception name and endpoint only; UI allowlists both. Regression verifies alternate URL and signed token with synthetic keys. Actual alternate response and runtime not verified. No flag activation, customer DML or hold release. CI/deployment pending.

## Stage 54
CI #315 success (51763879343), Pages production a60cf0b success, no recovery flags enabled. Reviewed verifier, regression and admin-only GET route. Alternate v2 endpoint tested with synthetic JWK response only; both URLs share hostname. Fixed exception allowlist prevents raw error disclosure. Diagnostic metrics may retain previous attempt HTTP status or exception when later attempt differs; interpret cautiously. No CI repair required. Real authenticated runtime probe pending. No customer DML, configuration changes or hold release. Documentation commit CI/deployment pending.

## Stage 56
Operator probe v2 TypeError, no HTTP, 0 ms. Per-attempt metrics isolated (1cd8703). Removed unverified v2 format fallback; retry same official v3 URL without Accept header, retaining abort timeout and redirect denial (6d9bd1c). Regression updated (b76387c). Different official hostname not verified, not added. No customer writes, flag changes or hold release. CI/deployment and live probe pending.

## Stage 57
CI #320 success (51764723337), Pages 8c10397 success, no recovery gates enabled. Added admin UI display of up to two allowlisted standard/minimal attempt results, HTTP and exception class, using textContent. No CI repair required. Actual runtime TypeError cause still unknown; minimal mode removes Accept header only, retains signal and redirect denial. New UI CI/deployment pending. No customer DML, flag changes or hold release.

## Stage 58
CI #322 success (51764870707), Pages 183dc15 success, no recovery gates enabled. Added fixed heuristic TypeError categories SIGNAL, REDIRECT, TRANSPORT, OTHER to per-attempt diagnostics and admin UI; no raw exception messages. This is classification only, not isolation by removing signal/redirect. Both security options retained. New CI/deployment and live probe pending. No customer DML, flag changes or hold release.

## Stage 59
CI #325 success (51765032616), Pages 9038c53 success, no recovery flags enabled. Admin-only diagnostic on failure now tests signal-only, redirect-only and bare options independently against fixed Google URL; status only, no key consumption, no credentials. Three-second wait per probe; requests without signal may continue after timeout. Authentication verifier unchanged. Added synthetic isolation regression and bounded UI output. New CI/deployment and real probe pending. No customer DML, flag changes or hold release.

## Stage 60
CI #329 success (51765255361), Pages production 803c64a success, no recovery gates enabled. Reviewed authenticated GET diagnostic: fixed Google URL, no user credentials, no key consumption from isolation, no-store, fixed result codes. Bare and signal-only may follow default redirects; bare and redirect-only requests may outlive three-second wait. Diagnostic only, not authentication. No CI repair required. Ready for one authenticated operator probe; actual runtime result pending. No customer DML, configuration changes or hold release. Documentation commit CI/deployment pending.

## Stage 61
Operator screenshot: standard/minimal TypeError REDIRECT; signal-only HTTP 200; redirect-only TypeError; bare HTTP 200. Evidence isolates redirect:error option. Changed verifier and diagnostic to redirect:manual; existing !res.ok rejects all 3xx, no redirect following in verifier. Regression includes HTTP 302 rejection. No changes to signature checks, customer data, flags or transaction hold. CI/deployment and authenticated live retest pending.

## Stage 62
CI #334 success (51765584485), Pages production 6089e4e success, no recovery gates enabled. Reviewed verifier: fixed Google v3 endpoint, redirect manual, !res.ok rejects 3xx before JSON, AbortSignal retained, RS256 signature verification retained. Synthetic 302 regression passed. Diagnostic-only bare/signal-only probes may still follow default redirects if invoked on failure; no keys consumed. Ready for authenticated operator JWKS retest; real runtime success not yet established. No customer writes, flag changes or hold release. Documentation commit CI/deployment pending.

## Stage 63
Operator screenshot confirms LULUS — JWKS_OK — Google HTTP 200 — 15 ms — v3; standard attempt JWKS_OK. Google key retrieval and diagnostic RSA import passed after manual redirect fix. Admin enrollment remains locked in screenshot. This is operator evidence, not independent authenticated token verification. Real Google admin identity proof remains pending; no gates changed, no customer writes or hold release. Documentation commit CI/deployment pending.

## Stage 64
Operator screenshot reports identity Google verified, not account activation. Production test deployment success verified; enrollment flag immediately set false, readback confirms no recovery gates enabled. Disable redeployment b944b4ad-0244-4de9-9ee8-1f19e8f5fdc8 initiated, final status pending. No customer DML or hold release. Evidence is operator screenshot; reviewer authorization and customer login not established. CI for documentation and final disabled deployment pending.

## Stage 65
CI #337 completed success (51766526682), Pages production e3c4f85 deployment 61f42f66-f4e7-43ca-a6d4-118dedb83860 success; no recovery gates enabled. D1 aggregate read-only query confirms 60 total, 60 active, zero rows written and changed_db false. Middleware retains RECOVERY_WRITE_HOLD with explicit existing exceptions. Operator Google identity proof is not reviewer authorization. No customer DML, flag changes or hold release. Reviewer authorization pending; no subject inferred from email or screenshot. Documentation commit CI/deployment pending.

## Stage 66
CI #338 success (51767025167), Pages d721f9e success, no recovery gates enabled. Reviewed reviewer enrollment and authorization separation. Hardened ownership reviewer verifier to reject shared customer OAuth audience and whitespace/control characters in subject allowlist (a8c75e3). Existing minimum two distinct subjects and signed token checks retained. No subjects enrolled or inferred; no customer DML, flag changes or hold release. New CI/deployment pending; actual reviewer authorization and browser-bound nonce consumption at authorization call sites require verification before activation.

## Stage 67
CI #340 success (51767391533), Pages c007d3d success, no recovery gates enabled. Reviewed internal diagnostic call site: reviewer signature/allowlist followed by atomic browser-bound nonce consumption before customer token verification. Added synthetic signed-token and SQLite tests for disabled gate, shared audience, malformed/duplicate/single subject list, unlisted subject, wrong audience/nonce/browser, concurrent single-use consumption, replay and expiry (9d6d408). Tests added to existing enrollment flow test file; new CI/deployment not yet verified. SQLite concurrency simulation is not a distributed D1 runtime test. No customer DML, flag changes or hold release. Reviewer enrollment/authorization remains disabled.


## Stage 68
CI #342 completed success (51767543843), Cloudflare Pages production 3c19353 success (00cb1af4-8acd-46fd-9b76-30c00b138d8c). Production project recovery/pilot/diagnostic/enrollment gate scan returned no enabled flags. D1 aggregate SELECT returned 60 total/60 active, changed_db=false. Reviewed reviewer verifier, diagnostic call site, nonce implementation and tests: distinct audience, minimum two distinct allowlisted subjects, signed nonce, browser hash, atomic DELETE RETURNING, five-minute expiry, duplicate cookie rejection; synthetic concurrent consumption permits one success. Middleware still denies unapproved mutations with RECOVERY_WRITE_HOLD. No CI failure to repair. Distributed D1 replay test and real reviewer authorization remain unverified; two distinct allowlisted subjects do not themselves prove dual approval of an operation. No customer writes, configuration changes or hold release; 685 Turso count not independently re-queried. Keep all recovery gates OFF. Next: audit operation-bound dual approval and reviewer enrollment provenance before activation.

## Stage 69
Bound reviewer nonce browser digest to exact ownership request ID and domain-separated approval purpose (a824b73). Added synthetic cross-request and enrollment nonce rejection regressions (0eb642e). Existing atomic distinct reviewer approval retained. CI #345 queued at initial check; Pages deployment active, all recovery gates OFF. No production DDL, customer writes, flag changes or hold release. Reviewer provenance, real dual approval and final CI/deployment verification remain pending. Submission and grant issuance remain fail closed.


## Stage 70
CI #346 completed success (51768620473), Pages production 7c1874c success, no recovery gates enabled. Production reviewer OAuth audience differs from customer audience, but OWNERSHIP_REVIEWER_SUBJECTS is absent. Enrollment verifies signed Google identity and browser nonce; public response is boolean only, no persistent provenance or authorization. Prior operator proof cannot establish two independent authorized reviewers. Reviewed approval SQL: atomic distinct subjects, request-bound nonce, expiry, unconsumed request and no existing member auth; grant consumption requires two distinct subjects and exact hashes. Synthetic CI covers duplicate reviewer, cross-request nonce, enrollment nonce, audit rows and grant replay. Audit triggers prevent ordinary update/delete but not privileged schema changes; reviewer revocation between approval and grant consumption is not rechecked. Trusted submission and grant issuance remain fail closed. Before activation require independently verified reviewer enrollment provenance, explicit authorization of two independent people, current authorization at grant issuance/consumption and live dual approval validation. D1 read-only aggregate 60 total/60 active, zero writes, changed_db=false. Middleware retains transaction hold and existing exceptions. No production DDL, customer DML or configuration changes; 685 Turso customers not independently recounted. Documentation-only commit; new CI/deployment pending. Keep all gates OFF.


## Stage 71
CI #349 completed success (51769315672), Pages dc12e0c success, no recovery gates enabled. Added internal domain-separated HMAC subject and nonce digests, source/version and verification timestamp after signed proof and atomic nonce consumption (016642e). Public response remains boolean only. Added source-level regression assertions (33d7284); existing signed proof/replay tests retained. This derives provenance in memory only; durable recording, independent reviewer approval, key rotation policy and runtime provenance tests remain pending. No production DDL, customer writes, flag changes or hold release. New CI/deployment pending.

## Stage 71 continuation
CI for b1a9294 completed success (51769749199), Pages b1a9294 success, no recovery gates enabled. Prepared additive provenance SQL (c154530), gated internal append-only storage helper (6f03fe6), isolated SQLite runtime tests for absent schema, disabled gate, malformed digest, insert, replay and update/delete rejection (05070a5). No production schema migration or route integration; existing proof response unchanged. Helper accepts internal proof data and must only be called from verified proof path in a future integration; no authorization granted. Key rotation, atomic proof consumption plus persistence, and real D1 runtime remain unresolved. New CI/deployment pending. No production configuration, customer data or transaction hold changes.


## Stage 71 atomic candidate
Independent versioned HMAC candidate c783d79; atomic SQL trigger candidate 43e522e; isolated SQLite regression tests a533d60. CI #359 (51771266467) completed success. Cloudflare canonical production c783d79 success; reviewer enrollment flag false. Latest deployment not yet verified. No production DDL, secret rotation, route integration, customer writes or hold changes performed. Actual D1 runtime, retention/privacy review of nonce/browser hashes, trusted timestamp validation, key lifecycle and endpoint integration remain pending. Stage 71 NOT complete; do not enable recovery flags.


### Stage 71 remote D1 verification
Created isolated mujaprime-reviewer-test, applied candidate nonce and provenance v2 SQL only there. Remote D1 REST tests passed schema inspection, wrong browser rejection, expiry rejection, rollback (1 nonce/0 provenance), valid atomic insert (0 nonce/1 provenance), replay with different key ID rejection, update rejection and delete rejection. Final counts 0/1. Synthetic data only. Workers HMAC runtime and endpoint integration remain unverified; trusted timestamp and browser hash retention review pending. No production DDL, binding, flags, customer data or hold changes performed.


## Customer authentication recovery — 2026-12-25
Added gated customer session d000620, login 4d02187, middleware 678218f, account password UI 6cda866 and disabled recovery fallback/logout header fix f5df6fb. CI for 6cda866 completed success (51773957366). No flags enabled or customer data changes performed by these edits. Registration, legacy Google browser integration, authenticated dashboard and end-to-end runtime remain unverified. Keep transaction hold and recovery gates unchanged. Latest CI and deployment pending.

## CI #371 follow-up
Update synthetic password ownership and dashboard fixtures to Turso pipeline responses, including duplicate identity rejection. No production data, schema or flags changed. Unbound reconciliation remains fail-closed pending independent review; CI and runtime verification pending.

## Stage 71 storage continuation
CI #352 verified success. Five enabled production flags set false and readback confirmed no ENABLED=true. Added internal V2 atomic storage helper and isolated SQLite integration tests. Route integration remains pending review; no production DDL, customer DML or hold release. CI and deployment pending.

## Stage 71 endpoint integration
CI #374 success (51786962551), canonical Pages aece476 success, production ENABLED=true scan empty. Enrollment now returns success only after V2 atomic persistence, with no V1 fallback or authorization. Signed synthetic endpoint test uses isolated SQLite V2 schema and checks stored row and consumed nonce. Production DDL and customer data unchanged; flags remain OFF. New CI/deployment and actual Workers runtime pending.

## Google recovery production follow-up
Pilot identity matched D1 and Turso via read-only checks; all 685 Turso users remain inactive. Google domain authorization resolved by operator. GIS UI f08d544 deployed and CI passed; actual pilot login failed. Private stage diagnostics added in 82cb057, e8ff2f1 and 53852f7 for Google verification, historical binding and dashboard. No customer data or transaction hold changes. CI/deploy and real login retest pending; do not bypass historical binding.

## Pilot Google binding migration candidate
D1-only binding lookup and Turso ownership check prepared; no Firestore fallback in pilot Google login. Historical source confirmed by operator screenshot, full binding not yet imported. Schema and CI/runtime verification pending. No customer data or transaction hold changes. Do not enable wider access.


### Google login follow-up (2026-12-25)
D1 read-only check of the migrated binding account: active, zero failed attempts, not locked, binding present. Commit 5c6602d distinguishes missing binding, invalid secret configuration and HMAC mismatch in server-only logs. Existing Turso ownership and signed read-only session checks retained. Historical HMAC depends on password hash and AUTH_SECRET; do not reset or bypass binding until ownership recovery and session revocation are tested. Admin reset UI/write flow not restored yet. No customer data or transaction hold changes in this follow-up. CI/deployment and real Google login require verification.

### Pilot admin diagnostic
Added authenticated, same-origin read-only pilot status endpoint and customer panel. Reports D1 lock, binding presence, session version and live Turso ownership code without exposing identifiers or secrets. Reset remains disabled; HMAC mismatch not proven. No database writes or hold changes. CI and runtime pending.

### Pilot diagnostic HTTP 503 correction
User screenshot confirmed RECOVERY_WRITE_HOLD from middleware. Changed read-only diagnostic and admin fetch to GET, retained admin authentication, canonical origin and custom header, rejected cross-site requests. Added hold regression tests. No middleware exception, customer writes or transaction hold changes. CI/runtime pending.


### Google runtime diagnostic (2026-12-25)
Bounded singleton D1 diagnostic records only stage and timestamp, admin-authenticated read. Token verifier reason propagated internally; public errors unchanged. No customer data or hold changes. Requires isolated diagnostic table; CI/deployment and real login pending. Latest event is global, not proof of pilot identity.


### Google runtime binding mismatch (2026-12-25)
Production f8b11c9 CI 51799817446 succeeded; D1 recorded historical_binding_mismatch. Historical Vercel and Pages HMAC algorithms match in source (registration ID, current password hash, Google subject). Added optional dedicated LEGACY_GOOGLE_BINDING_SECRET for original signing key, with existing AUTH_SECRET behavior only when absent; invalid explicit key fails closed. No binding overwrite, customer mutation, or transaction hold change. Original key and password hash provenance still require verification; no claim of live login success. CI/deployment pending for this change.

## Google rebind pilot (2026-12-25)
Added opt-in D1 rebind path after verified Google token, consumed browser nonce, pilot and Turso ownership checks. Requires old D1 password for first binding, preserves historical binding. New flag LEGACY_GOOGLE_REBIND_ENABLED defaults off. SQL not applied; UI and runtime pilot pending. No transaction hold change. CI/deployment pending.

### Rebind follow-up
Pilot flag makes new binding authoritative, preventing historical fallback after rebinding. UI sends old password only when pilot rebind is enabled; password field cleared before request. Added isolated SQLite tests. Production schema and flag remain unchanged pending CI.

### Google rebind production pilot activation
CI #392 (51811633181) passed. Cloudflare canonical deployment b28d6373-cdf9-459c-bf24-1b16b93fa703 for 57d84ac2 succeeded. Rebind, recovery and pilot flags true; pilot ID configured. D1 muja_google_rebind verified empty (0 rows). Historical binding preserved; no transaction hold change. Real pilot login and runtime password verification remain pending; do not expand access until verified. Rollback: disable LEGACY_GOOGLE_REBIND_ENABLED and redeploy; preserve both binding tables.

### Pilot Google rebind verified (2026-12-25)
User screenshot shows authenticated welcome and 270 historical points, transaction hold notice. Production D1 read-only checks: runtime stage session_created at 1798215297014; new rebind count 1; active configured pilot match 1; historical binding count 1. First rebind successful without historical Vercel secret. Repeat Google-only login after logout remains pending. Keep pilot restriction and transaction hold; do not expand public access yet.

### Repeat Google-only pilot login PASS
User screenshot after repeat Google login shows welcome and 270 historical points. D1 runtime session_created advanced to 1798215471840 from 1798215297014; new binding count remains 1 and historical binding count remains 1. Production deployment success. Pilot Google recovery and repeat login verified; no public expansion or transaction hold changes. Broader recovery requires separate ownership and rollout checks.

### Recovery dashboard UI follow-up
Added read-only customer dashboard panel, server session restoration on reload, safe text rendering and clearing on logout. Existing pilot gates and transaction hold unchanged. No customer database changes. Admin password reset and cohort expansion remain pending; CI and deployment pending.

### Read-only schema preflight
Added authenticated admin GET /api/recovery-schema-admin returning column names/types only for users, orders, order_items. No customer rows or writes. Existing ownership grants explicitly exclude existing D1 accounts and issuance is stubbed; do not reuse for password reset without separate purpose-bound implementation. CI/deployment and schema verification pending.

### Admin schema UI
CI #397 passed and canonical 34a85c7 succeeded. Added admin schema inspection button with safe text rendering. Actual Turso schema requires authenticated admin request; no production data changes. Reset authorization and balance/order integration pending.

### Schema diagnostic 503 follow-up
User observed SCHEMA_UNAVAILABLE. Replaced parameterized table-valued pragma with fixed allowlisted PRAGMA table_info statements, separate result handling and sanitized stage codes. Empty table schema now distinguishable. No database writes; runtime confirmation pending.

### Historical balance and order history
Admin runtime schema confirmed users.balance and orders.user_id/product/qty/amount/state/created. Added pilot-only read-only balance and latest 20 orders scoped to verified session ID, with independent history failure handling. No writes, no hold changes. CI and runtime pending; reset authorization remains pending.

### CI #400 correction
Canonical 62a30d53 deployed but CI failed dashboard isolation fixture. Updated synthetic fixtures for balance and distinct order query, asserted session-scoped SQL and history failure behavior. Existing foreign identity denial tests preserved. No production data or flags changed. Reset remains disabled.

### Password reset internal foundation
CI #401 passed, canonical 22aee759 succeeded. Added disabled-by-default internal reset consumer and unapplied grant schema. Purpose-separated digest, pilot and Turso ownership checks, version-bound grant and session increment in D1 batch. Added gate tests only; atomic batch/replay runtime tests, trusted grant issuance and admin UI remain pending. No production schema or customer mutations; reset flag remains OFF.

### Reset atomicity test
CI #402 and deployment 9e864539 passed. Added isolated SQLite batch rollback, password verification, version increment and replay tests. No production migration or flag changes. Trusted grant issuance and admin integration still pending; tests do not establish actual D1 runtime atomicity.

### Reset grant issuer foundation
CI #403 and canonical e8f22b50 previously verified. Added internal issuer requiring signed Google credential, consumed browser nonce, rate limits, existing D1 subject binding, pilot and Turso ownership; conditional insert binds session version, five-minute expiry. Admin UI exposes authenticated read-only flag status only; no grant or password exposed to admin. No public reset route, production migration or flag changes. Isolated D1 runtime and issuer tests pending; do not activate.

### Reset test follow-up
CI #404 and canonical b7cff915 verified success; reset flag OFF. Added issuer denial gate tests and expired-grant SQLite regression. Actual D1 runtime and successful signed Google issuance tests remain pending. No production database or hold changes.

### Reset atomic trigger and dedicated nonce
Replaced cross-statement changes() dependency with single grant UPDATE and aborting SQLite trigger; separate reset nonce table and cookie. Updated isolated SQLite regression to use actual unapplied schema. CI and actual D1 runtime pending. No production migration, flags or transaction hold changes. Do not activate.

### 26 Desember 2026 — D1 reset v2, pilot only, OFF
Base 4ae0685, CI #406 and Pages a189adf4 successful. Reviewed the four offline patch commits and integrated endpoint, gated form, CI and separate admin/AI limits. Do not apply the old patch again. Reset v2 stores registration, email, subject, rebind creation time and session version. Trigger rechecks the binding, active account and expiry in the same statement as password replacement and session revocation. Old grants are ineligible. Reset rate budget is separate from login. Admin cookies confer no reset authority.
Local Node 24 targeted suite 49 passed including SQLite account update failure, binding drift, replay, expiry, signed synthetic JWT and CSRF. Local workerd 1.20260730.1 with nodejs_compat, synthetic Google JWKS/Turso and a service adapter forwarding prepared SQL to existing remote mujaprime-reset-test via Cloudflare D1 API: checkout 503, challenge 200, reset 200, previous session rejected, replay 401, new password login 200, logout 200, second logout 401. This did not measure hosted Free CPU or use a native remote Worker binding. No production schema, secret, data, flags, billing or pilot changes. No real Google reset or production reset E2E. Do not enable reset or release hold.
Production browser GET catalog returned 52 products and checkoutEnabled false. Admin schema requires authenticated access. Firestore historical checks, Firebase client, Vercel projects and Neon package still exist. No resource removal. CI and canonical verification follow separately.

### 26 Desember 2026 — verification and read-only recovery
6647385 CI #407 (51861439709) passed 118/118, zero skipped. Cloudflare canonical b9e09542-1910-41fd-b7f1-e80602a702f1 matched. Browser GET /api/recovery-reset enabled false, checkoutEnabled false. Remote D1 changed-subject attempt rejected (400), v2 grant unspent, pending hash null. Removed only this run's synthetic identity, binding, grants and rate keys. Original test counts unchanged (1 auth, 1 nonce, 3 v1 grants). No additional database.
Follow-up: suppress stale dashboard after logout/navigation, remove redundant D1 session read on success and withhold history on mismatched order owner. Fix authenticated private product images on canonical www. Add opt-in aggregate Turso consistency checks via existing admin schema control, no row values. Remove unused home snapshot and group variants in one pass. Node 24 targeted 51/51 passed before commit including admin isolation and hold. Pending CI and live checks.
Still pending authenticated admin aggregate counts, authoritative redemption history schema, unbound recovery and enrollment verification, real Google browser flow, native hosted reset runtime and Free CPU. Preserve pilot restriction and all transaction gates. No activation or production migration authorized.

### 26 Desember 2026 — storefront checkpoint
46f4e8b CI #408 (51861781027) 120/120 passed, no skips. Canonical 11dea005-3b9a-4c21-ad58-846ff6874c92 success. Browser checked home catalog, async images, product detail, disabled purchase, empty cart and disabled D1 reset. Found registration form soliciting details while signup POST held, and disabled local save.
Follow-up defaults to login, states registration hold, and restores local saves only for validated IDs on detail pages. Shared cart rendering and removal, no checkout or order API. Targeted Node 24 tests 53 passed. Recheck publication, admin diagnostics and local save/remove in browser.

### 26 Desember 2026 — account entry and verification
29bb505 CI #409 (51862143104) 122/122 passed, zero skipped. Canonical d6127b54-2b13-4479-bc6c-c0a3a1a9a8eb success. Browser verified login tab first, signup disabled, product save 0 to 1 and removal 1 to 0 on detail page, purchase disabled throughout. No order submitted.
Browser found obsolete member:session POST causing a hold warning on every account visit. Removed that load-time call and stale identity prefill. Pilot dashboard remains exclusively session-verified. Added registration schema rollback and duplicate identity regression, no enrollment migration. Local Node 24 targeted 61/61 passed. Check this commit's CI and Pages by SHA. Authenticated Turso diagnostics require owner sign-in under admin > Pelanggan Turso > Periksa skema dan konsistensi Turso. Check validated redemption linkage before adding any history. Never export secrets or customer rows. Keep new registration, reviewer enrollment, reset, product writes and checkout disabled. No payment actions, unbound account access or expanded pilot.

### 26 Desember 2026 — admin boundary
5c6eb17 CI #410 (51862388356) 124/124 passed, no skips. Cloudflare 1ea590ce-a9d5-487c-81b4-a9a3ad113a4f success. Google pilot, recovery and rebind remain true. Reset, reviewer enrollment and all three product write flags remain off.
Admin page still described Vercel despite the same-origin Pages handler. Corrected copy, cleared password input upon submission and added Origin checks to both session changes. Targeted 62 tests locally. Admin sign-in is needed for live aggregate counts. No credential values recorded. Verify this revision by matching the branch head to Pages and checking the push workflow.

### 26 Desember 2026 — authenticated production audit
1e82762 CI #411 (51862529813) 125/125 passed. Canonical 4fde7ea2-3355-4899-88a5-751139fc4449 success. Verified admin login on www, account entry without obsolete warning, GET reset and checkout both disabled. Admin diagnostic: active pilot, unlocked, Google binding present, valid session version, Turso OK. Summary 685 mapped customers. Aggregate SQL: 1 incomplete identity, 1 duplicate normalized email group, 0 orphan identities, 0 flagged balances, 0 flagged points, 0 orphan orders, 0 flagged order details. These are structural checks, not a financial reconciliation. Do not auto-merge, grant access or change data. users and orders schemas confirmed, order_items returned no columns. Admin list 67 products vs public catalog 52. Do not remove test products or inferred duplicates.
Admin UI follow-up reflects read-only flags in add/edit buttons, adds restricted schema discovery for reward tables without selecting customer data. Local targeted 63/63 passed. Keep all restrictions.

### 26 Desember 2026 — catalog and history audit
d86b21e CI #412 (51863164654) 126/126 passed. Canonical 3ac17fb6-36cb-4843-8ee3-b4e55869b635 success. Admin browser confirmed 52 active, 15 inactive, creation disabled and detail submit disabled. Private image container was under a hidden parent. Fixed preview visibility, read-only image controls and missing-image state. Expanded authenticated read-only diagnostics to inspect legacy_point_history and point_products, inventory and image counts. The earlier backup described provisional matches only. Do not infer ownership from provisional history. Local tests 63/63. No writes to business databases.

### 26 Desember 2026 — verified inventory and historical point safety
c8f736f CI #413 (51863458097) 126/126 passed. Canonical 201c543b-3525-4465-8108-37cc9f90fac8 success. Authenticated www browser showed decoded private images for one active and one inactive item, 80 px preview, save disabled. Orders panel read only. Turso totals: 685 users, 64,902 points, zero nonzero balances (historical zero placeholders may be incomplete), 846 orders, 936 legacy point entries, 4 point products, 55 embedded images, 1 other and 11 empty primary image fields before fallback. D1 read-only aggregate: 60 active auth rows, zero invalid versions and zero orphan rebinds. This does not authorize all 60. Only the existing pilot is permitted.
legacy_point_history contains points_added, match_status, user_id and original_order_id. No verified redemption ledger found. Replaced misleading zero redemption stats with read-only aggregate checks and explicitly mark unavailable redemption history and unverified balance. Do not show provisional per-person records. Local targeted 63 tests passed. Keep hold. Pending owner evidence for missing identity, duplicate email, original balance and redemption records. Live hosted reset CPU and real Google end-to-end remain unverified. Never use production accounts to test reset.

Review caught a residual Firebase reset sender in the pre-existing manual login form. Removed its client handler, SDK assignment and button on the account page, and added a regression. No provider settings or data changed. D1 UI remains gated by server opt-in and reset stays OFF. Final local targeted run 64/64. Vercel legacy projects both reported READY, no configuration or billing changes.

### 26 Desember 2026 — final implementation checkpoint
d39e27d645d84e1711ca6d15a5647856e19ca384 CI #414 (51863798213) 127/127 passed, zero skipped. Cloudflare canonical b036f192-a81a-4aa8-96d8-c79532d51270 success, same SHA. Browser confirmed no reset control on manual login, Google button present, enabled=false and checkoutEnabled=false. Authenticated admin point audit verified 936 entries: matched 871 (871 users linked at row level, only 31 direct original_order_id matches with same owner), conflict 40, unmatched 25. No negative point changes. Do not classify 840 missing direct order links as fraud or redemptions. No row-level details released. Admin logout verified by reopening /admin and seeing the sign-in screen.
Remaining evidence needed: authoritative historical order ID mapping, verified redemption ledger, opening balances and resolution of ambiguous identities. Do not merge or grant access automatically. Hosted native Workers + D1 Free CPU, real Google end-to-end, unbound recovery, low-end mobile and slow network testing remain open. Preserve pilot scope and hold. No payments, test purchases or production migrations. This documentation-only commit follows the verified implementation. Check latest main SHA against the Pages canonical deployment and push CI before continuing.

### 26 Desember 2026 — simulated mobile and slow catalog
b083702 CI #415 (51863991805) 127/127 passed. Canonical 6864ba73-a0b1-4af1-8fb6-97dc4fe068cd success. Local Chromium tested actual HTML, CSS and first-party UI scripts with synthetic 52-product catalog and intercepted network, 360 and 1366 px, mobile 4x CPU throttling and 1.4 s catalog delay. Home, detail and account had zero horizontal overflow. An unavailable legacy email SDK overwrote the pilot notice. Deferred that adapter until the existing legacy email fallback condition, no provider or flag changes. Recheck passed: 52 cards, detail save control, account login control and hold notices present at both widths. Targeted Node 24 tests 65/65. This is a simulation, not a physical-device benchmark or customer login. All prior hold and identity restrictions remain.

### 26 Desember 2026 — read-only source comparison
7450544 canonical 3d5ae63f-993d-46f2-8839-f4c7e3151567 matched CI #416 (128/128). Search of connected Drive and Library including .mpb did not locate the encrypted Colab snapshot. Historical backup code 7abe2687 names files MUJAPRIME-<UTC>-<suffix>.mpb. Added canonical same-origin admin diagnostic comparing live masked Firestore reads (pinned readTime per collection), read-only Turso and D1, with opaque case references. Exact document IDs and business references counted separately. No auto-link by contact, no corrections. Local 69 tests passed. Results pending authenticated check. Private scheduled native check has only the existing reset-test D1 binding, no public route.

### Reconciliation follow-up — 26 Desember 2026
4d96a1e CI #417 (132/132) deployment d8a242e4-4d5f-4ac8-89c8-3cd5f4f1e5fa confirmed. Live admin comparison showed 685 Turso customers, 60 active D1 exact registration IDs with no normalized email/WA mismatches, 1 incomplete identity, 1 duplicate email group (2 rows), 2 shared WA groups, 64,902 stored points and 0 nonzero archive balances. 846 orders total Rp6,687,000, no orphan owner/product IDs, none dated after snapshot cutoff under seconds-based timestamps. 52 active and 15 inactive products. 936 point rows, 871 matched, 40 conflicts, 25 unmatched, 31 matching owner/order IDs. Firestore initially AUDIT_UNAVAILABLE. Changed OAuth and read redirect mode to manual and added stage errors, tests for field masks and pinned pagination. Pilot dashboard displays D1 status, distinguishes missing from unverified zero, resolves product label by ID with owner recheck. 70 local tests passed.
