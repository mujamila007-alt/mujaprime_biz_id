import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/recovery-product-metadata.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
test('metadata endpoint fails closed before network',async()=>{
 const origin='https://mujaprime-biz-id.pages.dev',env={AUTH_SECRET:'test-only-secret-at-least-24-characters'};
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const headers={Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie,'Content-Type':'application/json'};
 const run=(h,e=env,body={id:'p1',patch:{discount:10}})=>onRequest({request:new Request(origin+'/api/recovery-product-metadata',{method:'POST',headers:h,body:JSON.stringify(body)}),env:e});
 assert.equal((await run({...headers,Origin:'https://evil.example'})).status,403);
 assert.equal((await run({...headers,Cookie:''})).status,401);
 assert.equal((await run(headers)).status,503);
 assert.equal((await run(headers,{...env,MP_ADMIN_METADATA_WRITE_ENABLED:'true'},{id:'p1',patch:{points:99}})).status,400);
});
