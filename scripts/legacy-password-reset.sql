CREATE TABLE IF NOT EXISTS muja_password_reset_grant (
 digest TEXT PRIMARY KEY,
 registration_id TEXT NOT NULL,
 session_version INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 consumed_at INTEGER,
 pending_hash TEXT,
 CHECK(length(digest)=64)
);
CREATE TABLE IF NOT EXISTS muja_reset_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE TRIGGER IF NOT EXISTS muja_reset_atomic AFTER UPDATE OF consumed_at ON muja_password_reset_grant
WHEN OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL
BEGIN
 UPDATE muja_member_auth SET password_hash=NEW.pending_hash,session_version=session_version+1,failed_attempts=0,locked_until=NULL
 WHERE registration_id=NEW.registration_id AND session_version=NEW.session_version AND status='active' AND NEW.pending_hash IS NOT NULL;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'reset account changed') END;
 UPDATE muja_password_reset_grant SET pending_hash=NULL WHERE digest=NEW.digest;
END;
