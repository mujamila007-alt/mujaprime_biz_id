CREATE TABLE IF NOT EXISTS muja_legacy_google_binding (
 registration_id TEXT PRIMARY KEY NOT NULL,
 binding TEXT NOT NULL CHECK(length(binding)=64 AND binding NOT GLOB '*[^0-9a-f]*'),
 imported_at INTEGER NOT NULL CHECK(imported_at>0)
);
