import fs from 'node:fs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const source=fs.readFileSync('cloudflare.mjs','utf8')
const {api}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {api}').toString('base64'))
const env={FIREBASE_SERVICE_ACCOUNT_JSON:'mock',AUTH_SECRET:randomUUID(),ADMIN_PASSWORD:randomUUID(),ADMIN_EMAIL:'admin@example.invalid',MP_ENABLE_WRITES:'yes',DB:{},IMAGES:{}}
const host='https://www.mujaprime.biz.id'
globalThis.fetch=()=>assert.fail('unexpected external request')
const call=(route,data,cookie='',origin=host)=>api(new Request(host+'/api/auth/'+route,{method:data?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify(data)}),env,{})
const input={email:env.ADMIN_EMAIL,password:env.ADMIN_PASSWORD}
assert.equal((await call('login',input,'','https://other.invalid')).status,403)
assert.equal((await call('login',{...input,password:'wrong'})).status,401)
assert.equal((await call('login',{...input,email:'other@example.invalid'})).status,401)
const login=await call('login',input)
assert.equal(login.status,200)
const header=login.headers.get('set-cookie')
for(const flag of ['HttpOnly','Secure','SameSite='])assert.ok(header.includes(flag))
const cookie=header.split(';')[0]
const session=await call('session',undefined,cookie)
assert.ok(session.headers.get('cache-control').includes('no-store'))
assert.deepEqual(await session.json(),{authenticated:true,email:input.email})
assert.equal((await (await call('session')).json()).authenticated,false)
assert.match((await call('logout',{},cookie)).headers.get('set-cookie'),/Max-Age=0/)
console.log('PASS simulated admin login, cookie, session, logout and origin checks')
