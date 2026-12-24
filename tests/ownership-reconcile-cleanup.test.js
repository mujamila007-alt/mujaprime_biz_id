import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {reconcileUnboundIdentity} from '../functions/_ownership-reconcile.js';
import {cleanupExpiredOwnershipRequests} from '../functions/_ownership-recovery.js';
test('reconciliation rejects duplicates and existing D1 accounts',async()=>{
 const original=globalThis.fetch,{privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 let existing=false,duplicate=false;
 const env={OWNERSHIP_RECOVERY_ENABLED:'true',DB:{prepare:()=>({bind:()=>({first:async()=>existing?{found:1}:null})})},FIREBASE_PROJECT_ID:'shoppe-muja-prime',FIREBASE_CLIENT_EMAIL:'test@example.com',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'synthetic'};
 try{
 globalThis.fetch=async url=>{
 if(String(url)==='https://oauth2.googleapis.com/token')return Response.json({access_token:'synthetic'});
 if(String(url).includes('firestore.googleapis.com'))return Response.json({name:'projects/shoppe-muja-prime/databases/(default)/documents/registrations/a',fields:{email:{stringValue:'a@example.com'}}});
 const rows=[[{value:'a'},{value:'a@example.com'}]];if(duplicate)rows.push([{value:'b'},{value:'a@example.com'}]);
 return Response.json({results:[{response:{result:{rows}}}]});
 };
 assert.equal(await reconcileUnboundIdentity(env,'a','a@example.com'),true);
 duplicate=true;assert.equal(await reconcileUnboundIdentity(env,'a','a@example.com'),false);
 duplicate=false;existing=true;assert.equal(await reconcileUnboundIdentity(env,'a','a@example.com'),false);
 }finally{globalThis.fetch=original;}
});
test('cleanup preserves reviewed requests and caps deletion',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec(readFileSync(new URL('../scripts/legacy-ownership-recovery.sql',import.meta.url),'utf8'));
 const insert=sql.prepare('INSERT INTO muja_ownership_requests(id,registration_id,identity_hash,browser_hash,evidence_ref,contact_ref,consent_at,expires_at,reviewer_one) VALUES(?,?,?,?,?,?,?,?,?)');
 for(let i=0;i<501;i++)insert.run(String(i),String(i),'i','b','e','c',1,10,null);
 insert.run('reviewed','reviewed','i','b','e','c',1,10,'reviewer');
 insert.run('fresh','fresh','i','b','e','c',1,1000,null);
 const DB={prepare:q=>({bind:(...a)=>({run:async()=>sql.prepare(q).run(...a)})})};
 await cleanupExpiredOwnershipRequests({DB,OWNERSHIP_RECOVERY_ENABLED:'true'},100);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM muja_ownership_requests').get().n,3);
 assert.ok(sql.prepare("SELECT id FROM muja_ownership_requests WHERE id='reviewed'").get());
 }finally{sql.close();}
});
