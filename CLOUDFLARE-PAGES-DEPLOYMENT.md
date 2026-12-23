# MUJAPRIME: Cloudflare Pages compatibility deployment

## Scope

This is a safe first deployment step, not a completed database/backend migration.

- Cloudflare Pages serves the existing static website from the repository root.
- `functions/api/[[path]].js` forwards same-origin `/api/*` requests to the existing Vercel API.
- Firebase/Firestore, Neon, and the existing D1/R2 helper services remain where the current API expects them.
- Do not disable or delete the Vercel project while this compatibility layer is in use.

The current API imports Node-oriented packages including `firebase-admin`, `@neondatabase/serverless`, and `web-push`. Those handlers are not directly executable as Cloudflare Pages Functions without a deliberate runtime and data-layer migration. The proxy avoids pretending otherwise.

## Cloudflare Pages settings

For the existing Pages project:

- Production branch: `main`
- Root directory: `/` (repository root)
- Build command: leave empty (static HTML/CSS/JS site)
- Build output directory: `/` or `.` according to the Pages dashboard's accepted root-output setting
- Environment variable `VERCEL_ORIGIN`: `https://mujaprime-biz-id-2.vercel.app` (or the verified canonical Vercel deployment origin)

Do not add service-account JSON or other Firebase secrets to this variable. Existing API secrets stay in Vercel until the API itself is migrated.

## Cutover checklist

1. Connect this repository to the existing Cloudflare Pages project.
2. Confirm the production branch is `main` and the build output is the repository root.
3. Add `VERCEL_ORIGIN` as a Pages production environment variable.
4. Deploy and test the Pages preview URL before attaching the customer domain.
5. Verify: homepage, product listing/detail, admin login/session/logout, member login, catalog reads, checkout validation, order submission, payment proof, points, and R2 image reads.
6. Check `/api/health` on the Pages URL. It must report the same healthy dependencies as the current Vercel API.
7. Only after all checks pass, move the custom domain to Pages. Keep the Vercel deployment available for immediate rollback.

## Security and operational notes

- The API proxy rejects cross-origin browser mutations and disables API caching.
- The proxy rewrites Origin to the upstream origin because the legacy Vercel API checks Origin against its request Host. This is only done after validating the browser's incoming Origin against the Pages request origin.
- Do not expose `VERCEL_ORIGIN` as a client-side variable.
- A Pages deployment does not migrate Firestore documents, member-auth records, payment proofs, secrets, or R2 objects.
- Full Vercel retirement requires porting the API handlers to the Workers runtime and replacing unsupported Node/Firebase Admin dependencies with Cloudflare-compatible service integrations. This is a separate migration and must include regression tests and data-parity checks.
