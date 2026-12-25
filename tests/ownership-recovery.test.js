import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {generateKeyPairSync,sign} from 'node:crypto';
import {issueReviewerNonce} from '../functions/_reviewer-nonce.js';
import {createAdminToken} from '../functions/_admin-auth.js';
import {submitOwnershipRequest,issueOwnershipGrant,approveOwnershipRequest,consumeOwnershipGrant,ownershipReviewerBinding} from '../functions/_ownership-recovery.js';
test('recovery remains disabled and grants require distinct reviewers and exact binding',async()=>{
 const sql=new DatabaseSync(':memory:'),original=globalThis.fetch;
 try{
 sql.exec('CREATE TABLE muja_member_auth(registration_id TEXT PRIMARY KEY); CREATE TABLE muja_reviewer_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT,expires_at INTEGER)');
 sql.exec(readFileSync(new URL('../scripts/legacy-ownership-recovery.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('../scripts/legacy-reviewer-rate.sql',import.meta.url),'utf8'));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const env={DB,AUTH_SECRET:'synthetic-test-secret-not-production',OWNERSHIP_RECOVERY_ENABLED:'true',OWNERSHIP_REVIEWER_CLIENT_ID:'123-review.apps.googleusercontent.com',OWNERSHIP_REVIEWER_SUBJECTS:'["a","b"]'};
 const id='A'.repeat(43),grant='B'.repeat(43),browser='C'.repeat(43),identity='D'.repeat(43),hash=s=>createHash('sha256').update(s).digest('hex');
 assert.equal(await submitOwnershipRequest(env,null),null);
 assert.equal(await issueOwnershipGrant(env,null,id),null);
 sql.prepare('INSERT INTO muja_ownership_requests(id,registration_id,identity_hash,browser_hash,evidence_ref,contact_ref,consent_at,expires_at,grant_hash,grant_expires) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,'reg',hash(identity),hash(browser),'synthetic-evidence','synthetic-contact',1,10000,hash(grant),9000);
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 globalThis.fetch=async()=>Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'review',alg:'RS256',use:'sig'}]});
 const approve=async(subject,e=env,bindingId=id)=>{
 const nonce=await issueReviewerNonce(DB,bindingId===null?browser:await ownershipReviewerBinding(browser,bindingId),100),now=Math.floor(Date.now()/1000),b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const input=b({alg:'RS256',kid:'review'})+'.'+b({iss:'https://accounts.google.com',aud:env.OWNERSHIP_REVIEWER_CLIENT_ID,sub:subject,email:subject+'@example.com',email_verified:true,iat:now,exp:now+3600,nonce});
 const credential=input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');
 const req=new Request('https://example.com/recovery',{method:'POST',headers:{Origin:'https://example.com','X-Muja-Recovery':'1','CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-muja_reviewer_nonce='+browser}});
 return approveOwnershipRequest(e,req,id,100,credential,nonce);
 };
 assert.equal(await approve('a',{}),false);
 assert.equal(await approve('c'),false);
 assert.equal(await approve('a',env,'Z'.repeat(43)),false);
 assert.equal(await approve('a',env,null),false);
 sql.exec('DELETE FROM muja_reviewer_rate');
 assert.equal(await approve('a'),true);
 assert.equal(await approve('a'),false);
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,100),null);
 assert.equal(await approve('b'),true);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM muja_ownership_audit').get().n,2);
 assert.throws(()=>sql.exec('DELETE FROM muja_ownership_audit'));
 assert.equal(await consumeOwnershipGrant(env,id,grant,'E'.repeat(43),identity,100),null);
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,9000),null);
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,100),'reg');
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,101),null);
 }finally{globalThis.fetch=original;sql.close();}
});
