import admin from 'firebase-admin';
import { Pool } from '@neondatabase/serverless';
import { getFirebaseBackendInfo, getFirestoreForBackend } from './_firebase.js';
import { verifyReplicaParity } from './_replica-parity.js';

const COLLECTIONS = [
  'access_tokens','ai_chat_logs','app_installs','app_stats','collection_items',
  'deleted_accounts','email_logs','leaderboard','manual_members','capcut_members',
  'orders','poin_products','poin_redeems','products','registered_emails',
  'registrations','sections','settings','user_poins'
];
const LOCK_KEY_1 = 193628782;
const LOCK_KEY_2 = 4217;
const MAX_SYNC_DOCUMENTS = 10000;
const FAILBACK_PROBE_INTERVAL_MS = 15 * 60 * 1000;
const STALE_SYNC_MS = 15 * 60 * 1000;

let pool;
let schemaPromise;

export function usesDedicatedControl() { return !!String(process.env.FIREBASE_CONTROL_DATABASE_URL||'').trim(); }
function legacyConnectionString() { return process.env.DATABASE_URL || process.env.DATABASE_POSTGRES_URL || process.env.DATABASE_POSTGRES_PRISMA_URL; }
function getPool() {
  const connectionString = usesDedicatedControl() ? process.env.FIREBASE_CONTROL_DATABASE_URL.trim() : legacyConnectionString();
  if (usesDedicatedControl()) {
    const control = new URL(connectionString);
    const sameEndpoint = legacyConnectionString() && control.hostname.replace('-pooler','') === new URL(legacyConnectionString()).hostname.replace('-pooler','');
    if (!['postgres:','postgresql:'].includes(control.protocol) || control.hostname.includes('-pooler') || sameEndpoint) {
      throw Object.assign(new Error('Kontrol failover harus memakai koneksi Neon terpisah dan direct (bukan pooler).'),{code:'CONTROL_CONFIGURATION_INVALID'});
    }
  }
  if (!connectionString) {
    throw new Error('Mode Firebase auto memerlukan koneksi Neon untuk menyimpan status failover secara persisten.');
  }
  if (!pool) pool = new Pool({ connectionString, max: 3 });
  return pool;
}

async function ensureStateTable() {
  const db = getPool();
  if (!schemaPromise) {
    schemaPromise = db.query(
      "CREATE TABLE IF NOT EXISTS muja_firebase_failover_state (" +
      "id SMALLINT PRIMARY KEY CHECK (id = 1), " +
      "active_backend TEXT NOT NULL DEFAULT 'primary' CHECK (active_backend IN ('primary','temporary')), " +
      "temporary_ready BOOLEAN NOT NULL DEFAULT FALSE, " +
      "sync_in_progress BOOLEAN NOT NULL DEFAULT FALSE, " +
      "sync_started_at TIMESTAMPTZ, last_primary_probe_at TIMESTAMPTZ, " +
      "last_failover_at TIMESTAMPTZ, last_failback_at TIMESTAMPTZ, " +
      "last_error TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())"
    ).then(() => usesDedicatedControl()
      ? db.query("CREATE TABLE IF NOT EXISTS muja_control_verification (id SMALLINT PRIMARY KEY CHECK(id=1), checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), report JSONB NOT NULL)")
      : db.query("INSERT INTO muja_firebase_failover_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING")
    ).catch(error => {
      schemaPromise = null;
      throw error;
    });
  }
  await schemaPromise;
}

function safeErrorCode(error) {
  return String(error && (error.code || error.name) || 'unknown').slice(0, 100);
}

export function isQuotaExceeded(error) {
  if (!error) return false;
  const code = String(error.code ?? '').trim().toUpperCase().replace(/-/g, '_');
  const message = String(error.message || '');
  return Number(error.code) === 8 ||
    code === 'RESOURCE_EXHAUSTED' ||
    /\bRESOURCE[_ -]EXHAUSTED\b|\bQUOTA\s+EXCEEDED\b/i.test(message);
}

