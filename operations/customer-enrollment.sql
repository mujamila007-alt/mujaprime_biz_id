-- Enrollment schema preparation only. Do not apply before review.
-- A single INSERT into this table invokes the trigger atomically.
CREATE TABLE IF NOT EXISTS customer_enrollments (
 uid TEXT PRIMARY KEY NOT NULL CHECK(length(uid) BETWEEN 1 AND 128),
 email TEXT NOT NULL UNIQUE CHECK(email=lower(trim(email)) AND length(email) BETWEEN 3 AND 254),
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
 created INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TRIGGER IF NOT EXISTS customer_enrollment_create
BEFORE INSERT ON customer_enrollments
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM users WHERE lower(trim(email))=NEW.email)
 OR EXISTS(SELECT 1 FROM identities WHERE provider='firebase' AND subject=NEW.uid)
 OR EXISTS(SELECT 1 FROM users WHERE id='firebase:'||NEW.uid)
 THEN RAISE(ABORT,'ACCOUNT_REVIEW_REQUIRED') END;
 INSERT INTO users(id,name,email,active,points,balance)
 VALUES('firebase:'||NEW.uid,NEW.name,NEW.email,0,0,0);
 INSERT INTO identities(provider,subject,user_id)
 VALUES('firebase',NEW.uid,'firebase:'||NEW.uid);
END;
