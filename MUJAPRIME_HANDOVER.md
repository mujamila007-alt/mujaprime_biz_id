# MUJAPRIME | Backend baru, 26 Desember 2026

Cloudflare Worker mujaprime-clean-api memakai CLEAN_DB pada D1 mujaprime-clean-20261226. Migrasi 0001 sudah diterapkan sekali. Jangan jalankan ulang. Tidak ada impor data. Node 24, jalankan node --test. Pengujian memakai SQLite dalam memori.

GET /api/catalog menampilkan hingga 500 produk utama aktif. Parameter parent memilih isi koleksi. POST /api/admin-products membutuhkan Bearer CLEAN_ADMIN_KEY khusus server. Tanpa secret baru, penulisan ditutup. Jangan masukkan kunci di browser. Belum ada login admin, checkout atau pembayaran. Domain utama belum dialihkan. Jangan menghubungkan aplikasi lama ke database ini.
