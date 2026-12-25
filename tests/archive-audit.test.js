import test from 'node:test';
import assert from 'node:assert/strict';
import {analyse} from '../functions/_archive-audit.js';
import {onRequest} from '../functions/api/archive-audit.js';
const users=[{id:'r1',email:'dup@example.invalid',whatsapp:'08123456789',points:'10',balance:'0'},{id:'r2',email:' DUP@example.invalid ',whatsapp:'08999999999',points:'0',balance:'0'}];
const orders=[{id:'o1',owner:'r1',amount:'5',product:'p',state:'done'},{id:'o2',owner:'r2',amount:'10',product:'p'}];
const run=(kind,src,other={})=>analyse({users,orders,...other},kind,src,'synthetic');
test('equal counts can hide opposite set differences and duplicate reference',()=>{
 const r=run('orders',[{id:'o1',orderId:'alias',customerWa:'08999999999',total:5},{id:'missing',orderId:'alias',total:0}]);
 assert.equal(r.stats.source_only,1);assert.equal(r.stats.tursoOnly,1);
 assert.equal(r.stats.duplicateBusinessIds,1);assert.equal(r.stats.check_owner,1);
 assert.doesNotMatch(JSON.stringify(r),/example.invalid|08999999999|o1|o2/);
});
test('duplicates and missing balance are not account ownership or verified zero',()=>{
 const r=run('registrations',users.map(({balance,...u})=>u));
 assert.equal(r.stats.balance_unverified,2);assert.equal(r.stats.duplicateEmailGroups,1);
 assert.equal(r.stats.points,10);assert.equal(r.cases.length,2);
});
test('conflict evidence produces stable opaque per-record handles',()=>{
 const sample=()=>run('user_poins',[{id:'log',email:'dup@example.invalid',whatsapp:'08123456789'}],{history:[{id:'log',status:'conflict'}]});
 assert.deepEqual(sample(),sample());assert.ok(sample().cases[0].includes('email_shared'));
 assert.doesNotMatch(JSON.stringify(sample()),/example.invalid|08123456789/);
});
test('non-admin and cross-site denied before any data access',async()=>{
 const url='https://www.mujaprime.biz.id/api/archive-audit?kind=local';
 for(const [site,status] of [['cross-site',403],['same-origin',401]]){
  const request=new Request(url,{headers:{'X-Muja-Diagnostic':'1','Sec-Fetch-Site':site}});
  assert.equal((await onRequest({env:{},request})).status,status);
 }
});
import {generateKeyPairSync} from 'node:crypto';
import {audit} from '../functions/_archive-audit.js';
test('Firestore uses manual redirects, pinned pagination, masks and a single project',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const env={AUTH_SECRET:'synthetic',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'synthetic',FIREBASE_PROJECT_ID:'shoppe-muja-prime',FIREBASE_CLIENT_EMAIL:'synthetic@example.invalid',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'})};
 const original=globalThis.fetch,times=[];
 try{
  globalThis.fetch=async (url,init)=>{
   const u=new URL(url);
   if(u.hostname.endsWith('.turso.io'))return Response.json({results:[{response:{result:{rows:[]}}}]});
   assert.equal(init.redirect,'manual');
   if(u.hostname==='oauth2.googleapis.com')return Response.json({access_token:'synthetic'});
   assert.equal(u.hostname,'firestore.googleapis.com');
   assert.ok(u.searchParams.getAll('mask.fieldPaths').includes('cost'));
   times.push(u.searchParams.get('readTime'));
   return Response.json({documents:[{name:'projects/shoppe-muja-prime/databases/(default)/documents/poin_redeems/'+times.length}],nextPageToken:times.length===1?'next':''});
  };
  const result=await audit(env,'poin_redeems');
  assert.equal(result.sourceRows,2);assert.equal(times[0],times[1]);assert.ok(times[0]);
  await assert.rejects(audit({...env,FIREBASE_PROJECT_ID:'other'},'poin_redeems'),/ARCHIVE_PROJECT/);
 }finally{globalThis.fetch=original;}
});
