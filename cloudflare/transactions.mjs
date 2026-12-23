import fs from 'node:fs'
import assert from 'node:assert/strict'
import {timingSafeEqual,randomUUID} from 'node:crypto'
globalThis.crypto.subtle.timingSafeEqual=timingSafeEqual
const source=fs.readFileSync('cloudflare.mjs','utf8').replace('let access;', 'let access={value:"test",expires:Infinity};').replace('return new Map([[\'/api/health\'', 'return new Map([["test", {members,shop}], [\'/api/health\'')
const mod=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {services,api}').toString('base64'))
const db=new Map(), email='demo@example.invalid', member='customer', root='projects/shoppe-muja-prime/databases/(default)/documents/'
const env={FIREBASE_SERVICE_ACCOUNT_JSON:'mock',AUTH_SECRET:randomUUID(),ADMIN_PASSWORD:randomUUID(),MP_ENABLE_WRITES:'yes',DB:{prepare(sql){assert.match(sql,/^SELECT/);return {bind:()=>({first:async()=>({status:'active',email,session_version:1,registration_id:member})})}}},IMAGES:{}}
const {members}=mod.services(env,{}).get('test')
let commits=0,rollbacks=0
const cookie=members.memberSessionCookie(members.createMemberSession(email,member)).split(';')[0]
function add(path,fields){db.set(root+path,{name:root+path,fields:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))})}
add('registrations/customer',{email,name:'Tester',poin:100})
add('products/p1',{name:'Demo',price:5000,status:'active',stock:1})
add('poin_products/gift',{name:'Hadiah',cost:25,status:'active',stock:1})
globalThis.fetch=async(url,args)=>{
 assert.ok(url.startsWith('https://firestore.googleapis.com/v1/'+root.slice(0,-1)))
 const body=JSON.parse(args.body)
 if(url.endsWith(':beginTransaction'))return Response.json({transaction:'test'})
 if(url.endsWith(':batchGet')){
  const name=body.documents[0]
  return Response.json([db.has(name)?{found:db.get(name)}:{missing:name}])
 }
 if(url.endsWith(':commit')){
  assert.equal(body.transaction,'test')
  for(const w of body.writes){
   if(w.currentDocument)assert.equal(w.currentDocument.exists,db.has(w.update.name))
   const fields={...db.get(w.update.name)?.fields,...w.update.fields}
   db.set(w.update.name,{name:w.update.name,fields})
  }
  commits++
  return Response.json({})
 }
 if(url.endsWith(':rollback')){rollbacks++;return Response.json({})}
 throw Error('unknown mock endpoint')
}
const origin='https://www.mujaprime.biz.id'
const send=(body,c=cookie)=>mod.api(new Request(origin+'/api/db',{method:'POST',headers:{origin,cookie:c,'Content-Type':'application/json','x-muja-shop':'1'},body:JSON.stringify(body)}),env,{})
const check={action:'shop:check',productId:'p1',price:5000}
assert.equal((await send(check,'')).status,401)
assert.equal((await send(check)).status,200)
assert.equal((await send({...check,price:100})).status,409)
const img=Buffer.alloc(300);img[0]=255;img[1]=216;img[2]=255;img.writeUInt16BE(65535-38,298)
const purchase={...check,action:'shop:checkout',method:'dana',checkoutId:randomUUID(),proof:'data:image/jpeg;base64,'+img.toString('base64')}
const first=await send(purchase)
assert.equal(first.status,200)
assert.equal((await (await send(purchase)).json()).repeat,true)
assert.equal([...db.keys()].filter(x=>x.startsWith(root+'orders/')).length,1)
const redeem={action:'member:redeem-points',productId:'gift'}
assert.equal((await send(redeem)).status,200)
assert.equal(db.get(root+'registrations/customer').fields.poin.integerValue,'75')
assert.equal((await send(redeem)).status,409)
assert.equal(rollbacks,1)
assert.equal([...db.keys()].filter(x=>x.startsWith(root+'poin_redeems/')).length,1)
console.log('PASS: missing session, valid price, changed price, checkout, duplicate checkout, redeem, empty stock, rollback. Simulated commits:',commits)
