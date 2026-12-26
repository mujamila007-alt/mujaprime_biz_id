import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../worker.js'
const db=new DatabaseSync(':memory:')
for(const file of ['0001','0002','0003','0004'])db.exec(readFileSync('migrations/'+file+'.sql','utf8'))
const env={CLEAN_DB:{prepare:sql=>({bind:(...args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>({meta:db.prepare(sql).run(...args)})})}),batch:arr=>{db.exec('BEGIN');try{arr.forEach(x=>x.run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}}}
const origin='https://example.org'
function call(path,data,cookie='',source=origin){const body=data?JSON.stringify(data):undefined;return worker.fetch(new Request(origin+path,{method:data?'POST':'GET',body,headers:{cookie,origin:source,'content-type':'application/json','content-length':String(body?.length||0)}}),env)}
test('clean storefront',async()=>{
 assert.match(await (await call('/')).text(),/MUJAPRIME/)
 assert.deepEqual(await (await call('/api/catalog')).json(),{products:[]})
 assert.equal((await call('/api/admin-products',{})).status,403)
})
test('signup, duplicate, login, scoped dashboard, logout',async()=>{
 const data={name:'Synthetic',email:'test@example.org',wa:'081234567890',password:crypto.randomUUID()}
 assert.equal((await call('/api/register',data,'','https://example.com')).status,403)
 const reg=await call('/api/register',data)
 assert.equal(reg.status,200)
 assert.equal((await call('/api/register',data)).status,400)
 assert.equal((await call('/api/login',{...data,password:crypto.randomUUID()})).status,400)
 const login=await call('/api/login',data)
 const c=login.headers.get('set-cookie').split(';')[0]
 assert.equal((await call('/api/account')).status,401)
 assert.equal((await call("/api/admin-products",null,c)).status,403)
 const u=await (await call('/api/account',null,c)).json()
 assert.equal(u.balance,0);assert.equal(u.points,0);assert.deepEqual(u.orders,[])
 assert.equal((await call('/api/logout',{},c)).status,200)
 assert.equal((await call('/api/account',null,c)).status,401)
})
test('admin grant, collection publishing and revocation',async()=>{
 const data={name:'Test',email:'admin@example.org',wa:'081234567899',password:crypto.randomUUID()}
 const reg=await call('/api/register',data)
 const c=reg.headers.get('set-cookie').split(';')[0]
 const api='/api/admin-products'
 db.prepare('INSERT INTO catalog_admins SELECT id FROM customers WHERE email=?').run(data.email)
 const p={category:'Group',name:'Test',id:'',parent_id:'',method:'list2',price:0,old_price:0,position:0,points:0,stock:0,active:1,destination:'status-aktif',guide:'',demo:'',image:''}
 const {id}=await (await call(api,p,c)).json()
 assert.ok(id)
 assert.equal((await (await call('/api/catalog')).json()).products[0].category,'Group')
 assert.equal((await call(api,{...p,method:'direct',parent_id:id,price:1},c)).status,200)
 assert.equal((await (await call('/api/catalog?parent='+id)).json()).products.length,1)
 assert.equal((await call(api,{...p,id,active:0},c)).status,200)
 assert.equal((await (await call('/api/catalog?parent='+id)).json()).products.length,0)
 db.exec('DELETE FROM catalog_admins')
 assert.equal((await call(api,p,c)).status,403)
})
test('storefront assets and search shell',async()=>{
 const html=await (await call('/')).text()
 const script=await (await call('/app.js')).text()
 assert.match(html,/data:image\/webp;base64,UklG/)
 assert.match(html,/Cari produk/)
 assert.match(script,/BELANJA AMAN & TERPERCAYA/)
 assert.match(script,/SUPER MURAH CUYY!/)
 assert.doesNotMatch(html,/@logo|@css/)
 new Function(script)
})
