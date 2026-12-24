import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEdit,onRequest} from '../functions/api/recovery-product-save.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
const origin='https://mujaprime-biz-id.pages.dev';
const env={AUTH_SECRET:'test-only-secret-at-least-24-characters'};
const good={id:'p1',name:'Product',price:100,stock:2};
test('strict field allowlist and numeric validation',()=>{assert.deepEqual(validateEdit(good),good);for(const v of [{...good,points:1},{...good,price:-1},{...good,stock:1.2},{...good,id:"x' OR 1=1"},{...good,name:'<img>'}])assert.throws(()=>validateEdit(v));});
test('origin, auth and disabled flag fail closed',async()=>{const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];const run=(headers)=>onRequest({request:new Request(origin+'/api/recovery-product-save',{method:'POST',headers,body:JSON.stringify(good)}),env});assert.equal((await run({Origin:'https://evil.example','X-MP-Admin-Edit':'1',Cookie:cookie})).status,403);assert.equal((await run({Origin:origin,'X-MP-Admin-Edit':'1'})).status,401);assert.equal((await run({Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie})).status,503);});
