import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
test("reviewer schema is additive, repeatable and independently reversible",()=>{
 const db=new DatabaseSync(":memory:");
 try{
 db.exec("CREATE TABLE muja_member_auth(email TEXT PRIMARY KEY,registration_id TEXT UNIQUE,password_hash TEXT,session_version INTEGER); INSERT INTO muja_member_auth VALUES('synthetic@example.com','synthetic','placeholder',1)");
 const before=db.prepare("SELECT * FROM muja_member_auth").all();
 const schema=db.prepare("SELECT sql FROM sqlite_master WHERE name='muja_member_auth'").get().sql;
 for(let i=0;i<2;i++)for(const p of ["legacy-reviewer-nonce.sql","legacy-reviewer-rate.sql"])db.exec(readFileSync(new URL("../scripts/"+p,import.meta.url),"utf8"));
 db.exec("INSERT INTO muja_reviewer_nonce VALUES('nonce','browser',100); INSERT INTO muja_reviewer_rate VALUES('ip',1,5)");
 assert.throws(()=>db.exec("UPDATE muja_reviewer_rate SET attempts=6"));
 assert.equal(db.prepare("DELETE FROM muja_reviewer_nonce WHERE nonce_hash=? AND browser_hash=? RETURNING nonce_hash").get("nonce","browser").nonce_hash,"nonce");
 assert.equal(db.prepare("DELETE FROM muja_reviewer_nonce WHERE nonce_hash=? RETURNING nonce_hash").get("nonce"),undefined);
 db.exec("DROP TABLE muja_reviewer_nonce; DROP TABLE muja_reviewer_rate");
 assert.deepEqual(db.prepare("SELECT * FROM muja_member_auth").all(),before);
 assert.equal(db.prepare("SELECT sql FROM sqlite_master WHERE name='muja_member_auth'").get().sql,schema);
 assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name LIKE 'muja_reviewer_%'").get().n,0);
 }finally{db.close();}
});
