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
const reports=['overview','people','canva','capcut','vip','ranking','rewards','redeems','orders','logs','installs','chat','sections']
const list='/api/admin-products'
const path=k=>'/api/admin-panel?area='+k
const endpoints=[list,...reports.map(path)]
const credentials={email:'owner@example.org',name:'Local',wa:'081111111111',password:crypto.randomUUID()}
const cookieOf=r=>r.headers.get('set-cookie').split(';')[0]
const session=async()=>cookieOf(await call('/api/login',credentials))
const status=async(cookie,code)=>{for(const p of endpoints)assert.equal((await call(p,undefined,cookie)).status,code,p)}
const assertEmpty=()=>assert.equal(db.prepare('SELECT COUNT(*) AS n FROM products').get().n,0)
test('all protected endpoints reject visitors, normal accounts and expired sessions',async()=>{
 await status('',403)
 const c=cookieOf(await call('/api/register',credentials))
 const user=await (await call('/api/account',undefined,c)).json()
 assert.equal(user.isAdmin,false)
 assert.match(user.accountId,/^[0-9a-f-]{36}$/)
 await status(c,403)
 db.prepare('INSERT INTO catalog_admins VALUES(?)').run(user.accountId)
 await status(c,200)
 assert.deepEqual(await (await call(list,undefined,c)).json(),{products:[]})
 assert.equal((await call('/api/logout',{},c)).status,200)
 await status(c,403)
 const second=await session()
 await status(second,200)
 db.exec('UPDATE sessions SET expires=0')
 await status(second,403)
 assertEmpty()
})
test('empty reports and dashboard counts agree',async()=>{
 const c=await session()
 const data=async k=>(await (await call(path(k),undefined,c)).json()).rows
 const summary=(await data('overview'))[0]
 assert.equal(summary.Produk,0);assert.equal(summary.Item,0);assert.equal(summary.Pendaftar,1)
 for(const k of reports.filter(x=>!['overview','people'].includes(x)))assert.deepEqual(await data(k),[],k)
 const people=await data('people')
 assert.equal(people.length,1)
 assert.deepEqual(Object.keys(people[0]).sort(),['Tanggal','Nama','WhatsApp','Email','Poin'].sort())
 assertEmpty()
})
test('report-only menus, invalid and cross-origin submissions cannot write records',async()=>{
 const c=await session()
 for(const k of ['orders','people','logs','installs','chat','redeems','overview','ranking'])assert.equal((await call(path(k),{},c)).status,403)
 for(const k of endpoints)assert.equal((await call(k,{},c,'https://other.example.org')).status,403)
 for(const k of ['sections','canva','capcut','vip','rewards'])assert.equal((await call(path(k),{},c)).status,400)
 assert.equal((await call(list,{},c)).status,400)
 assert.equal((await call(path('unknown'),undefined,c)).status,404)
 assertEmpty()
})
test('section, memberships and VIP edits and deletion in memory only',async()=>{
 const c=await session()
 const member={name:'Local',wa:'',plan:'',email:'',start:'2026-12-01',end:'2026-12-26',note:''}
 for(const [k,v] of Object.entries({canva:member,capcut:member,vip:{name:'Local',wa:'',count:'0',vip:'Tidak'},sections:{name:'Local',position:'0',tag:'',note:'',status:'Nonaktif'}})){
  const p=path(k)
  const rows=async()=>(await (await call(p,undefined,c)).json()).rows
  const {id}=await (await call(p,v,c)).json()
  assert.ok(id)
  const edit={...v,id,name:'Changed'}
  assert.equal((await call(p,edit,c)).status,200)
  assert.equal((await rows())[0].name,'Changed')
  assert.equal((await call(p,{...edit,remove:true},c)).status,200)
  assert.deepEqual(await rows(),[])
 }
 assertEmpty()
})
test('live permission revocation takes effect without a new login',async()=>{
 const c=await session()
 await status(c,200)
 db.exec('DELETE FROM catalog_admins')
 await status(c,403)
 assertEmpty()
})
