import './simulation.mjs'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker,{validWebp} from './clean.mjs'
import {Script} from 'node:vm'
import {createServer} from 'node:http'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
db.exec(readFileSync(new URL('./005.sql',import.meta.url),'utf8'))
for(let i=0;i<2;i++)db.exec(readFileSync(new URL('./007.sql',import.meta.url),'utf8'))
for(let i=0;i<2;i++)db.exec(readFileSync(new URL('./008.sql',import.meta.url),'utf8'))
const CLEAN_DB={
 prepare(sql){
  const s=db.prepare(sql)
  return {args:[],bind(...a){this.args=a;return this},first(){return s.get(...this.args)},all(){return {results:s.all(...this.args)}},run(){return {meta:s.run(...this.args)}}}
 },
 batch(ops){
  db.exec('SAVEPOINT batch_ops')
  try{const out=ops.map(o=>o.run());db.exec('RELEASE batch_ops');return out}catch(e){db.exec('ROLLBACK TO batch_ops; RELEASE batch_ops');throw e}
 }
}
const ADMIN_PASSWORD=crypto.randomUUID(),env={CLEAN_DB,ADMIN_PASSWORD}
const origin='http://127.0.0.1:8371'
const jobs=[]
async function call(path,data,cookie='',status=200,source=origin){
 const body=data?JSON.stringify(data):undefined
 const response=await worker.fetch(new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,origin:source,'content-type':'application/json','content-length':String(body?.length||0)},body}),env,{waitUntil:p=>jobs.push(p)})
 const out=await response.json()
 assert.equal(response.status,status,path+' '+JSON.stringify(out))
 return {...out,cookie:response.headers.get('set-cookie')?.split(';')[0]}
}
new Script(await (await worker.fetch(new Request(origin+'/app.js'),env)).text())
await call('admin-products',null,'',403)
await call('account',null,'',401)
const creds={email:'local@example.invalid',name:'Local',wa:'081234567899',password:crypto.randomUUID()}
const first=await call('register',creds)
{
 db.exec(readFileSync(new URL('./009.sql',import.meta.url),'utf8'))
 db.exec('SAVEPOINT google_test')
 const original=globalThis.fetch
 const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
 const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'test',use:'sig',alg:'RS256'}
 const photoURL='https://lh3.googleusercontent.com/a/fixture'
 const avatarBytes=Buffer.from('UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAFZQOCAYAAAAMAEAnQEqAQABAAIANCWkAANwAP77/VAA','base64')
 globalThis.fetch=async url=>{
  if(url===photoURL)return new Response(avatarBytes,{headers:{'Content-Type':'image/webp'}})
  assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs')
  return Response.json({keys:[jwk]})
 }
 try{
  const google='google/login'
  const begin=()=>call('google/start',{})
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
  async function sign(start,overrides={}){
   const now=Math.floor(Date.now()/1000)
   const msg=encode({kid:'test',alg:'RS256'})+'.'+encode({sub:'100001',iss:'https://accounts.google.com',aud:start.clientId,nonce:start.nonce,email_verified:true,email:creds.email,iat:now,exp:now+600,...overrides})
   const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,Buffer.from(msg))
   return msg+'.'+Buffer.from(sig).toString('base64url')
  }
  await call('google/start',{},'',403,'https://example.invalid')
  const start=await begin(),credential=await sign(start)
  const secondTab=await call('google/start',{},start.cookie)
  assert.equal(secondTab.cookie,start.cookie)
  assert.notEqual(secondTab.nonce,start.nonce)
  await call(google,{credential},(await begin()).cookie,400)
  assert.equal((await call(google,{credential},secondTab.cookie)).action,'link')
  for(const claims of [{aud:'wrong'},{iat:1},{nonce:'wrong'},{email_verified:false},{iss:'wrong'},{exp:1}])await call(google,{credential:await sign(start,claims)},start.cookie,400)
  await call(google,{credential:credential+'xx'},start.cookie,400)
  await call(google,{credential},'',400)
  assert.equal((await call(google,{credential},start.cookie)).action,'link')
  await call(google,{credential,action:'link',password:crypto.randomUUID()},start.cookie,400)
  const linked=await call(google,{credential,action:'link',password:creds.password},start.cookie)
  assert.equal((await call('account',null,linked.cookie)).email,creds.email)
  await call(google,{credential},start.cookie,400)
  const again=await begin()
  await call(google,{credential:await sign(again,{sub:'another'})},again.cookie,400)
  const login=await call(google,{credential:await sign(again)},again.cookie)
  assert.equal((await call('account',null,login.cookie)).email,creds.email)
  const newer=await begin(),email='google@example.invalid'
  for(const [email,sub,hd,wa] of [['test.member@gmail.com','900001',undefined,'081288887777'],['member@workspace.invalid','900002','workspace.invalid','081288887778']]){
   const password=crypto.randomUUID()
   const original=await call('register',{...creds,email,password,wa})
   const prior=await call('account',null,original.cookie)
   db.prepare("INSERT INTO ledger(id,customer_id,reference,unit,amount) VALUES(?,?,?,'points',47)").run(sub,prior.accountId,'fixture/'+sub)
   const challenge=await begin()
   const claims={sub,email:email.toUpperCase(),hd,name:'Different name'}
   await call(google,{credential:await sign(challenge,{...claims,email_verified:false})},challenge.cookie,400)
   const proof=await sign(challenge,claims)
   const direct=await call(google,{credential:proof},challenge.cookie)
   assert.ok(direct.ok&&direct.cookie&&!direct.action)
   const existing=await call('account',null,direct.cookie)
   assert.equal(existing.accountId,prior.accountId)
   assert.equal(existing.points,47)
   assert.equal(existing.wa,prior.wa)
   assert.equal(existing.name,prior.name)
   await call(google,{credential:proof},challenge.cookie,400)
   const repeat=await begin()
   await call(google,{credential:await sign(repeat,{...claims,sub:sub+'9'})},repeat.cookie,400)
   const allowed=await call(google,{credential:await sign(repeat,claims)},repeat.cookie)
   assert.equal((await call('account',null,allowed.cookie)).accountId,prior.accountId)
   await call('login',{email,password})
  }
  console.log('PASS Gmail and Workspace direct sign-in, original account, balance, password and subject protection')
  const claims={email,sub:'100002',name:'Nama dari Google',picture:photoURL}
  const token=await sign(newer,claims)
  const preview=await call(google,{credential:token},newer.cookie)
  assert.equal(preview.action,'register')
  assert.equal(preview.name,claims.name)
  assert.equal(preview.picture,photoURL)
  const signup={credential:token,action:'register',wa:'081299991111'}
  await call(google,{...signup,wa:''},newer.cookie,400)
  await call(google,{...signup,wa:creds.wa},newer.cookie,409)
  const registered=await call(google,signup,newer.cookie)
  const account=await call('account',null,registered.cookie)
  assert.equal(account.email,email)
  assert.equal(account.googleOnly,true)
  assert.equal(account.name,claims.name)
  assert.equal(account.wa,'6281299991111')
  assert.equal(account.prefs.photo,1)
  const image=await worker.fetch(new Request(origin+'/api/profile',{headers:{cookie:registered.cookie}}),env)
  assert.equal(image.headers.get('Content-Type'),'image/webp')
  assert.deepEqual(Buffer.from(await image.arrayBuffer()),avatarBytes)
  await call('login',{email,password:creds.password},'',400)
  const revisit=await begin()
  const signedIn=await call(google,{credential:await sign(revisit,claims)},revisit.cookie)
  assert.equal((await call('account',null,signedIn.cookie)).accountId,account.accountId)
  const noPhoto=await begin()
  const another=await sign(noPhoto,{sub:'100003',email:'no-photo@example.invalid',picture:'https://lh3.googleusercontent.com.example.invalid/a'})
  const other=await call(google,{...signup,credential:another,name:'Ignored',password:creds.password,wa:'081299991112'},noPhoto.cookie)
  const fallback=await call('account',null,other.cookie)
  assert.equal(fallback.name,'no-photo')
  assert.equal(fallback.prefs,null)
  await call('login',{email:fallback.email,password:creds.password},'',400)
  db.prepare("UPDATE profiles SET verifier='deleted' WHERE customer_id=(SELECT id FROM customers WHERE email=?)").run(email)
  const deleted=await begin()
  await call(google,{credential:await sign(deleted,{email,sub:'100002'})},deleted.cookie,400)
  console.log('PASS Google identity, linking, sessions, registration, replay, deleted members')
 }finally{globalThis.fetch=original;db.exec('ROLLBACK TO google_test; RELEASE google_test')}
}
await call('admin-panel?area=people',null,first.cookie,403)
await call('logout',{},first.cookie)
await call('account',null,first.cookie,401)
db.exec('INSERT INTO catalog_admins SELECT id FROM customers')
const customer=(await call('login',creds)).cookie
const before=db.prepare('SELECT * FROM customers').all()
for(let i=0;i<2;i++)db.exec(readFileSync(new URL('./006.sql',import.meta.url),'utf8'))
assert.deepEqual(db.prepare('SELECT * FROM customers').all(),before)
assert.equal('isAdmin' in await call('account',null,customer),false)
await call('admin-products',null,customer,403)
await call('admin-panel?area=people',null,customer,403)
const pass={password:ADMIN_PASSWORD}
await call('admin-login',pass,'',403,'https://example.invalid')
await call('admin-login',null,'',405)
await call('admin-login',{password:'incorrect'},'',401)
await call('admin-session',null,customer,401)
await call('admin-session',null,'__Host-mpadmin='+'0'.repeat(64),401)
const missing=await worker.fetch(new Request(origin+'/api/admin-login',{method:'POST'}),{CLEAN_DB})
assert.equal(missing.status,503)
const attempt=()=>worker.fetch(new Request(origin+'/api/admin-login',{method:'POST',headers:{origin,'content-length':'16','content-type':'application/json','CF-Connecting-IP':'192.0.2.8'},body:'{"password":"x"}'}),env)
const attempts=await Promise.all(Array.from({length:12},attempt))
assert.equal(attempts.filter(x=>x.status===429).length,4)
assert.equal(attempts.filter(x=>x.status===401).length,8)
for(const [type,length,status] of [["text/plain",2,415],["application/json",5000,413]]){
 const result=await worker.fetch(new Request(origin+"/api/admin-login",{method:"POST",headers:{origin,"content-type":type,"content-length":String(length)},body:"{}"}),env)
 assert.equal(result.status,status)
}
const old=(await call('admin-login',pass)).cookie
db.exec('UPDATE admin_sessions SET expires=unixepoch()-1')
await call('admin-session',null,old,401)
await call('admin-products',null,old,403)
const {cookie}=await call('admin-login',pass)
assert.match(cookie,/^__Host-mpadmin=[0-9a-f]{64}$/)
assert.notEqual(db.prepare('SELECT digest FROM admin_sessions').get().digest,cookie.split('=')[1])
await call('account',null,cookie,401)
const both=customer+'; '+cookie
await call('account',null,both)
await call('admin-session',null,both)
const pushRoute='admin-panel?area=push'
await call(pushRoute,null,customer,403)
assert.equal((await call(pushRoute,null,cookie)).available,false)
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
const publicKey=Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url')
env.MP_WEB_PUSH=JSON.stringify({privateKey:await crypto.subtle.exportKey('jwk',pair.privateKey),publicKey})
const subscription={action:'enable',publicKey,endpoint:'https://updates.push.services.mozilla.com/wpush/v2/local-only'}
const pushPage=await worker.fetch(new Request(origin+'/admin/push.js'),env)
assert.equal(pushPage.headers.get('service-worker-allowed'),'/admin/')
const swText=await pushPage.text()
new Script(swText)
assert.ok(!swText.includes('caches.')&&!swText.includes(env.MP_WEB_PUSH))
await call(pushRoute,subscription,customer,403)
await call(pushRoute,subscription,cookie,403,'https://example.invalid')
await call(pushRoute,{...subscription,endpoint:'https://example.invalid/wpush/v2/local'},cookie,400)
assert.deepEqual(Object.keys(await call(pushRoute,null,cookie)).sort(),['active','available','cookie','publicKey'])
const temp=(await call('admin-login',pass)).cookie
await call(pushRoute,subscription,temp)
assert.equal((await call(pushRoute,null,temp)).active,true)
await call('admin-logout',{},customer+'; '+temp,403,'https://example.invalid')
await call('admin-logout',{},customer+'; '+temp)
await call('admin-session',null,temp,401)
assert.equal(db.prepare("SELECT count(*) n FROM admin_records WHERE area='admin_push'").get().n,0)
await call(pushRoute,subscription,cookie)
await call(pushRoute,{action:'disable'},cookie)
assert.equal((await call(pushRoute,null,cookie)).active,false)
await call('account',null,customer)
const another=(await call('login',creds)).cookie
await call('logout',{},another+'; '+cookie)
await call('admin-session',null,cookie)
await call('account',null,another,401)
for(const route of ['/app.js','/admin/','/payment/']){
 const pageResponse=await worker.fetch(new Request(origin+route),env)
 assert.equal(pageResponse.status,200)
 assert.equal(pageResponse.headers.get('cache-control'),'no-store')
 const content=await pageResponse.text()
 assert.ok(!content.includes(ADMIN_PASSWORD)&&!content.includes('isAdmin'))
}
console.log('PASS V5.1 independent auth, legacy grant ignored, concurrent throttling, session expiry, independent logout, additive migration')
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
{
 const listing=async()=> (await call('catalog?listing=1')).products
 const row=(await listing()).find(x=>x.id===parent)
 assert.equal(row.stock,3)
 assert.deepEqual(row.variants,['Local'])
 assert.ok(!(await listing()).some(x=>x.id===id))
 db.exec('SAVEPOINT listing')
 try{
  const redirect=async(path,expected)=>{
   const res=await worker.fetch(new Request(origin+path),env)
   assert.equal(res.status,302)
   assert.equal(res.headers.get('location'),origin+expected)
  }
  for(const route of ['list-produk','list-produk-2.html','list-produk.html'])await redirect('/'+route+'?group='+parent,'/?parent='+parent)
  await redirect('/detail-produk.html?id='+id+'&next=https://example.invalid','/?parent='+parent+'&item='+id)
  await redirect('/detail-produk?id='+parent,'/?parent='+parent)
  for(const bad of ['','%2F%2Fbad',id+'&id='+parent,'missing'])await redirect('/detail-produk.html?id='+bad,'/semua-produk/')
  db.prepare('UPDATE products SET active=0 WHERE id=?').run(parent)
  await redirect('/detail-produk.html?id='+id,'/semua-produk/')
  db.prepare('UPDATE products SET active=1 WHERE id=?').run(parent)
  const variant=crypto.randomUUID(),direct=crypto.randomUUID()
  const insert=db.prepare("INSERT INTO products (id,parent_id,name,method,price,stock,points,active) VALUES (?,?,?,'direct',?,1,0,1)")
  insert.run(variant,parent,'Local B',800)
  insert.run(direct,null,'Local C',950)
  await redirect('/detail-produk.html?id='+direct,'/?item='+direct)
  assert.equal((await listing()).find(x=>x.id===parent).price,800)
  assert.equal((await listing()).find(x=>x.id===direct).price,950)
  db.prepare('UPDATE products SET active=0 WHERE id=?').run(variant)
  assert.equal((await listing()).find(x=>x.id===parent).price,1200)
  db.prepare('UPDATE products SET active=0 WHERE id=?').run(id)
  await redirect('/detail-produk.html?id='+id,'/semua-produk/')
  const empty=(await listing()).find(x=>x.id===parent)
  assert.equal(empty.stock,0)
  assert.deepEqual(empty.variants,[])
 }finally{db.exec('ROLLBACK TO listing; RELEASE listing')}
}
const line={id,qty:2,price:1}
const quote=(items,status)=>call('quote',{items},'',status)
const q=await quote([line])
assert.equal(q.transactionHold,true)
assert.equal(q.methods,undefined)
for(const path of ['payment/proof','payment/cancel'])await call(path,{},customer,404)
assert.equal(q.total,2400)
assert.equal(q.lines[0].parent_id,parent)
assert.equal(q.lines[0].image,'')
assert.ok(!('destination' in q.lines[0]))
{
 db.exec('SAVEPOINT cart_image')
 try{
  db.prepare('UPDATE products SET image=? WHERE id=?').run('/media/'+id,id)
  assert.equal((await quote([{...line,image:'untrusted'}])).lines[0].image,'/media/'+id)
  db.prepare('UPDATE products SET active=0 WHERE id=?').run(parent)
  const hidden=await quote([line])
  assert.equal(hidden.valid,false)
  assert.deepEqual(hidden.lines,[{id,qty:2,available:false}])
 }finally{db.exec('ROLLBACK TO cart_image; RELEASE cart_image')}
}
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
{
 for(const route of ['/tukar-point','/tukar-point/','/tukar-point/index.html']){
  const res=await worker.fetch(new Request(origin+route),env)
  assert.equal(res.status,302)
  assert.equal(res.headers.get('location'),origin+'/tukar-poin/')
 }
 db.exec('SAVEPOINT gift_sort')
 try{
  for(const points of [25,3])db.prepare("INSERT INTO admin_records(id,area,payload) VALUES(?,'rewards',?)").run('gift-'+points,JSON.stringify({...reward,points:String(points),stock:'0'}))
  const {rows}=await call('rewards')
  assert.deepEqual(rows.map(x=>x.points),[3,10,25])
  assert.equal(rows[0].stock,0)
 }finally{db.exec('ROLLBACK TO gift_sort; RELEASE gift_sort')}
}
assert.equal(db.prepare('SELECT count(*) n FROM orders').get().n,0)
db.prepare("INSERT INTO orders(id,customer_id,request_id,total,status) SELECT 'local',id,'local',2400,'paid' FROM customers").run()
db.prepare("INSERT INTO order_items VALUES('local',?,'Local',2,1200)").run(id)
assert.equal(JSON.parse((await call('account',null,customer)).orders[0].lines)[0].qty,2)
{
 const previous=async()=> (await call('account',null,customer)).orders[0]
 assert.equal((await previous()).confirmed,0)
 assert.equal(JSON.parse((await previous()).lines)[0].productId,id)
 db.exec('SAVEPOINT order_history')
 try{
  db.prepare('UPDATE products SET active=0 WHERE id=?').run(parent)
  const line=JSON.parse((await previous()).lines)[0]
  assert.equal(line.productId,null)
  assert.equal(line.name,'Local')
  assert.equal(line.price,1200)
 }finally{db.exec('ROLLBACK TO order_history; RELEASE order_history')}
}
assert.deepEqual((await call('top')).rows,[{name:'L***',count:1}])
const other=await call('register',{...creds,email:'other@example.invalid',wa:'081234567898'})
assert.equal((await call('account',null,other.cookie)).orders.length,0)
await call('admin-products',base,other.cookie,403)
await call('checkout',{},cookie,404)
// These checks run only against the private in-memory database above.
const webp='data:image/webp;base64,UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAFZQOCAYAAAAMAEAnQEqAQABAAIANCWkAANwAP77/VAA'
const mediaStatus=async(image,as='')=>(await worker.fetch(new Request(origin+image,{headers:{cookie:as}}),env)).status
{
 const item=crypto.randomUUID()
 db.prepare("INSERT INTO products(id,name,method,price,stock,active,points) VALUES(?,'Payment test','direct',12000,2,1,9)").run(item)
 db.prepare("INSERT INTO pay_config VALUES(1,?)").run(JSON.stringify({qris:{12420:{size:1,bits:'AA=='}},gopay:'test',bsi:'test',dana:'test'}))
 const owner=(await call('account',null,customer)).accountId
 const items=[{id:item,qty:1}]
 const offer=await call('quote',{items,direct:true},customer)
 assert.equal(offer.transactionHold,false)
 assert.deepEqual(offer.methods.map(x=>x.fee),[0,0,0,420])
 const body={key:crypto.randomUUID(),owner,items,method:'qris',quote:offer.methods[3].quote}
 await call('pay/start',body,'',401)
 await call('pay/start',body,other.cookie,400)
 await call('pay/start',{...body,quote:'wrong'},customer,409)
 await call('pay/start',body,customer,403,'https://example.org')
 const order=await call('pay/start',body,customer)
 assert.equal(order.total,12420);assert.equal(order.expires-order.now,900)
 assert.equal(order.matrix.size,1)
 const oid=order.id
 const myOrder=async()=> (await call('account',null,customer)).orders.find(o=>o.id===oid)
 assert.equal((await myOrder()).method,'qris')
 assert.equal((await myOrder()).confirmed,0)
 assert.equal((await call('account',null,other.cookie)).orders.length,0)
 const access='pay/order?access=1&id='+oid
 assert.equal((await call(access,null,customer)).link,undefined)
 const invite='https://www.canva.com/brand/join?token=local-only'
 const contactSetup={name:'628111111111',second:'628222222222',join:'all'}
 await call('admin-panel?area=contact',{...contactSetup,invite:'https://example.org/'},cookie,400)
 await call('admin-panel?area=contact',contactSetup,cookie)
 const vc=(await call('vip-login',pass)).cookie
 await call('vip-users',null,cookie,401)
 await call('admin-panel?area=people',null,vc,403)
 await call('admin-panel?area=active',null,cookie,404)
 await call('vip-settings',{joinLink:invite,redirectBackLink:'https://www.mujaprime.biz.id/',adminEmail:''},vc)
 assert.equal((await call('admin-panel?area=contact',null,cookie)).rows[0].invite,undefined)
 assert.equal((await call('contact')).invite,undefined)
 db.prepare("UPDATE products SET destination='status-whatsapp' WHERE id=?").run(item)

 assert.equal((await call('pay/start',body,customer)).id,oid)
 await call('pay/order?id='+oid,null,other.cookie,404)
 await call(pushRoute,subscription,cookie)
 const realFetch=globalThis.fetch,calls=[]
 globalThis.fetch=async(url,opt)=>{calls.push({url,opt});return new Response(null,{status:410})}
 try{
 await call('pay/proof',{id:oid,image:webp},other.cookie,409)
 await call('pay/proof',{id:oid,image:'bad'},customer,400)
 const auto=await call('pay/proof',{id:oid,image:webp},customer)
 assert.equal(auto.status,'Lunas')
 assert.equal(auto.credited,9)
 assert.equal(auto.destination,'status-aktif')
 assert.equal(auto.link,undefined)
 assert.equal((await call(access,null,customer)).link,undefined)
 const activation={id:oid,email:"canva@example.org",wa:"081234567890"}
 await call("pay/activate",activation,other.cookie,404)
 assert.equal((await call('vip-users',null,vc)).rows.length,0)
 const joined=await call("pay/activate",activation,customer)
 assert.equal(joined.link,invite)
 assert.equal(joined.back,'https://www.mujaprime.biz.id/')
 await call("pay/activate",{...activation,email:"repeat@example.org"},customer)
 const activeRows=(await call("vip-users",null,vc)).rows
 assert.equal(activeRows.length,1)
 assert.equal(activeRows[0].email,activation.email)
 assert.equal(activeRows[0].whatsapp,'6281234567890')
 assert.equal(activeRows[0].order,oid)
 await call('user-join',activation,'',401)
 assert.equal((await call('user-join',activation,other.cookie)).state,'missing')
 assert.equal((await call('user-join',{email:'CANVA@example.org'},customer)).link,invite)
 const original=JSON.stringify(JSON.parse(db.prepare('SELECT payload FROM admin_records WHERE id=?').get(activeRows[0].id).payload))
 db.prepare('UPDATE admin_records SET payload=? WHERE id=?').run(JSON.stringify({...JSON.parse(original),stopped:true}),activeRows[0].id)
 assert.equal((await call('user-join',activation,customer)).state,'expired')
 db.prepare('UPDATE admin_records SET payload=? WHERE id=?').run(original,activeRows[0].id)
 assert.equal((await call("account",null,customer)).balance,undefined)
 assert.equal((await call(access,null,customer)).link,invite)
 assert.ok((await call('admin-panel?area=inbox',null,cookie)).ids.includes(oid))
 assert.equal(db.prepare('SELECT transfer_ref FROM pay_requests WHERE order_id=?').get(oid).transfer_ref,null)
 await call(access,null,other.cookie,404)
 await call('pay/proof',{id:oid,image:webp},customer,409)
 await Promise.all(jobs.splice(0))
 assert.equal(calls.length,1)
 assert.equal(calls[0].url,subscription.endpoint)
 assert.equal(calls[0].opt.body.byteLength,0)
 const [header,claims,sig]=calls[0].opt.headers.Authorization.split('t=')[1].split(',')[0].split('.')
 assert.equal(JSON.parse(Buffer.from(claims,'base64url')).aud,new URL(subscription.endpoint).origin)
 assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pair.publicKey,Buffer.from(sig,'base64url'),Buffer.from(header+'.'+claims)))
 assert.equal((await call(pushRoute,null,cookie)).active,false)
 }finally{globalThis.fetch=realFetch;delete env.MP_WEB_PUSH}
 console.log('PASS Web Push opt-in, logout, disabled registration, single proof signal, empty payload and expired endpoint')
 await call('pay/cancel',{id:oid},customer,409)
 assert.equal(await mediaStatus('/api/admin-proof?id='+oid,customer),404)
 assert.equal(await mediaStatus('/api/admin-proof?id='+oid,cookie),200)
 assert.ok((await myOrder()).submitted)
 assert.equal((await myOrder()).confirmed,0)
 assert.ok(!('image' in await myOrder()))
 const review={id:oid,choice:'paid',amount:12420,reference:'TEST-001'}
 await call('pay/review',review,customer,404)
 await call('pay/review',{...review,amount:12000},cookie,409)
 assert.equal((await call('account',null,customer)).points,9)
 assert.equal((await myOrder()).status,'paid')
 assert.match((await call('admin-panel?area=order-history&id='+oid,null,cookie)).payments[0].status,/Lunas otomatis/)
 assert.equal((await call('admin-panel?area=sales',null,cookie)).rows[0].verified,0)
 await call('pay/review',review,cookie,409)
 assert.equal((await call('pay/order?id='+oid,null,customer)).status,'Lunas')
 assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(item).stock,1)
 const granted=await call(access,null,customer)
 assert.equal(granted.destination,'status-aktif')
 assert.equal(granted.link,invite)
 // Isolated renewals. Roll back all fixture rows before continuing the payment tests.
 const testCustomer=await call('account',null,customer)
 const testOther=await call('account',null,other.cookie)
 const fakeOrder=(id,account=testCustomer.accountId)=>{
  db.prepare("INSERT INTO orders(id,customer_id,request_id,status,total) VALUES(?,?,?,'paid',100)").run(id,account,id)
  db.prepare("INSERT INTO order_items VALUES(?,?,'CANVA PRO TIM 1 BULAN',1,100)").run(id,item)
  db.prepare("INSERT INTO pay_requests(order_id,method,expires,points) VALUES(?,'qris',9999999999,0)").run(id)
  db.prepare("INSERT INTO order_destinations VALUES(?,'status-aktif')").run(id)
 }
 const renew=(id,who=customer,email='member@example.org')=>call('pay/activate',{wa:'081234567890',id,email},who)
 const vipList=async()=>(await call('vip-users',null,vc)).rows
 const startCount=(await vipList()).length
 const fixtures=[]
 for(let k=1;k<=50;k++){const id='renew-'+k;fixtures.push(id);fakeOrder(id)}
 const firstGrant=await renew(fixtures[0])
 await Promise.all([renew(fixtures[1]),renew(fixtures[1]),renew(fixtures[2])])
 for(const id of fixtures.slice(3))await renew(id,customer,'MEMBER@example.org')
 assert.equal((await vipList()).length,startCount+1)
 const firstView=await call('pay/order?access=1&id='+fixtures[0],null,customer)
 const latest=await renew(fixtures[49])
 assert.equal(firstView.activation.end,latest.activation.end)
 assert.equal((Date.parse(latest.activation.end)-Date.parse(firstGrant.activation.start))/86400000,1500)
 assert.equal(latest.activation.remainingDays,1500)
 assert.equal((await call('user-join',{email:'member@example.org'},customer)).end,latest.activation.end)
 assert.equal((await call('active',null,customer)).rows.filter(x=>x.status.includes(latest.activation.end)).length,50)
 fakeOrder('other-owner',testOther.accountId)
 await renew('other-owner',other.cookie)
 assert.equal((await vipList()).length,startCount+2)
 const base=(await vipList()).find(x=>x.order===fixtures[0])
 await call('vip-users',{id:base.id,rev:base.rev,data:{expiry_date:'2020-01-01T00:00:00Z',status:'expired'}},vc)
 assert.equal((await renew(fixtures[49])).link,undefined)
 fakeOrder('reactivate')
 assert.equal((await renew('reactivate')).activation.end,firstGrant.activation.end)
 const renewed=(await vipList()).find(x=>x.id===base.id)
 const ten=new Date(Date.parse(firstGrant.activation.start+'T00:00:00+07:00')+10*86400000).toISOString()
 await call('vip-users',{id:base.id,rev:renewed.rev,data:{expiry_date:ten}},vc)
 fakeOrder('add-days')
 db.prepare("UPDATE order_items SET name='Canva 30 Hari' WHERE order_id='add-days'").run()
 const extension=await renew('add-days')
 assert.equal(extension.activation.remainingDays,40)
 assert.equal((await renew('add-days')).activation.remainingDays,40)
 assert.equal((await call('user-join',{email:'member@example.org'},customer)).days,40)
 fakeOrder('add-week')
 db.prepare("UPDATE order_items SET name='CANVA 7 HARI' WHERE order_id='add-week'").run()
 assert.equal((await renew('add-week')).activation.remainingDays,47)
 assert.equal((await vipList()).length,startCount+2)
 console.log('PASS 10+30=40, replay=40, plus 7 days=47, User Join agrees')
 for(const id of [...fixtures,'other-owner','reactivate','add-days','add-week']){
  db.prepare('DELETE FROM admin_records WHERE id=?').run('active/'+id)
  for(const t of ['order_destinations','pay_requests','order_items'])db.prepare('DELETE FROM '+t+' WHERE order_id=?').run(id)
  db.prepare('DELETE FROM orders WHERE id=?').run(id)
 }
 console.log('PASS 50 purchases, concurrent replay, same email different owners, expiration, reactivation')
 const {token}=await call('vip-ticket',{months:2},vc)
 const redeem={token,email:'demo@example.org',wa:'081234567899'}
 assert.equal((await call('vip-redeem',redeem)).link,invite)
 await call('vip-redeem',redeem,'',409)
 const added=await call('vip-users',{data:{email:'test@example.org',whatsapp:'',expiry_date:'2030-01-01'}},vc)
 const vipRow=(await call('vip-users',null,vc)).rows.find(x=>x.id===added.id)
 await call('vip-users',{id:vipRow.id,rev:vipRow.rev,data:{contacted:true}},vc)
 await call('vip-logout',{},vc)
 await call('vip-users',null,vc,401)
 await call('admin-session',null,cookie)
 await call(access,null,other.cookie,404)
 assert.equal((await call('account',null,customer)).points,9)
 assert.equal((await call('account',null,other.cookie)).points,0)
 const credits=(await call('admin-panel?area=logs',null,cookie)).rows.filter(x=>x.Referensi==='paid/'+oid)
 assert.equal(credits[0].Produk,'Payment test')
 const row=(await call('admin-panel?area=orders',null,cookie)).rows.find(x=>x.ID===oid)
 assert.equal(row.Metode,'QRIS')
 assert.equal(row.Bukti,'Diterima')
 assert.ok(!JSON.stringify(row).includes(webp))
 assert.equal(credits.length,1);assert.equal(credits[0].Poin,9);assert.equal(credits[0].Alasan,'Pembelian')
 const start=async()=>await call('pay/start',{...body,key:crypto.randomUUID()},customer)
 const next=await start()
 db.prepare('UPDATE pay_requests SET expires=0 WHERE order_id=?').run(next.id)
 await call('pay/proof',{id:next.id,image:webp},customer,409)
 const again=await start()
 await call('pay/cancel',{id:again.id},customer)
 const last=await start()
 // Simulate two pre-upgrade proofs without invoking the new upload endpoint.
 const legacy=id=>db.prepare('UPDATE pay_requests SET submitted=unixepoch(),image=? WHERE order_id=?').run(webp,id)
 legacy(last.id)
 await call('pay/proof',{id:last.id,image:webp},customer,409)
 assert.equal((await call('pay/order?id='+last.id,null,customer)).status,'Menunggu verifikasi admin')
 db.prepare('UPDATE products SET stock=2 WHERE id=?').run(item)
 const prior=await start()
 legacy(prior.id)
 db.prepare('UPDATE products SET points=90 WHERE id=?').run(item)
 await call('pay/review',{...review,id:prior.id},cookie)
 assert.equal((await call('pay/order?id='+prior.id,null,customer)).credited,9)
 db.prepare('UPDATE products SET points=9 WHERE id=?').run(item)
 await call('pay/review',{...review,id:last.id},cookie,409)
 await call('pay/review',{choice:'cancelled',id:last.id},cookie)
 assert.equal((await call('account',null,customer)).points,18)
 const extra=[prior]
 for(const [destination,qty,points,phone] of [['status-whatsapp',2,9,contactSetup.name],['status-whatsapp-admin2',1,0,contactSetup.second]]){
  db.prepare('UPDATE products SET destination=?,points=?,stock=3 WHERE id=?').run(destination,points,item)
  const items=[{id:item,qty}]
  const m=(await call('quote',{items,direct:true},customer)).methods[0]
  const o=await call('pay/start',{key:crypto.randomUUID(),items,owner,method:m.id,quote:m.quote},customer)
  extra.push(o)
  const result=await call('pay/proof',{id:o.id,image:webp},customer)
  assert.equal(result.destination,destination)
  assert.equal(result.status,'Lunas')
  assert.equal(result.credited,qty*points)
  await call('pay/proof',{id:o.id,image:webp},customer,409)
  assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(item).stock,3-qty)
  const decision={...review,id:o.id,amount:o.total,reference:'TR-'+qty}
  await call('pay/review',decision,cookie,409)
  const view=await call('pay/order?access=1&id='+o.id,null,customer)
  assert.equal(view.credited,qty*points)
  assert.equal(view.destination,destination)
  assert.ok(view.link.startsWith('https://wa.me/'+phone+'?'))
 }
 assert.equal((await call('account',null,customer)).points,36)
 assert.equal(db.prepare("SELECT COUNT(*) n FROM ledger WHERE reference LIKE 'paid/%'").get().n,3)
 db.exec("DELETE FROM ledger WHERE reference LIKE 'paid/%'; DELETE FROM admin_records WHERE area='contact'")
 console.log('PASS V5.8 exact points, zero points, ledger, quantity, replay, expiry, cancellation and all three private destinations')
 for(const tbl of ['order_destinations','pay_requests','payments','order_items'])db.prepare('DELETE FROM '+tbl+' WHERE order_id IN (SELECT order_id FROM order_items WHERE product_id=?)').run(item)
 for(const o of [order,next,again,last,...extra])db.prepare('DELETE FROM orders WHERE id=?').run(o.id)
 db.prepare('DELETE FROM products WHERE id=?').run(item)
 db.exec('DELETE FROM pay_config')
 console.log('PASS automatic proof, legacy manual payment, QRIS fee, replay, ownership, expiration, proof and admin reconciliation')
}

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
assert.equal(await mediaStatus(src,customer),404)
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
assert.equal((await call('account',null,customer)).points,8)
assert.equal((await call('account',null,other.cookie)).points,0)
console.log('PASS media references, input validation, unique payment references, order requests and ledger credits')
for(const area of 'overview people orders logs ranking sections canva capcut vip rewards redeems installs chat'.split(' '))await call('admin-panel?area='+area,null,cookie)
console.log('PASS isolated Worker, auth, admin, quote, stock, rewards, customer isolation, transaction lock')
db.exec(readFileSync(new URL('./005.sql',import.meta.url),'utf8'))
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
const a=await call('account',null,customer)
const profile={name:'Updated',wa:creds.wa,lang:'en',light:0,accent:5,avatar:webp,revision:0}
await call('profile',profile,customer,403,'https://example.invalid')
await call('profile',{...profile,avatar:webp.slice(0,-8)},customer,400)
await call('profile',profile,customer)
await call('profile',{...profile,name:'Stale'},customer,409)
const after=await call('account',null,customer)
assert.equal(after.name,'Updated')
assert.equal(after.prefs.photo,1)
assert.equal(after.prefs.lang,'en')
assert.equal(after.email,a.email)
assert.equal((await call('account',null,other.cookie)).prefs,null)
assert.equal(await mediaStatus('/api/profile',other.cookie),404)
assert.equal(await mediaStatus('/api/profile',customer),200)
await call('profile',{...profile,revision:1,avatar:undefined,accent:2,name:'Local'},customer)
assert.equal((await call('account',null,customer)).name,'Local')
const member={owner:a.accountId,name:'Local',wa:creds.wa,email:'',start:'2026-01-01',end:'2026-12-31',plan:'Test',note:''}
for(const area of ['canva','capcut']){
 const path='admin-panel?area='+area
 await call(path,member,other.cookie,403)
 await call(path,member,cookie)
 const row=(await call(path,null,cookie)).rows[0]
 await call(path,row,cookie)
 await call(path,row,cookie,409)
 assert.equal((await call('account',null,other.cookie)).memberships.length,0)
 assert.ok((await call('account',null,customer)).memberships.some(x=>x.area===area))
}
assert.ok((await call('catalog?q=Local')).products.some(p=>p.id===id))
await call('install',{event:'click'})
await call('install',{event:'unexpected'},'',400)
await call('redeem',{},cookie,404)
await call('payment',{},cookie,404)
console.log('PASS V5 account, revision conflicts, photo privacy, membership, search and lock')

