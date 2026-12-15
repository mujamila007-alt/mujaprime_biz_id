import assert from 'node:assert/strict';
import test from 'node:test';
import { getFirebaseBackendInfo, getFirestore, getFirestoreForBackend } from '../api/_firebase.js';

const ENV_KEYS = [
  'FIREBASE_BACKEND',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
  'FIREBASE_TEMP_PROJECT_ID',
  'FIREBASE_TEMP_SERVICE_ACCOUNT_JSON'
];

test('manual FIREBASE_BACKEND selector resolves primary and temporary without mixing credentials', () => {
  const previous = new Map(ENV_KEYS.map(key => [key, process.env[key]]));
  try {
    const primaryAccount = {
      project_id:'shoppe-muja-prime',
      client_email:'firebase-adminsdk-primary@example.invalid',
      private_key:'test-primary-private-key'
    };
    const temporaryAccount = {
      project_id:'mujaprime-cadangan',
      client_email:'firebase-adminsdk-temporary@example.invalid',
      private_key:'test-temporary-private-key'
    };

    process.env.FIREBASE_PROJECT_ID = 'shoppe-muja-prime';
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify(primaryAccount);
    process.env.FIREBASE_TEMP_PROJECT_ID = 'mujaprime-cadangan';
    process.env.FIREBASE_TEMP_SERVICE_ACCOUNT_JSON = JSON.stringify(temporaryAccount);

    process.env.FIREBASE_BACKEND = 'primary';
    assert.deepEqual(getFirebaseBackendInfo(), {
      backend:'primary',
      projectId:'shoppe-muja-prime'
    });

    process.env.FIREBASE_BACKEND = 'temporary';
    assert.deepEqual(getFirebaseBackendInfo(), {
      backend:'temporary',
      projectId:'mujaprime-cadangan'
    });

    // Explicit backend inspection must not change or depend on the selected switch.
    process.env.FIREBASE_BACKEND = 'primary';
    assert.deepEqual(getFirebaseBackendInfo('temporary'), {
      backend:'temporary',
      projectId:'mujaprime-cadangan'
    });

    process.env.FIREBASE_TEMP_PROJECT_ID = 'wrong-project';
    assert.throws(() => getFirebaseBackendInfo('temporary'), /tidak cocok/);

    process.env.FIREBASE_BACKEND = 'auto';
    assert.deepEqual(getFirebaseBackendInfo(), { backend:'auto', projectId:null });
    assert.throws(() => getFirestore(), /Mode auto harus memilih backend secara dinamis/);
    assert.throws(() => getFirestoreForBackend('auto'), /resolveAutoBackend/);
    process.env.FIREBASE_BACKEND = 'manual';
    assert.deepEqual(getFirebaseBackendInfo(), { backend:'manual', projectId:'shoppe-muja-prime' });
    assert.throws(() => getFirestore(), /Mode manual harus memilih backend secara dinamis/);
    assert.throws(() => getFirestoreForBackend('manual'), /resolveManualBackend/);
    assert.throws(() => getFirebaseBackendInfo('invalid'), /primary, temporary, atau auto/);
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