// These errors are rejected before Firestore commits the write. Keeping the
// replica ready is safe; ambiguous server errors must force a repair instead.
export function isSafeToRestoreReplicaAfterWriteFailure(error) {
  return error?.beforeFirestoreCommit === true || isQuotaExceeded(error) ||
    [400, 403, 404, 409].includes(Number(error?.status));
}

async function readState(queryable = getPool()) {
  const result = await queryable.query(
    'SELECT active_backend, temporary_ready, sync_in_progress, sync_started_at, last_primary_probe_at, last_failover_at, last_failback_at, last_error FROM muja_firebase_failover_state WHERE id=1'
  );
  if (!result.rows[0]) throw Object.assign(new Error(usesDedicatedControl()?'Kontrol failover baru belum dapat diaktifkan sampai kedua Firestore diverifikasi.':'Status Firebase auto belum tersedia di Neon.'),{code:usesDedicatedControl()?'FIREBASE_CONTROL_UNVERIFIED':'FAILOVER_STATE_UNAVAILABLE'});
  return result.rows[0];
}

function publicState(row) {
  return {
    activeBackend: row.active_backend,
    temporaryReady: row.temporary_ready === true,
    syncInProgress: row.sync_in_progress === true,
    syncStartedAt: row.sync_started_at ? new Date(row.sync_started_at).toISOString() : null,
    lastPrimaryProbeAt: row.last_primary_probe_at ? new Date(row.last_primary_probe_at).toISOString() : null,
    lastFailoverAt: row.last_failover_at ? new Date(row.last_failover_at).toISOString() : null,
    lastFailbackAt: row.last_failback_at ? new Date(row.last_failback_at).toISOString() : null,
    lastError: row.last_error || null
  };
}

async function acquireLock(wait) {
  await ensureStateTable();
  const client = await getPool().connect();
  try {
    const result = wait
      ? await client.query('SELECT pg_advisory_lock($1,$2)', [LOCK_KEY_1, LOCK_KEY_2])
      : await client.query('SELECT pg_try_advisory_lock($1,$2) AS locked', [LOCK_KEY_1, LOCK_KEY_2]);
    if (!wait && result.rows[0] && result.rows[0].locked !== true) {
      client.release();
      return null;
    }
    let released = false;
    return async function releaseLock() {
      if (released) return;
      released = true;
      try {
        await client.query('SELECT pg_advisory_unlock($1,$2)', [LOCK_KEY_1, LOCK_KEY_2]);
      } finally {
        client.release();
      }
    };
  } catch (error) {
    client.release();
    throw error;
  }
}

export async function acquireAutoWriteLock() {
  return acquireLock(true);
}

export async function getAutoBackendState() {
  await ensureStateTable();
  return publicState(await readState());
}

async function recoverStaleSync() {
  await getPool().query(
    "UPDATE muja_firebase_failover_state " +
    "SET sync_in_progress=FALSE, sync_started_at=NULL, last_primary_probe_at=NULL, " +
    "last_error='stale_sync_recovered', updated_at=NOW() " +
    "WHERE id=1 AND sync_in_progress=TRUE AND sync_started_at < NOW() - INTERVAL '15 minutes'"
  );
}

function normalizeForCompare(value) {
  if (value == null) return value;
  if (value instanceof admin.firestore.Timestamp) {
    return { __mujaType:'timestamp', seconds:value.seconds, nanoseconds:value.nanoseconds };
  }
  if (value instanceof Date) {
    return { __mujaType:'timestamp', seconds:Math.floor(value.getTime()/1000), nanoseconds:((value.getTime()%1000+1000)%1000)*1000000 };
  }
  if (Buffer.isBuffer(value)) {
    return { __mujaType:'bytes', base64:value.toString('base64') };
  }
  if (Array.isArray(value)) return value.map(normalizeForCompare);
  if (typeof value === 'object') {
    if (typeof value.path === 'string' && value.firestore) {
      return { __mujaType:'reference', path:value.path };
    }
    if (value.constructor && value.constructor.name === 'GeoPoint' &&
        typeof value.latitude === 'number' && typeof value.longitude === 'number') {
      return { __mujaType:'geoPoint', latitude:value.latitude, longitude:value.longitude };
    }
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = normalizeForCompare(value[key]);
    return out;
  }
  return value;
}

