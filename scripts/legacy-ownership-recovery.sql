CREATE TABLE IF NOT EXISTS muja_ownership_requests (
 id TEXT PRIMARY KEY, registration_id TEXT NOT NULL, identity_hash TEXT NOT NULL, browser_hash TEXT NOT NULL,
 evidence_ref TEXT NOT NULL, contact_ref TEXT NOT NULL, consent_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 reviewer_one TEXT, reviewer_two TEXT, grant_hash TEXT UNIQUE, grant_expires INTEGER, consumed_at INTEGER,
 CHECK(reviewer_two IS NULL OR (reviewer_one IS NOT NULL AND reviewer_one<>reviewer_two))
);
CREATE UNIQUE INDEX IF NOT EXISTS muja_ownership_pending ON muja_ownership_requests(registration_id) WHERE consumed_at IS NULL;
CREATE INDEX IF NOT EXISTS muja_ownership_expiry ON muja_ownership_requests(expires_at);

CREATE TABLE IF NOT EXISTS muja_ownership_audit (
 event_id INTEGER PRIMARY KEY, request_id TEXT NOT NULL, reviewer TEXT NOT NULL, stage INTEGER NOT NULL CHECK(stage IN (1,2)), recorded_at INTEGER NOT NULL DEFAULT (unixepoch()), UNIQUE(request_id,stage)
);
CREATE TRIGGER IF NOT EXISTS muja_ownership_audit_first AFTER UPDATE OF reviewer_one ON muja_ownership_requests WHEN OLD.reviewer_one IS NULL AND NEW.reviewer_one IS NOT NULL BEGIN
 INSERT INTO muja_ownership_audit(request_id,reviewer,stage) VALUES(NEW.id,NEW.reviewer_one,1);
END;
CREATE TRIGGER IF NOT EXISTS muja_ownership_audit_second AFTER UPDATE OF reviewer_two ON muja_ownership_requests WHEN OLD.reviewer_two IS NULL AND NEW.reviewer_two IS NOT NULL BEGIN
 INSERT INTO muja_ownership_audit(request_id,reviewer,stage) VALUES(NEW.id,NEW.reviewer_two,2);
END;
CREATE TRIGGER IF NOT EXISTS muja_ownership_audit_no_update BEFORE UPDATE ON muja_ownership_audit BEGIN SELECT RAISE(ABORT,'audit immutable'); END;
CREATE TRIGGER IF NOT EXISTS muja_ownership_audit_no_delete BEFORE DELETE ON muja_ownership_audit BEGIN SELECT RAISE(ABORT,'audit immutable'); END;
