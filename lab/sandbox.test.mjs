import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,createHmac} from 'node:crypto'
import {open,migrate} from './migrate.mjs'
import sample from './sample.json' with {type:'json'}
import {checkout} from './business.mjs'
import {setup,member,history,receipt,report,confirm} from './sandbox.mjs'

function fixture(t) {
  const db=open()
  t.after(()=>db.close())
  migrate(db,sample)
  setup(db)
  return db
}

test('Verified Google subject and matching active sandbox session required',async t=>{
  const db=fixture(t)
  db.exec("INSERT INTO identities VALUES('google','sub1','u')")
  const row={scope:'sandbox',revoked:false,user_id:'u',google_sub:'sub1',expires:Math.floor(Date.now()/1000)+60}
  const verify=async()=>({sub:'sub1',email_verified:true})
  const auth=(lookup,v=verify)=>member(db,{lookup,verify:v},'mock','session')
  assert.equal(await auth(async()=>row),'u')
  for(const patch of [{scope:'other'},{revoked:true},{expires:0},{user_id:'v'},{google_sub:'sub2'}])
    await assert.rejects(auth(async()=>({...row,...patch})))
  const down=async()=>{throw Error('unavailable')}
  await assert.rejects(auth(down))
  await assert.rejects(auth(async()=>row,down))
  await assert.rejects(auth(async()=>row,async()=>({sub:'sub1',email_verified:false})))
})

test('Receipt, signed confirmation, replay, rollback and accounting',t=>{
  const db=fixture(t)
  const id=checkout(db,'u',{product:'p',qty:1,key:'sandbox1',points:10})
  const key=randomBytes(32),ts=Math.floor(Date.now()/1000)
  const event={ref:'ref1',id,amount:4990,type:'sandbox.paid',currency:'IDR'}
  function send(patch={},time=ts,secret=key){
    const raw=Buffer.from(JSON.stringify({...event,...patch}))
    const sig=createHmac('sha256',secret).update(String(time)+'.').update(raw).digest('hex')
    return confirm(db,key,time,raw,sig)
  }
  assert.throws(()=>receipt(db,'v',id,'sandbox/receipt1'))
  receipt(db,'u',id,'sandbox/receipt1')
  assert.equal(history(db,'v').length,0)
  for(const patch of [{type:'uploaded'},{currency:'USD'},{amount:5000},{ref:''}])
    assert.throws(()=>send(patch))
  assert.throws(()=>send({},ts-301))
  assert.throws(()=>send({},ts,randomBytes(32)))
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON sandbox_outbox BEGIN SELECT RAISE(ABORT,'offline'); END")
  assert.throws(()=>send(),/offline/)
  assert.equal(history(db,'u').find(o=>o.id===id).state,'pending')
  assert.equal(report(db).paid,0)
  db.exec('DROP TRIGGER fail')
  assert.equal(send(),true)
  assert.equal(send(),false)
  assert.throws(()=>send({ref:'ref2'}))
  assert.deepEqual({...report(db)},{paid:1,total:4990})
  assert.equal(db.prepare('SELECT count(*) n FROM sandbox_outbox').get().n,1)
  assert.equal(db.prepare("SELECT points FROM users WHERE id='u'").get().points,44)
  assert.equal(history(db,'u').find(o=>o.id===id).state,'paid')
})

test('Reject ambiguous imports before committing the first 100 rows',t=>{
  const db=open()
  t.after(()=>db.close())
  const registrations=Array.from({length:101},(_,i)=>({...sample.registrations[0],id:'u'+i}))
  registrations.push(...sample.registrations)
  const input={...sample,registrations}
  for (const patch of [
    {orders:[{...sample.orders[0],state:'automatic'}]},
    {orders:[{...sample.orders[0],memberId:'unknown'}]},
    {products:[{...sample.products[0],price:Number.MAX_SAFE_INTEGER+1}]},
    {collection_items:[{...sample.products[0],groupId:'p'}]},
    {collection_items:[{...sample.products[0],id:'child',groupId:'missing'}]}
  ]) {
    assert.throws(()=>migrate(db,{...input,...patch}))
    for (const table of ['users','checkpoints'])
      assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0)
  }
  assert.equal(migrate(db,input).users.n,103)
})
