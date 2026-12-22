import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { observePool } from '../api/_neon-pool.js';
import { readPublicCatalog } from '../api/_catalog-recovery.js';

test('idle error is consumed without leaking details or retrying failed queries', async t => {
  const warn=t.mock.method(console,'warn',()=>{});
  const pool=observePool(new EventEmitter(),'archive');
  const failure=Object.assign(new Error('private connection details'),{code:'ECONNRESET'});
  pool.emit('error',failure);
  assert.deepEqual(warn.mock.calls[0].arguments,['[neon] idle client disconnected',{role:'archive'}]);
  const query=t.mock.fn(async()=>{throw failure});
  pool.query=query;
  await assert.rejects(pool.query(),e=>e===failure);
  assert.equal(query.mock.callCount(),1);
});

test('control reset can recover public reads only and does not promote the replica',async()=>{
  const calls=[];
  const opts={payload:{action:'query',collection:'products'},resolveState:async()=>{throw {code:'ECONNRESET'}},
    read:async (backend,flags)=>{calls.push([backend,flags.reason]);return {status:200,body:{docs:backend==='primary'?[{id:'p'}]:[]}}},
    switchOnQuota:()=>assert.fail(),isFirestoreQuota:()=>false};
  assert.equal((await readPublicCatalog(opts)).body.docs[0].id,'p');
  await assert.rejects(readPublicCatalog({...opts,payload:{action:'update',collection:'products'}}));
  assert.deepEqual(calls,[['temporary','control_unavailable'],['primary','control_unavailable']]);
});