export function cloneForTargetFirestore(value, targetDb) {
  if (value == null) return value;
  if (value instanceof admin.firestore.DocumentReference) {
    return targetDb.doc(value.path);
  }
  if (value instanceof admin.firestore.GeoPoint) {
    return new admin.firestore.GeoPoint(value.latitude, value.longitude);
  }
  if (value instanceof admin.firestore.Timestamp) return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (Buffer.isBuffer(value)) return Buffer.from(value);
  if (Array.isArray(value)) return value.map(item => cloneForTargetFirestore(item, targetDb));
  if (typeof value === 'object') {
    const output = {};
    for (const [key, child] of Object.entries(value)) {
      output[key] = cloneForTargetFirestore(child, targetDb);
    }
    return output;
  }
  return value;
}

// Optional dedicated control plane bootstrap. All app mutations remain blocked
// until the managed data is equal. Only the state row is written, never business
// documents; an administrator must explicitly initiate the bounded verification.
export async function getDedicatedControlReport() {
  if (!usesDedicatedControl()) return null;
  await ensureStateTable();
  const result=await getPool().query('SELECT checked_at,report FROM muja_control_verification WHERE id=1');
  return result.rows[0] ? {...result.rows[0].report,checkedAt:result.rows[0].checked_at} : null;
}
export async function verifyDedicatedControl() {
  if (!usesDedicatedControl()) throw Object.assign(new Error('Database kontrol terpisah belum dikonfigurasi.'), {code:'CONTROL_CONFIGURATION_INVALID'});
  await assertManagedMode();
  // Hold the same direct-connection advisory lock used by all normal writers.
  const release=await acquireLock(false);
  if (!release) throw Object.assign(new Error('Verifikasi atau transaksi sedang berlangsung.'),{code:'FIREBASE_SYNC_IN_PROGRESS'});
  try {
    let existing=null;
    try { existing=await readState(); } catch(error){if(error.code!=='FIREBASE_CONTROL_UNVERIFIED')throw error;}
    if (existing) return {ok:true,status:'already_initialized',...publicState(existing)};
    const a=getFirebaseBackendInfo('primary'),b=getFirebaseBackendInfo('temporary');
    if(!a.projectId||!b.projectId||a.projectId===b.projectId) throw Object.assign(new Error('Project Firestore harus berbeda dan tersedia.'),{code:'CONTROL_CONFIGURATION_INVALID'});
    const report=await verifyReplicaParity({primary:getFirestoreForBackend('primary'),temporary:getFirestoreForBackend('temporary'),collections:COLLECTIONS,maxDocuments:MAX_SYNC_DOCUMENTS,normalize:normalizeForCompare,requiredNonEmpty:['products']});
    // Record aggregate evidence only; no document IDs, values or credentials.
    await getPool().query('INSERT INTO muja_control_verification(id,report) VALUES(1,$1::jsonb) ON CONFLICT(id) DO UPDATE SET report=EXCLUDED.report,checked_at=NOW()',[JSON.stringify(report)]);
    if(!report.verified) return {ok:false,status:'replica_mismatch',...report};
    // Equal datasets mean both are safe as the initial owner. No automatic merge
    // of divergent documents or selection based on counts alone is permitted.
    await getPool().query("INSERT INTO muja_firebase_failover_state(id,active_backend,temporary_ready,last_error) VALUES(1,'primary',TRUE,'control_verified') ON CONFLICT(id) DO NOTHING");
    return {ok:true,status:'control_verified',...report,...publicState(await readState())};
  } finally { await release(); }
}

