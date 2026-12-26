# MUJAPRIME V5.7 — Pembayaran langsung dan verifikasi manual

26 Desember 2026 WIB · lanjutan MUJAPRIME_HANDOVER_V5.6.md

Pemilik mengizinkan transaksi nyata khusus pembelian langsung dari detail produk, tujuan transfer dan QRIS dari payment.zip, timer 15 menit dan unggah bukti dengan konfirmasi manual. Izin ini menggantikan hold V5.5 untuk lingkup itu. Keranjang, penukaran, saldo, poin, pemenuhan dan refund tidak dibuka otomatis.

1. Pelanggan masuk, pilih Beli Sekarang, jumlah, metode dan Bayar Sekarang. Server memeriksa harga, akun, sesi dan ketersediaan sebelum membuat pesanan. Pesanan dapat dibuka lagi dari Akun Saya. Hanya satu pesanan menunggu transfer per akun. Pembayaran yang belum disertai bukti kedaluwarsa setelah 15 menit. Bukti harus masuk sebelum batas waktu. Jika sudah transfer namun terlambat, hubungi admin dan jangan transfer ulang.
2. GoPay, DANA dan BSI menggunakan subtotal. QRIS mengikuti sepuluh nominal tetap di ZIP dan kode tanpa nominal untuk harga lainnya. Harga Rp12.000 menghasilkan tagihan QRIS Rp12.420. Jangan menaruh konfigurasi tujuan transfer atau foto bukti dalam repositori.
3. Admin membuka Pesanan, cari Menunggu verifikasi pada Semua status, buka detail dan Lihat bukti privat. Periksa dana di rekening tujuan secara independen. Masukkan referensi mutasi unik dan nominal aktual untuk konfirmasi. Jangan meluluskan berdasarkan foto saja. Konfirmasi memperbarui status, stok dan jumlah terjual. Penolakan membatalkan pesanan. Tidak ada pencairan atau pengembalian dana otomatis.

Rilis aplikasi 19bc4c77c649e2ea689526447dbafa7470517eb0. Perubahan di .github/clean/clean.mjs, browser.mjs, check.mjs, 007.sql dan workflow admin-product-security. Migrasi tambahan 007 diterapkan. Konfigurasi empat metode di D1 diverifikasi cocok dengan lampiran dan 11 matriks QR dapat dibaca. Tidak ada pesanan uji di produksi.

Actions cabang 51977149153 dan main 51977313669 lulus 141 tes masing-masing. Chrome 360, 390, 452, 1366, 1440, 1816 px. Uji pesanan, QR, unggah dan verifikasi memakai SQLite terisolasi. Uji sebelumnya gagal pada bahasa profil uji dan urutan inisialisasi server pengujian, lalu diperbaiki. Satu kegagalan tes sesi admin lama tidak terulang pada dua run final. Tidak ada transfer nyata dalam pengujian.

Pages produksi 521f62df-f09f-438a-a39e-b4f55ca12b3f. Worker deployment 42997209-cff3-45b4-8415-7faab26206da versi e71f2004-2fcc-480b-9b9c-16b31ea47604 menerima 100% trafik pukul 23.45.41 WIB dan cocok dengan kode aplikasi. Actions 51977498851 memeriksa HTTPS, integritas skrip, katalog dan pembatasan akses anonim.

Jika harus rollback, periksa dan lindungi pesanan aktif dahulu. V5.6 tidak mendukung verifikasi pesanan V5.7. Koordinasikan penanganan pesanan dan bukti sebelum memulihkan Worker dan Pages V5.6. Pertahankan tabel dan data.
