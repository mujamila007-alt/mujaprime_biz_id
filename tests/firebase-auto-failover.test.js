import assert from 'node:assert/strict';
import test from 'node:test';
import admin from 'firebase-admin';
import {
  cloneForTargetFirestore,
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

test('rebinds document references to the destination Firestore during replica sync', () => {
  const sourceApp = admin.initializeApp({ projectId: 'muja-source-test' }, 'muja-source-test');
  const targetApp = admin.initializeApp({ projectId: 'muja-target-test' }, 'muja-target-test');
  const sourceDb = admin.firestore(sourceApp);
  const targetDb = admin.firestore(targetApp);
  const sourceReference = sourceDb.doc('members/user-1');

  const copied = cloneForTargetFirestore({
    nested: { reference: sourceReference },
    location: new admin.firestore.GeoPoint(5.5, 95.3)
  }, targetDb);

  assert.equal(copied.nested.reference.path, 'members/user-1');
  assert.equal(copied.nested.reference.firestore, targetDb);
  assert.notEqual(copied.nested.reference.firestore, sourceDb);
  assert.equal(copied.location.latitude, 5.5);
  assert.equal(copied.location.longitude, 95.3);
});
