import crypto from 'node:crypto';
import admin from 'firebase-admin';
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

function parseDocumentData(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch (_) { return {}; }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function normalizeForCompare(value) {
  if (value == null) return value;
  if (value instanceof admin.firestore.Timestamp) {
    return { __mujaType:'timestamp', iso:value.toDate().toISOString() };
  }
  if (value instanceof Date) {
    return { __mujaType:'timestamp', iso:value.toISOString() };
  }
  if (Array.isArray(value)) return value.map(normalizeForCompare);
  if (typeof value === 'object') {
    if (value.__mujaType === 'timestamp' && value.iso) {
      const time = new Date(value.iso);
      return { __mujaType:'timestamp', iso:Number.isNaN(time.getTime()) ? String(value.iso) : time.toISOString() };
    }
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = normalizeForCompare(value[key]);
    return out;
  }
  return value;
}

function stableJson(value) {
  return JSON.stringify(normalizeForCompare(value));
}

function changedTopLevelFields(left, right) {
  const keys = new Set([...Object.keys(left || {}), ...Object.keys(right || {})]);
  return [...keys].filter(key => stableJson(left?.[key]) !== stableJson(right?.[key])).sort();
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

    // muja_documents is a legacy catalog snapshot; Firestore is authoritative.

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

    return { ok:true, counts, unknownCollections, imageStorage };
  } catch (error) {
    return { ok:false, error:'Neon snapshot could not be inspected.', code:error.code || null };
  } finally {
    await pool.end().catch(() => {});
  }
}

async function inspectFirestore(backend) {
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

    // Kept in memory only for Primary-vs-Temporary comparison; never returned.
    const catalogDocuments = Object.fromEntries(CATALOG_COLLECTIONS.map(collection => [
      collection,
      Object.fromEntries(catalogSnapshots[collection].docs.map(doc => [doc.id, doc.data() || {}]))
    ]));

    return { ok:true, backend, counts, activeProducts, orphanedCollectionItems, projectConfigured:!!info.projectId, catalogDocuments };
  } catch (error) {
    return {
      ok:false,
      backend,
      error:'Firestore backend could not be inspected. Check its project ID, service account, and Firestore permissions.',
      code:error.code || null,
      catalogDocuments:{}
    };
  }
}

function compareFirestoreBackends(primary, temporary) {
  if (!primary?.ok || !temporary?.ok) {
    return { available:false, countsMatch:false, countMismatches:[], catalogIdsMatch:false, catalogIdParity:{}, catalogContentMatches:false, catalogContentParity:{} };
  }

  const countMismatches = COLLECTIONS
    .filter(collection => Number(primary.counts[collection] || 0) !== Number(temporary.counts[collection] || 0))
    .map(collection => ({
      collection,
      primary:Number(primary.counts[collection] || 0),
      temporary:Number(temporary.counts[collection] || 0)
    }));

  const catalogIdParity = {};
  const catalogContentParity = {};
  for (const collection of CATALOG_COLLECTIONS) {
    const primaryDocs = primary.catalogDocuments?.[collection] || {};
    const temporaryDocs = temporary.catalogDocuments?.[collection] || {};
    const primaryIds = new Set(Object.keys(primaryDocs));
    const temporaryIds = new Set(Object.keys(temporaryDocs));
    const onlyInPrimary = [...primaryIds].filter(id => !temporaryIds.has(id));
    const onlyInTemporary = [...temporaryIds].filter(id => !primaryIds.has(id));
    const differentDocuments = [];

    for (const id of primaryIds) {
      if (!temporaryIds.has(id)) continue;
      if (stableJson(primaryDocs[id]) !== stableJson(temporaryDocs[id])) {
        differentDocuments.push({ id, changedFields:changedTopLevelFields(primaryDocs[id], temporaryDocs[id]) });
      }
    }

    catalogIdParity[collection] = {
      matches:onlyInPrimary.length === 0 && onlyInTemporary.length === 0,
      onlyInPrimary:onlyInPrimary.length,
      onlyInTemporary:onlyInTemporary.length,
      onlyInPrimarySample:onlyInPrimary.slice(0,10),
      onlyInTemporarySample:onlyInTemporary.slice(0,10)
    };
    catalogContentParity[collection] = {
      comparedDocuments:primaryIds.size - onlyInPrimary.length,
      matchingDocuments:primaryIds.size - onlyInPrimary.length - differentDocuments.length,
      differentDocuments:differentDocuments.length,
      sampleDifferences:differentDocuments.slice(0,10)
    };
  }

  return {
    available:true,
    countsMatch:countMismatches.length === 0,
    countMismatches,
    catalogIdsMatch:CATALOG_COLLECTIONS.every(collection => catalogIdParity[collection].matches),
    catalogIdParity,
    catalogContentMatches:CATALOG_COLLECTIONS.every(collection => catalogContentParity[collection].differentDocuments === 0),
    catalogContentParity,
    orphanedCollectionItemsClear:primary.orphanedCollectionItems === 0 && temporary.orphanedCollectionItems === 0
  };
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'GET') return res.status(405).json({ error:'Method not allowed' });
  if (!isAuthorized(req)) return res.status(404).json({ error:'Not found' });

  try {
    const selected = getFirebaseBackendInfo();
    const neon = await readNeonSnapshot();
    const [primaryInspection, temporaryInspection] = await Promise.all([
      inspectFirestore('primary'),
      inspectFirestore('temporary')
    ]);
    const firestoreParity = compareFirestoreBackends(primaryInspection, temporaryInspection);

    // Catalog document payloads are used only for server-side comparison.
    const { catalogDocuments: primaryCatalogDocuments, ...primary } = primaryInspection;
    const { catalogDocuments: temporaryCatalogDocuments, ...temporary } = temporaryInspection;

    const preflightChecksPassed = neon.ok &&
      neon.imageStorage?.available === true &&
      primary.ok && temporary.ok &&
      firestoreParity.available &&
      firestoreParity.countsMatch &&
      firestoreParity.catalogIdsMatch &&
      firestoreParity.catalogContentMatches &&
      firestoreParity.orphanedCollectionItemsClear;

    return res.status(200).json({
      ok:primary.ok && temporary.ok && neon.ok,
      selectedBackend:selected.backend,
      neonSnapshot:neon,
      firestores:{ primary, temporary },
      firestoreParity,
      preflightChecksPassed,
      verificationScope:'Read-only parity between Firestore Primary and Temporary: counts for all known collections, document-ID parity, and top-level field content parity for products and collection_items. Neon is checked only for image-storage availability. Only IDs and changed field names are returned; document values are not exposed.'
    });
  } catch (error) {
    console.error('[firestore-audit] Preflight failed:', error.code || error.name || 'unknown');
    return res.status(503).json({ ok:false, error:'Firestore preflight audit failed.' });
  }
}
