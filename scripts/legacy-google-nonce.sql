CREATE TABLE IF NOT EXISTS muja_google_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS muja_google_nonce_expiry ON muja_google_nonce(expires_at);
