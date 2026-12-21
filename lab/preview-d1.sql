CREATE TABLE IF NOT EXISTS mp_preview_sessions (
  digest TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, google_sub TEXT NOT NULL,
  expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1))
) STRICT;
CREATE INDEX IF NOT EXISTS mp_preview_expiry ON mp_preview_sessions(expires);
CREATE TABLE IF NOT EXISTS mp_preview_members(user_id TEXT PRIMARY KEY NOT NULL, google_sub TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1))) STRICT;
