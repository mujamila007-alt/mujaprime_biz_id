import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
import {createRecoverySession} from '../functions/_legacy-session.js';
import {onRequest} from '../functions/api/recovery-schema-admin.js';
import {onRequest as gate} from '../functions/api/_middleware.js';

test('aggregate diagnostic verifies admin, checks anomalies and discloses no rows',async()=>{
 const db=new DatabaseSync(':memory:'), original=globalThis.fetch;
 db.exec(`CREATE TABLE users(id TEXT,email TEXT,points INTEGER,balance INTEGER);
 CREATE TABLE identities(user_id TEXT); CREATE TABLE legacy_point_history(id TEXT,user_id TEXT,original_order_id TEXT,match_status TEXT,points_added INTEGER);
   INSERT INTO legacy_point_history VALUES('h','a','order','conflict',10);
   CREATE TABLE point_products(id TEXT);
   CREATE TABLE products(id TEXT,image TEXT); CREATE TABLE catalog_details(product TEXT,public_image TEXT);
   INSERT INTO products VALUES('1',NULL),('2','data:image/png;base64,'),('3','archived');
 CREATE TABLE orders(id TEXT,user_id TEXT,qty INTEGER,amount INTEGER,created INTEGER,state TEXT);
 INSERT INTO users VALUES('a','private@example.invalid',0,-1),('b',' Private@example.invalid ',NULL,0);
 INSERT INTO identities VALUES('missing');
 INSERT INTO orders VALUES('order','missing',0,1,10,'test');`);
 const env={AUTH_SECRET:'x'.repeat(32),TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'synthetic'};
 const run=Cookie=>onRequest({env,request:new Request('https://www.mujaprime.biz.id/api/recovery-schema-admin?audit=1',{headers:{Cookie,'X-Muja-Diagnostic':'1'}})});
 let calls=0;
 try{
  globalThis.fetch=async(_,options)=>{
   calls++;
   const results=JSON.parse(options.body).requests.filter(r=>r.type==='execute').map(({stmt})=>{
    assert.match(stmt.sql,/^(SELECT |PRAGMA table_info)/);
    const rows=db.prepare(stmt.sql).all().map(r=>Object.values(r).map(v=>({type:typeof v==='number'?'integer':'text',value:String(v)})));
    return {response:{result:{rows}}};
   });
   return Response.json({results});
  };
  assert.equal((await run('')).status,401);
  assert.equal((await run('muja_admin_session='+await createRecoverySession(env,'a',1))).status,401);
  assert.equal(calls,0);
  const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
  const r=await run(cookie),data=await r.json();
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(data.rewardTables,['legacy_point_history','point_products']);
  assert.deepEqual(data.inventory,{customers:2,points:0,nonzeroBalances:1,orders:1,historyRows:1,rewardProducts:0,embeddedImages:1,otherImages:1,emptyImages:1});
  assert.deepEqual(data.historyChecks,[{status:'conflict',records:1,linkedUsers:1,linkedOrders:1,sameOwner:0,negativeChanges:0}]);
  assert.deepEqual(data.audit,{missingIdentity:0,duplicateEmailGroups:1,orphanIdentities:1,balancesToReview:1,pointsToReview:1,orphanOrders:1,ordersToReview:1});
  assert.doesNotMatch(JSON.stringify(data),/example.invalid/);
  db.exec('DROP TABLE identities');
  assert.equal((await (await run(cookie)).json()).audit,null);
 }finally{db.close();globalThis.fetch=original;}
});
test('transaction hold stays active with recovery gates enabled',async()=>{
 for(const path of ['checkout','orders','payment','redeem','recovery-product-save','recovery-product-create','recovery-product-metadata']){
  const request=new Request('https://www.mujaprime.biz.id/api/'+path,{method:'POST',headers:{Origin:'https://www.mujaprime.biz.id'}});
  const r=await gate({request,env:{LEGACY_RECOVERY_ENABLED:'true',LEGACY_PILOT_ENABLED:'true'},next:()=>assert.fail(path)});
  assert.equal(r.status,503);assert.equal((await r.json()).checkoutEnabled,false);
 }
});