async function syncFirestore(source, target, options = {}) {
  const deleteMissing = options.deleteMissing === true;
  const counts = {};
  let totalDocuments = 0;

  for (const collection of COLLECTIONS) {
    const sourceSnapshot = await source.collection(collection).get();
    totalDocuments += sourceSnapshot.size;
    if (totalDocuments > MAX_SYNC_DOCUMENTS) {
      throw new Error('AUTO_SYNC_LIMIT: jumlah dokumen melewati batas aman sinkronisasi otomatis (' + MAX_SYNC_DOCUMENTS + ').');
    }

    const targetSnapshot = deleteMissing
      ? await target.collection(collection).get()
      : null;
    const sourceIds = new Set(sourceSnapshot.docs.map(doc => doc.id));
    const operations = sourceSnapshot.docs.map(doc => ({
      type:'set',
      id:doc.id,
      data:cloneForTargetFirestore(doc.data(), target)
    }));

    if (deleteMissing && targetSnapshot) {
      for (const doc of targetSnapshot.docs) {
        if (!sourceIds.has(doc.id)) operations.push({ type:'delete', id:doc.id });
      }
    }

    for (let start=0; start<operations.length; start+=400) {
      const batch = target.batch();
      const chunk = operations.slice(start,start+400);
      for (const operation of chunk) {
        const ref = target.collection(collection).doc(operation.id);
        if (operation.type === 'delete') batch.delete(ref);
        else batch.set(ref, operation.data);
      }
      await batch.commit();
    }

    const verifySnapshot = await target.collection(collection).get();
    if (verifySnapshot.size !== sourceSnapshot.size) {
      throw new Error('AUTO_SYNC_VERIFY_FAILED: jumlah dokumen berbeda pada koleksi ' + collection + '.');
    }
    const verified = new Map(verifySnapshot.docs.map(doc => [doc.id, doc.data()]));
    for (const sourceDoc of sourceSnapshot.docs) {
      if (!verified.has(sourceDoc.id) ||
          JSON.stringify(normalizeForCompare(sourceDoc.data())) !== JSON.stringify(normalizeForCompare(verified.get(sourceDoc.id)))) {
        throw new Error('AUTO_SYNC_VERIFY_FAILED: isi dokumen berbeda pada koleksi ' + collection + '.');
      }
    }
    counts[collection] = sourceSnapshot.size;
  }

  return { totalDocuments, counts };
}

async function assertTemporaryEmpty(temporary) {
  const nonEmpty = [];
  for (const collection of COLLECTIONS) {
    const snapshot = await temporary.collection(collection).limit(1).get();
    if (!snapshot.empty) nonEmpty.push(collection);
  }
  if (nonEmpty.length) {
    throw new Error('Firebase Temporary tidak kosong pada koleksi: ' + nonEmpty.join(', ') + '. Gunakan repair dengan konfirmasi setelah memastikan Primary adalah sumber data yang benar.');
  }
}

async function assertManagedMode() {
  const mode = String(process.env.FIREBASE_BACKEND || 'primary').trim().toLowerCase();
  if (!['auto','manual'].includes(mode)) {
    throw new Error('Mode pengelolaan Firebase belum diaktifkan.');
  }
}

export async function backupTemporaryReplica() {
  await assertManagedMode();
  const release = await acquireAutoWriteLock();
  try { return await backupTemporaryReplicaLocked(); } finally { await release(); }
}

