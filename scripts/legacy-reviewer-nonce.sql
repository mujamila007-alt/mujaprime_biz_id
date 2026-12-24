CREATE TABLE IF NOT EXISTS muja_reviewer_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS muja_reviewer_nonce_expiry ON muja_reviewer_nonce(expires_at);
