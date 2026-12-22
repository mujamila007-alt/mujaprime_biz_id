CREATE TABLE IF NOT EXISTS mp_preview_sessions (
  digest TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, google_sub TEXT NOT NULL,
  expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1))
) STRICT;
CREATE INDEX IF NOT EXISTS mp_preview_expiry ON mp_preview_sessions(expires);
CREATE TABLE IF NOT EXISTS mp_preview_members(user_id TEXT PRIMARY KEY NOT NULL, google_sub TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1))) STRICT;

-- Membership changes must permanently invalidate old sessions, even after reactivation.
CREATE INDEX IF NOT EXISTS mp_preview_member_sessions ON mp_preview_sessions(user_id,revoked);
CREATE TRIGGER IF NOT EXISTS mp_preview_member_update
AFTER UPDATE OF active,user_id,google_sub ON mp_preview_members
WHEN NEW.active=0 OR NEW.user_id<>OLD.user_id OR NEW.google_sub<>OLD.google_sub
BEGIN
 UPDATE mp_preview_sessions SET revoked=1 WHERE user_id=OLD.user_id AND revoked=0;
END;
CREATE TRIGGER IF NOT EXISTS mp_preview_member_delete
AFTER DELETE ON mp_preview_members
BEGIN
 UPDATE mp_preview_sessions SET revoked=1 WHERE user_id=OLD.user_id AND revoked=0;
END;
CREATE TRIGGER IF NOT EXISTS mp_preview_session_issue
BEFORE INSERT ON mp_preview_sessions
WHEN NEW.revoked=0 AND NOT EXISTS (
 SELECT 1 FROM mp_preview_members WHERE user_id=NEW.user_id AND google_sub=NEW.google_sub AND active=1
)
BEGIN
 SELECT RAISE(ABORT,'Unbound');
END;
