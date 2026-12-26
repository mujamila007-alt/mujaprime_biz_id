# MUJAPRIME V3 — kandidat belum dirilis

Gunakan Node 24 dan jalankan `node --test tests/v3.test.mjs` untuk menguji alur menggunakan SQLite sementara dan simulasi transport libSQL. Hasil awal delapan tes lokal lulus. Identitas Google sintetis dan pembuatan markup QR belum membuktikan login Google nyata atau penerimaan pembayaran. Tes browser tersedia di scripts/v3/browser.py. Hasil CI belum terkonfirmasi.

Uji migrations/v3.sql terlebih dahulu pada salinan skema katalog terisolasi. Akun, sesi, pesanan satu varian, bukti privat, pengaturan, poin dan audit memakai tabel baru. Metode pembayaran mulai nonaktif. Poin hanya diberikan pada keputusan lunas. Jangan kurangi persediaan dua kali. Periksa penerima, batas CPU fungsi, kapasitas penyimpanan, pengelolaan hadiah, kesesuaian admin dan rute pendukung sebelum rilis.

Simpan cadangan data terpisah dan rekam versi aktif beserta konfigurasi sebelum mengganti situs. Antarmuka baru harus dirilis bersama API baru. Jika perlu membatalkan rilis, hentikan penulisan terlebih dahulu, catat pesanan tertunda, pulihkan versi situs dan konfigurasi yang sesuai, lalu cek kembali domain dan akses. Pertahankan tabel baru untuk rekonsiliasi. Rollback situs tidak memulihkan data.

## Verifikasi lanjutan 26 Desember 2026

- Node 24 lulus 11 tes lokal termasuk perubahan kata sandi, reservasi unit terakhir, perubahan nominal, katalog, keputusan ganda, dan identitas Google sintetis.
- Turso terisolasi menjalankan 12 tabel V3, 4 trigger dan 2 tabel katalog uji. Empat baris bukti sintetis menghasilkan 3 keputusan lunas dan 1 penolakan. Pengulangan keputusan tidak menambah poin. Saldo akhir 50 setelah penukaran 100 dari 150. Sesi akun uji dicabut. Tidak ada pelanggaran foreign key. Tidak ada pembayaran atau unggahan pelanggan.
- Worker menolak PBKDF2 600000 di server. V3 kini menghitung PBKDF2-SHA256 pada perangkat pengguna dengan salt terikat email kanonis. Server memerlukan AUTH_SECRET acak stabil minimal 32 karakter untuk HMAC dengan salt terpisah. Jangan catat keluaran KDF, kirim hanya lewat HTTPS. Perubahan secret memerlukan rencana rotasi dan pemulihan. Jangan gunakan verifier kandidat sebelumnya. Kebijakan panjang kata sandi diperiksa di klien. Audit autentikasi sebelum rilis.
- Cloudflare menerima modul dan uji inisialisasi verifier pada Worker tanpa binding. Worker uji sudah dihapus. Uji ini belum membuktikan permintaan HTTP lengkap. Pengujian OAuth pelanggan, integrasi API dengan database terisolasi dan Chromium masih diperlukan. Jangan menjalankan skenario sintetis pada produksi.
