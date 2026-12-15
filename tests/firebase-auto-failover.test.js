import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isQuotaExceeded,
  isSafeToRestoreReplicaAfterWriteFailure
} from '../api/_firebase-auto.js';

test('recognizes Firestore quota exhaustion', () => {
  assert.equal(isQuotaExceeded({ code: 8 }), true);
  assert.equal(isQuotaExceeded({ code: '8' }), true);
  assert.equal(isQuotaExceeded({ code: 'RESOURCE_EXHAUSTED' }), true);
  assert.equal(isQuotaExceeded({ code: 'resource-exhausted' }), true);
  assert.equal(isQuotaExceeded({ message: 'Quota exceeded' }), true);
});

test('does not switch on unrelated errors', () => {
  assert.equal(isQuotaExceeded({ code: 'UNAVAILABLE' }), false);
  assert.equal(isQuotaExceeded({ code: 'PERMISSION_DENIED' }), false);
  assert.equal(isQuotaExceeded(null), false);
});

test('restores replica readiness after rejected writes that cannot have committed', () => {
  for (const status of [400, 403, 404, 409]) {
    assert.equal(isSafeToRestoreReplicaAfterWriteFailure({ status }), true);
  }
  assert.equal(isSafeToRestoreReplicaAfterWriteFailure({ code: 8 }), true);
});

test('keeps replica suspended after ambiguous server-side write failures', () => {
  assert.equal(isSafeToRestoreReplicaAfterWriteFailure({ status: 500 }), false);
  assert.equal(isSafeToRestoreReplicaAfterWriteFailure({ code: 'INTERNAL' }), false);
});
