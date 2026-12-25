import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {consumePasswordReset} from "../functions/_legacy-password-reset.js";
import {verifyLegacyPassword} from "../functions/_legacy-password.js";
test("reset consumes grant, revokes session, rejects replay and rolls back on failure",async()=>{
 const db=new DatabaseSync(":memory:");
 const original=globalThis.fetch;
 try{
 db.exec("CREATE TABLE muja_member_auth(registration_id TEXT PRIMARY KEY,email TEXT,status TEXT,session_version INTEGER,password_hash TEXT,failed_attempts INTEGER,locked_until INTEGER); INSERT INTO muja_member_auth VALUES('pilot','pilot@example.com','active',1,'old',2,NULL)");
 db.exec(readFileSync(new URL("../scripts/legacy-password-reset.sql",import.meta.url),"utf8"));
 const DB={prepare(sql){return {bind(...args){return {sql,args,first:async()=>db.prepare(sql).get(...args)}}}},async batch(stmts){db.exec("BEGIN");try{const out=stmts.map(s=>({meta:{changes:Number(db.prepare(s.sql).run(...s.args).changes)}}));db.exec("COMMIT");return out;}catch(e){db.exec("ROLLBACK");throw e;}}};
 globalThis.fetch=async()=>Response.json({results:[{response:{result:{rows:[[{value:"pilot"},{value:"pilot@example.com"}]]}}}]});
 const env={DB,LEGACY_PASSWORD_RESET_ENABLED:"true",LEGACY_RECOVERY_ENABLED:"true",LEGACY_PILOT_ENABLED:"true",LEGACY_PILOT_REGISTRATION_ID:"pilot",TURSO_DATABASE_URL:"libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io",TURSO_AUTH_TOKEN:"synthetic"};
 const token="A".repeat(43),digest=createHash("sha256").update("muja-password-reset-v1:"+token).digest("hex");
 db.prepare("INSERT INTO muja_password_reset_grant(digest,registration_id,session_version,expires_at,consumed_at) VALUES(?,?,1,?,NULL)").run(digest,"pilot",Date.now()+60000);
 db.prepare("UPDATE muja_password_reset_grant SET expires_at=?").run(Date.now()-1000);
 assert.equal(await consumePasswordReset(env,"pilot",token,"synthetic-password"),false);
 assert.equal(db.prepare("SELECT session_version FROM muja_member_auth").get().session_version,1);
 db.prepare("UPDATE muja_password_reset_grant SET expires_at=?").run(Date.now()+60000);
 db.exec("CREATE TRIGGER fail_consume BEFORE UPDATE ON muja_password_reset_grant BEGIN SELECT RAISE(ABORT,'synthetic failure'); END");
 assert.equal(await consumePasswordReset(env,"pilot",token,"synthetic-password"),false);
 assert.equal(db.prepare("SELECT session_version FROM muja_member_auth").get().session_version,1);
 db.exec("DROP TRIGGER fail_consume");
 assert.equal(await consumePasswordReset(env,"pilot",token,"synthetic-password"),true);
 const row=db.prepare("SELECT * FROM muja_member_auth").get();
 assert.equal(row.session_version,2);assert.equal(await verifyLegacyPassword("synthetic-password",row.password_hash),true);
 assert.ok(db.prepare("SELECT consumed_at FROM muja_password_reset_grant").get().consumed_at);
 assert.equal(await consumePasswordReset(env,"pilot",token,"another-password"),false);
 assert.equal(db.prepare("SELECT session_version FROM muja_member_auth").get().session_version,2);
 }finally{globalThis.fetch=original;db.close();}
});
