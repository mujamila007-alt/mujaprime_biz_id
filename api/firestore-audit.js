import crypto from 'node:crypto';
import { Pool } from '@neondatabase/serverless';
import { getFirebaseBackendInfo, getFirestoreForBackend } from './_firebase.js';
import { readAdminSession } from './_auth.js';

const COLLECTIONS = [
  'access_tokens','ai_chat_logs','app_installs','app_stats','collection_items',
  'deleted_accounts','email_logs','leaderboard','manual_members','capcut_members',
  'orders','poin_products','poin_redeems','products','registered_emails',
  'registrations','sections','settings','user_poins'
];
const CATALOG_COLLECTIONS = ['products','collection_items'];

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length > 0 && left.length === right.length && crypto.timingSafeEqual(left, right);
}

function isAuthorized(req) {
  if (readAdminSession(req)) return true;
  const expected = process.env.FIRESTORE_AUDIT_TOKEN || '';
  const supplied = req.headers['x-muja-audit-token'];
  return safeEqual(expected, Array.isArray(supplied) ? supplied[0] : supplied);
}

function getNeonConnectionString() {
  return process.env.DATABASE_URL ||
    process.env.DATABASE_POSTGRES_URL ||
    process.env.DATABASE_POSTGRES_PRISMA_URL ||
    '';
}

async function readNeonSnapshot() {
  const connectionString = getNeonConnectionString();
  if (!connectionString) return { ok:false, error:'Neon connection is not configured.' };

  const pool = new Pool({ connectionString, max:1 });
  try {
    const { rows: countRows } = await pool.query(
      'SELECT collection_name, COUNT(*)::int AS count FROM muja_documents GROUP BY collection_name'
    );
    const counts = Object.fromEntries(COLLECTIONS.map(name => [name, 0]));
    for (const row of countRows) {
      if (Object.prototype.hasOwnProperty.call(counts, row.collection_name)) {
        counts[row.collection_name] = Number(row.count) || 0;
      }
    }
    const unknownCollections = countRows
      .map(row => String(row.collection_name))
      .filter(name => !COLLECTIONS.includes(name));

    const catalogIds = {};
    for (const collection of CATALOG_COLLECTIONS) {
      const { rows } = await pool.query(
        'SELECT document_id FROM muja_documents WHERE collection_name=$1',
        [collection]
      );
      catalogIds[collection] = rows.map(row => String(row.document_id));
    }

    let imageStorage = { available:false, documents:{} };
    const { rows: tableRows } = await pool.query(
      "SELECT to_regclass('public.muja_images') AS table_name"
    );
    if (tableRows[0]?.table_name) {
      const { rows } = await pool.query(
        'SELECT collection_name, COUNT(DISTINCT document_id)::int AS documents FROM muja_images WHERE collection_name = ANY($1::text[]) GROUP BY collection_name',
        [CATALOG_COLLECTIONS]
      );
      imageStorage = {
        available:true,
        documents:Object.fromEntries(CATALOG_COLLECTIONS.map(name => [name, 0]))
      };
      for (const row of rows) {
        if (Object.prototype.hasOwnProperty.call(imageStorage.documents, row.collection_name)) {
          imageStorage.documents[row.collection_name] = Number(row.documents) || 0;
        }
      }
    }

    return { ok:true, counts, catalogIds, unknownCollections, imageStorage };
  } catch (error) {
    return { ok:false, error:'Neon snapshot could not be inspected.', code:error.code || null };
  } finally {
    await pool.end().catch(() => {});
  }
}

