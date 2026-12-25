-- Candidate only: never apply automatically to production.
CREATE TABLE muja_reviewer_provenance_v2 (
 nonce_hash TEXT PRIMARY KEY NOT NULL CHECK(length(nonce_hash)=64 AND nonce_hash NOT GLOB '*[^0-9a-f]*'),
 browser_hash TEXT NOT NULL CHECK(length(browser_hash)=64 AND browser_hash NOT GLOB '*[^0-9a-f]*'),
 key_id TEXT NOT NULL CHECK(length(key_id) BETWEEN 1 AND 32),
 nonce_digest TEXT NOT NULL CHECK(length(nonce_digest)=64 AND nonce_digest NOT GLOB '*[^0-9a-f]*'),
 subject_digest TEXT NOT NULL CHECK(length(subject_digest)=64 AND subject_digest NOT GLOB '*[^0-9a-f]*'),
 verified_at INTEGER NOT NULL CHECK(verified_at>0)
);
CREATE TRIGGER muja_provenance_v2_consume AFTER INSERT ON muja_reviewer_provenance_v2 BEGIN
 DELETE FROM muja_reviewer_nonce WHERE nonce_hash=NEW.nonce_hash AND browser_hash=NEW.browser_hash AND expires_at>NEW.verified_at;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'invalid reviewer nonce') END;
END;
CREATE TRIGGER muja_provenance_v2_no_update BEFORE UPDATE ON muja_reviewer_provenance_v2 BEGIN SELECT RAISE(ABORT,'immutable provenance'); END;
CREATE TRIGGER muja_provenance_v2_no_delete BEFORE DELETE ON muja_reviewer_provenance_v2 BEGIN SELECT RAISE(ABORT,'immutable provenance'); END;
