import { Pool } from '@neondatabase/serverless';

const IMAGE_FIELDS = new Set(['image','imageUrl','imageURL','photo','photoUrl','photoURL','avatar','avatarUrl','banner','bannerUrl','logo','logoUrl','paymentProof','proofImage','thumbnail','thumbnailUrl']);
let neonPool;
let replicaSchemaPromise;
let cachedMeta = null;
let cachedMetaAt = 0;

export function getNeonPool() {
  const connectionString = process.env.DATABASE_URL ||
    process.env.DATABASE_POSTGRES_PRISMA_URL ||
    process.env.DATABASE_POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.DATABASE_POSTGRES_URL_NON_POOLING;
  if (!connectionString) return null;
  if (!neonPool) neonPool = new Pool({ connectionString, max: 3 });
  return neonPool;
}

export async function ensureReplicaSchema() {
  const pool = getNeonPool();
  if (!pool) return null;
  if (!replicaSchemaPromise) {
    replicaSchemaPromise = (async () => {
      await pool.query('CREATE TABLE IF NOT EXISTS muja_document_replica (collection_name TEXT NOT NULL, document_id TEXT NOT NULL, data JSONB NOT NULL DEFAULT \'{}\'::jsonb, version BIGINT NOT NULL DEFAULT 0, generation TEXT NOT NULL, deleted_at TIMESTAMPTZ, synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (collection_name, document_id))');
      await pool.query('CREATE INDEX IF NOT EXISTS muja_document_replica_collection_idx ON muja_document_replica(collection_name, deleted_at)');
      await pool.query('CREATE TABLE IF NOT EXISTS muja_replica_meta (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT \'empty\', generation TEXT, last_sync_at TIMESTAMPTZ, sync_error_count INTEGER NOT NULL DEFAULT 0, details JSONB NOT NULL DEFAULT \'{}\'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
      await pool.query('INSERT INTO muja_replica_meta(id,status) VALUES(\'global\',\'empty\') ON CONFLICT(id) DO NOTHING');
    })().catch(error => {
      replicaSchemaPromise = null;
      throw error;
    });
  }
  await replicaSchemaPromise;
  return pool;
}

export async function getReplicaState(force = false) {
  if (!getNeonPool()) return null;
  if (!force && cachedMeta && Date.now() - cachedMetaAt < 1500) return cachedMeta;
  try {
    const pool = await ensureReplicaSchema();
    const result = await pool.query('SELECT status,generation,last_sync_at,sync_error_count FROM muja_replica_meta WHERE id=\'global\' LIMIT 1');
    cachedMeta = result.rows[0] || null;
    cachedMetaAt = Date.now();
    return cachedMeta;
  } catch (error) {
    cachedMeta = null;
    cachedMetaAt = Date.now();
    throw error;
  }
}

export function shouldReadFromReplica(state) {
  const provider = String(process.env.DATA_READ_PROVIDER || 'firestore').trim().toLowerCase();
  return (provider === 'neon' || provider === 'auto') && !!state && state.status === 'ready';
}

export async function markReplicaStale(error) {
  cachedMeta = null;
  cachedMetaAt = 0;
  try {
    const pool = await ensureReplicaSchema();
    if (!pool) return;
    const code = String(error && (error.code || error.name) || 'replica_sync_error').slice(0, 80);
    await pool.query(
      'UPDATE muja_replica_meta SET status=\'stale\', sync_error_count=sync_error_count+1, details=jsonb_set(COALESCE(details,\'{}\'::jsonb), \'{last_error_code}\', to_jsonb($1::text), true), updated_at=NOW() WHERE id=\'global\'',
      [code]
    );
  } catch (_) {}
}

export async function mirrorReplicaDocument({ collection, id, data, version, deleted = false }) {
  try {
    const pool = await ensureReplicaSchema();
    if (!pool) return false;
    const meta = await pool.query('SELECT generation FROM muja_replica_meta WHERE id=\'global\' AND generation IS NOT NULL LIMIT 1');
    if (!meta.rows.length) return false;
    const generation = meta.rows[0].generation;
    const sourceVersion = Math.max(1, Number(version) || Date.now());
    await pool.query(
      'INSERT INTO muja_document_replica(collection_name,document_id,data,version,generation,deleted_at,synced_at) VALUES($1,$2,$3::jsonb,$4,$5,CASE WHEN $6::boolean THEN NOW() ELSE NULL END,NOW()) ON CONFLICT(collection_name,document_id) DO UPDATE SET data=EXCLUDED.data,version=EXCLUDED.version,generation=EXCLUDED.generation,deleted_at=EXCLUDED.deleted_at,synced_at=NOW() WHERE EXCLUDED.version >= muja_document_replica.version',
      [collection, id, JSON.stringify(data || {}), sourceVersion, generation, !!deleted]
    );
    cachedMeta = null;
    cachedMetaAt = 0;
    return true;
  } catch (error) {
    await markReplicaStale(error);
    return false;
  }
}

export async function getReplicaDocument(collection, id) {
  const pool = await ensureReplicaSchema();
  if (!pool) throw new Error('Neon belum dikonfigurasi.');
  const result = await pool.query(
    'SELECT document_id,data,version,deleted_at FROM muja_document_replica WHERE collection_name=$1 AND document_id=$2 AND generation=(SELECT generation FROM muja_replica_meta WHERE id='global' AND status='ready') LIMIT 1',
    [collection, id]
  );
  return result.rows[0] || null;
}

export async function queryReplica(collection, payload, maxLimit) {
  const pool = await ensureReplicaSchema();
  if (!pool) throw new Error('Neon belum dikonfigurasi.');
  const values = [collection];
  const conditions = ['collection_name=$1', 'deleted_at IS NULL', "generation=(SELECT generation FROM muja_replica_meta WHERE id='global' AND status='ready')"];
  for (const filter of (payload.filters || [])) {
    if (!filter || filter.op !== '==' || !filter.field || IMAGE_FIELDS.has(filter.field)) continue;
    values.push(String(filter.field).split('.'));
    const pathParam = values.length;
    values.push(JSON.stringify(filter.value === undefined ? null : filter.value));
    const valueParam = values.length;
    conditions.push('data #> $' + pathParam + '::text[] = $' + valueParam + '::jsonb');
  }
  let order = '';
  if (payload.orderBy && payload.orderBy.field && !IMAGE_FIELDS.has(payload.orderBy.field)) {
    values.push(String(payload.orderBy.field).split('.'));
    const pathParam = values.length;
    const direction = payload.orderBy.direction === 'desc' ? 'DESC' : 'ASC';
    order = ' ORDER BY data #> $' + pathParam + '::text[] ' + direction + ' NULLS LAST, document_id ASC';
  }
  const limit = Math.min(Math.max(Number(payload.limit) || maxLimit, 1), maxLimit);
  values.push(limit);
  const sql = 'SELECT document_id,data,version FROM muja_document_replica WHERE ' + conditions.join(' AND ') + order + ' LIMIT $' + values.length;
  const result = await pool.query(sql, values);
  return result.rows.map(row => ({
    id: row.document_id,
    data: typeof row.data === 'string' ? JSON.parse(row.data) : (row.data || {}),
    version: row.version == null ? null : Number(row.version),
    exists: true
  }));
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value) && !value.__mujaType && !value.__mujaFieldValue;
}

