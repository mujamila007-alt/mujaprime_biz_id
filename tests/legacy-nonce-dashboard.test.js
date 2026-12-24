import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {issueGoogleNonce,consumeGoogleNonce} from '../functions/_legacy-google-nonce.js';
import {readRecoveryDashboard} from '../functions/_legacy-dashboard.js';
import {authenticateLegacyGoogle} from '../functions/_legacy-google-login.js';
test('nonce is browser bound, single use and expires',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec('CREATE TABLE muja_google_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT,expires_at INTEGER)');
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const browser='A'.repeat(43),other='B'.repeat(43);
 const nonce=await issueGoogleNonce(db,browser,1000);
 assert.equal(await consumeGoogleNonce(db,nonce,other,1001),false);
 assert.equal(await consumeGoogleNonce(db,nonce,browser,1001),true);
 assert.equal(await consumeGoogleNonce(db,nonce,browser,1002),false);
 const expired=await issueGoogleNonce(db,browser,1000);
 assert.equal(await consumeGoogleNonce(db,expired,browser,301000),false);
 }finally{sql.close();}
});
test('dashboard and Google login disabled without explicit gate',async()=>{
 const DB={prepare(){throw Error('unexpected access');}};
 assert.equal(await readRecoveryDashboard({DB},'token'),null);
 assert.equal(await authenticateLegacyGoogle({DB},null,'token'),null);
});