// The caller holds the same advisory lock for backup and any subsequent repair.
async function backupTemporaryReplicaLocked() {
  let manifestRef = null;
  let manifestCreated = false;
  try {
    const state = await readState();
    if (state.active_backend !== 'primary') {
      throw new Error('Backup Temporary hanya boleh dilakukan ketika Primary masih aktif.');
    }
    if (state.sync_in_progress === true) {
      throw new Error('Sinkronisasi Firebase sedang berlangsung.');
    }

    const primaryInfo = getFirebaseBackendInfo('primary');
    const temporaryInfo = getFirebaseBackendInfo('temporary');
    if (!primaryInfo.projectId || !temporaryInfo.projectId || primaryInfo.projectId === temporaryInfo.projectId) {
      throw new Error('Project ID Primary dan Temporary harus tersedia dan berbeda.');
    }

    const temporary = getFirestoreForBackend('temporary');
    const listed = await temporary.listCollections();
    const collectionNames = [...new Set([
      ...COLLECTIONS,
      ...listed.map(collection => collection.id).filter(name =>
        name !== '__muja_replica_backups' && !name.startsWith('__muja_backup_')
      )
    ])];

    const snapshots = new Map();
    let totalDocuments = 0;
    for (const collection of collectionNames) {
      const snapshot = await temporary.collection(collection).get();
      snapshots.set(collection, snapshot);
      totalDocuments += snapshot.size;
      if (totalDocuments > MAX_SYNC_DOCUMENTS) {
        throw new Error('TEMP_BACKUP_LIMIT: jumlah dokumen Temporary melewati batas aman pencadangan (' + MAX_SYNC_DOCUMENTS + ').');
      }
    }

    const backupId = new Date().toISOString().replace(/\D/g, '') + Math.random().toString(36).slice(2, 8);
    manifestRef = temporary.collection('__muja_replica_backups').doc(backupId);
    await manifestRef.create({
      backupId,
      status:'in_progress',
      sourceProjectId:temporaryInfo.projectId,
      createdAt:admin.firestore.FieldValue.serverTimestamp(),
      collectionNames
    });
    manifestCreated = true;

    const counts = {};
    for (const collection of collectionNames) {
      const sourceSnapshot = snapshots.get(collection);
      const backupCollectionName = '__muja_backup_' + backupId + '_' + collection;
      const backupCollection = temporary.collection(backupCollectionName);
      const existing = await backupCollection.limit(1).get();
      if (!existing.empty) throw new Error('TEMP_BACKUP_COLLISION: lokasi cadangan sudah berisi data.');

      for (let start=0; start<sourceSnapshot.docs.length; start+=400) {
        const batch = temporary.batch();
        for (const doc of sourceSnapshot.docs.slice(start,start+400)) {
          batch.set(backupCollection.doc(doc.id), cloneForTargetFirestore(doc.data(), temporary));
        }
        await batch.commit();
      }

      const verifiedSnapshot = await backupCollection.get();
      if (verifiedSnapshot.size !== sourceSnapshot.size) {
        throw new Error('TEMP_BACKUP_VERIFY_FAILED: jumlah dokumen cadangan berbeda pada koleksi ' + collection + '.');
      }
      const verified = new Map(verifiedSnapshot.docs.map(doc => [doc.id, doc.data()]));
      for (const sourceDoc of sourceSnapshot.docs) {
        if (!verified.has(sourceDoc.id) ||
            JSON.stringify(normalizeForCompare(sourceDoc.data())) !== JSON.stringify(normalizeForCompare(verified.get(sourceDoc.id)))) {
          throw new Error('TEMP_BACKUP_VERIFY_FAILED: isi cadangan berbeda pada koleksi ' + collection + '.');
        }
      }
      counts[collection] = sourceSnapshot.size;
    }

    await manifestRef.update({
      status:'complete',
      totalDocuments,
      collectionCounts:counts,
      completedAt:admin.firestore.FieldValue.serverTimestamp()
    });
    return {
      ok:true,
      status:'temporary_backup_verified',
      backupId,
      sourceProjectId:temporaryInfo.projectId,
      totalDocuments,
      collectionCounts:counts,
      collections:collectionNames
    };
  } catch (error) {
    if (manifestRef && manifestCreated) {
      await manifestRef.set({
        status:'failed',
        lastError:safeErrorCode(error),
        failedAt:admin.firestore.FieldValue.serverTimestamp()
      }, { merge:true }).catch(() => {});
    }
    throw error;
  }
}

