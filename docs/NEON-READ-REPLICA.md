# Firestore to Neon read replica (staged rollout)

This branch adds an **opt-in** Neon read replica. Firestore remains the write authority. Production stays on Firestore unless `DATA_READ_PROVIDER=neon` is explicitly configured, and Neon reads are used only after the replica metadata reaches `ready`.

## What changed

- `api/_replica.js`: replica schema, guarded reads, Firestore-write mirroring, timestamp / increment / arrayUnion handling.
- `api/replica-sync.js`: admin-session-only bootstrap endpoint with paginated Firestore reads (200 docs per request), collection completion tracking, and explicit finalization.
- `api/db.js`: query and getDoc use Neon only when the replica is verified ready; errors mark it stale and fall back to Firestore.
- Existing `muja_images` remains the image store. Existing `muja_documents` is not modified.

## Environment

Keep `DATABASE_URL` (or the Neon integration variable supported by `api/_replica.js`) available in the target environment. Do not add credentials to source control.

Set `DATA_READ_PROVIDER=firestore` initially. To test the read replica in a dedicated Preview environment, set `DATA_READ_PROVIDER=neon` for that Preview environment only. Never set it for Production until the replica has been fully bootstrapped and verified.

## Bootstrap procedure

Log in to the admin UI so the `muja_admin_session` cookie is present. Send POST requests to `/api/replica-sync` with the same-origin session cookie:

1. `{"action":"start"}` creates a fresh generation and puts the replica in `syncing`. Existing replica rows are cleared only while reads are disabled.
2. For each of the 19 returned collections, call `{"action":"syncCollection","collection":"products"}`. If `done=false`, call again with the returned `cursor` until `done=true`. Process collections sequentially; each request reads at most 200 Firestore documents.
3. Call `{"action":"status"}` to inspect counts and completed collections.
4. Call `{"action":"finalize"}` only after every collection reports complete. It refuses to mark the replica ready if any collection is incomplete.
5. Only then set `DATA_READ_PROVIDER=neon` in the dedicated Preview environment and redeploy Preview.

All Firestore writes continue to be authoritative and are mirrored to the active generation. A replica read failure marks the replica stale and falls back to Firestore. If the replica becomes stale, investigate and run a fresh bootstrap before enabling it again.

## Important limitations / rollout checks

- This is a first staged replica implementation. Validate filters, ordering, nested fields, timestamps, increment, arrayUnion, batch writes, deletes, and image hydration against Preview before any production cutover.
- Firestore query semantics for complex values and ordering may differ from PostgreSQL JSONB semantics. Review application queries before relying on replica results.
- The replica is not a point-in-time backup. Keep a separate managed Firestore backup policy.
- Do not switch Production until data parity, application flows (orders, payments, stock, points, admin), and runtime error rates have been checked.
