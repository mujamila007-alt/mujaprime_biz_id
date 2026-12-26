# MUJAPRIME V3 — kandidat belum dirilis

Gunakan Node 24 dan jalankan `node --test tests/v3.test.mjs` untuk menguji alur menggunakan SQLite sementara dan simulasi transport libSQL. Delapan tes lokal lulus. Identitas Google sintetis dan pembuatan markup QR belum membuktikan login Google nyata atau penerimaan pembayaran. Tes browser tersedia di scripts/v3/browser.py. Hasil CI belum terkonfirmasi.

Uji migrations/v3.sql terlebih dahulu pada salinan skema katalog terisolasi. Akun, sesi, pesanan satu varian, bukti privat, pengaturan, poin dan audit memakai tabel baru. Metode pembayaran mulai nonaktif. Poin hanya diberikan pada keputusan lunas. Jangan kurangi persediaan dua kali. Periksa penerima, batas CPU fungsi, kapasitas penyimpanan, pengelolaan hadiah, kesesuaian admin dan rute pendukung sebelum rilis.

Simpan cadangan data terpisah dan rekam versi aktif beserta konfigurasi sebelum mengganti situs. Antarmuka baru harus dirilis bersama API baru. Jika perlu membatalkan rilis, hentikan penulisan terlebih dahulu, catat pesanan tertunda, pulihkan versi situs dan konfigurasi yang sesuai, lalu cek kembali domain dan akses. Pertahankan tabel baru untuk rekonsiliasi. Rollback situs tidak memulihkan data.
