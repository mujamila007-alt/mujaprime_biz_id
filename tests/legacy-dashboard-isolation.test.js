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
 const original=globalThis.fetch;let returned='a',email='a@example.com',duplicate=false,offline=false;
 try{
 globalThis.fetch=async(url,options)=>{
 if(String(url)==='https://oauth2.googleapis.com/token')return Response.json({access_token:'synthetic'});
 if(String(url).includes('firestore.googleapis.com')&&offline)return new Response(null,{status:503});
 if(String(url).includes('firestore.googleapis.com'))return Response.json({name:'projects/shoppe-muja-prime/databases/(default)/documents/registrations/a',fields:{email:{stringValue:'a@example.com'}}});
 assert.equal(JSON.parse(options.body).requests[0].stmt.args[0].value,'a');
 return Response.json({results:[{response:{result:{rows:Array.from({length:duplicate?2:1},()=>[{value:returned},{value:'Synthetic'},{value:'10'},{value:email}])}}}]});
 };
 const token=await createRecoverySession(env,'a',1);
 assert.deepEqual(await readRecoveryDashboard(env,token),{name:'Synthetic',historicalPoints:'10',readOnly:true,checkoutEnabled:false,redemptionEnabled:false});
 env.LEGACY_PILOT_ENABLED='false';assert.equal(await readRecoveryDashboard(env,token),null);env.LEGACY_PILOT_ENABLED='true';
 duplicate=true;assert.equal(await readRecoveryDashboard(env,token),null);duplicate=false;
 offline=true;assert.equal(await readRecoveryDashboard(env,token),null);offline=false;
 email='b@example.com';assert.equal(await readRecoveryDashboard(env,token),null);email='a@example.com';returned='b';assert.equal(await readRecoveryDashboard(env,token),null);
 assert.equal(await readRecoveryDashboard(env,await createRecoverySession(env,'b',1)),null);
 }finally{globalThis.fetch=original;}
});
test('cookie parser rejects duplicate or malformed browser binding',()=>{
 const v='A'.repeat(43),req=c=>new Request('https://example.com',{headers:{Cookie:c}});
 assert.equal(readGoogleBrowserCookie(req('__Host-muja_google_nonce='+v)),v);
 assert.equal(readGoogleBrowserCookie(req('__Host-muja_google_nonce='+v+'; __Host-muja_google_nonce='+v)),null);
 assert.equal(readGoogleBrowserCookie(req('__Host-muja_google_nonce=x')),null);
});
