import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {deriveReviewerProvenance} from "../functions/_reviewer-provenance-key.js";
test("atomic provenance insert consumes only matching live nonce",()=>{
 const db=new DatabaseSync(":memory:");
 try{
 for(const name of ["legacy-reviewer-nonce.sql","reviewer-provenance-v2.sql"])db.exec(readFileSync(new URL("../scripts/"+name,import.meta.url),"utf8"));
 const n="a".repeat(64),b="b".repeat(64),d="c".repeat(64);
 db.prepare("INSERT INTO muja_reviewer_nonce(nonce_hash,browser_hash,expires_at) VALUES(?,?,?)").run(n,b,2000);
 const insert=db.prepare("INSERT INTO muja_reviewer_provenance_v2 VALUES(?,?,?,?,?,?)");
 assert.throws(()=>insert.run(n,d,"k1",d,d,1000));
 assert.throws(()=>insert.run(n,b,"k1",d,d,2000));
 assert.equal(db.prepare("SELECT count(*) AS n FROM muja_reviewer_nonce").get().n,1);
 assert.equal(db.prepare("SELECT count(*) AS n FROM muja_reviewer_provenance_v2").get().n,0);
 insert.run(n,b,"k1",d,d,1000);
 assert.equal(db.prepare("SELECT count(*) AS n FROM muja_reviewer_nonce").get().n,0);
 assert.throws(()=>insert.run(n,b,"k2",d,d,1000));
 assert.throws(()=>db.exec("DELETE FROM muja_reviewer_provenance_v2"));
 }finally{db.close();}
});
test("independent HMAC key rotation and disabled gate",async()=>{
 const env={OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"true",OWNERSHIP_PROVENANCE_KEY_ID:"k1",OWNERSHIP_PROVENANCE_HMAC_KEY:"ab".repeat(32),OWNERSHIP_REVIEWER_CLIENT_ID:"synthetic",AUTH_SECRET:"synthetic-auth"};
 const nonce="A".repeat(43);
 const a=await deriveReviewerProvenance(env,"subject",nonce,1000);
 assert.equal(a.keyId,"k1");
 assert.notEqual(a.subjectDigest,a.nonceDigest);
 const b=await deriveReviewerProvenance({...env,OWNERSHIP_PROVENANCE_KEY_ID:"k2",OWNERSHIP_PROVENANCE_HMAC_KEY:"cd".repeat(32)},"subject",nonce,1000);
 assert.notEqual(a.subjectDigest,b.subjectDigest);
 assert.equal(await deriveReviewerProvenance({...env,OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"false"},"subject",nonce,1000),null);
 assert.equal(await deriveReviewerProvenance({...env,OWNERSHIP_PROVENANCE_HMAC_KEY:undefined},"subject",nonce,1000),null);
});
