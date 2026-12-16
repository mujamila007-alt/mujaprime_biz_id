# Cloudflare support recovery (staging only)

This branch deliberately does not switch the Firebase owner or replace Neon member authentication. Public catalog reads in explicit primary/temporary mode do not validate an unrelated member cookie; missing Neon image reads are reported to the client while Firestore data remains available. An explicitly requested admin dashboard snapshot skips image hydration and reports unverified temporary data as read-only.

## Preview bridge

Worker: `cloudflare/mujaprime-support-worker.mjs`. Bind `SUPPORT_DB` to the existing D1 database, `MEDIA_STAGING` to isolated KV, and `SUPPORT_TOKEN` to a strong secret. Do not add SQL passthrough or member details to the Worker. Vercel Preview only: set `MUJA_CLOUDFLARE_PREVIEW=1`, `MUJA_CLOUDFLARE_SUPPORT_URL` to the HTTPS worker /v1/status endpoint, and `MUJA_CLOUDFLARE_SUPPORT_TOKEN` to the matching secret. GET /api/db?action=cloudflare-health reports connectivity and sanitized migration states. This route is disabled in Production. No worker credentials should be committed.

## Activation gates

1. Restore read access to the original Neon database (or locate a current verified export). Preserve existing data and hashes, never copy passwords in plaintext.
2. Inventory source collections, member rows, images and bytes; compare Firestore IDs, contents, and timestamps without overwriting any newer temporary documents. Confirm correct authoritative backend before any write.
3. Implement and test a migration in staging: preserve password hashes, locks and session versions; copy media to versioned private keys; verify counts, content hashes, and duplicate/conflicting values. KV quotas and eventual consistency must be accounted for; it is not appropriate for locking or authorization state. Avoid switching live traffic before write coordination and repair are fully tested.
4. Test account login, registration, reset, order/poin consistency, images and failure handling using synthetic fixture data. Only then plan a production cutover that includes rollback of routing and preserves data.

The worker and preview status do not provide production auth, storage, or automatic failover. The migration readiness table starts pending; no automatic promotion occurs, even if the Worker is reachable.
