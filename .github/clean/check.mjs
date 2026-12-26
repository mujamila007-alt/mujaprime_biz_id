import './simulation.mjs'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './clean.mjs'
import {Script} from 'node:vm'
import {createServer} from 'node:http'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
db.exec(readFileSync(new URL('./005.sql',import.meta.url),'utf8'))
const CLEAN_DB={
 prepare(sql){
  const s=db.prepare(sql)
  return {args:[],bind(...a){this.args=a;return this},first(){return s.get(...this.args)},all(){return {results:s.all(...this.args)}},run(){return {meta:s.run(...this.args)}}}
 },
 batch(ops){
  db.exec('BEGIN')
  try{const out=ops.map(o=>o.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}
 }
}
const origin='http://127.0.0.1:8371'
async function call(path,data,cookie='',status=200,source=origin){
 const body=data?JSON.stringify(data):undefined
 const response=await worker.fetch(new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,origin:source,'content-type':'application/json','content-length':String(body?.length||0)},body}),{CLEAN_DB})
 const out=await response.json()
 assert.equal(response.status,status,path+' '+JSON.stringify(out))
 return {...out,cookie:response.headers.get('set-cookie')?.split(';')[0]}
}
new Script(await (await worker.fetch(new Request(origin+'/app.js'),{CLEAN_DB})).text())
await call('admin-products',null,'',403)
await call('account',null,'',401)
const creds={email:'local@example.invalid',name:'Local',wa:'081234567899',password:crypto.randomUUID()}
const first=await call('register',creds)
await call('admin-panel?area=people',null,first.cookie,403)
await call('logout',{},first.cookie)
await call('account',null,first.cookie,401)
db.exec('INSERT INTO catalog_admins SELECT id FROM customers')
const {cookie}=await call('login',creds)
assert.equal((await call('account',null,cookie)).isAdmin,true)
const save=(data,status)=>call('admin-products',data,cookie,status)
const base={id:'',name:'Local',parent_id:'',method:'list2',active:1,price:0,stock:3,points:4,position:0,old_price:0,guide:'',demo:'',image:'',destination:'status-aktif'}
const parent=(await save(base)).id
const child={...base,method:'direct',parent_id:parent,price:1200}
const id=(await save(child)).id
await save({...child,stock:-1},400)
await save({...child,id:parent,parent_id:'',revision:1},409)
await save({...child,id},409)
await save({id:parent,revision:1,remove:true},409)
assert.equal((await call('catalog?parent='+parent)).products.length,1)
const line={id,qty:2,price:1}
const quote=(items,status)=>call('quote',{items},'',status)
const q=await quote([line])
assert.equal(q.total,2400)
assert.equal(q.points,8)
assert.equal((await quote([{id:parent,qty:1}])).valid,false)
assert.equal((await quote([{id,qty:4}])).total,null)
await quote([line,line],400)
await quote([{id,qty:-1}],400)
await call('quote',{items:[line]},'',403,'https://example.invalid')
await save({...base,id:parent,revision:1,active:0})
assert.equal((await quote([line])).valid,false)
await save({...base,id:parent,revision:2})
await save({...base,id:parent,revision:2},409)
const reward={name:'Local',note:'',image:'',points:'10',stock:'1',status:'Aktif'}
await call('admin-panel?area=rewards',reward,cookie)
await call('admin-panel?area=rewards',{...reward,status:'Nonaktif'},cookie)
assert.equal((await call('rewards')).rows.length,1)
assert.equal(db.prepare('SELECT count(*) n FROM orders').get().n,0)
db.prepare("INSERT INTO orders(id,customer_id,request_id,total,status) SELECT 'local',id,'local',2400,'paid' FROM customers").run()
db.prepare("INSERT INTO order_items VALUES('local',?,'Local',2,1200)").run(id)
assert.equal(JSON.parse((await call('account',null,cookie)).orders[0].lines)[0].qty,2)
assert.deepEqual((await call('top')).rows,[{name:'L***',count:1}])
const other=await call('register',{...creds,email:'other@example.invalid',wa:'081234567898'})
assert.equal((await call('account',null,other.cookie)).orders.length,0)
await call('admin-products',base,other.cookie,403)
await call('checkout',{},cookie,404)
// These checks run only against the private in-memory database above.
const webp='data:image/webp;base64,UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAFZQOCAYAAAAMAEAnQEqAQABAAIANCWkAANwAP77/VAA'
const mediaStatus=async(image,as='')=>(await worker.fetch(new Request(origin+image,{headers:{cookie:as}}),{CLEAN_DB})).status
const stockProduct={...child,parent_id:'',image:webp}
await save({...stockProduct,image:'data:image/webp;base64,AAAA'},400)
const asset=(await save(stockProduct)).id
const readImage=()=>db.prepare('SELECT image FROM products WHERE id=?').get(asset).image
const src=readImage()
assert.equal(await mediaStatus(src),200)
const linked=(await save({...stockProduct,image:src,active:0})).id
await save({...stockProduct,id:asset,revision:1,active:0})
const replaced=readImage()
assert.notEqual(src,replaced)
assert.equal(await mediaStatus(src),404)
assert.equal(await mediaStatus(src,cookie),200)
assert.equal(await mediaStatus(replaced),404)
await save({id:linked,revision:1,remove:true})
assert.equal(await mediaStatus(src,cookie),404)
await save({id:asset,revision:2,remove:true})
assert.equal(db.prepare('SELECT count(*) n FROM catalog_media').get().n,0)
await call('admin-products',base,cookie,403,'https://example.invalid')
await call('admin-panel?area=rewards',{...reward,points:'0'},cookie,400)
await call('admin-panel?area=canva',{name:'Local',wa:creds.wa,email:'',plan:'',note:'',start:'2026-02-30',end:'2026-03-01'},cookie,400)
db.exec("INSERT INTO payments(id,order_id,provider_ref,amount,status) VALUES('local','local','unique-ref',2400,'confirmed')")
assert.throws(()=>db.exec("INSERT INTO payments(id,order_id,provider_ref,amount,status) VALUES('again','local','unique-ref',2400,'confirmed')"),/UNIQUE/)
assert.throws(()=>db.exec("INSERT INTO orders SELECT 'again',customer_id,request_id,status,total,created_at FROM orders WHERE id='local'"),/UNIQUE/)
db.exec("INSERT INTO ledger(id,customer_id,reference,unit,amount) SELECT 'l1',customer_id,'order-local','points',8 FROM orders")
assert.throws(()=>db.exec("INSERT INTO ledger SELECT 'l2',customer_id,reference,unit,amount,created_at FROM ledger"),/UNIQUE/)
assert.equal((await call('account',null,cookie)).points,8)
assert.equal((await call('account',null,other.cookie)).points,0)
console.log('PASS media references, input validation, unique payment references, order requests and ledger credits')
for(const area of 'overview people orders logs ranking sections canva capcut vip rewards redeems installs chat'.split(' '))await call('admin-panel?area='+area,null,cookie)
console.log('PASS isolated Worker, auth, admin, quote, stock, rewards, customer isolation, transaction lock')
db.exec(readFileSync(new URL('./005.sql',import.meta.url),'utf8'))
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
const a=await call('account',null,cookie)
const profile={name:'Updated',wa:creds.wa,lang:'en',light:0,accent:5,avatar:webp,revision:0}
await call('profile',profile,cookie,403,'https://example.invalid')
await call('profile',{...profile,avatar:webp.slice(0,-8)},cookie,400)
await call('profile',profile,cookie)
await call('profile',{...profile,name:'Stale'},cookie,409)
const after=await call('account',null,cookie)
assert.equal(after.name,'Updated')
assert.equal(after.prefs.photo,1)
assert.equal(after.prefs.lang,'en')
assert.equal(after.email,a.email)
assert.equal((await call('account',null,other.cookie)).prefs,null)
assert.equal(await mediaStatus('/api/profile',other.cookie),404)
assert.equal(await mediaStatus('/api/profile',cookie),200)
await call('profile',{...profile,revision:1,avatar:undefined,accent:2,name:'Local'},cookie)
assert.equal((await call('account',null,cookie)).name,'Local')
const member={owner:a.accountId,name:'Local',wa:creds.wa,email:'',start:'2026-01-01',end:'2026-12-31',plan:'Test',note:''}
for(const area of ['canva','capcut']){
 const path='admin-panel?area='+area
 await call(path,member,other.cookie,403)
 await call(path,member,cookie)
 const row=(await call(path,null,cookie)).rows[0]
 await call(path,row,cookie)
 await call(path,row,cookie,409)
 assert.equal((await call('account',null,other.cookie)).memberships.length,0)
 assert.ok((await call('account',null,cookie)).memberships.some(x=>x.area===area))
}
assert.ok((await call('catalog?q=Local')).products.some(p=>p.id===id))
await call('install',{event:'click'})
await call('install',{event:'unexpected'},'',400)
await call('redeem',{},cookie,404)
await call('payment',{},cookie,404)
console.log('PASS V5 account, revision conflicts, photo privacy, membership, search and lock')

if(process.env.GITHUB_ACTIONS==='true'||process.argv.includes('--serve')){
 const {browser,page}=await import('./browser.mjs')
 const server=createServer(async(req,res)=>{
 if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(req.url.startsWith('/test-ui?')){res.setHeader('Content-Type','text/html');return res.end(page)}
 const chunks=[]
 for await(const chunk of req)chunks.push(chunk)
 const response=await worker.fetch(new Request(origin+req.url,{headers:req.headers,method:req.method,body:chunks.length?Buffer.concat(chunks):undefined}),{CLEAN_DB})
 const headers=new Headers(response.headers); headers.set('Content-Security-Policy',(response.headers.get('Content-Security-Policy')||'').replace("frame-ancestors 'none'","frame-ancestors 'self'"))
 res.writeHead(response.status,Object.fromEntries(headers));res.end(Buffer.from(await response.arrayBuffer()))
}).listen(8371,'127.0.0.1')

 if(process.env.GITHUB_ACTIONS==='true')await browser(server)
}
