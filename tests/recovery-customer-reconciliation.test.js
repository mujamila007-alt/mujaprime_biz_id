import test from 'node:test';
import assert from 'node:assert/strict';
import {compareIds,onRequest,readRegistrationIds} from '../functions/api/recovery-customer-reconciliation.js';
test('exact ID comparison does not normalize or infer ownership',()=>{
 assert.deepEqual(compareIds(['a','B','c'],['a','b','d'],['a','c']),{d1Accounts:3,tursoCustomers:3,firestoreRegistrations:2,exactTripleMatches:1,d1WithoutTurso:2,d1WithoutFirestore:1,tursoWithoutD1:2,tursoWithoutFirestore:2});
 assert.throws(()=>compareIds(['a','a'],[],[]));
 assert.throws(()=>compareIds([''],[],[]));
});
test('reject wrong method and host before database access',async()=>{
 for(const [url,method,status] of [['https://mujaprime-biz-id.pages.dev/api/recovery-customer-reconciliation','POST',405],['https://example.com/api/recovery-customer-reconciliation','GET',403]]){
 const res=await onRequest({request:new Request(url,{method}),env:{}});assert.equal(res.status,status);assert.equal((await res.json()).checkoutEnabled,false);
 }
});

test('Firestore reader uses fixed production source and paginates ID-only',async()=>{
 const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const privateKey='-----BEGIN PRIVATE KEY-----\n'+Buffer.from(await crypto.subtle.exportKey('pkcs8',key.privateKey)).toString('base64')+'\n-----END PRIVATE KEY-----';
 const env={FIREBASE_SERVICE_ACCOUNT_JSON:JSON.stringify({project_id:'shoppe-muja-prime',client_email:'test@example.com',private_key:privateKey})};
 const original=globalThis.fetch;let calls=0;
 try{
 globalThis.fetch=async(url,opts)=>{
 calls++;if(calls===1){assert.equal(url,'https://oauth2.googleapis.com/token');return Response.json({access_token:'fake'});}
 const u=new URL(url);assert.equal(u.hostname,'firestore.googleapis.com');assert.equal(u.searchParams.get('mask.fieldPaths'),'__name__');assert.equal(opts.headers.Authorization,'Bearer fake');
 const prefix='projects/shoppe-muja-prime/databases/(default)/documents/registrations/';
 if(calls===2){assert.equal(u.searchParams.get('pageToken'),null);return Response.json({documents:[{name:prefix+'a'}],nextPageToken:'next'});}
 assert.equal(u.searchParams.get('pageToken'),'next');return Response.json({documents:[{name:prefix+'b'}]});
 };
 assert.deepEqual(await readRegistrationIds(env),['a','b']);assert.equal(calls,3);
 await assert.rejects(readRegistrationIds({FIREBASE_SERVICE_ACCOUNT_JSON:JSON.stringify({project_id:'wrong-project'})}));assert.equal(calls,3);
 }finally{globalThis.fetch=original;}
});
