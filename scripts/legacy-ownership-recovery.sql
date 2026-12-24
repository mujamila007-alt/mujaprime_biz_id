CREATE TABLE IF NOT EXISTS muja_ownership_requests (
 id TEXT PRIMARY KEY, registration_id TEXT NOT NULL, identity_hash TEXT NOT NULL, browser_hash TEXT NOT NULL,
 evidence_ref TEXT NOT NULL, contact_ref TEXT NOT NULL, consent_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 reviewer_one TEXT, reviewer_two TEXT, grant_hash TEXT UNIQUE, grant_expires INTEGER, consumed_at INTEGER,
 CHECK(reviewer_two IS NULL OR (reviewer_one IS NOT NULL AND reviewer_one<>reviewer_two))
);
CREATE UNIQUE INDEX IF NOT EXISTS muja_ownership_pending ON muja_ownership_requests(registration_id) WHERE consumed_at IS NULL;
CREATE INDEX IF NOT EXISTS muja_ownership_expiry ON muja_ownership_requests(expires_at);
