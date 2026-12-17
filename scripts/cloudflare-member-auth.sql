CREATE TABLE IF NOT EXISTS muja_member_auth (
 email TEXT PRIMARY KEY, whatsapp TEXT NOT NULL, registration_id TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER,
 session_version INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending','active')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, password_set_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
); CREATE INDEX IF NOT EXISTS member_auth_whatsapp_idx ON muja_member_auth(whatsapp);