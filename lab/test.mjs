import {open,migrate} from './migrate.mjs'
import {checkout,settleSandbox,identity,order} from './business.mjs'
import {catalog,read} from './catalog.mjs'
import sample from './sample.json' with {type:'json'}
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {backup} from 'node:sqlite'
const input={key:'abcdefgh',product:'p',qty:1,price:1}
if(!isMainThread){
 const db=open(workerData.file)
 try{checkout(db,workerData.uid,input);parentPort.postMessage(true)}catch(e){if(e.message!=='Rejected')throw e;parentPort.postMessage(false)}finally{db.close()}
}else{
test('replay migration, reject orphans and identify by stable subject',()=>{
 const d=open();assert.deepEqual(migrate(d,sample),migrate(d,sample));assert.equal(identity(d,'legacy','u'),'u');assert.equal(identity(d,'google','u'),undefined)
 assert.throws(()=>migrate(open(),{...sample,registrations:[]}),/FOREIGN/)
})
test('price, voucher, rollback, owner, points, duplicate payment',()=>{
 const d=open();migrate(d,sample)
 d.exec("INSERT INTO vouchers VALUES('X',500,2000,1,unixepoch()+60)")
 const req={...input,voucher:'X',points:50}
 assert.throws(()=>checkout(d,'v',req))
 const id=checkout(d,'u',req);assert.equal(id,checkout(d,'u',req))
 assert.equal(order(d,'v',id),undefined);assert.equal(order(d,'u',id).amount,4450)
 const event={ref:'r',id,amount:4450}
 assert.throws(()=>settleSandbox(d,{...event,amount:1}))
 assert.equal(settleSandbox(d,event),true);assert.equal(settleSandbox(d,event),false)
 assert.equal(d.prepare("SELECT points FROM users WHERE id='u'").get().points,4)
 assert.equal(d.prepare('SELECT remaining FROM vouchers').get().remaining,0)
})
test('last stock across workers and consistent SQLite restore',async()=>{
 const dir=mkdtempSync(tmpdir()+'/muja-'),file=dir+'/data'
 try{
 const db=open(file);migrate(db,sample)
 const results=await Promise.all(['u','v'].map(uid=>new Promise((resolve,reject)=>new Worker(new URL(import.meta.url),{workerData:{uid,file}}).on('message',resolve).on('error',reject))))
 assert.equal(results.filter(Boolean).length,1)
 await backup(db,dir+'/restore');db.close()
 const restored=open(dir+'/restore')
 assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
 assert.equal(restored.prepare('SELECT stock FROM products').get().stock,0)
 assert.equal(restored.prepare('SELECT count(*) n FROM orders').get().n,2);restored.close()
 }finally{rmSync(dir,{recursive:true,force:true})}
})
test('Turso HTTP mock, no Firestore, cache, timeout, fallback and cold outage',async()=>{
 let t=0,n=0
 const env={VERCEL_ENV:'preview',MP_STAGING_PROJECT_ID:'prj_rbGJx0LYZCwA3OY164sTrRrpDBYx',VERCEL_PROJECT_ID:'prj_rbGJx0LYZCwA3OY164sTrRrpDBYx',MP_TEST_TURSO_URL:'libsql://mujaprime-staging-mujamila.aws-ap-southeast-1.turso.io',MP_TEST_TURSO_TOKEN:'test'}
 const send=async(url,opts)=>{
 assert.equal(url,'https://mujaprime-staging-mujamila.aws-ap-southeast-1.turso.io/v2/pipeline');assert.ok(opts.signal)
 if(n++)throw Error('offline')
 const cols=['id','name','price','stock','private'].map(name=>({name}))
 const rows=[['p','Demo',12,1,'secret'].map(value=>({value,type:typeof value==='number'?'integer':'text'}))]
 return Response.json({results:[{response:{result:{cols,rows}}}]})
 }
 const get=catalog(()=>read(env,send),[],()=>t)
 await Promise.all(Array.from({length:50},()=>get()))
 assert.equal(n,1);assert.equal((await get()).mode,'cache')
 t=300001;const result=await get();assert.equal(result.mode,'snapshot');assert.equal(result.items[0].name,'Demo');assert.ok(!JSON.stringify(result).includes('secret'))
 await get();assert.equal(n,2)
 assert.equal((await catalog(()=>read(env,send),[])()).mode,'snapshot')
})
}
import {packSandbox,verifySandbox} from './backup.mjs'
import {randomBytes} from 'node:crypto'
import {severity} from './monitor.mjs'
if(isMainThread)test('encrypted backup, isolated restore, corruption rejection and alert boundaries',async()=>{
 const db=open();migrate(db,sample)
 const key=randomBytes(32),file=await packSandbox(db,key)
 assert.equal((await verifySandbox(file,key)).total,4000)
 await assert.rejects(verifySandbox(file,randomBytes(32)))
 file.data[20]^=1
 await assert.rejects(verifySandbox(file,key),/Checksum/)
 assert.deepEqual([59,60,80,90,95,100].map(severity),['Normal','Peringatan','Penghematan','Kritis','Prioritas layanan penting','Fallback'])
})
