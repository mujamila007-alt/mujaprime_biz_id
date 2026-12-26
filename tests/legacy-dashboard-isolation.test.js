import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {createRecoverySession} from '../functions/_legacy-session.js';
import {readRecoveryDashboard} from '../functions/_legacy-dashboard.js';
import {readGoogleBrowserCookie} from '../functions/_legacy-google-nonce.js';
test('dashboard uses session ID only and rejects foreign Turso result',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const DB={prepare:q=>({bind:(id)=>({first:async()=>id==='a'?{registration_id:'a',session_version:1,email:'a@example.com',status:'active'}:null})})};
 const env={DB,LEGACY_RECOVERY_ENABLED:'true',LEGACY_PILOT_ENABLED:'true',LEGACY_PILOT_REGISTRATION_ID:'a',AUTH_SECRET:'synthetic-test-secret-not-production',FIREBASE_PROJECT_ID:'shoppe-muja-prime',FIREBASE_CLIENT_EMAIL:'test@example.com',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'synthetic'};
 const original=globalThis.fetch;let balance='50',orderOwner='a',returned='a',email='a@example.com',duplicate=false,offline=false,historyOffline=false;
 try{
 globalThis.fetch=async(url,options)=>{
 if(offline)return new Response(null,{status:503});
 assert.equal(JSON.parse(options.body).requests[0].stmt.args[0].value,'a');
 const sql=JSON.parse(options.body).requests[0].stmt.sql;
 if(sql.includes('FROM orders')){assert.match(sql,/WHERE o.user_id=\? ORDER BY o.created DESC,o.id DESC LIMIT 20/);if(historyOffline)return new Response(null,{status:503});return Response.json({results:[{response:{result:{rows:[['Product','2','100','success','123',orderOwner].map(value=>({value}))]}}}]});}
 const ownership=sql.startsWith('SELECT id,email');
 return Response.json({results:[{response:{result:{rows:Array.from({length:duplicate?2:1},()=>ownership?[{value:returned},{value:email}]:[{value:returned},{value:'Synthetic'},{value:'10'},{value:email},{value:balance}])}}}]});
 };
 const token=await createRecoverySession(env,'a',1);
 assert.deepEqual(await readRecoveryDashboard(env,token),{id:'a',email:'a@example.com',accountStatus:'active',balanceStatus:'unverified',redemptionHistory:null,name:'Synthetic',historicalPoints:'10',historicalBalance:'50',orders:[{product:'Product',quantity:'2',amount:'100',state:'success',created:'123'}],readOnly:true,checkoutEnabled:false,redemptionEnabled:false});
 balance='0';assert.equal((await readRecoveryDashboard(env,token)).balanceStatus,'unverified');
 balance=null;assert.equal((await readRecoveryDashboard(env,token)).balanceStatus,'missing');balance='50';
 orderOwner='b';assert.equal((await readRecoveryDashboard(env,token)).orders,null);orderOwner='a';
 historyOffline=true;assert.equal((await readRecoveryDashboard(env,token)).orders,null);historyOffline=false;
 env.LEGACY_PILOT_ENABLED='false';assert.equal(await readRecoveryDashboard(env,token),null);env.LEGACY_PILOT_ENABLED='true';
 duplicate=true;assert.equal(await readRecoveryDashboard(env,token),null);duplicate=false;
 offline=true;assert.equal(await readRecoveryDashboard(env,token),null);offline=false;
 email='b@example.com';assert.equal(await readRecoveryDashboard(env,token),null);email='a@example.com';returned='b';assert.equal(await readRecoveryDashboard(env,token),null);
 assert.equal(await readRecoveryDashboard(env,await createRecoverySession(env,'b',1)),null);
 returned='a';env.LEGACY_PILOT_REGISTRATION_ID='other';
 assert.equal(await readRecoveryDashboard(env,token),null);
 env.LEGACY_VERIFIED_LOGIN_ENABLED='true';
 assert.equal((await readRecoveryDashboard(env,token)).email,'a@example.com');
 duplicate=true;assert.equal(await readRecoveryDashboard(env,token),null);
 }finally{globalThis.fetch=original;}
});
test('cookie parser rejects duplicate or malformed browser binding',()=>{
 const v='A'.repeat(43),req=c=>new Request('https://example.com',{headers:{Cookie:c}});
 assert.equal(readGoogleBrowserCookie(req('__Host-muja_google_nonce='+v)),v);
 assert.equal(readGoogleBrowserCookie(req('__Host-muja_google_nonce='+v+'; __Host-muja_google_nonce='+v)),null);
 assert.equal(readGoogleBrowserCookie(req('__Host-muja_google_nonce=x')),null);
});
