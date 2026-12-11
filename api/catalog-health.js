import { Pool } from '@neondatabase/serverless';
import dbHandler from './db.js';

let pool;

function getPool() {
  // Match the connection used by the original Neon-to-Firestore migration.
  const connectionSource = process.env.DATABASE_URL
    ? 'DATABASE_URL'
    : process.env.DATABASE_POSTGRES_URL
      ? 'DATABASE_POSTGRES_URL'
      : process.env.DATABASE_POSTGRES_PRISMA_URL
        ? 'DATABASE_POSTGRES_PRISMA_URL'
        : null;
  const connectionString = connectionSource === 'DATABASE_URL'
    ? process.env.DATABASE_URL
    : connectionSource === 'DATABASE_POSTGRES_URL'
      ? process.env.DATABASE_POSTGRES_URL
      : process.env.DATABASE_POSTGRES_PRISMA_URL;
  if (!connectionString) return { pool: null, connectionSource: null };
  if (!pool) pool = new Pool({ connectionString, max: 1 });
  return { pool, connectionSource };
}

function parseData(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch (_) { return {}; }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function hasImage(data) {
  return ['image','imageUrl','imageURL','photo','photoUrl','photoURL','thumbnail','thumbnailUrl']
    .some(key => typeof data?.[key] === 'string' && data[key].length > 0);
}

// Read-only diagnostic for the catalog source. No member, order, or account data is returned.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { pool: db, connectionSource } = getPool();
  if (!db) return res.status(503).json({ ok: false, error: 'Neon connection is not configured.' });

  try {
    const { rows: documentColumns } = await db.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='muja_documents' ORDER BY ordinal_position"
    );
    const diagnosticCollections = [
      'products', 'collection_items', 'registrations', 'registered_emails',
      'orders', 'access_tokens', 'user_poins', 'poin_redeems',
      'deleted_accounts', 'manual_members', 'capcut_members', 'settings'
    ];
    const { rows: freshnessRows } = await db.query(
      'SELECT collection_name, MAX(updated_at) AS last_updated_at, COUNT(*)::int AS count FROM muja_documents WHERE collection_name = ANY($1::text[]) GROUP BY collection_name',
      [diagnosticCollections]
    );
    const snapshotFreshness = Object.fromEntries(diagnosticCollections.map(name => [name, null]));
    const { rows: countRows } = await db.query(
      'SELECT collection_name, COUNT(*)::int AS count FROM muja_documents WHERE collection_name = ANY($1::text[]) GROUP BY collection_name',
      [diagnosticCollections]
    );
    for (const row of freshnessRows) {
      if (Object.prototype.hasOwnProperty.call(snapshotFreshness, row.collection_name)) {
        snapshotFreshness[row.collection_name] = row.last_updated_at ? new Date(row.last_updated_at).toISOString() : null;
      }
    }
    const collectionCounts = Object.fromEntries(diagnosticCollections.map(name => [name, 0]));
    for (const row of countRows) {
      if (Object.prototype.hasOwnProperty.call(collectionCounts, row.collection_name)) {
        collectionCounts[row.collection_name] = Number(row.count) || 0;
      }
    }
    const counts = {
      products: collectionCounts.products,
      collection_items: collectionCounts.collection_items
    };
    const criticalCollectionCounts = {
      registrations: collectionCounts.registrations,
      registered_emails: collectionCounts.registered_emails,
      orders: collectionCounts.orders,
      access_tokens: collectionCounts.access_tokens,
      user_poins: collectionCounts.user_poins,
      poin_redeems: collectionCounts.poin_redeems
    };

    const { rows: productRows } = await db.query(
      'SELECT document_id, data FROM muja_documents WHERE collection_name=$1',
      ['products']
    );
    const products = productRows.map(row => ({ id: String(row.document_id), data: parseData(row.data) }));
    const activeProducts = products.filter(item => item.data.status === 'active').length;

    const { rows: itemRows } = await db.query(
      'SELECT document_id, data FROM muja_documents WHERE collection_name=$1',
      ['collection_items']
    );
    const items = itemRows.map(row => ({ id: String(row.document_id), data: parseData(row.data) }));
    const productIds = new Set(products.map(item => item.id));
    const orphanedCollectionItems = items.filter(item => item.data.groupId && !productIds.has(String(item.data.groupId))).length;

    let imageCounts = { products: 0, collection_items: 0 };
    let imageTableAvailable = false;
    const { rows: tableRows } = await db.query("SELECT to_regclass('public.muja_images') AS table_name");
    if (tableRows[0]?.table_name) {
      imageTableAvailable = true;
      const { rows } = await db.query(
        'SELECT collection_name, COUNT(DISTINCT document_id)::int AS documents FROM muja_images WHERE collection_name = ANY($1::text[]) GROUP BY collection_name',
        [['products', 'collection_items']]
      );
      for (const row of rows) {
        if (Object.prototype.hasOwnProperty.call(imageCounts, row.collection_name)) {
          imageCounts[row.collection_name] = Number(row.documents) || 0;
        }
      }
    }

    const imageIds = new Set();
    if (imageTableAvailable) {
      const { rows } = await db.query(
        'SELECT DISTINCT document_id FROM muja_images WHERE collection_name=$1',
        ['products']
      );
      for (const row of rows) imageIds.add(String(row.document_id));
    }

    const sampleProducts = products.slice(0, 5).map(item => ({
      id: item.id,
      name: String(item.data.name || ''),
      price: Number(item.data.price || 0),
      stock: Number(item.data.stock || 0),
      status: String(item.data.status || ''),
      hasImage: hasImage(item.data) || imageIds.has(item.id)
    }));

    // Exercise the exact public /api/db handler for both catalog collections.
    // This is a read-only smoke test and returns only counts plus public product names.
    async function smokeRead(payload) {
      let statusCode = 200;
      let body = null;
      const fakeReq = { method: 'POST', body: payload, headers: {} };
      const fakeRes = {
        status(code) { statusCode = code; return this; },
        json(value) { body = value; return this; }
      };
      await dbHandler(fakeReq, fakeRes);
      return { status: statusCode, body };
    }

    const [productSmoke, itemSmoke] = await Promise.all([
      smokeRead({ action: 'query', collection: 'products', filters: [{ field: 'status', op: '==', value: 'active' }], limit: 5 }),
      smokeRead({ action: 'query', collection: 'collection_items', limit: 5 })
    ]);

    return res.status(200).json({
      ok: true,
      source: 'neon',
      connectionSource,
      catalogSource: process.env.CATALOG_SOURCE || 'firestore',
      counts,
      criticalCollectionCounts,
      documentTableColumns: documentColumns,
      snapshotFreshness,
      activeProducts,
      orphanedCollectionItems,
      imageTableAvailable,
      imageCounts,
      sampleProducts,
      apiSmoke: {
        products: {
          ok: productSmoke.status === 200,
          status: productSmoke.status,
          returned: Array.isArray(productSmoke.body?.docs) ? productSmoke.body.docs.length : 0,
          sampleNames: (productSmoke.body?.docs || []).slice(0, 3).map(doc => String(doc.data?.name || ''))
        },
        collection_items: {
          ok: itemSmoke.status === 200,
          status: itemSmoke.status,
          returned: Array.isArray(itemSmoke.body?.docs) ? itemSmoke.body.docs.length : 0
        }
      }
    });
  } catch (error) {
    console.error('Catalog health check failed:', error);
    return res.status(503).json({ ok: false, error: 'Neon catalog snapshot is not available.' });
  }
}
