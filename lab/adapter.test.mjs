import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {createClient} from '@libsql/client'
import {member,connect} from './adapter.mjs'
import {stageURL} from './isolation.mjs'
const projectId='mujaprime-cadangan'
function auth(uid,provider='password',extra={}){
 return {app:{options:{projectId}},verifyIdToken:async(_,check)=>{
  assert.equal(check,true)
  return {exp:Math.floor(Date.now()/1000)+300,mp_staging:true,uid,sub:uid,aud:projectId,iss:'https://securetoken.google.com/'+projectId,email_verified:true,
   email:uid+'@example.invalid',firebase:{sign_in_provider:provider},...extra}
 }}
}
test('preview, branch, project, database and write gate',()=>{
 const env={VERCEL_ENV:'preview',MP_STAGING_PROJECT_ID:'a',VERCEL_PROJECT_ID:'a',VERCEL_GIT_COMMIT_REF:'staging/turso-resilience-20261221',MP_TEST_TURSO_URL:'libsql://mujaprime-staging-mujamila.aws-ap-southeast-1.turso.io'}
 assert(stageURL(env))
 for(const x of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},{VERCEL_PROJECT_ID:'b'},{MP_TEST_TURSO_URL:'libsql://other.turso.io'}])assert.throws(()=>stageURL({...env,...x}))
 assert.throws(()=>connect(env))
})
test('libSQL isolated registration, ownership, checkout and rollback',async t=>{
 const dir=mkdtempSync(tmpdir()+'/mp-')
 const db=createClient({url:'file:'+dir+'/lab.db'})
 t.after(()=>{db.close();rmSync(dir,{recursive:true})})
 const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8')
 await db.executeMultiple(schema)
 await db.executeMultiple(schema)
 const register=a=>member(db,a,null,{register:true})
 for(const extra of [{aud:'other'},{email_verified:false},{sub:'wrong'}])await assert.rejects(register(auth('a','password',extra)))
 const a=await register(auth('a'))
 const b=await register(auth('b'))
 await assert.rejects(register(auth('c','password',{email:'a@example.invalid'})),/link required/)
 await db.executeMultiple("INSERT INTO products(id,name,kind,price,stock,active) VALUES('p','test','single',5000,2,1);INSERT INTO vouchers VALUES('V',100,1000,1,unixepoch()+600);UPDATE users SET points=50;")
 await a.setQuantity('p',1)
 assert.equal((await b.cart()).length,0)
 await assert.rejects(b.setQuantity('p',3))
 const input={product:'p',qty:1,key:'unique123',voucher:'V',price:1,points:20}
 await assert.rejects(a.checkout({...input,points:80}))
 assert.equal((await a.cart())[0].stock,2)
 const id=await a.checkout(input)
 assert.equal((await a.cart()).length,0)
 assert.equal((await a.order(id)).amount,4880)
 assert.equal(await b.order(id),undefined)
 await a.setQuantity('p',1)
 assert.equal(await a.checkout(input),id)
 assert.equal((await a.cart()).length,1)
 await assert.rejects(a.checkout({...input,key:'other123'}))
 assert.equal((await db.execute('SELECT count(*) n FROM ledger')).rows[0].n,1)
 await b.setQuantity('p',1)
 await b.setQuantity('p',0)
 assert.equal((await b.cart()).length,0)
 assert.equal((await a.cart()).length,1)
 await db.execute('UPDATE users SET active=0')
 await assert.rejects(a.setQuantity('p',0),/access/)
 await assert.rejects(a.setQuantity('p',1))
 assert.equal((await db.execute('SELECT count(*) n FROM cart_items')).rows[0].n,1)
 assert.equal(await a.order(id),undefined)
 await assert.rejects(a.checkout(input))
 await assert.rejects(register(auth('a')))
})

test('deny revoked, wrong project and unsupported provider before database access',async()=>{
 const revoked=auth('x')
 revoked.verifyIdToken=async(_,check)=>{assert.equal(check,true);throw Error('revoked')}
 await assert.rejects(member(null,revoked,null),/revoked/)
 const wrong=auth('x')
 wrong.app.options.projectId='other'
 await assert.rejects(member(null,wrong,null),/project/)
 await assert.rejects(member(null,auth('x','anonymous'),null),/identity/)
})


import {sessions} from './d1-session.mjs'
import {DatabaseSync} from 'node:sqlite'
test('Firebase Google needs matching active D1 and Turso bindings on every request',async t=>{
 const d=new DatabaseSync(':memory:')
 const db=createClient({url:'file::memory:'})
 t.after(()=>{d.close();db.close()})
 d.exec(readFileSync(new URL('./preview-d1.sql',import.meta.url),'utf8'))
 await db.executeMultiple(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
 const binding={prepare(sql){
  const st=d.prepare(sql)
  return {bind:(...args)=>({first:()=>st.get(...args),run:()=>({meta:st.run(...args)})})}
 }}
 const store=sessions(binding)
 const login=auth('firebase1','google.com',{firebase:{sign_in_provider:'google.com',identities:{'google.com':['google1']}}})
 await assert.rejects(member(db,auth('other','password',{mp_staging:false}),null,{register:true}),/identity/)
 await assert.rejects(member(db,login,null,{register:true}),/session/)
 assert.equal((await db.execute('SELECT count(*) n FROM users')).rows[0].n,0)
 d.exec("INSERT INTO mp_preview_members VALUES('member1','google1',1)")
 const {token}=await store.issue(async()=>({sub:'google1',exp:Math.floor(Date.now()/1000)+100,email_verified:true}),async()=> 'member1','fixture')
 const get=()=>member(db,login,null,{session:token,d1:binding})
 await assert.rejects(get(),/access/)
 await db.executeMultiple("INSERT INTO users(id,name) VALUES('member1','test'),('member2','test2'); INSERT INTO identities VALUES('firebase','firebase1','member1'),('google','google1','member2')")
 await assert.rejects(get(),/binding/)
 await db.execute("UPDATE identities SET user_id='member1' WHERE provider='google'")
 await assert.rejects(member(db,auth('firebase1'),null),/binding/)
 const a=await get()
 assert.deepEqual(Array.from(await a.cart()),[])
 d.exec("UPDATE mp_preview_members SET active=0")
 await assert.rejects(a.cart(),/session/)
 d.exec("UPDATE mp_preview_members SET active=1")
 await store.revoke(token)
 await assert.rejects(get(),/session/)
 await assert.rejects(a.setQuantity('p',1),/session/)
 await assert.rejects(a.checkout({}),/session/)
})
