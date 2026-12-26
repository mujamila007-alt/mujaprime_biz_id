# Catalog workflow verification

Reference: user-provided screen recording (26 December 2026).
- Direct → detail page; Collection → item list; Collection 2 → item list with guide.
- Admin item management and storefront use the same Turso catalog relationships.
- New products/items are drafts; publish requires an explicit status change. Historical products and orders are not deleted.
- Admin mutations retain the existing permission gates; sold count is read-only. Uploaded images are limited to 1.1 MiB.
- After confirmed admin writes, same-origin tabs refresh their catalog. Other clients refresh when reopened.
- 22 targeted local Node tests passed using synthetic SQLite and mocked DOM/HTTP. Full CI, real browser and hosted runtime verification remain pending; local Chromium binary unavailable. No production flags, data or configuration changed.
- Do not merge to the production branch until full verification passes.
