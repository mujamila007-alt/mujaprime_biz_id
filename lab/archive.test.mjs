import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {archiveSandbox,checkArchive} from './backup.mjs'
import {open,migrate} from './migrate.mjs'
import sample from './sample.json' with {type:'json'}
test('encrypted archive must survive read-back and isolated restore, retaining previous copy',async t=>{
 const d=open()
 t.after(()=>d.close())
 migrate(d,sample)
 const key=randomBytes(32),objects=new Map()
 const privateStore={
  async put(path,data,options){
   assert.equal(options.onlyIf.etagDoesNotMatch,'*')
   assert.equal(options.httpMetadata.cacheControl,'private, no-store')
   assert(!data.includes('test@example.invalid'))
   assert(!data.includes('SQLite format 3'))
   if(objects.has(path))return null
   objects.set(path,Buffer.from(data))
   return {key:path}
  },
  async get(path){
   const data=objects.get(path)
   return data&&{size:data.length,arrayBuffer:async()=>Uint8Array.from(data).buffer}
  }
 }
 const cfg={privateStore,scope:'staging'}
 await assert.rejects(archiveSandbox(d,key,{...cfg,scope:'production'}),/Disabled/)
 assert.equal(objects.size,0)
 const first=await archiveSandbox(d,key,cfg)
 assert.equal(first.totals.total,4000)
 const second=await archiveSandbox(d,key,cfg)
 objects.get(second.manifest.path)[27]^=1
 await assert.rejects(checkArchive(privateStore,second.manifest,key),/Checksum/)
 await assert.rejects(checkArchive(privateStore,first.manifest,randomBytes(32)))
 await assert.rejects(checkArchive(privateStore,{...first.manifest,path:'other'},key),/manifest/)
 await assert.rejects(archiveSandbox(d,key,{...cfg,privateStore:{put:async()=>null}}),/not written/)
 await assert.rejects(archiveSandbox(d,key,{...cfg,privateStore:{...privateStore,get:async()=>null}}),/unavailable/)
 assert.equal((await checkArchive(privateStore,first.manifest,key)).n,1)
})