// Local server only. No provider URLs or real transfers.
const staged=new Map()
function methods(total){
 return ['GoPay','DANA','Bank BSI','QRIS'].map((name,i)=>({id:String(i),label:'Simulasi '+name,fee:i,quote:total+'-'+i}))
}
async function simulate(path,body,headers){
 const answer=(v,status=200)=>Response.json(v,{status})
 if(headers.origin!==origin||!headers.cookie?.includes(customer))return answer({},403)
 const user=(await call('account',null,customer)).accountId
 const now=Math.floor(Date.now()/1000)
 if(path==='/api/checkout'){
  const {key,items,method,quote}=body
  const q=await call('quote',{items})
  const m=methods(q.total).find(x=>x.id===method)
  if(!q.valid||!m||m.quote!==quote||items.length!==1)return answer({error:'Tinjau ulang harga dan stok.'},409)
  const previous=staged.get(key)
  if(previous)return previous.user===user&&previous.fingerprint===JSON.stringify(body)?answer(previous.view):answer({},409)
  const id=crypto.randomUUID(),view={id,now,expires:now+900,label:m.label,total:q.total+m.fee,instructions:'Pengujian lokal. Jangan transfer dana.'}
  staged.set(key,{view,user,fingerprint:JSON.stringify(body),state:'pending'})
  return answer(view)
 }
 const order=[...staged.values()].find(x=>x.view.id===body.id&&x.user===user)
 if(!order||order.state!=='pending'||order.view.expires<=now)return answer({},409)
 if(path==='/api/payment/cancel')order.state='Dibatalkan'
 else if(path==='/api/payment/proof'&&validWebp(body.image)){
  order.image=body.image
  order.state='Menunggu verifikasi'
 }else return answer({},400)
 return answer({status:order.state})
}

