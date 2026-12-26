import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../worker.js'
const db=new DatabaseSync(':memory:')
for(const file of ['0001','0002','0003','0004','0005'])db.exec(readFileSync('migrations/'+file+'.sql','utf8'))
const env={CLEAN_DB:{prepare:sql=>({all:()=>({results:db.prepare(sql).all()}),bind:(...args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>({meta:db.prepare(sql).run(...args)})})}),batch:arr=>{db.exec('BEGIN');try{const out=arr.map(x=>x.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}}}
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
test('new admin areas, correct parent, upload, stale writes and guarded deletion',async()=>{
 const user={name:'Test',email:'admin2@example.org',wa:'081234567888',password:crypto.randomUUID()}
 const reg=await call('/api/register',user)
 const c=reg.headers.get('set-cookie').split(';')[0]
 const a='/api/admin-products',report='/api/admin-panel?area='
 assert.equal((await call(report+'people',null,c)).status,403)
 db.prepare('INSERT INTO catalog_admins SELECT id FROM customers WHERE email=?').run(user.email)
 for(const area of ['overview','people','orders','ranking','logs','chat','installs','redeems','sections','canva','capcut','vip','rewards']){
  const res=await call(report+area,null,c)
  assert.equal(res.status,200,area)
  assert.ok(Array.isArray((await res.json()).rows))
 }
 const b={name:'Header',note:'Note',position:'1',tag:'Tag',status:'Aktif'}
 const h=await (await call(report+'sections',b,c)).json()
 assert.ok(h.id)
 assert.equal((await (await call('/api/banners')).json()).slides[0][1],b.name)
 assert.equal((await call(report+'sections',{...b,id:h.id,remove:true},c)).status,200)
 const product={id:'',method:'list',parent_id:'',name:'Temporary',price:0,old_price:0,stock:0,points:0,position:1,active:1,destination:'status-whatsapp-admin2',guide:'/panduan/',demo:'',image:'',rating:4.9,description:'Temporary'}
 const {id}=await (await call(a,product,c)).json()
 assert.ok(id)
 const image='data:image/webp;base64,'+readFileSync('mark.txt','utf8').trim()
 const child={...product,parent_id:id,price:100,method:'direct',image}
 const item=await (await call(a,child,c)).json()
 assert.ok(item.id)
 const catalog=await (await call('/api/catalog?parent='+id)).json()
 const media=catalog.products[0].image
 assert.equal((await call(media)).status,200)
 assert.equal((await call(a,{...child,parent_id:item.id},c)).status,409)
 assert.equal((await call(a,{remove:true,id,revision:1},c)).status,409)
 assert.equal((await call(a,{...child,id:item.id,image:media,revision:1,active:0},c)).status,200)
 assert.equal((await call(media)).status,404)
 assert.equal((await call(media,null,c)).status,200)
 assert.equal((await call(a,{...child,id:item.id,revision:1},c)).status,409)
 assert.equal((await call(a,{remove:true,id:item.id,revision:2},c)).status,200)
 assert.equal((await call(a,{remove:true,id,revision:1},c)).status,200)
})
