# Backup Firestore Spark untuk toko utama

Perintah ini membaca database (default) di shoppe-muja-prime melalui API dokumen. Tidak ada perintah tulis ke Firestore. Gunakan terminal pribadi dengan Node.js 22.13+ atau 24, gcloud yang sudah masuk ke akun berizin baca dan penyimpanan privat. Hindari terminal bersama dan log debug. Verifikasi kuota saat eksekusi, sisakan ruang untuk pembeli. Grafik 24 jam bukan sisa kuota harian.

## Backup dan uji restore

Di checkout GitHub yang sudah diverifikasi, jalankan `node operations/firestore-snapshot.mjs backup 1500`. Jika hanya tersedia terminal Linux pribadi dengan gcloud dan Node, gunakan versi yang dipatok berikut.

```bash
(
  set -eu
  umask 077
  work=$(mktemp -d)
  cd "$work"
  curl -fsS 'https://raw.githubusercontent.com/mujamila007-alt/mujaprime_biz_id/0b0829683dbc0e8fea1819606c345bd21c5014c2/operations/firestore-snapshot.mjs' -o snapshot.mjs
  echo '1224ff722a3d6ece691ca1963228d71470f645dfb52315784b215207286ef635  snapshot.mjs' | sha256sum --check -
  node snapshot.mjs backup 1500
)
```

`backup` membuat kunci lokal jika belum ada, mengambil inventaris koleksi dan halaman dokumen rekursif pada satu readTime, mengenkripsi arsip AES-256-GCM, membuka ulang file sementara, memulihkan ke SQLite dalam memori, memeriksa integritas dan membandingkan SHA-256 seluruh isi. Hanya sesudah itu file final dibuat tanpa menimpa file lama. Tidak ada kredensial, isi dokumen, atau kunci dalam keluaran. Laporan PASS berisi nama arsip, waktu, hitungan dan checksum. Kode keluar bukan nol atau tulisan FAILED berarti tidak boleh lanjut rilis. Kegagalan tetap dapat memakai kuota. Batas 1500 dokumen bukan jaminan jumlah unit tagihan. Jangan mengulang otomatis jika mencapai batas. Batas ukuran arsip sebelum kompresi 128 MiB.

Simpan salinan aman dari ~/.mujaprime-backups/fs-*.mpb dan ~/.mujaprime-keys/firestore-v1.key secara terpisah di penyimpanan privat pemilik. Lokasi awal berada di mesin yang sama. Jangan unggah keduanya ke GitHub, chat, direktori situs atau bucket publik. Jalankan kembali `node operations/firestore-snapshot.mjs verify NAMA_FILE.mpb` setelah menempatkan salinan dan kunci di lokasi yang sama pada mesin pemulihan tepercaya. Cocokkan checksum dengan keluaran awal.

## Batas bukti

Restore memverifikasi dokumen mentah Firestore termasuk tipe nilai, jalur, subkoleksi dan waktu dokumen sebagai salinan offline. Belum melakukan penulisan ulang ke emulator atau Firestore live. Rules, indeks Firestore, Firebase Authentication, Neon, R2 dan D1 berada di luar arsip. Untuk migrasi bisnis, verifikasi cakupan identitas, otorisasi, gambar serta pembayaran secara terpisah. Jangan menggabungkan data dari dua backend. Uji pembacaan hasil restore dan rekonsiliasi per ID sebelum migrasi.

Referensi resmi [kuota](https://firebase.google.com/docs/firestore/quotas), [daftar koleksi](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/listCollectionIds), [dokumen rekursif](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/list).
