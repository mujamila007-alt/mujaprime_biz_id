# MUJAPRIME | Backend baru, 26 Desember 2026

Cloudflare Worker mujaprime-clean-api memakai CLEAN_DB pada D1 mujaprime-clean-20261226. Migrasi 0001 sudah diterapkan sekali. Jangan jalankan ulang. Tidak ada impor data. Node 24, jalankan node --test. Pengujian memakai SQLite dalam memori.

GET /api/catalog menampilkan hingga 500 produk utama aktif. Parameter parent memilih isi koleksi. POST /api/admin-products membutuhkan Bearer CLEAN_ADMIN_KEY khusus server. Tanpa secret baru, penulisan ditutup. Jangan masukkan kunci di browser. Belum ada login admin, checkout atau pembayaran. Domain utama belum dialihkan. Jangan menghubungkan aplikasi lama ke database ini.

## Akun dan katalog
Migrasi 0002 diterapkan. Jalankan node build.mjs lalu node --test untuk menguji Worker yang berisi antarmuka dan API. Pendaftaran, login, sesi 24 jam, logout, saldo, poin dan riwayat menggunakan D1 baru. Tidak ada verifikasi email atau WhatsApp. Jangan menerima pembayaran sebelum kepemilikan akun dan pembayaran diverifikasi. Produk kosong. Kedua jenis daftar berbagi tampilan awal. Admin belum diaktifkan. Empat database Turso sudah dihapus dari daftar aktif. Tidak ada impor.

## Produksi Worker
www.mujaprime.biz.id/* diarahkan ke mujaprime-clean-api, tanpa bergantung pada Pages. Migrasi 0003 diterapkan. Akses Worker /admin/ hanya melalui sesi yang customer_id-nya ditetapkan di catalog_admins setelah pemilik terverifikasi. Belum ada admin. Worker tidak memakai CLEAN_ADMIN_KEY. Endpoint lama di functions/api/admin-products.js hanya dipakai tes awal, jangan deploy folder functions sebagai Pages. List Produk memakai grid dan List Produk 2 satu kolom. Gambar via URL HTTPS. Belum ada unggah, checkout, pembayaran atau bantuan chat. Penghapusan Firebase belum dikonfirmasi selesai.

## Beranda pada 26 Desember 2026
Migrasi 0004 sudah diterapkan di D1. Grup produk ditetapkan admin, kategori dan kartu hanya muncul jika ada produk aktif. Tampilan memakai logo asli, header pencarian, navigasi, dua banner dan tema sesuai rekaman. Instalasi memakai browser tanpa EXE. Keranjang dan penukaran poin belum memproses transaksi. Tidak ada impor atau produk contoh di produksi. Uji lokal menggunakan SQLite sementara. Jalankan node build.mjs sebelum node --test dan deploy worker.js.

## Admin · 26 Desember 2026

Migrasi 0005 diterapkan. /admin/ memakai sesi pelanggan dengan otorisasi catalog_admins di server. Tidak ada admin otomatis atau hak khusus bagi pendaftar pertama. Verifikasi akun pemilik melalui ID akun yang diberikan sendiri oleh pemilik. Jangan meminta sandi. /admin/?tab=products&layout=1 dan /admin/?tab=items&layout=1 menampilkan tata letak kosong tanpa data dan tanpa simpan.
Produk, item, header, member manual, pembeli VIP dan hadiah poin memakai D1. Gambar hingga 1,5 MB dikonversi ke WebP di browser. Laporan pesanan, penukaran, log poin, instalasi dan percakapan membaca data yang tersedia. Belum ada integrasi penghasil data untuk checkout, pengiriman hadiah, telemetri APK atau AI. Tidak ada produk produksi yang ditambahkan. Uji simpan lokal di SQLite dalam memori. Uji browser produksi hanya halaman masuk dan pratinjau, belum menggunakan akun admin.

## Verifikasi akses admin tanpa isi katalog
Semua 14 menu produksi menampilkan Masuk Admin untuk sesi tanpa login. Halaman pendaftaran dapat dibuka. Uji tambahan melalui node --test tests/admin-empty.test.js menggunakan SQLite dalam memori. Lima pengujian lulus, mencakup peran admin, sesi, pencabutan izin, laporan kosong, validasi dan operasi header serta member. Belum ada bukti penggunaan menu dengan sesi admin produksi. Jangan menetapkan admin berdasarkan urutan pendaftaran atau placeholder.
