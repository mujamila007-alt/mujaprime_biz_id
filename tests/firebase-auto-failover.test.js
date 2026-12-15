import assert from 'node:assert/strict';
import test from 'node:test';
import { isQuotaExceeded } from '../api/_firebase-auto.js';
test('recognizes Firestore quota exhaustion',()=>{assert.equal(isQuotaExceeded({code:8}),true);assert.equal(isQuotaExceeded({code:'RESOURCE_EXHAUSTED'}),true);assert.equal(isQuotaExceeded({message:'Quota exceeded'}),true);});
test('does not switch on unrelated errors',()=>{assert.equal(isQuotaExceeded({code:'UNAVAILABLE'}),false);assert.equal(isQuotaExceeded({code:'PERMISSION_DENIED'}),false);assert.equal(isQuotaExceeded(null),false);});