async function inspectFirestore(backend, neonSnapshot) {
  try {
    const info = getFirebaseBackendInfo(backend);
    const db = getFirestoreForBackend(backend);
    const catalogSnapshots = {};
    for (const collection of CATALOG_COLLECTIONS) {
      catalogSnapshots[collection] = await db.collection(collection).get();
    }

    const counts = {};
    const otherCollections = COLLECTIONS.filter(name => !CATALOG_COLLECTIONS.includes(name));
    const otherCounts = await Promise.all(otherCollections.map(async collection => {
      const snapshot = await db.collection(collection).count().get();
      return [collection, Number(snapshot.data().count || 0)];
    }));
    for (const [collection, count] of otherCounts) counts[collection] = count;
    for (const collection of CATALOG_COLLECTIONS) counts[collection] = catalogSnapshots[collection].size;

    const productDocs = catalogSnapshots.products.docs;
    const collectionItemDocs = catalogSnapshots.collection_items.docs;
    const productIds = new Set(productDocs.map(doc => doc.id));
    const activeProducts = productDocs.filter(doc => doc.get('status') === 'active').length;
    const orphanedCollectionItems = collectionItemDocs.filter(doc => {
      const groupId = doc.get('groupId');
      return groupId != null && String(groupId) !== '' && !productIds.has(String(groupId));
    }).length;

    const catalogIdParity = {};
    for (const collection of CATALOG_COLLECTIONS) {
      const firestoreIds = new Set(catalogSnapshots[collection].docs.map(doc => doc.id));
      const neonIds = new Set(neonSnapshot?.catalogIds?.[collection] || []);
      const onlyInFirestore = [...firestoreIds].filter(id => !neonIds.has(id)).length;
      const onlyInNeon = [...neonIds].filter(id => !firestoreIds.has(id)).length;
      catalogIdParity[collection] = {
        matches:neonSnapshot?.ok === true && onlyInFirestore === 0 && onlyInNeon === 0,
        onlyInFirestore,
        onlyInNeon
      };
    }

    const countMismatches = neonSnapshot?.ok
      ? COLLECTIONS.filter(collection => counts[collection] !== neonSnapshot.counts[collection])
      : null;
    const countsMatch = Array.isArray(countMismatches) && countMismatches.length === 0;
    const catalogIdsMatch = CATALOG_COLLECTIONS.every(collection => catalogIdParity[collection].matches);

    return {
      ok:true,
      backend,
      counts,
      activeProducts,
      orphanedCollectionItems,
      countMismatches,
      countsMatch,
      catalogIdParity,
      catalogIdsMatch,
      projectConfigured:!!info.projectId
    };
  } catch (error) {
    return {
      ok:false,
      backend,
      error:'Firestore backend could not be inspected. Check its project ID, service account, and Firestore permissions.',
      code:error.code || null
    };
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'GET') return res.status(405).json({ error:'Method not allowed' });
  if (!isAuthorized(req)) return res.status(404).json({ error:'Not found' });

  try {
    const selected = getFirebaseBackendInfo();
    const neon = await readNeonSnapshot();
    const [primary, temporary] = await Promise.all([
      inspectFirestore('primary', neon),
      inspectFirestore('temporary', neon)
    ]);

    const preflightChecksPassed = neon.ok &&
      Array.isArray(neon.unknownCollections) && neon.unknownCollections.length === 0 &&
      neon.imageStorage?.available === true &&
      primary.ok && temporary.ok &&
      primary.countsMatch && temporary.countsMatch &&
      primary.catalogIdsMatch && temporary.catalogIdsMatch &&
      primary.orphanedCollectionItems === 0 &&
      temporary.orphanedCollectionItems === 0;

    return res.status(200).json({
      ok:primary.ok && temporary.ok && neon.ok,
      selectedBackend:selected.backend,
      neonSnapshot:neon,
      firestores:{ primary, temporary },
      preflightChecksPassed,
      verificationScope:'Counts for all known collections and document-ID parity for products and collection_items. Field-level content parity is not checked. This endpoint is read-only.'
    });
  } catch (error) {
    console.error('[firestore-audit] Preflight failed:', error.code || error.name || 'unknown');
    return res.status(503).json({ ok:false, error:'Firestore preflight audit failed.' });
  }
}
