-- Additive, intentionally unapplied on production. Never upgrade an unbound v1 grant.
CREATE TABLE IF NOT EXISTS muja_password_reset_grant_v2 (
 digest TEXT PRIMARY KEY NOT NULL CHECK(length(digest)=64),
 registration_id TEXT NOT NULL,
 email TEXT NOT NULL,
 google_sub TEXT NOT NULL,
 binding_created_at INTEGER NOT NULL,
 session_version INTEGER NOT NULL CHECK(session_version>0),
 expires_at INTEGER NOT NULL,
 consumed_at INTEGER,
 pending_hash TEXT
);
CREATE TABLE IF NOT EXISTS muja_reset_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE TRIGGER IF NOT EXISTS muja_reset_atomic_v2 AFTER UPDATE OF consumed_at ON muja_password_reset_grant_v2
WHEN OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL
BEGIN
 UPDATE muja_member_auth SET password_hash=NEW.pending_hash,session_version=session_version+1,failed_attempts=0,locked_until=NULL
 WHERE registration_id=OLD.registration_id AND session_version=OLD.session_version
 AND email=OLD.email AND status='active' AND NEW.pending_hash IS NOT NULL
 AND OLD.expires_at>NEW.consumed_at AND OLD.expires_at>unixepoch('subsec')*1000
 AND EXISTS (SELECT 1 FROM muja_google_rebind g WHERE g.registration_id=OLD.registration_id
             AND g.google_sub=OLD.google_sub AND g.created_at=OLD.binding_created_at);
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'reset account changed') END;
 UPDATE muja_password_reset_grant_v2 SET pending_hash=NULL WHERE digest=OLD.digest;
END;
