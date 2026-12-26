import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './clean.mjs'
import {Script} from 'node:vm'
import {createServer} from 'node:http'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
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
for(const area of 'overview people orders logs ranking sections canva capcut vip rewards redeems installs chat'.split(' '))await call('admin-panel?area='+area,null,cookie)
console.log('PASS isolated Worker, auth, admin, quote, stock, rewards, customer isolation, transaction lock')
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