const testHeaders={origin,cookie:customer}
const testOrder={key:'unit',items:[{id,qty:1}],method:'3',quote:'1200-3'}
const testPayment=async(path,data,headers=testHeaders)=>simulate('/api/'+path,data,headers)
assert.equal((await testPayment('checkout',{...testOrder,quote:1})).status,409)
const payView=await (await testPayment('checkout',testOrder)).json()
assert.equal(payView.total,1203)
assert.equal((await (await testPayment('checkout',testOrder)).json()).id,payView.id)
const uploadProof={id:payView.id,image:webp}
assert.equal((await testPayment('payment/proof',uploadProof,{origin,cookie:other.cookie})).status,403)
assert.equal((await testPayment('payment/proof',{...uploadProof,image:'invalid'})).status,400)
assert.equal((await (await testPayment('payment/proof',uploadProof)).json()).status,'Menunggu verifikasi')
assert.equal((await testPayment('payment/proof',uploadProof)).status,409)
await call('admin-panel?area=contact',{name:'628000000000',second:'',join:'all'},cookie)
assert.equal((await call('contact')).join,'all')
assert.equal((await call('contact')).rev,undefined)
console.log('PASS local payment quote, duplicate request, evidence validation and pending review')
{
 const endpoint='admin-panel?area=tutorial',items=[{title:'Panduan',id:'sample12345'}]
 assert.equal((await call('tutorial')).items.length,5)
 await call(endpoint,null,other.cookie,403)
 await call(endpoint,{items,rev:''},other.cookie,403)
 await call(endpoint,{items:[{title:'x',id:'https://bad.invalid'}],rev:''},cookie,400)
 const {rev}=await call(endpoint,{items,rev:''},cookie)
 await call(endpoint,{items,rev:''},cookie,409)
 const published=await call('tutorial')
 assert.deepEqual(published.items,items)
 assert.equal(published.rev,undefined)
 await call(endpoint,{items:[{title:'Panduan',id:''}],rev},cookie)
 await call(endpoint,{items,rev},cookie,409)
 const script=await worker.fetch(new Request(origin+'/tutorial-ui.js'),env)
 new Script(await script.text())
 assert.equal((await call('tutorial')).items[0].id,'')
 for(const area of ['canva','capcut']){
  const path='admin-panel?area='+area
  const {id}=await call(path,{...member,start:'2028-01-31',end:'2028-02-29'},cookie)
  const read=async()=> (await call(path,null,cookie)).rows.find(x=>x.id===id)
  const m=await read()
  assert.equal(m.durationMonths,1)
  await call(path,{...m,advance:true},other.cookie,403)
  await call(path,{...m,advance:true},cookie)
  await call(path,{...m,advance:true},cookie,409)
  const done=await read()
  assert.equal(done.remainingMonths,0)
  assert.equal(done.end,m.end)
  await call(path,{...done,advance:true},cookie,409)
  await call(path,{...done,note:'update',usedMonths:0},cookie)
  assert.equal((await read()).usedMonths,1)
  await call(path,{...await read(),remove:true},cookie)
 }
 console.log('PASS tutorial privacy, revision and membership month accounting')
}
const readArea=async area=>(await call('admin-panel?area='+area,null,cookie)).rows
const writeArea=(area,data,status)=>call('admin-panel?area='+area,data,cookie,status)
for(const area of 'overview sections people canva capcut vip rewards redeems orders logs installs chat ranking contact'.split(' ')){
 const path='admin-panel?area='+area
 await call(path,null,'',403)
 await call(path,null,other.cookie,403)
 await call(path,{isAdmin:true},other.cookie,403)
 await call(path,{},cookie,403,'https://example.invalid')
 if(!['sections','canva','capcut','vip','rewards','contact'].includes(area))await writeArea(area,{status:'approved'},403)
}
const secondSession=await call('login',creds)
await call('logout-others',{},'',401)
await call('logout-others',{},customer,403,'https://example.invalid')
assert.equal((await call('logout-others',{},customer)).removed,1)
await call('account',null,secondSession.cookie,401)
await call('account',null,other.cookie)
const section={tag:'Tag',name:'Banner',note:'Note',status:'Aktif',position:'1'}
await writeArea('sections',{...section,sectionType:'other'},400)
await writeArea('sections',{...section,icon:'x'.repeat(33)},400)
await writeArea('sections',{...section,sectionType:'discount',tag:'',icon:'🔥'})
assert.deepEqual((await call('banners')).slides,[['🔥 Diskon','Banner','Note']])
await writeArea('sections',{...(await readArea('sections'))[0],remove:true})
const vip={name:'VIP',wa:creds.wa,count:'3',vip:'Ya'}
await writeArea('vip',{...vip,vip:'bad'},400)
await writeArea('rewards',{...reward,image:'data:bad'},400)
for(const [area,data] of Object.entries({sections:section,vip,rewards:{...reward,image:webp},canva:member,capcut:member})){
 const {id}=await writeArea(area,data)
 const get=async()=>(await readArea(area)).find(x=>x.id===id)
 const row=await get()
 assert.equal(row.name,data.name)
 if(area==='sections')assert.deepEqual((await call('banners')).slides,[['Tag','Banner','Note']])
 if(area==='rewards')assert.equal(await mediaStatus(row.image),200)
 await writeArea(area,{...row,name:'Revised',status:'Nonaktif'})
 await writeArea(area,{...row,remove:true},409)
 if(area==='sections')assert.deepEqual((await call('banners')).slides,[])
 if(area==='rewards'){
  assert.equal(await mediaStatus(row.image),404)
  assert.equal(await mediaStatus(row.image,cookie),200)
  await writeArea(area,{...await get(),image:webp})
  assert.equal(await mediaStatus(row.image,cookie),404)
 }
 const edited=await get()
 assert.equal(edited.name,'Revised')
 await writeArea(area,{...edited,remove:true})
 assert.equal(await get(),undefined)
}
assert.equal(db.prepare('SELECT count(*) n FROM catalog_media').get().n,0)
const gift=(await readArea('rewards')).find(x=>x.status==='Aktif')
db.prepare("INSERT INTO reward_requests(id,customer_id,gift,name,cost,status) VALUES('fixture',?,?,?,10,'pending')").run(a.accountId,gift.id,gift.name)
await writeArea('rewards',{...gift,remove:true},409)
assert.equal((await readArea('overview'))[0].Penukaran,1)
{
 const overview=async()=> (await readArea('overview'))[0]
 await call('admin-panel?area=overview',null,customer,403)
 assert.equal((await overview())['Menunggu Hadiah'],1)
 assert.equal((await overview())['Poin Disetujui'],0)
 db.exec('SAVEPOINT dashboard')
 try{
  db.exec("UPDATE reward_requests SET status='approved' WHERE id='fixture'")
  db.prepare("UPDATE products SET stock=0,points=0,destination='status-whatsapp-admin2' WHERE id=?").run(id)
  const report=await overview()
  assert.equal(report['Poin Disetujui'],10)
  assert.equal(report['Hadiah Disetujui'],1)
  assert.equal(report['Menunggu Hadiah'],0)
  assert.ok(report.Habis&&report['Tanpa Poin']&&report['Produk WA Admin'])
  db.prepare('UPDATE products SET active=0 WHERE id=?').run(parent)
  const hidden=await overview()
  for(const key of ['Habis','Tanpa Poin','Produk WA Admin'])assert.equal(hidden[key],report[key]-1)
  db.exec("UPDATE reward_requests SET status='cancelled' WHERE id='fixture'")
  assert.equal((await overview())['Poin Disetujui'],0)
 }finally{db.exec('ROLLBACK TO dashboard; RELEASE dashboard')}
 const paid=(await call('account',null,customer)).orders.find(o=>o.id==='local')
 assert.equal(paid.confirmed,1)
 assert.ok(!JSON.stringify(paid).includes('unique-ref'))
}
await call('admin-panel?area=sales',null,customer,403)
await call('admin-panel?area=inbox',null,customer,403)
assert.deepEqual((await call('admin-panel?area=inbox',null,cookie)).ids,[])
const salesReport=await readArea('sales')
assert.equal(salesReport.length,7)
assert.equal(salesReport.at(-1).amount,2400)
assert.equal(salesReport[0].verified,2400)
assert.equal(salesReport[0].units,2)
assert.equal((await readArea('redeems'))[0].Status,'pending')
assert.equal((await call('account',null,other.cookie)).history.length,0)
assert.match((await readArea('orders'))[0].Pembayaran,/confirmed/)
assert.equal((await readArea('ranking'))[0].Pembelian,1)
assert.equal((await readArea('people')).length,2)
assert.deepEqual(await readArea('chat'),[])
const faqEntry={name:'Jam layanan?',note:'Pagi',status:'Aktif'}
await call('admin-panel?area=faq',faqEntry,other.cookie,403)
await call('admin-panel?area=faq',null,other.cookie,403)
await writeArea('faq',{...faqEntry,note:' '},400)
await writeArea('faq',{...faqEntry,status:'lain'},400)
await writeArea('faq',faqEntry)
const [savedFAQ]=await readArea('faq')
assert.deepEqual((await call('faq')).rows,[{name:faqEntry.name,note:faqEntry.note}])
await writeArea('faq',{...savedFAQ,status:'Nonaktif'})
await writeArea('faq',savedFAQ,409)
assert.deepEqual((await call('faq')).rows,[])
await writeArea('faq',{...(await readArea('faq'))[0],remove:true})
assert.deepEqual(await readArea('faq'),[])
console.log('PASS isolated FAQ publication, permissions, revision and removal')
db.exec("INSERT INTO ledger SELECT 'd1',customer_id,'local-debit','points',-1,created_at FROM orders")
assert.deepEqual((await readArea('logs')).map(x=>x.Jenis).sort(),['Debit','Kredit'])
for(const event of ['installed','open'])await call('install',{event})
assert.equal((await readArea('installs')).length,3)
await save({id,revision:1,remove:true},409)
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
console.log('PASS admin reports, private sessions, scoped access, CRUD, stale changes, media cleanup, transaction locks')
const orderPath='admin-panel?area=order-history&id=local'
for(const actor of ['',other.cookie]){
 await call(orderPath,null,actor,403)
 await call('admin-products',{column:'stock',value:1,id,revision:1},actor,403)
}
const history=await call(orderPath,null,cookie)
assert.equal(history.payments[0].status,'confirmed')
assert.equal(history.payments[0].provider_ref,undefined)
assert.equal(history.lines[0].quantity,2)
await call('admin-review',{choice:'approved',id:'fixture'},cookie,404)
await call('admin-proof?id=local',null,cookie,404)
await save({id,revision:1,column:'price',value:1},400)
await save({id,revision:1,column:'stock',value:-1},400)
await save({id,revision:8,column:'stock',value:1},409)
const pwd=crypto.randomUUID()
const next={current:creds.password,password:pwd,confirm:pwd}
await call('password',next,'',401)
await call('password',next,other.cookie,403,'https://example.invalid')
await call('password',{...next,confirm:'bad'},other.cookie,400)
await call('password',{...next,current:'wrong'},other.cookie,400)
const newLogin={...creds,email:'other@example.invalid'}
const alt=await call('login',newLogin)
await call('password',next,other.cookie)
for(const token of [other.cookie,alt.cookie])await call('account',null,token,401)
await call('login',newLogin,'',400)
const fresh=await call('login',{...newLogin,password:pwd})
assert.equal('isAdmin' in await call('account',null,fresh.cookie),false)
await call('admin-session',null,cookie)
const group2=(await save({...base,method:'list',name:'Alternative',position:9})).id
console.log('PASS password confirmation, session revocation, order timeline, narrow edits, locked production routes')
{
const resetMember='admin-panel?area=member-reset'
const target=(await readArea('people')).find(x=>x.Email===newLogin.email)
const temp=crypto.randomUUID()
const resetBody={id:target.Akun,email:target.Email,password:temp,confirm:temp,verified:true}
for(const actor of ['',fresh.cookie])await call(resetMember,resetBody,actor,403)
await call(resetMember,resetBody,cookie,403,'https://example.invalid')
await call(resetMember,{...resetBody,verified:false},cookie,400)
await call(resetMember,{...resetBody,confirm:'bad'},cookie,400)
await call(resetMember,{...resetBody,password:'short',confirm:'short'},cookie,400)
await call(resetMember,{...resetBody,id:a.accountId},cookie,404)
const photoURL='/api/admin-panel?area=member-photo&id='+a.accountId
assert.equal(await mediaStatus(photoURL,fresh.cookie),403)
assert.equal(await mediaStatus(photoURL,cookie),200)
await call('account',null,fresh.cookie)
await call(resetMember,resetBody,cookie)
await call('account',null,fresh.cookie,401)
await call('login',{...newLogin,password:pwd},'',400)
const renewed=await call('login',{...newLogin,password:temp})
await call('admin-session',null,renewed.cookie,401)
await call('admin-session',null,cookie)
await call('account',null,customer)
console.log('PASS isolated member reset, matching identity, private photo and session revocation')
db.exec('SAVEPOINT member_actions')
const points='admin-panel?area=member-points',remove='admin-panel?area=member-delete'
const who={id:target.Akun,email:target.Email}
const credit={...who,delta:20,balance:target.Poin}
const deletion={...who,confirm:true}
for(const actor of ['',renewed.cookie]){
 await call(points,credit,actor,403)
 await call(remove,deletion,actor,403)
}
await call(points,credit,cookie,403,'https://example.invalid')
await call(points,{...credit,delta:0.5},cookie,400)
await call(points,{...credit,delta:-target.Poin-1},cookie,400)
assert.equal((await call(points,credit,cookie)).points,target.Poin+20)
await call(points,credit,cookie,409)
await call(points,{...credit,delta:-8,balance:target.Poin+20},cookie)
assert.equal((await readArea('people')).find(x=>x.Akun===who.id).Poin,target.Poin+12)
await call(remove,who,cookie,400)
await call(remove,deletion,cookie)
await call('register',{...newLogin,wa:'081234567897'},'',400)
await call('account',null,renewed.cookie,401)
await call('login',{...newLogin,password:temp},'',400)
await call(resetMember,resetBody,cookie,404)
await call(points,{...credit,balance:target.Poin+12},cookie,409)
assert(!(await readArea('people')).some(x=>x.Akun===who.id))
await call('account',null,customer)
db.exec('ROLLBACK TO member_actions; RELEASE member_actions')
console.log('PASS admin points, stale balance, deletion and login denial')
}
let choicesEnabled=false
let browserProof


