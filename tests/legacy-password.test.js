import test from 'node:test';
import assert from 'node:assert/strict';
import {scryptSync} from 'node:crypto';
import {verifyLegacyPassword} from '../functions/_legacy-password.js';
test('legacy password format verifies only correct password',async()=>{
 const salt=Buffer.alloc(16,7),password='test-password-only';
 const hash=scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
 const encoded=['scrypt','16384','8','1',salt.toString('base64url'),hash.toString('base64url')].join('$');
 assert.equal(await verifyLegacyPassword(password,encoded),true);
 assert.equal(await verifyLegacyPassword('wrong-password',encoded),false);
 assert.equal(await verifyLegacyPassword(password,encoded+'x'),false);
 assert.equal(await verifyLegacyPassword(password,encoded.replace('16384','32768')),false);
 assert.equal(await verifyLegacyPassword('x'.repeat(129),encoded),false);
 assert.equal(await verifyLegacyPassword(null,encoded),false);
});

import {classifyLegacyPassword} from '../functions/_legacy-password.js';
test('malformed stored hash is unavailable, not mismatch',async()=>{assert.equal(await classifyLegacyPassword('synthetic-password','invalid'),'unavailable');});
