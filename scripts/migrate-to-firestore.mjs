import admin from 'firebase-admin';
import { Pool } from '@neondatabase/serverless';
import { getFirebaseBackendInfo, getFirestore } from '../api/_firebase.js';

const COLLECTIONS = [
  'access_tokens','ai_chat_logs','app_installs','app_stats','collection_items',
  'deleted_accounts','email_logs','leaderboard','manual_members','capcut_members',
  'orders','poin_products','poin_redeems','products','registered_emails',
  'registrations','sections','settings','user_poins'
];
const IMAGE_FIELDS = new Set([
  'image','imageUrl','imageURL','photo','photoUrl','photoURL','avatar',
  'avatarUrl','banner','bannerUrl','logo','logoUrl','paymentProof',
  'proofImage','thumbnail','thumbnailUrl'
]);
const DRY_RUN = process.argv.includes('--dry-run') || process.env.MIGRATION_DRY_RUN === 'true';
const RESUME = process.argv.includes('--resume');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL Neon belum diisi.');
}

const backend = getFirebaseBackendInfo();
if (backend.backend !== 'temporary' || backend.projectId !== 'mujaprime-cadangan') {
  throw new Error('Migrasi dibatasi ke FIREBASE_BACKEND=temporary dan FIREBASE_TEMP_PROJECT_ID=mujaprime-cadangan. Produksi tidak boleh menjadi target.');
}

const firestore = getFirestore();
const pool = new Pool({connectionString:process.env.DATABASE_URL});
const client = await pool.connect();

function convert(value) {
  if (Array.isArray(value)) return value.map(convert);
  if (value && typeof value === 'object') {
    if (value.__mujaType === 'timestamp' && value.iso) {
      return admin.firestore.Timestamp.fromDate(new Date(value.iso));
    }
    const out = {};
    for (const [key,child] of Object.entries(value)) out[key] = convert(child);
    return out;
  }
  return value;
}

async function countFirestore(collection) {
  const snapshot = await firestore.collection(collection).count().get();
  return Number(snapshot.data().count || 0);
}

try {
  const sourceResult = await client.query(
    'SELECT collection_name, COUNT(*)::int AS total FROM muja_documents GROUP BY collection_name'
  );
  const sourceCounts = Object.fromEntries(
    sourceResult.rows.map(row => [String(row.collection_name),Number(row.total)])
  );
  const unknownCollections = Object.keys(sourceCounts).filter(name => !COLLECTIONS.includes(name));
  if (unknownCollections.length) {
    throw new Error('Ada koleksi Neon yang belum tercakup dalam migrasi: ' + unknownCollections.join(', '));
  }

  const sourceTotal = Object.values(sourceCounts).reduce((sum,count) => sum + count,0);
  const targetPresence = await Promise.all(COLLECTIONS.map(async collection => {
    const snapshot = await firestore.collection(collection).limit(1).get();
    return [collection,!snapshot.empty];
  }));
  const nonEmptyTargets = targetPresence.filter(([,exists]) => exists).map(([name]) => name);

  if (nonEmptyTargets.length && !RESUME) {
    throw new Error('Target Firebase tidak kosong: ' + nonEmptyTargets.join(', ') + '. Gunakan --resume hanya jika melanjutkan migrasi parsial yang sudah diperiksa.');
  }

  if (DRY_RUN) {
    console.log(JSON.stringify({
      status:'dry_run',
      targetProject:backend.projectId,
      source:'Neon muja_documents',
      sourceTotal,
      sourceCounts,
      targetEmpty:nonEmptyTargets.length === 0,
      nonEmptyTargets,
      resumeMode:RESUME,
      sourceWillBeDeleted:false
    },null,2));
  } else {
    await client.query(`CREATE TABLE IF NOT EXISTS muja_images (
      collection_name TEXT NOT NULL,
      document_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(collection_name,document_id,field_name)
    )`);

    let totalMigrated = 0;
    let totalImageFields = 0;

    for (const collection of COLLECTIONS) {
      const {rows} = await client.query(
        'SELECT document_id,data FROM muja_documents WHERE collection_name=$1 ORDER BY document_id',
        [collection]
      );

      let collectionImages = 0;
      for (let start=0; start<rows.length; start+=400) {
        const chunk = rows.slice(start,start+400);
        const batch = firestore.batch();
        const imageRows = [];

        for (const row of chunk) {
          const raw = row.data;
          const data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
          const clean = {};

          for (const [field,value] of Object.entries(data)) {
            if (IMAGE_FIELDS.has(field) && typeof value === 'string') {
              if (value) imageRows.push([collection,String(row.document_id),field,value]);
            } else {
              clean[field] = convert(value);
            }
          }

          batch.set(firestore.collection(collection).doc(String(row.document_id)),clean);
        }

        if (chunk.length) await batch.commit();

        for (let imageStart=0; imageStart<imageRows.length; imageStart+=100) {
          const imageChunk = imageRows.slice(imageStart,imageStart+100);
          const values = imageChunk.map((_,index) => {
            const base = index*4;
            return `($${base+1},$${base+2},$${base+3},$${base+4},NOW())`;
          }).join(',');

          await client.query(
            `INSERT INTO muja_images(collection_name,document_id,field_name,value,updated_at)
             VALUES ${values}
             ON CONFLICT(collection_name,document_id,field_name)
             DO UPDATE SET value=EXCLUDED.value,updated_at=NOW()`,
            imageChunk.flat()
          );
        }

        collectionImages += imageRows.length;
        totalMigrated += chunk.length;
      }

      totalImageFields += collectionImages;
      console.log(`${collection}: ${rows.length} dokumen, ${collectionImages} field gambar`);
    }

    const targetCounts = {};
    for (const collection of COLLECTIONS) targetCounts[collection] = await countFirestore(collection);

    const mismatches = COLLECTIONS
      .map(collection => ({
        collection,
        source:sourceCounts[collection] || 0,
        target:targetCounts[collection] || 0
      }))
      .filter(item => item.source !== item.target);
    const targetTotal = Object.values(targetCounts).reduce((sum,count) => sum + count,0);

    const result = {
      status:mismatches.length === 0 && targetTotal === sourceTotal ? 'complete' : 'verification_failed',
      targetProject:backend.projectId,
      sourceTotal,
      targetTotal,
      totalMigrated,
      totalImageFields,
      sourceCounts,
      targetCounts,
      mismatches,
      sourceWillBeDeleted:false
    };
    console.log(JSON.stringify(result,null,2));

    if (result.status !== 'complete') {
      throw new Error('Verifikasi jumlah dokumen gagal. Data sumber Neon tetap dipertahankan.');
    }
  }
} finally {
  client.release();
  await pool.end();
  const appName = 'muja-prime-' + backend.backend + '-' + backend.projectId;
  const app = admin.apps.find(item => item.name === appName);
  if (app) await app.delete();
}
