CREATE TABLE IF NOT EXISTS muja_reviewer_provenance (
 nonce_digest TEXT PRIMARY KEY NOT NULL CHECK(length(nonce_digest)=64 AND nonce_digest NOT GLOB '*[^0-9a-f]*'),
 subject_digest TEXT NOT NULL CHECK(length(subject_digest)=64 AND subject_digest NOT GLOB '*[^0-9a-f]*'),
 version INTEGER NOT NULL CHECK(version=1),
 source TEXT NOT NULL CHECK(source='google-oidc'),
 verified_at INTEGER NOT NULL CHECK(verified_at>0)
);
CREATE TRIGGER IF NOT EXISTS muja_reviewer_provenance_no_update BEFORE UPDATE ON muja_reviewer_provenance BEGIN SELECT RAISE(ABORT,'immutable provenance'); END;
CREATE TRIGGER IF NOT EXISTS muja_reviewer_provenance_no_delete BEFORE DELETE ON muja_reviewer_provenance BEGIN SELECT RAISE(ABORT,'immutable provenance'); END;
