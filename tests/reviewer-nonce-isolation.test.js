import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {issueGoogleNonce,consumeGoogleNonce} from '../functions/_legacy-google-nonce.js';
import {issueReviewerNonce,consumeReviewerNonce,readReviewerBrowserCookie} from '../functions/_reviewer-nonce.js';
test('reviewer and customer nonce stores cannot be interchanged',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 for(let i=0;i<2;i++)for(const p of ['legacy-login-rate.sql','legacy-google-nonce.sql','legacy-reviewer-nonce.sql','legacy-ownership-recovery.sql'])sql.exec(readFileSync(new URL('../scripts/'+p,import.meta.url),'utf8'));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const browser='A'.repeat(43),customer=await issueGoogleNonce(DB,browser,100),reviewer=await issueReviewerNonce(DB,browser,100);
 assert.equal(await consumeReviewerNonce(DB,customer,browser,101),false);
 assert.equal(await consumeGoogleNonce(DB,reviewer,browser,101),false);
 assert.equal(await consumeReviewerNonce(DB,reviewer,browser,101),true);
 assert.equal(await consumeReviewerNonce(DB,reviewer,browser,102),false);
 assert.equal(await consumeGoogleNonce(DB,customer,browser,101),true);
 assert.equal(readReviewerBrowserCookie(new Request('https://example.com',{headers:{Cookie:'__Host-muja_google_nonce='+browser}})),null);
 }finally{sql.close();}
});
