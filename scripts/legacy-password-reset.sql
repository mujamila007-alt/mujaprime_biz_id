CREATE TABLE IF NOT EXISTS muja_password_reset_grant (
 digest TEXT PRIMARY KEY,
 registration_id TEXT NOT NULL,
 session_version INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 consumed_at INTEGER,
 CHECK(length(digest)=64)
);
