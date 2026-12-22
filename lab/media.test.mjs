import test from 'node:test'
import assert from 'node:assert/strict'
import {mediaURL,read} from './catalog.mjs'
import {open} from './migrate.mjs'
test('public versioned media only and exact project isolation before sending',async t=>{
 const host='cdn.example.invalid',key='/catalog/item/0123456789abcdef.webp'
 assert.equal(mediaURL(key,host),'https://'+host+key)
 assert.equal(mediaURL('https://'+host+key,host),'https://'+host+key)
 for(const path of ['data:image/png;base64,AAA',key+'?signature=x','/orders/a.png','https://other.invalid'+key,'/catalog/../a.png'])assert.equal(mediaURL(path,host),'')
 const project='prj_rbGJx0LYZCwA3OY164sTrRrpDBYx'
 const env={VERCEL_ENV:'preview',MP_STAGING_PROJECT_ID:project,VERCEL_PROJECT_ID:project,MP_TEST_TURSO_URL:'libsql://mujaprime-staging-mujamila.aws-ap-southeast-1.turso.io',MP_TEST_TURSO_TOKEN:'fixture',MP_PUBLIC_MEDIA_HOST:host}
 const db=open()
 t.after(()=>db.close())
 const insert=db.prepare("INSERT INTO products(id,name,kind,image,price,stock,active) VALUES(?, 'demo','single',?,10000,1,1)")
 insert.run('a',key)
 insert.run('b','data:image/png;base64,'+'A'.repeat(100000))
 insert.run('c','/private/receipt')
 let calls=0
 const send=async(url,opts)=>{
  calls++
  const stmt=JSON.parse(opts.body).requests[0].stmt
  const rows=db.prepare(stmt.sql).all(Number(stmt.args[0].value))
  assert.equal(rows[1].image,null)
  assert.equal(rows[2].image,null)
  const cols=Object.keys(rows[0]).map(name=>({name}))
  return Response.json({results:[{response:{result:{cols,rows:rows.map(r=>Object.values(r).map(value=>({value})))}}}]})
 }
 for(const patch of [{VERCEL_ENV:'production'},{VERCEL_PROJECT_ID:'other'},{MP_TEST_TURSO_URL:'libsql://other.turso.io'}])await assert.rejects(read({...env,...patch},send))
 assert.equal(calls,0)
 const result=await read(env,send)
 assert.equal(result[0].image,'https://'+host+key)
 assert.equal(result[1].image,'')
 assert(JSON.stringify(result).length<1000)
})
