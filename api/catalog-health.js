import { Pool } from '@neondatabase/serverless';

let pool;

function getPool() {
  const connectionString = process.env.DATABASE_URL || process.env.DATABASE_POSTGRES_URL || process.env.DATABASE_POSTGRES_PRISMA_URL;
  if (!connectionString) return null;
  if (!pool) pool = new Pool({ connectionString, max: 1 });
  return pool;
}

// Read-only health endpoint: reports only public catalog row counts.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const db = getPool();
  if (!db) return res.status(503).json({ ok: false, error: 'Neon connection is not configured for this environment.' });

  try {
    const { rows } = await db.query(
      'SELECT collection_name, COUNT(*)::int AS count FROM muja_documents WHERE collection_name = ANY($1::text[]) GROUP BY collection_name',
      [['products', 'collection_items']]
    );
    const counts = { products: 0, collection_items: 0 };
    for (const row of rows) {
      if (Object.prototype.hasOwnProperty.call(counts, row.collection_name)) {
        counts[row.collection_name] = Number(row.count) || 0;
      }
    }
    return res.status(200).json({ ok: true, source: 'neon', counts });
  } catch (error) {
    console.error('Catalog health check failed:', error);
    return res.status(503).json({ ok: false, error: 'Neon catalog snapshot is not available.' });
  }
}