function clone(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}

function equalJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function resolveValue(value, previous, now) {
  if (value && typeof value === 'object' && value.__mujaFieldValue) {
    if (value.__mujaFieldValue === 'serverTimestamp') return { __mujaType: 'timestamp', iso: now };
    if (value.__mujaFieldValue === 'increment') return Number(previous || 0) + (Number(value.amount) || 0);
    if (value.__mujaFieldValue === 'arrayUnion') {
      const result = Array.isArray(previous) ? clone(previous) : [];
      for (const item of (value.values || [])) {
        if (!result.some(existing => equalJson(existing, item))) result.push(clone(item));
      }
      return result;
    }
  }
  if (Array.isArray(value)) return value.map((item, index) => resolveValue(item, Array.isArray(previous) ? previous[index] : undefined, now));
  if (isPlainObject(value)) {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = resolveValue(item, previous && typeof previous === 'object' ? previous[key] : undefined, now);
    }
    return result;
  }
  return clone(value);
}

function deepMerge(base, patch) {
  const result = isPlainObject(base) ? clone(base) : {};
  for (const [key, value] of Object.entries(patch || {})) {
    if (isPlainObject(value) && isPlainObject(result[key])) result[key] = deepMerge(result[key], value);
    else result[key] = clone(value);
  }
  return result;
}

function getPath(target, path) {
  let value = target;
  for (const part of path) value = value && typeof value === 'object' ? value[part] : undefined;
  return value;
}

function setPath(target, path, value) {
  let cursor = target;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (!isPlainObject(cursor[key])) cursor[key] = {};
    cursor = cursor[key];
  }
  cursor[path[path.length - 1]] = value;
}

export function buildReplicaDocument(currentData, op) {
  const source = op && op.data && typeof op.data === 'object' ? op.data : {};
  const patch = {};
  for (const [key, value] of Object.entries(source)) {
    if (IMAGE_FIELDS.has(key) && typeof value === 'string') continue;
    patch[key] = value;
  }
  const current = currentData && typeof currentData === 'object' ? clone(currentData) : {};
  const now = new Date().toISOString();
  if (op.type === 'delete') return null;
  if (op.type === 'add' || (op.type === 'set' && !op.merge)) return resolveValue(patch, {}, now);
  if (op.type === 'set' && op.merge) return deepMerge(current, resolveValue(patch, current, now));
  if (op.type === 'update') {
    const result = current;
    for (const [field, value] of Object.entries(patch)) {
      const path = field.split('.');
      const previous = getPath(result, path);
      setPath(result, path, resolveValue(value, previous, now));
    }
    return result;
  }
  return current;
}
