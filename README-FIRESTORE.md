# Muja Prime — Firestore + Neon Images

Data utama aplikasi sekarang memakai **Cloud Firestore**. Neon hanya dipakai untuk nilai gambar (`imageUrl`, `paymentProof`, foto profil, banner, dan field gambar lain). Firebase Storage tidak digunakan.

## Environment Variables di Vercel

Pertahankan variabel admin yang sudah ada, lalu tambahkan:

```text
FIREBASE_PROJECT_ID=id-project-firebase
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-...@....iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n
DATABASE_URL=postgresql://...neon...
```

Alternatifnya, kredensial Firebase dapat diisi sebagai satu variabel:

```text
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
```

Jangan menaruh service account di file publik atau HTML.

## Memindahkan data lama dari Neon

Jalankan satu kali sebelum deployment final:

```bash
npm install
npm run migrate:to-firestore
```

Skrip membaca tabel lama `muja_documents`, mengirim data non-gambar ke Firestore, dan memindahkan field gambar ke tabel `muja_images` di Neon. Tabel lama tidak dihapus sehingga masih ada cadangan.

## Deployment

1. Masukkan environment variables ke Vercel untuk Production, Preview, dan Development sesuai kebutuhan.
2. Jalankan migrasi satu kali.
3. Deploy proyek.
4. Buka `/api/health`; hasil benar menampilkan `"database":"firestore"` dan `"imageStorage":"neon"`.

## Perbaikan link status pesanan

- Link pesanan baru berlaku selama tujuh hari.
- Refresh, kembali dari WhatsApp/Canva, pemulihan tab Chrome, atau membuka ulang link tidak lagi menampilkan pesan “Link Sudah Digunakan”.
- Token yang sudah diproses tetap dapat menampilkan status berhasil, tetapi aktivasi dan poin tidak dijalankan dua kali.
- Penguncian token memakai versi dokumen Firestore untuk mencegah dua tab memproses token yang sama secara bersamaan.

## Manual Firestore switch — staged rollout

The intended single selector is `FIREBASE_BACKEND`:

- `primary` selects `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_JSON` (or the existing split credential variables).
- `temporary` selects `FIREBASE_TEMP_PROJECT_ID` + `FIREBASE_TEMP_SERVICE_ACCOUNT_JSON`.
- Neon remains the image-field store through `DATABASE_URL`; it is not a Firestore backend.

Changing this selector does not copy or synchronize data. Both Firestore projects must already contain the required documents before switching. Never run a migration as part of a backend toggle.

### Read-only preflight

`GET /api/firestore-audit` compares:

- Document counts for the known application collections in Primary and Temporary.
- The Neon `muja_documents` snapshot counts.
- Document-ID parity for `products` and `collection_items`.
- Orphaned collection items and the presence/counts of the Neon image table.

The endpoint is read-only and requires an admin session or the server-side `FIRESTORE_AUDIT_TOKEN` header. It does not return member, order, email, or payment-proof contents. It checks counts and catalog IDs, not full field-by-field equality.

### Important rollout note

The current production code still has the legacy `CATALOG_SOURCE=neon` read-only catalog path. This preflight stage deliberately does not remove that path or change Production routing. Do not change `CATALOG_SOURCE` or switch Production until the audit confirms the selected Firestore contains the expected catalog and application data. The follow-up routing stage will make `FIREBASE_BACKEND` the only Firestore selector and remove the legacy catalog selector.

For a manual switch after that follow-up stage:
1. Set Production `FIREBASE_BACKEND` to `primary` or `temporary`.
2. Redeploy Production so the new environment value is applied.
3. Check `/api/health` and run the read-only preflight again.
4. Keep the previous database and Neon snapshot unchanged until the new backend has been verified.


## Automatic Firebase failover

Set Production FIREBASE_BACKEND=auto once after deploying this change. Active backend state is stored in Neon table muja_firebase_failover_state.

Before failover can occur, call POST /api/firebase-replica with {"action":"bootstrap"} while authenticated as admin. This copies supported collections from Primary to an empty Temporary project and verifies document IDs and contents. It refuses to bootstrap over a non-empty temporary project. If a mirror write fails, Temporary is marked not-ready until an explicit repair action {"action":"repair","confirmReplace":true} rebuilds it from Primary.

When Primary returns Firestore RESOURCE_EXHAUSTED, the API switches to Temporary only if the replica is ready, then retries the failed operation. Other errors do not trigger failover. While Primary is active, successful writes are mirrored to Temporary. While Temporary is active, a health request probes Primary every 15 minutes; if healthy, writes are locked, all supported collections are synchronized from Temporary to Primary, and document counts and contents are verified before traffic returns to Primary.

Neon is required for persistent active-backend state and remains the image-field store. Automatic synchronization is capped at 10,000 documents per run. Keep the existing Firebase service-account credentials for both projects. One initial Vercel redeploy is needed after setting FIREBASE_BACKEND=auto; failover and failback then require no environment-variable changes or redeploys.