export async function bootstrapTemporaryReplica() {
  await assertManagedMode();
  const release = await acquireAutoWriteLock();
  try {
    const state = await readState();
    if (state.active_backend !== 'primary') {
      throw new Error('Bootstrap hanya boleh dijalankan saat backend aktif masih Primary.');
    }
    if (state.temporary_ready === true) {
      throw new Error('Firebase Temporary sudah ditandai siap. Bootstrap ulang ditolak.');
    }

    const primaryInfo = getFirebaseBackendInfo('primary');
    const temporaryInfo = getFirebaseBackendInfo('temporary');
    if (!primaryInfo.projectId || !temporaryInfo.projectId || primaryInfo.projectId === temporaryInfo.projectId) {
      throw new Error('Project ID Primary dan Temporary harus tersedia dan berbeda.');
    }

    await getPool().query(
      'UPDATE muja_firebase_failover_state SET sync_in_progress=TRUE, sync_started_at=NOW(), last_error=NULL, updated_at=NOW() WHERE id=1'
    );

    try {
      const primary = getFirestoreForBackend('primary');
      const temporary = getFirestoreForBackend('temporary');
      await assertTemporaryEmpty(temporary);
      const result = await syncFirestore(primary, temporary, { deleteMissing:false });
      await getPool().query(
        "UPDATE muja_firebase_failover_state SET active_backend='primary', temporary_ready=TRUE, " +
        "sync_in_progress=FALSE, sync_started_at=NULL, last_error=NULL, updated_at=NOW() WHERE id=1"
      );
      return {
        ok:true,
        status:'replica_ready',
        sourceProjectId:primaryInfo.projectId,
        temporaryProjectId:temporaryInfo.projectId,
        totalDocuments:result.totalDocuments,
        collectionCounts:result.counts
      };
    } catch (error) {
      await getPool().query(
        'UPDATE muja_firebase_failover_state SET temporary_ready=FALSE, sync_in_progress=FALSE, ' +
        'sync_started_at=NULL, last_error=$1, updated_at=NOW() WHERE id=1',
        [safeErrorCode(error)]
      );
      throw error;
    }
  } finally {
    await release();
  }
}

export async function repairTemporaryReplica(confirmReplace) {
  await assertManagedMode();
  if (confirmReplace !== true) {
    throw new Error('Repair membutuhkan confirmReplace=true karena isi Firebase Temporary akan disamakan ulang dengan Primary.');
  }
  const release = await acquireAutoWriteLock();
  try {
    const state = await readState();
    if (state.active_backend !== 'primary') {
      throw new Error('Repair Primary ke Temporary hanya boleh dilakukan ketika Primary masih menjadi backend aktif.');
    }
    const primaryInfo = getFirebaseBackendInfo('primary');
    const temporaryInfo = getFirebaseBackendInfo('temporary');
    if (!primaryInfo.projectId || !temporaryInfo.projectId || primaryInfo.projectId === temporaryInfo.projectId) {
      throw new Error('Project ID Primary dan Temporary harus tersedia dan berbeda.');
    }
    // Never overwrite a replica if the source is already over quota, or if
    // the separate verified backup cannot be completed within the same lock.
    await getFirestoreForBackend('primary').collection('settings').limit(1).get();
    const backup = await backupTemporaryReplicaLocked();
    await getPool().query(
      'UPDATE muja_firebase_failover_state SET sync_in_progress=TRUE, sync_started_at=NOW(), temporary_ready=FALSE, last_error=NULL, updated_at=NOW() WHERE id=1'
    );
    try {
      const result = await syncFirestore(
        getFirestoreForBackend('primary'),
        getFirestoreForBackend('temporary'),
        { deleteMissing:true }
      );
      await getPool().query(
        "UPDATE muja_firebase_failover_state SET active_backend='primary', temporary_ready=TRUE, " +
        "sync_in_progress=FALSE, sync_started_at=NULL, last_error=NULL, updated_at=NOW() WHERE id=1"
      );
      return {
        ok:true,
        status:'replica_repaired',
        backupId:backup.backupId,
        sourceProjectId:primaryInfo.projectId,
        temporaryProjectId:temporaryInfo.projectId,
        totalDocuments:result.totalDocuments,
        collectionCounts:result.counts
      };
    } catch (error) {
      await getPool().query(
        'UPDATE muja_firebase_failover_state SET temporary_ready=FALSE, sync_in_progress=FALSE, ' +
        'sync_started_at=NULL, last_error=$1, updated_at=NOW() WHERE id=1',
        [safeErrorCode(error)]
      );
      throw error;
    }
  } finally {
    await release();
  }
}

