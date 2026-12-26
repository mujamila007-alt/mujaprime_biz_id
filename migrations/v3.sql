-- Apply once to the catalog database. Never import historical customer identities.
BEGIN IMMEDIATE;
CREATE TABLE v3_users(
 id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 name TEXT NOT NULL, wa TEXT NOT NULL DEFAULT '', photo TEXT,
 salt TEXT, password TEXT, recovery TEXT UNIQUE, google TEXT UNIQUE,
 created INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1,
 CHECK((google IS NOT NULL AND password IS NULL) OR
       (google IS NULL AND password IS NOT NULL AND salt IS NOT NULL AND recovery IS NOT NULL))
);
CREATE TABLE v3_sessions(digest TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES v3_users, expires INTEGER NOT NULL);
CREATE INDEX v3_member_sessions ON v3_sessions(member);
CREATE TABLE v3_limits(k TEXT PRIMARY KEY, bucket INTEGER NOT NULL, attempts INTEGER NOT NULL);
CREATE TABLE v3_nonces(digest TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE v3_methods(id TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)));
INSERT INTO v3_methods(id) VALUES('qris'),('dana'),('gopay'),('bsi');
CREATE TABLE v3_orders(
 id TEXT PRIMARY KEY NOT NULL, member TEXT NOT NULL REFERENCES v3_users,
 request TEXT NOT NULL, product TEXT NOT NULL REFERENCES products(id), title TEXT NOT NULL,
 price INTEGER NOT NULL CHECK(price BETWEEN 1 AND 1000000000),
 reward INTEGER NOT NULL CHECK(reward>=0), amount INTEGER NOT NULL CHECK(amount>=price),
 method TEXT NOT NULL REFERENCES v3_methods, created INTEGER NOT NULL, expires INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT 'waiting' CHECK(state IN('waiting','review','paid','rejected')),
 reviewer TEXT, reviewed INTEGER, UNIQUE(member,request)
);
CREATE INDEX v3_stock ON v3_orders(product,state,expires);
CREATE INDEX v3_history ON v3_orders(member,created);
CREATE TABLE v3_proofs(purchase TEXT PRIMARY KEY REFERENCES v3_orders, jpeg TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE v3_points(id TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES v3_users, delta INTEGER NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX v3_balance ON v3_points(member);
CREATE TABLE v3_settings(id TEXT PRIMARY KEY, value INTEGER NOT NULL CHECK(value BETWEEN 1 AND 1440));
INSERT INTO v3_settings VALUES('payment_minutes',15);
CREATE TABLE v3_rewards(id TEXT PRIMARY KEY, title TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost>0), active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE v3_redemptions(id TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES v3_users, title TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost>0), created INTEGER NOT NULL);
CREATE TABLE v3_audit(actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TRIGGER v3_submitted AFTER INSERT ON v3_proofs BEGIN
 UPDATE v3_orders SET state='review' WHERE id=NEW.purchase AND state='waiting' AND expires>NEW.created;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'expired') END;
END;
CREATE TRIGGER v3_decision AFTER UPDATE OF state ON v3_orders WHEN NEW.state IN ('paid','rejected') BEGIN
 SELECT CASE WHEN OLD.state!='review' OR NEW.reviewer IS NULL THEN RAISE(ABORT,'invalid review') END;
 INSERT INTO v3_audit VALUES(NEW.reviewer,NEW.state,NEW.id,NEW.reviewed);
 INSERT INTO v3_points SELECT NEW.id,NEW.member,NEW.reward,'purchase',NEW.reviewed WHERE NEW.state='paid' AND NEW.reward>0;
END;
CREATE TRIGGER v3_spend AFTER INSERT ON v3_redemptions BEGIN
 INSERT INTO v3_points VALUES(NEW.id,NEW.member,-NEW.cost,'redeem',NEW.created);
END;
CREATE TRIGGER v3_revoke AFTER UPDATE OF password,active ON v3_users BEGIN DELETE FROM v3_sessions WHERE member=NEW.id; END;
COMMIT;
