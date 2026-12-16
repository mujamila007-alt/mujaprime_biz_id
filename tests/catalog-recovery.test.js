import test from 'node:test';
import assert from 'node:assert/strict';
import { isPublicCatalogRead, isNeonUnavailable, readPublicCatalog } from '../api/_catalog-recovery.js';

const payload = {action:'query',collection:'products'};
const quota = Object.assign(new Error('RESOURCE_EXHAUSTED'), {code:8});
const neon = Object.assign(new Error('Your account or project has exceeded the quota.'), {code:'53000'});
const state = {activeBackend:'primary',temporaryReady:true,syncInProgress:false};
const isFirestoreQuota = error => error.code===8;

function setup(overrides = {}) {
  const calls=[];
  const options={payload,isFirestoreQuota,resolveState:async()=>state,
    read:async (backend,recovery)=>{calls.push(['read',backend,recovery]);return {backend,recovery};},
    switchOnQuota:async()=>{calls.push(['switch']);return true;},
    getState:async()=>state,
    ...overrides};
  return {calls, options};
}

test('only public catalog reads are eligible; never admin, private data or writes', ()=>{
  for(const collection of ['products','collection_items','sections'])assert.equal(isPublicCatalogRead({...payload,collection}),true);
  for(const collection of ['registrations','orders','access_tokens','settings','user_poins','poin_products'])assert.equal(isPublicCatalogRead({...payload,collection}),false);
  for(const action of ['set','add','delete','update','batch','multiQuery','member:login'])assert.equal(isPublicCatalogRead({...payload,action}),false);
  assert.equal(isPublicCatalogRead(payload,true),false);
  assert.equal(isPublicCatalogRead({...payload,publicCatalog:true},true),true);
  assert.equal(isPublicCatalogRead({...payload,collection:'orders',publicCatalog:true},true),false);
});

test('distinguishes Neon quota from Firestore quota and auth errors',()=>{
  assert.equal(isNeonUnavailable(neon),true);
  assert.equal(isNeonUnavailable({code:'08006'}),true);
  assert.equal(isNeonUnavailable(quota),false);
  assert.equal(isNeonUnavailable({code:'PERMISSION_DENIED'}),false);
});

test('healthy primary and persisted temporary use their actual source',async()=>{
  for(const backend of ['primary','temporary']){
    const {options,calls}=setup({resolveState:async()=>({...state,activeBackend:backend})});
    assert.deepEqual(await readPublicCatalog(options),{backend,recovery:{}});
    assert.deepEqual(calls,[['read',backend,{}]]);
  }
});

test('Neon quota uses marked temporary read without calling the switch operation',async()=>{
  const {options,calls}=setup({resolveState:async()=>{throw neon;}});
  assert.deepEqual(await readPublicCatalog(options),{backend:'temporary',recovery:{reason:'control_unavailable'}});
  assert.deepEqual(calls,[['read','temporary',{reason:'control_unavailable'}]]);
});

test('primary Firestore quota switches to verified temporary in auto mode',async()=>{
  const {options,calls}=setup();
  options.read=async (backend,recovery)=>{calls.push(['read',backend,recovery]);if(backend==='primary')throw quota;return backend;};
  assert.equal(await readPublicCatalog(options),'temporary');
  assert.deepEqual(calls,[['read','primary',{}],['switch'],['read','temporary',{}]]);
});

test('unready replica can only provide explicitly marked catalog reads',async()=>{
  const {options,calls}=setup({switchOnQuota:async()=>false,getState:async()=>({...state,temporaryReady:false})});
  options.read=async (backend,recovery)=>{calls.push([backend,recovery]);if(backend==='primary')throw quota;return recovery;};
  assert.deepEqual(await readPublicCatalog(options),{reason:'replica_unverified'});
  assert.deepEqual(calls,[['primary',{}],['temporary',{reason:'replica_unverified'}]]);
});

test('if Neon fails during switching, temporary remains only a recovery read',async()=>{
  const {options}=setup({switchOnQuota:async()=>{throw neon;}});
  options.read=async (backend,recovery)=>{if(backend==='primary')throw quota;return recovery;};
  assert.deepEqual(await readPublicCatalog(options),{reason:'control_unavailable'});
});

test('permission failures never trigger fallback; sync in progress never promotes',async()=>{
  const denied=Object.assign(new Error('Denied'),{code:'PERMISSION_DENIED'});
  let {options,calls}=setup({read:async()=>{throw denied;}});
  await assert.rejects(()=>readPublicCatalog(options),denied);
  assert.deepEqual(calls,[]);
  ({options,calls}=setup({resolveState:async()=>({...state,syncInProgress:true}),read:async()=>{throw quota;}}));
  await assert.rejects(()=>readPublicCatalog(options),quota);assert.deepEqual(calls,[]);
});

test('both backends unavailable returns failure, never silently empty data',async()=>{
  const {options}=setup({resolveState:async()=>{throw neon;},read:async()=>{throw quota;}});
  await assert.rejects(()=>readPublicCatalog(options),quota);
});


test('empty backup during Neon outage reads nonempty primary without promotion',async()=>{
  const {options,calls}=setup({resolveState:async()=>{throw neon;}});
  options.read=async (backend,recovery)=>{calls.push([backend,recovery.reason]);return {status:200,body:{docs:backend==='primary'?[{id:'p1'}]:[]},backend};};
  const result=await readPublicCatalog(options);assert.equal(result.backend,'primary');assert.equal(result.body.docs.length,1);
  assert.deepEqual(calls,[['temporary','control_unavailable'],['primary','control_unavailable']]);
});
test('unreachable backup during control outage reads primary in recovery mode',async()=>{
  const {options,calls}=setup({resolveState:async()=>{throw neon;}});
  options.read=async (backend,recovery)=>{calls.push([backend,recovery.reason]);if(backend==='temporary')throw quota;return {status:200,body:{docs:[{id:'p1'}]}};};
  assert.equal((await readPublicCatalog(options)).body.docs.length,1);
  assert.deepEqual(calls,[['temporary','control_unavailable'],['primary','control_unavailable']]);
});
test('unavailable Primary does not turn an empty backup into an authoritative result',async()=>{
  const {options}=setup({resolveState:async()=>{throw neon;}});
  options.read=async (backend,recovery)=>{if(backend==='primary')throw quota;return {status:200,body:{docs:[],recovery}};};
  assert.deepEqual((await readPublicCatalog(options)).body.recovery,{reason:'control_unavailable'});
});

test('unverified new failover control leaves public recovery read-only',async()=>{
  const {options,calls}=setup({resolveState:async()=>{throw Object.assign(new Error('Not verified'),{code:'FIREBASE_CONTROL_UNVERIFIED'});}});
  assert.deepEqual(await readPublicCatalog(options),{backend:'temporary',recovery:{reason:'control_unavailable'}});
  assert.deepEqual(calls,[['read','temporary',{reason:'control_unavailable'}]]);
});