export async function resolveManualBackend() {
  await ensureStateTable();
  return getAutoBackendState();
}

export async function switchManualBackend(target) {
  const mode = String(process.env.FIREBASE_BACKEND || 'primary').trim().toLowerCase();
  if (!['manual','auto'].includes(mode)) throw new Error('Kontrol Firebase belum diaktifkan.');
  if (!['primary','temporary'].includes(target)) throw new Error('Tujuan perpindahan Firebase tidak valid.');

  const release = await acquireAutoWriteLock();
  try {
    const state = await readState();
    if (state.sync_in_progress === true) throw new Error('Sinkronisasi Firebase sedang berlangsung.');
    if (target === state.active_backend) {
      return { ok:true, status:'already_active', ...(await getAutoBackendState()) };
    }

    if (target === 'temporary') {
      if (state.active_backend !== 'primary' || state.temporary_ready !== true) {
        throw new Error('Firebase Temporary belum siap dan terverifikasi. Perpindahan dibatalkan.');
      }
      await getFirestoreForBackend('temporary').collection('settings').limit(1).get();
      const changed = await getPool().query(
        "UPDATE muja_firebase_failover_state SET active_backend='temporary', last_failover_at=NOW(), last_error='manual_switch_to_temporary', updated_at=NOW() WHERE id=1 AND active_backend='primary' AND temporary_ready=TRUE AND sync_in_progress=FALSE RETURNING id"
      );
      if (!changed.rowCount) throw new Error('Status Firebase berubah saat perpindahan. Muat ulang status dan coba lagi.');
      return { ok:true, status:'switched_to_temporary', ...(await getAutoBackendState()) };
    }

    if (state.active_backend !== 'temporary') throw new Error('Status backend aktif tidak sesuai.');
    await getPool().query(
      "UPDATE muja_firebase_failover_state SET sync_in_progress=TRUE, sync_started_at=NOW(), last_error=NULL, updated_at=NOW() WHERE id=1 AND active_backend='temporary'"
    );
    try {
      const result = await syncFirestore(
        getFirestoreForBackend('temporary'),
        getFirestoreForBackend('primary'),
        { deleteMissing:true }
      );
      await getPool().query(
        "UPDATE muja_firebase_failover_state SET active_backend='primary', temporary_ready=TRUE, sync_in_progress=FALSE, sync_started_at=NULL, last_failback_at=NOW(), last_error=NULL, updated_at=NOW() WHERE id=1"
      );
      return { ok:true, status:'synced_and_switched_to_primary', totalDocuments:result.totalDocuments, collectionCounts:result.counts, ...(await getAutoBackendState()) };
    } catch (error) {
      await getPool().query(
        "UPDATE muja_firebase_failover_state SET sync_in_progress=FALSE, sync_started_at=NULL, last_error=$1, updated_at=NOW() WHERE id=1 AND active_backend='temporary'",
        [safeErrorCode(error)]
      );
      throw error;
    }
  } finally {
    await release();
  }
}

export async function suspendTemporaryFailoverForMirror() {
  await ensureStateTable();
  const result = await getPool().query(
    "UPDATE muja_firebase_failover_state SET temporary_ready=FALSE, last_error='replication_in_progress', updated_at=NOW() " +
    "WHERE id=1 AND active_backend='primary' AND temporary_ready=TRUE RETURNING id"
  );
  return result.rowCount > 0;
}

