import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from './preview-worker.mjs'
import {schema} from './d1-session.mjs'
test('SQLite staging session issuance, revocation and logout',async t=>{
 const d=new DatabaseSync(':memory:');t.after(()=>d.close());d.exec(schema);d.exec('CREATE TABLE mp_preview_members(user_id TEXT,google_sub TEXT,active INTEGER); INSERT INTO mp_preview_members VALUES (\'fixture\',\'sub1\',1)')
 const db={prepare(sql){const s=d.prepare(sql);return {bind:(...args)=>({first:()=>s.get(...args),run:()=>({meta:s.run(...args)})})}}}
 const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
 const env={MP_SCOPE:'staging',MP_PREVIEW_DB:db,MP_VERCEL_BRIDGE_TOKEN:'fixture',MP_GOOGLE_CLIENT_ID:'fixture',MP_GOOGLE_VERIFIER:{fetch:async()=>Response.json({iss:'accounts.google.com',aud:'fixture',sub:'sub1',email_verified:true,exp:Math.floor(Date.now()/1000)+600})}}
 const call=(method,cookie='')=>worker.fetch(new Request(origin+'/api/mp-session',{method,headers:{origin,cookie,'x-mp-bridge-token':'fixture',authorization:'Bearer fixture'}}),env)
 const r=await call('POST');assert.equal(r.status,200);const cookie=r.headers.get('set-cookie').split(';')[0];assert.equal((await call('GET',cookie)).status,200);assert.equal((await call('DELETE',cookie)).status,200);assert.equal((await call('GET',cookie)).status,401);d.exec('UPDATE mp_preview_members SET active=0');assert.equal((await call('POST')).status,401)
})
