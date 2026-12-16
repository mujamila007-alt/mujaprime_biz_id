import test from 'node:test';
import assert from 'node:assert/strict';
import {readFixedPublicCatalog} from '../api/_catalog-recovery.js';
import {getCloudflareSupportStatus} from '../lib/muja-cloudflare-support.js';
import worker from '../cloudflare/mujaprime-support-worker.mjs';
const payload={action:'query',collection:'products'};
test('fixed temporary catalog returns documents when Neon images fail',async()=>{
  const r=await readFixedPublicCatalog({payload,backend:'temporary',read:async(backend,recovery)=>{
    assert.equal(backend,'temporary');recovery.imagesUnavailable=true;return {status:200,body:{docs:[{id:'test'}]}};
  }});
  assert.equal(r.body.docs.length,1);assert.equal(r.body.recovery.imagesUnavailable,true);
});
test('fixed route rejects private reads and mutations',async()=>{
  for(const p of [{action:'query',collection:'registrations'},{action:'set',collection:'products'}]){
    await assert.rejects(readFixedPublicCatalog({payload:p,backend:'temporary',read:()=>assert.fail('not authorized')}));
  }
});
test('Cloudflare health cannot operate in production',async()=>{
  const r=await getCloudflareSupportStatus({VERCEL_ENV:'production',MUJA_CLOUDFLARE_PREVIEW:'1'},()=>assert.fail('must not fetch'));
  assert.equal(r.status,404);
});
test('Worker refuses unauthenticated and arbitrary routes',async()=>{
  const env={SUPPORT_TOKEN:'a'.repeat(64)};
  assert.equal((await worker.fetch(new Request('https://example.com/v1/status'),env)).status,401);
  assert.equal((await worker.fetch(new Request('https://example.com/query'),env)).status,404);
});
test('Worker and Vercel bridge keep unverified status pending',async()=>{
  const token='a'.repeat(64);
  const workerEnv={SUPPORT_TOKEN:token,SUPPORT_DB:{prepare:()=>({all:async()=>({results:[{dataset:'member_auth',status:'verified',source_count:4,target_count:3},{dataset:'images',status:'pending'}]})})},MEDIA_STAGING:{get:async()=>null}};
  const env={VERCEL_ENV:'preview',MUJA_CLOUDFLARE_PREVIEW:'1',MUJA_CLOUDFLARE_SUPPORT_URL:'https://example.com/v1/status',MUJA_CLOUDFLARE_SUPPORT_TOKEN:token};
  const result=await getCloudflareSupportStatus(env,(url,opts)=>worker.fetch(new Request(url,opts),workerEnv));
  assert.equal(result.status,200);assert.deepEqual(result.body.datasets,{member_auth:'pending',failover_state:'pending',images:'pending'});assert.equal(result.body.productionEnabled,false);
});
test('Worker error remains unavailable; no promotion',async()=>{
  const r=await getCloudflareSupportStatus({VERCEL_ENV:'preview',MUJA_CLOUDFLARE_PREVIEW:'1',MUJA_CLOUDFLARE_SUPPORT_URL:'https://example.com/v1/status',MUJA_CLOUDFLARE_SUPPORT_TOKEN:'a'.repeat(64)},async()=>new Response('',{status:503}));
  assert.equal(r.status,503);assert.equal(r.body.ok,false);
});