export async function restoreTemporaryFailoverAfterMirror() {
  await getPool().query(
    "UPDATE muja_firebase_failover_state SET temporary_ready=TRUE, last_error=NULL, updated_at=NOW() " +
    "WHERE id=1 AND active_backend='primary' AND sync_in_progress=FALSE"
  );
}

export async function markTemporaryNotReady(error) {
  await ensureStateTable();
  await getPool().query(
    'UPDATE muja_firebase_failover_state SET temporary_ready=FALSE, last_error=$1, updated_at=NOW() WHERE id=1',
    [safeErrorCode(error)]
  );
}

export async function switchToTemporaryOnQuota() {
  await ensureStateTable();
  const result = await getPool().query(
    "UPDATE muja_firebase_failover_state SET active_backend='temporary', last_failover_at=NOW(), " +
    "last_error='primary_resource_exhausted', updated_at=NOW() " +
    "WHERE id=1 AND active_backend='primary' AND temporary_ready=TRUE AND sync_in_progress=FALSE RETURNING active_backend"
  );
  return result.rowCount > 0;
}

export async function switchToTemporaryOnReadQuota() {
  const release = await acquireAutoWriteLock();
  try {
    const state = await getAutoBackendState();
    if (state.activeBackend === 'temporary' && state.temporaryReady && !state.syncInProgress) return true;
    if (!state.temporaryReady || state.syncInProgress || state.activeBackend !== 'primary') return false;
    await getFirestoreForBackend('temporary').collection('settings').limit(1).get();
    return await switchToTemporaryOnQuota();
  } finally { await release(); }
}

async function maybeFailback() {
  const initial = await readState();
  if (initial.active_backend !== 'temporary' || initial.temporary_ready !== true || initial.last_error === 'manual_switch_to_temporary') return;

  const release = await acquireLock(false);
  if (!release) return;

  try {
    let state = await readState();
    if (state.active_backend !== 'temporary' || state.temporary_ready !== true || state.last_error === 'manual_switch_to_temporary') return;

    if (state.sync_in_progress === true) {
      const started = state.sync_started_at ? new Date(state.sync_started_at).getTime() : 0;
      if (started && Date.now() - started < STALE_SYNC_MS) return;
      await getPool().query(
        "UPDATE muja_firebase_failover_state SET sync_in_progress=FALSE, sync_started_at=NULL, " +
        "last_primary_probe_at=NULL, last_error='stale_sync_recovered', updated_at=NOW() WHERE id=1"
      );
      state = await readState();
    }

    const lastProbe = state.last_primary_probe_at ? new Date(state.last_primary_probe_at).getTime() : 0;
    if (lastProbe && Date.now() - lastProbe < FAILBACK_PROBE_INTERVAL_MS) return;

    await getPool().query(
      'UPDATE muja_firebase_failover_state SET last_primary_probe_at=NOW(), sync_in_progress=TRUE, ' +
      'sync_started_at=NOW(), last_error=NULL, updated_at=NOW() WHERE id=1'
    );

    try {
      const primary = getFirestoreForBackend('primary');
      await primary.collection('__muja_system').doc('health_probe').set({
        checkedAt:admin.firestore.FieldValue.serverTimestamp()
      }, { merge:true });

      const temporary = getFirestoreForBackend('temporary');
      await syncFirestore(temporary, primary, { deleteMissing:true });

      await getPool().query(
        "UPDATE muja_firebase_failover_state SET active_backend='primary', temporary_ready=TRUE, " +
        "sync_in_progress=FALSE, sync_started_at=NULL, last_failback_at=NOW(), " +
        "last_error=NULL, updated_at=NOW() WHERE id=1"
      );
    } catch (error) {
      await getPool().query(
        'UPDATE muja_firebase_failover_state SET sync_in_progress=FALSE, sync_started_at=NULL, ' +
        'last_error=$1, updated_at=NOW() WHERE id=1',
        [safeErrorCode(error)]
      );
    }
  } finally {
    await release();
  }
}

export async function resolveAutoBackend() {
  await ensureStateTable();
  await maybeFailback();
  return getAutoBackendState();
}

