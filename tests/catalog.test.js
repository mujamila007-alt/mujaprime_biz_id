import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {onRequest as read} from '../functions/api/catalog.js'
import {onRequest as write} from '../functions/api/admin-products.js'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('migrations/0001.sql','utf8'))
db.exec(readFileSync('migrations/0003.sql','utf8'))
db.exec(readFileSync('migrations/0004.sql','utf8'))
db.exec(readFileSync('migrations/0005.sql','utf8'))
const key=crypto.randomUUID()
const env={CLEAN_ADMIN_KEY:key,CLEAN_DB:{prepare:sql=>({bind:(...args)=>({all:()=>({results:db.prepare(sql).all(...args)}),run:()=>({meta:db.prepare(sql).run(...args)})})})}}
const get=async(q='')=>(await read({env,request:new Request('https://example.org/'+q)})).json()
const add=(params,k=key)=>write({env,request:new Request('https://example.org/',{method:'POST',headers:{Authorization:'Bearer '+k},body:JSON.stringify({name:'Test',method:'direct',price:100,active:true,...params})})})
test('starts empty and ignores legacy DB',async()=>{
 assert.deepEqual(await get(),{products:[]})
 assert.equal((await read({env:{DB:env.CLEAN_DB},request:new Request('https://example.org')})).status,503)
})
test('rejects invalid writes',async()=>{
 assert.equal((await add({},'wrong')).status,401)
 assert.equal((await add({price:-1})).status,400)
 assert.equal((await add({parent:'missing'})).status,409)
})
test('direct and inactive',async()=>{
 const {id}=await (await add({})).json()
 assert.equal((await add({parent:id})).status,409)
 await add({active:false})
 assert.deepEqual((await get()).products.map(x=>x.id),[id])
})
for(const method of ['list','list2'])test(method,async()=>{
 const {id}=await (await add({method,price:0})).json()
 const q='?parent='+id
 assert.deepEqual((await get(q)).products,[])
 const item=await (await add({parent:id})).json()
 assert.equal((await get(q)).products[0].id,item.id)
 assert.ok(!(await get()).products.some(x=>x.id===item.id))
 db.prepare('UPDATE products SET active=0 WHERE id=?').run(id)
 assert.deepEqual((await get(q)).products,[])
})