if(process.env.GITHUB_ACTIONS==='true'||process.argv.includes('--serve')){
 const {browser,page}=await import('./browser.mjs')
 const server=createServer(async(req,res)=>{
 if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(req.url.startsWith('/test-ui?')){res.setHeader('Content-Type','text/html');return res.end(page.replace('ACCOUNT_FOR_TEST',a.accountId).replace('LOCAL_FIXTURE',ADMIN_PASSWORD))}
 const chunks=[]
 for await(const chunk of req)chunks.push(chunk)
 if(req.url.startsWith("/test-result?")&&req.method==="POST"){
  const params=new URL(req.url,origin).searchParams
  res.writeHead(204);res.end()
  server.emit(params.get("kind")==="complete"?"complete":"progress",params.get("key"),Buffer.concat(chunks).toString().slice(0,240))
  return
 }
 if(req.url==='/test-direct'&&(await worker.fetch(new Request(origin+'/api/admin-session',{headers:req.headers}),env)).ok){
  db.prepare('INSERT INTO pay_config VALUES(1,?)').run(JSON.stringify({qris:{free:{size:1,bits:'AA=='}},gopay:'Local',dana:'Local',bsi:'Local'}))
  return res.end('test')
 }
 if(req.url==='/test-session'){res.setHeader('Set-Cookie',customer+'; Path=/; Secure; HttpOnly; SameSite=Strict');return res.end('local')}
 // In-memory review exercise, strictly limited to the local browser test server.
 if(req.url==='/test-member'){res.setHeader('Set-Cookie',fresh.cookie+'; Path=/; Secure; HttpOnly; SameSite=Strict');return res.end('member')}
 const admin=(await worker.fetch(new Request(origin+'/api/admin-session',{headers:req.headers}),env)).ok
 const json=(obj,code=200)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
 if(req.url==='/test-review'&&req.method==='POST'&&admin&&req.headers.origin===origin){
  choicesEnabled=!choicesEnabled
  if(choicesEnabled)for(const id of ['approval','rejection']){
   db.prepare("INSERT INTO reward_requests(id,customer_id,gift,name,cost,status) VALUES(?,?,?,?,1,'pending') ON CONFLICT(id) DO UPDATE SET status='pending'").run(id,a.accountId,gift.id,id)
  }
  return json({choicesEnabled})
 }
 if(choicesEnabled&&admin&&req.url==='/api/admin-panel?area=redeems'&&req.method==='GET')return json({rows:await readArea('redeems'),review:true})
 if(req.url==='/api/admin-review'){
  if(!choicesEnabled||!admin||req.method!=='POST'||req.headers.origin!==origin)return json({},403)
  const {id,choice}=JSON.parse(Buffer.concat(chunks).toString())
  if(!['approval','rejection'].includes(id)||!['approved','cancelled'].includes(choice))return json({},400)
  const {changes}=db.prepare("UPDATE reward_requests SET status=? WHERE id=? AND status='pending'").run(choice,id)
  return json({ok:!!changes},changes?200:409)
 }
 if(req.url==='/api/admin-proof?id=local'&&browserProof&&admin&&req.method==='GET'){
  res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'private, no-store'})
  return res.end(Buffer.from(browserProof.slice(23),'base64'))
 }
 if(req.url==='/api/'+orderPath&&browserProof&&admin&&req.method==='GET')return json({...history,proof:true})
 if(['/api/checkout','/api/payment/proof','/api/payment/cancel'].includes(req.url)){
  const result=await simulate(req.url,JSON.parse(Buffer.concat(chunks).toString()),req.headers)
  if(req.url==='/api/payment/proof'&&result.ok){
   browserProof=JSON.parse(Buffer.concat(chunks).toString()).image
   db.prepare("INSERT OR IGNORE INTO pay_requests(order_id,method,expires,points,submitted,image) VALUES('local','qris',9999999999,0,unixepoch(),?)").run(browserProof)
  }
  res.writeHead(result.status,{'Content-Type':'application/json'});return res.end(await result.text())
 }
 const response=await worker.fetch(new Request(origin+req.url,{headers:{...req.headers,'cf-connecting-ip':'192.0.2.42'},method:req.method,body:chunks.length?Buffer.concat(chunks):undefined}),env)
 if(req.url==='/api/account'&&response.ok&&req.headers.cookie?.includes('previewOnly=yes')){
  const account=await response.json()
  return json({...account,prefs:{...account.prefs,lang:'id'}})
 }
 if(req.url==='/api/quote'&&req.headers.cookie?.includes(customer)&&!req.headers.cookie.includes('previewOnly=yes')){
  const data=await response.json()
  if(data.live)return json(data)
  res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({...data,transactionHold:false,methods:methods(data.total)}))
 }
 const headers=new Headers(response.headers); headers.set('Content-Security-Policy',(response.headers.get('Content-Security-Policy')||'').replace("frame-ancestors 'none'","frame-ancestors 'self'"))
 res.writeHead(response.status,Object.fromEntries(headers));res.end(Buffer.from(await response.arrayBuffer()))
}).listen(8371,'127.0.0.1')

 if(process.env.GITHUB_ACTIONS==='true')await browser(server)
}
