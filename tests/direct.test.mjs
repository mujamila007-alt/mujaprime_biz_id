import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {catalog} from '../edge/catalog.mjs'
import {transact} from '../edge/business.mjs'
import {route} from '../edge/router.mjs'
const sql=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const site='https://www.mujaprime.biz.id'
function setup(){
 const db=new DatabaseSync(':memory:')
 db.exec(sql('lab/schema.sql')+sql('operations/business.sql')+sql('operations/sessions.sql'))
 db.exec(`INSERT INTO users(id,name,points) VALUES ('u','User',50);

 INSERT INTO mp_member_bindings VALUES('u','sub',1);
 INSERT INTO products(id,name,kind,price,stock,active,parent) VALUES
 ('group','Collection','group',0,0,1,NULL),('child','Item','single',500,2,1,'group'),('off','Hidden','single',100,1,0,NULL);
 INSERT INTO catalog_details(product,sold,reward,public_fields) VALUES('group',0,0,'{"secret":"hidden"}'),('child',1,5,'{}');
 INSERT INTO vouchers VALUES('sale',100,500,1,unixepoch()+500);`)
 const execute=async({sql,args})=>{
   const stmt=db.prepare(sql)
   return stmt.columns().length?{rows:stmt.all(...args)}:{rowsAffected:stmt.run(...args).changes}
 }
 const client={execute,async transaction(mode){
   assert.equal(mode,'write')
   db.exec('BEGIN IMMEDIATE')
   return {execute,commit:()=>db.exec('COMMIT'),rollback:()=>db.exec('ROLLBACK'),close(){}}
 }}
 const d1={prepare:q=>({bind:(...args)=>({
   first:()=>db.prepare(q).get(...args),run:()=>({meta:db.prepare(q).run(...args)})
 })}),batch:ops=>{
   db.exec('BEGIN')
   try{const results=ops.map(o=>o.run());db.exec('COMMIT');return results}
   catch(e){db.exec('ROLLBACK');throw e}
 }}
 return {client,db,env:{MP_SCOPE:'production',MEMBER_DB:d1,MP_GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com'}}
}
test('storefront query and detail use active records, no private fields or invisible children',async()=>{
 const {db,client,env}=setup()
 const body=JSON.stringify({action:'query',collection:'products',filters:[{field:'status',op:'==',value:'active'}]})
 const req=()=>new Request(site+'/api/db',{method:'POST',body,headers:{'Content-Type':'application/json','Content-Length':String(body.length)}})
 assert.equal((await route(req(),env,{client:()=>client})).status,503)
 env.CATALOG_READY='yes'
 const response=await route(req(),env,{client:()=>client})
 const {docs}=await response.json()
 assert.deepEqual(docs.map(x=>x.id),['group'])
 assert.equal(docs[0].data.secret,undefined)
 const detail=()=>catalog(client,{action:'getDoc',collection:'collection_items',id:'child'})
 assert.equal((await detail()).doc.data.price,500)
 db.exec("UPDATE products SET active=0 WHERE id='group'")
 assert.equal((await detail()).doc.exists,false)
 await assert.rejects(catalog(client,{action:'getDoc',collection:'orders',id:'child'}))
})
test('cart, checkout, voucher, points and retries commit exactly once',async()=>{
 const {db,client,env}=setup()
 const auth=await route(new Request(site+'/api/mp-session',{method:'POST',headers:{origin:site,authorization:'Bearer a.b.c'}}),env,{
   verify:async(_,aud)=>({sub:'sub',aud,iss:'accounts.google.com',email_verified:true,exp:Math.floor(Date.now()/1000)+300})
 })
 const token=auth.headers.get('set-cookie').split(';')[0].split('=')[1]
 const input={action:'checkout',product:'child',key:'order001',qty:1,voucher:'sale',points:10}
 const run=x=>transact(client,env.MEMBER_DB,token,{...input,...x})
 await run({action:'cart'})
 await assert.rejects(run({points:60}))
 assert.equal(db.prepare('SELECT remaining FROM vouchers').get().remaining,1)
 const id=await run()
 assert.equal(db.prepare('SELECT count(*) n FROM cart_items').get().n,0)
 await run({action:'cart'})
 assert.equal(await run(),id)
 await assert.rejects(run({qty:2}))
 db.exec("UPDATE mp_member_bindings SET active=0")
 await assert.rejects(run({action:'cart',qty:0}))
 assert.deepEqual([...db.prepare(`SELECT amount,stock,users.points AS current_points,remaining,ledger.points AS delta,cart_items.qty
   FROM orders,products,users,vouchers,ledger,cart_items WHERE products.id='child'`).all()].map(Object.values),[[390,1,40,0,-10,1]])
})
test('same-origin login, refresh, expiry enforcement, logout and member disable',async()=>{
 const {db,env}=setup()
 let subject='sub',exp=Math.floor(Date.now()/1000)+900
 const verify=async(_,aud)=>({sub:subject,aud,iss:'accounts.google.com',exp,email_verified:true})
 const call=(method,cookie='',origin=site)=>route(new Request(site+'/api/mp-session',{method,headers:{origin,cookie,authorization:'Bearer a.b.c'}}),env,{verify})
 const issue=async cookie=>{
   const r=await call('POST',cookie)
   assert.equal(r.status,200)
   assert.match(r.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Strict/)
   return r.headers.get('set-cookie').split(';')[0]
 }
 assert.equal((await call('POST','','https://invalid.example')).status,403)
 const first=await issue()
 subject='unknown'
 assert.equal((await call('POST',first)).status,401)
 subject='sub'
 assert.equal((await call('GET',first)).status,200)
 const rotated=await issue(first)
 assert.equal((await call('GET',first)).status,401)
 await call('DELETE',rotated)
 assert.equal((await call('GET',rotated)).status,401)
 const third=await issue()
 db.exec('UPDATE mp_member_bindings SET active=0; UPDATE mp_member_bindings SET active=1')
 assert.equal((await call('GET',third)).status,401)
 exp=1
 assert.equal((await call('POST')).status,401)
})
test('R2 only serves public images and never routes API errors to HTML',async()=>{
 const {env}=setup()
 const key='a'.repeat(64)+'.webp'
 env.PUBLIC_MEDIA={get:k=>k==='products/'+key?{body:'data',httpMetadata:{contentType:'image/webp'},httpEtag:'"test"'}:null}
 env.ASSETS={fetch:()=>new Response('store')}
 const get=path=>route(new Request(site+path),env,{})
 assert.equal((await get('/media/receipts/'+key)).status,404)
 assert.equal((await get('/media/products/'+key)).status,200)
 assert.equal((await get('/api/unknown')).status,503)
 assert.equal(await (await get('/')).text(),'store')
})


test('edge health reports readiness booleans without exposing credentials',async()=>{
 const {env}=setup()
 env.CATALOG_READY='yes'
 env.TURSO_URL='https://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io'
 env.TURSO_READ_TOKEN='test-secret-must-not-leak'
 env.PUBLIC_MEDIA={get:async()=>null}
 env.ASSETS={fetch:async()=>new Response('ok')}
 const response=await route(new Request(site+'/api/edge-health'),env,{})
 assert.equal(response.status,200)
 assert.equal(response.headers.get('cache-control'),'private, no-store')
 const body=await response.json()
 assert.equal(body.ok,true)
 assert.equal(body.checks.tursoReadToken,true)
 assert.equal(JSON.stringify(body).includes('test-secret-must-not-leak'),false)
 assert.equal((await route(new Request(site+'/api/edge-health',{method:'POST'}),env,{})).status,405)
})
