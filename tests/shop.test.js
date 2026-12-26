import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {shop} from '../functions/_shop.js';
import {createAdminToken} from '../functions/_admin-auth.js';
import {onRequest} from '../functions/api/_middleware.js';

function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../scripts/shop.sql',import.meta.url),'utf8'));
 db.exec(`CREATE TABLE shop_offers(id TEXT,name TEXT,price INTEGER,units INTEGER,enabled INTEGER);
 INSERT INTO shop_offers VALUES('p','Paket',10000,1,1);`);
 const DB={prepare:s=>({bind:(...a)=>({first:()=>db.prepare(s).get(...a),all:()=>({results:db.prepare(s).all(...a)}),run:()=>db.prepare(s).run(...a)}),all:()=>({results:db.prepare(s).all()})})};
 const env={DB,SHOP:DB,SHOP_ENABLED:'true',SHOP_SIGNUP_ENABLED:'true',SHOP_CHECKOUT_ENABLED:'true',TRANSACTION_HOLD:'false',SHOP_TRANSFER_INFO:'Simulasi',LEGACY_RECOVERY_ENABLED:'true',AUTH_SECRET:crypto.randomUUID(),GOOGLE_CLIENT_ID:'demo'};
 async function call(body,cookie='',query=''){
  const origin='https://www.mujaprime.biz.id';
  const request=new Request(origin+'/api/shop'+query,{method:body?'POST':'GET',headers:{Origin:origin,Cookie:cookie,'CF-Connecting-IP':'192.0.2.1','X-Muja-Google':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const ctx={env,request};
  const r=await onRequest({...ctx,next:()=>shop(ctx,async(_,credential)=>({email:credential+'@example.test',sub:credential,email_verified:true}),async(_,id)=>db.prepare("SELECT * FROM shop_offers WHERE id=? AND enabled=1").get(id))});
  return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
 }
 async function join(credential){
  const challenge=await call({action:'challenge'});
  const r=await call({action:'register',nonce:challenge.body.nonce,credential,name:credential},challenge.cookie);
  assert.equal(r.status,200);
  return r.cookie;
 }
 const admin=async()=>'muja_admin_session='+await createAdminToken(env,'admin@example.test');
 return {call,env,join,admin,db};
}
const order=()=>({action:'order',id:crypto.randomUUID(),product:'p',price:10000});
test('default hold and disabled registration',async()=>{
 const {call,env}=fixture();env.SHOP_ENABLED='false';
 assert.equal((await call(order())).body.code,'RECOVERY_WRITE_HOLD');
 env.SHOP_ENABLED='true';env.SHOP_SIGNUP_ENABLED='false';
 const c=await call({action:'challenge'});
 assert.equal((await call({action:'register',nonce:c.body.nonce,credential:'a',name:'a'},c.cookie)).status,403);
});
test('registration, price check, idempotent order, last unit and isolation',async()=>{
 const {call,join,env}=fixture(),a=await join('a'),b=await join('b'),o=order();
 assert.equal((await call({...o,price:1},a)).status,409);
 delete env.TRANSACTION_HOLD;
 assert.equal((await call(o,a)).status,403);
 env.TRANSACTION_HOLD='false';
 assert.equal((await call(o,a)).status,200);
 assert.equal((await call(o,a)).body.id,o.id);
 assert.equal((await call(order(),b)).status,409);
 assert.deepEqual((await call(null,b)).body.orders,[]);
 assert.equal((await call(null,a)).body.orders.length,1);
 assert.equal((await call(null,a,'?admin=1')).status,403);
 await call({action:'logout'},a);
 assert.equal((await call(null,a)).body.user,null);
});
test('only admin can review, no duplicate receipt or double approval',async()=>{
 const {call,join,admin,db}=fixture(),a=await join('a'),o=order(),ad=await admin();
 db.exec('UPDATE shop_offers SET units=2');
 await call(o,a);
 const approval={action:'review',id:o.id,state:'paid',amount:10000,receipt:'DEMO-123'};
 assert.equal((await call(approval,a)).status,403);
 assert.equal((await call(null,ad,'?admin=1')).body.queue.length,1);
 assert.equal((await call({...approval,amount:1},ad)).status,409);
 assert.equal((await call(approval,ad)).status,200);
 assert.equal((await call(approval,ad)).status,409);
 assert.equal((await call(null,a)).body.orders[0].state,'paid');
 const next=order();assert.equal((await call(next,a)).status,200);
 assert.equal((await call({...approval,id:next.id},ad)).status,409);
 assert.equal((await call({...approval,id:next.id,state:'cancelled'},ad)).status,200);
 assert.equal((await call(order(),a)).status,200);
});
test('returning Google member keeps own order history without new signup',async()=>{
 const {call,join,env}=fixture(),a=await join('a'),o=order();
 await call(o,a);
 await call({action:'logout'},a);
 env.SHOP_SIGNUP_ENABLED='false';
 const c=await call({action:'challenge'});
 const login=await call({action:'login',nonce:c.body.nonce,credential:'a'},c.cookie);
 assert.equal(login.status,200);
 assert.equal((await call(null,login.cookie)).body.orders[0].id,o.id);
});
test('shop switch, transfer instructions and explicit release all required',async()=>{
 const {call,join,env}=fixture(),a=await join('a');
 env.TRANSACTION_HOLD='true';
 assert.equal((await call(order(),a)).status,403);
 env.TRANSACTION_HOLD='false';env.SHOP_TRANSFER_INFO='';
 assert.equal((await call(order(),a)).status,403);
 env.SHOP_TRANSFER_INFO='Simulasi';env.SHOP_CHECKOUT_ENABLED='false';
 assert.equal((await call(order(),a)).status,403);
});
test('offer presented from active inventory, hidden once reserved',async()=>{
 const {call,join}=fixture();
 assert.equal((await call(null,'','?product=p')).body.offer.price,10000);
 const user=await join('ana');
 assert.equal((await call(order(),user)).status,200);
 assert.equal((await call(null,'','?product=p')).body.offer,null);
 assert.equal((await call(null,user)).body.transfer,'Simulasi');
});
