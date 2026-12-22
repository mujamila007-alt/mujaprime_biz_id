import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {migrateMedia} from '../operations/catalog-media.mjs'

test('legacy JSON is verified before R2 create-only upload and verified after readback',async()=>{
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
 const hash=createHash('sha256').update(Buffer.from(png,'base64')).digest('hex')
 const inventory=new Map([['products/x',hash],['collection_items/y',hash]])
 let writes=0,file
 const legacy={get:async key=>key==='catalog/products/x.json'?{size:200,json:async()=>({imageUrl:'data:image/png;base64,'+png})}:null}
 const publicBucket={get:async()=>file,put:async(key,b,opts)=>{
   assert.equal(key,'products/'+hash+'.png')
   assert.equal(opts.onlyIf.etagDoesNotMatch,'*')
   writes++
   file={httpMetadata:opts.httpMetadata,size:b.length,arrayBuffer:async()=>b}
 }}
 const args={inventory,legacy,publicBucket,inline:new Map([['collection_items/y','data:image/png;base64,'+png]])}
 assert.equal((await migrateMedia(args)).uniqueImages,1)
 await assert.rejects(migrateMedia({...args,apply:true,inventory:new Map([...inventory,['orders/private',hash]])}))
 assert.equal(writes,0)
 for(let i=0;i<2;i++)assert.equal((await migrateMedia({...args,apply:true})).get('products/x'),hash+'.png')
 assert.equal(writes,1)
 file.arrayBuffer=async()=>Buffer.from('mismatch')
 await assert.rejects(migrateMedia({...args,apply:true}))
 assert.equal(writes,1)
})
