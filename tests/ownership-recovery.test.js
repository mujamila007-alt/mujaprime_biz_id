import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createAdminToken} from '../functions/_admin-auth.js';
import {submitOwnershipRequest,issueOwnershipGrant,approveOwnershipRequest,consumeOwnershipGrant} from '../functions/_ownership-recovery.js';
test('recovery remains disabled and grants require distinct reviewers and exact binding',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec('CREATE TABLE muja_member_auth(registration_id TEXT PRIMARY KEY)');
 sql.exec(readFileSync(new URL('../scripts/legacy-ownership-recovery.sql',import.meta.url),'utf8'));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const env={DB,AUTH_SECRET:'synthetic-test-secret-not-production',OWNERSHIP_RECOVERY_ENABLED:'true',OWNERSHIP_REVIEWERS:'a@example.com,b@example.com'};
 const id='A'.repeat(43),grant='B'.repeat(43),browser='C'.repeat(43),identity='D'.repeat(43),hash=s=>createHash('sha256').update(s).digest('hex');
 assert.equal(await submitOwnershipRequest(env,null),null);
 assert.equal(await issueOwnershipGrant(env,null,id),null);
 sql.prepare('INSERT INTO muja_ownership_requests(id,registration_id,identity_hash,browser_hash,evidence_ref,contact_ref,consent_at,expires_at,grant_hash,grant_expires) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,'reg',hash(identity),hash(browser),'synthetic-evidence','synthetic-contact',1,10000,hash(grant),9000);
 const req=async email=>new Request('https://example.com/recovery',{method:'POST',headers:{Origin:'https://example.com','X-Muja-Recovery':'1',Cookie:'muja_admin_session='+await createAdminToken(env,email)}});
 assert.equal(await approveOwnershipRequest({},await req('a@example.com'),id,100),false);
 assert.equal(await approveOwnershipRequest(env,await req('c@example.com'),id,100),false);
 assert.equal(await approveOwnershipRequest(env,await req('a@example.com'),id,100),true);
 assert.equal(await approveOwnershipRequest(env,await req('a@example.com'),id,100),false);
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,100),null);
 assert.equal(await approveOwnershipRequest(env,await req('b@example.com'),id,100),true);
 assert.equal(await consumeOwnershipGrant(env,id,grant,'E'.repeat(43),identity,100),null);
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,9000),null);
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,100),'reg');
 assert.equal(await consumeOwnershipGrant(env,id,grant,browser,identity,101),null);
 }finally{sql.close();}
});
