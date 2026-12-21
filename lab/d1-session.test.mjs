import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {sessions,schema} from './d1-session.mjs'
import {member} from './sandbox.mjs'
import {open,migrate} from './migrate.mjs'
import sample from './sample.json' with {type:'json'}

test('Isolated D1 session SQL: subject, storage, expiry, logout and unavailable binding',async t=>{
  const d=new DatabaseSync(':memory:'), accounts=open()
  t.after(()=>{ d.close(); accounts.close() })
  migrate(accounts,sample)
  accounts.exec("INSERT INTO identities VALUES('google','sub1','u')")
  d.exec(schema)
  const mock={prepare(sql){
    const q=d.prepare(sql)
    return {bind:(...args)=>({first:()=>q.get(...args),run:()=>({meta:q.run(...args)})})}
  }}
  let now=Math.floor(Date.now()/1000)
  const s=sessions(mock,()=>now)
  const claims={sub:'sub1',email_verified:true,exp:now+3600}
  const verify=async()=>claims
  const resolve=(provider,sub)=>accounts.prepare('SELECT user_id FROM identities WHERE provider=? AND subject=?').get(provider,sub)?.user_id
  for(const patch of [{exp:now},{email_verified:false},{sub:'unbound'}])
    await assert.rejects(s.issue(async()=>({...claims,...patch}),resolve,'mock'))
  const a=await s.issue(verify,resolve,'mock')
  assert.equal(a.expires,now+1800)
  assert.notEqual(d.prepare('SELECT digest FROM mp_preview_sessions').get().digest,a.token)
  assert.equal(await member(accounts,{verify,lookup:s.lookup},'mock',a.token),'u')
  await s.revoke(a.token)
  await assert.rejects(member(accounts,{verify,lookup:s.lookup},'mock',a.token))
  const b=await s.issue(async()=>({...claims,exp:now+5}),resolve,'mock')
  assert.notEqual(a.token,b.token)
  now+=5
  assert.equal(await s.lookup(b.token),null)
  await assert.rejects(s.lookup('invalid'))
  await assert.rejects(sessions({}).lookup(a.token))
})
