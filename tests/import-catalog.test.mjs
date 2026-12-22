import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {planCatalog,importCatalog} from '../operations/import-catalog.mjs'
import {catalog} from '../edge/catalog.mjs'
test('Firestore parent/child + direct product to business DB and public API, rollback on mismatch',async()=>{
 const source=new DatabaseSync(':memory:'),db=new DatabaseSync(':memory:')
 source.exec('CREATE TABLE documents(path TEXT PRIMARY KEY,raw TEXT)')
 for(const file of ['lab/schema.sql','operations/business.sql'])db.exec(readFileSync(new URL('../'+file,import.meta.url),'utf8'))
 const images=new Map()
 for(const [path,extra] of [['products/g',{productType:'collection2',status:'active'}],['products/p',{productType:'direct',status:'active'}],['collection_items/c',{groupId:'g',redirectPage:'status-whatsapp'}]]){
   const fields=Object.fromEntries(Object.entries({name:path,price:2000,stock:3,...extra}).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))
   source.prepare('INSERT INTO documents VALUES(?,?)').run(path,JSON.stringify({fields}))
   images.set(path,'a'.repeat(64)+'.webp')
 }
 assert.throws(()=>planCatalog(source,new Map()))
 const plan=planCatalog(source,images)
 const execute=async({sql,args})=>{
   const st=db.prepare(sql)
   return st.columns().length?{rows:st.all(...args)}:{rowsAffected:st.run(...args).changes}
 }
 const client={execute,transaction:async()=>{
   db.exec('BEGIN IMMEDIATE')
   return {execute,commit:()=>db.exec('COMMIT'),rollback:()=>db.exec('ROLLBACK'),close(){}}
 }}
 plan.products.get('p').stock=4
 await assert.rejects(importCatalog(client,plan))
 assert.equal(db.prepare('SELECT count(*) n FROM products').get().n,0)
 assert.equal(await importCatalog(client,planCatalog(source,images)),3)
 await assert.rejects(importCatalog(client,plan))
 const {docs}=await catalog(client,{action:'query',collection:'collection_items',filters:[{field:'groupId',op:'==',value:'g'}]})
 assert.equal(docs[0].data.redirectPage,'status-whatsapp')
 assert.equal((await catalog(client,{action:'getDoc',collection:'products',id:'p'})).doc.data.productType,'direct')
 assert.equal(db.prepare("SELECT kind FROM products WHERE id='p'").get().kind,'single')
})
