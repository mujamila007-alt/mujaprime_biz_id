import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {capture,save,restore,seal} from '../operations/firestore-snapshot.mjs'
const root='projects/shoppe-muja-prime/databases/(default)/documents/'
const time='2026-12-21T00:00:00.000123Z'
const fields={n:{integerValue:'9223372036854775807'},photo:{bytesValue:'AAEC'},nested:{mapValue:{fields:{date:{timestampValue:time}}}}}
const doc=path=>({name:root+path,fields,createTime:time,updateTime:time})
const source=()=>[{collectionIds:['products','orders'],nextPageToken:'root2'},{collectionIds:['registrations']},
 {documents:[doc('products/p')],nextPageToken:'p2'},{documents:[doc('products/missing/options/v')]},
 {documents:[doc('orders/o')]},{documents:[doc('registrations/u')]}]
test('one read time, paginated collections and descendants, authenticated archive to SQLite',async t=>{
 const requests=[],queue=source()
 const s=await capture(async(url,opts)=>{
   const params=opts.method==='POST'?JSON.parse(opts.body):Object.fromEntries(new URL(url).searchParams)
   if(opts.method==='GET')assert.equal(params.recursive,'true')
   else assert.ok(url.endsWith(':listCollectionIds'))
   requests.push(params)
   return queue.shift()
 })
 assert.equal(requests.length,6)
 assert.equal(new Set(requests.map(p=>p.readTime)).size,1)
 assert.equal(requests[3].pageToken,'p2')
 const dir=mkdtempSync(join(tmpdir(),'mp-fs-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const key=randomBytes(32),path=join(dir,'fs.mpb')
 const report=save(s,key,path)
 const bytes=readFileSync(path)
 assert.equal(report.documents,4)
 assert.deepEqual(restore(bytes,key,db=>{
   const row=db.prepare("SELECT raw FROM documents WHERE path='products/missing/options/v'").get()
   assert.deepEqual(JSON.parse(row.raw).fields,fields)
 }),report)
 assert.throws(()=>save(s,key,path),/EEXIST/)
 assert.throws(()=>restore(bytes,randomBytes(32)))
 bytes[bytes.length-1]^=1
 assert.throws(()=>restore(bytes,key))
})
test('abort on exhausted budget, wrong project, repeated pages or missing required data',async()=>{
 for(const [kind,budget,expected] of [['budget',2,/budget/],['path',20,/source/],['repeat',20,/pagination/],['missing',20,/empty-source/]]){
  const q=source()
  if(kind==='path')q[2].documents[0].name='other'
  if(kind==='repeat')q[3].nextPageToken='p2'
  if(kind==='missing')q[4]={}
  await assert.rejects(async()=>{
   const s=await capture(async()=>q.shift(),budget)
   const k=randomBytes(32)
   restore(seal(s,k),k)
  },expected)
 }
})
