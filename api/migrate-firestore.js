import admin from 'firebase-admin';
import { Pool } from '@neondatabase/serverless';
import { getFirebaseBackendInfo, getFirestore } from './_firebase.js';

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
const MIGRATION_ID = 'neon-to-mujaprime-cadangan';

function queryParam(req, key) {
  const value = req.query?.[key];
  return Array.isArray(value) ? String(value[0] ?? '') : String(value ?? '');
}

function convert(value) {
  if (Array.isArray(value)) return value.map(convert);
  if (value && typeof value === 'object') {
    if (value.__mujaType === 'timestamp' && value.iso) {
      return admin.firestore.Timestamp.fromDate(new Date(value.iso));
    }
    const out = {};
    for (const [key, child] of Object.entries(value)) out[key] = convert(child);
    return out;
  }
  return value;
}

function jsonError(res, status, message, extra = {}) {
  return res.status(status).json({ ok:false, error:message, ...extra });
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return jsonError(res,405,'Method not allowed.');

  const backend = getFirebaseBackendInfo();
  const branch = process.env.VERCEL_GIT_COMMIT_REF || '';
  const expectedToken = process.env.FIREBASE_MIGRATION_TOKEN || '';
  const suppliedToken = queryParam(req,'token');

  // This migration endpoint is restricted to one protected preview branch and
  // the temporary Firebase project. It cannot run in production.
  if (
    process.env.VERCEL_ENV !== 'preview' ||
    branch !== 'feature/firebase-secondary-project-routing' ||
    backend.backend !== 'temporary' ||
    backend.projectId !== 'mujaprime-cadangan' ||
    !expectedToken ||
    suppliedToken !== expectedToken
  ) {
    return res.status(404).json({ok:false,error:'Not found.'});
  }
  if (!process.env.DATABASE_URL) return jsonError(res,503,'Neon source is not configured.');

  const db = getFirestore();
  const pool = new Pool({connectionString:process.env.DATABASE_URL});
  const marker = db.collection('_migration_control').doc(MIGRATION_ID);

  try {
    const sourceResult = await pool.query(
      'SELECT collection_name, COUNT(*)::int AS total FROM muja_documents GROUP BY collection_name'
    );
    const sourceCounts = Object.fromEntries(
      sourceResult.rows.map(row => [String(row.collection_name),Number(row.total)])
    );
    const sourceTotal = Object.values(sourceCounts).reduce((sum,count) => sum + count,0);
    const unknownCollections = Object.keys(sourceCounts).filter(name => !COLLECTIONS.includes(name));

    const action = queryParam(req,'action') || 'preflight';

    if (action === 'preflight') {
      const presence = await Promise.all(COLLECTIONS.map(async name => {
        const snapshot = await db.collection(name).limit(1).get();
        return [name,!snapshot.empty];
      }));
      const nonEmptyTargets = presence.filter(([,exists]) => exists).map(([name]) => name);
      return res.status(200).json({
        ok:nonEmptyTargets.length === 0 && unknownCollections.length === 0,
        sourceTotal,
        sourceCounts,
        targetEmpty:nonEmptyTargets.length === 0,
        nonEmptyTargets,
        unknownCollections
      });
    }

    if (action === 'migrate') {
      const collection = queryParam(req,'collection');
      if (!COLLECTIONS.includes(collection)) return jsonError(res,400,'Collection is not allowed.');
      const offset = Math.max(0,Number(queryParam(req,'offset')) || 0);
      const limit = Math.min(200,Math.max(1,Number(queryParam(req,'limit')) || 200));
      if (unknownCollections.length) return jsonError(res,409,'Source contains collections not covered by this migration.',{unknownCollections});

      let markerSnapshot = await marker.get();
      if (!markerSnapshot.exists) {
        const presence = await Promise.all(COLLECTIONS.map(async name => {
          const snapshot = await db.collection(name).limit(1).get();
          return [name,!snapshot.empty];
        }));
        const nonEmptyTargets = presence.filter(([,exists]) => exists).map(([name]) => name);
        if (nonEmptyTargets.length) {
          return jsonError(res,409,'Target Firestore is not empty; migration stopped to prevent overwriting data.',{nonEmptyTargets});
        }
        await marker.create({
          migration:MIGRATION_ID,
          status:'running',
          source:'Neon muja_documents',
          targetProject:'mujaprime-cadangan',
          sourceTotal,
          startedAt:admin.firestore.FieldValue.serverTimestamp(),
          progress:{}
        });
      } else if (markerSnapshot.data()?.status === 'complete') {
        return jsonError(res,409,'Migration has already been marked complete.');
      }

      await pool.query(`CREATE TABLE IF NOT EXISTS muja_images (
        collection_name TEXT NOT NULL,
        document_id TEXT NOT NULL,
        field_name TEXT NOT NULL,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY(collection_name,document_id,field_name)
      )`);

      const result = await pool.query(
        'SELECT document_id,data FROM muja_documents WHERE collection_name=$1 ORDER BY document_id LIMIT $2 OFFSET $3',
        [collection,limit,offset]
      );
      const batch = db.batch();
      const imageRows = [];
      for (const row of result.rows) {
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
        batch.set(db.collection(collection).doc(String(row.document_id)),clean);
      }
      if (result.rows.length) await batch.commit();

      for (let start=0; start<imageRows.length; start+=100) {
        const chunk = imageRows.slice(start,start+100);
        const values = chunk.map((_,index) => {
          const base = index*4;
          return `($${base+1},$${base+2},$${base+3},$${base+4},NOW())`;
        }).join(',');
        await pool.query(
          `INSERT INTO muja_images(collection_name,document_id,field_name,value,updated_at)
           VALUES ${values}
           ON CONFLICT(collection_name,document_id,field_name)
           DO UPDATE SET value=EXCLUDED.value,updated_at=NOW()`,
          chunk.flat()
        );
      }

      const nextOffset = offset + result.rows.length;
      const totalForCollection = sourceCounts[collection] || 0;
      const done = nextOffset >= totalForCollection || result.rows.length === 0;
      await marker.set({
        progress:{
          [collection]:{
            nextOffset,
            total:totalForCollection,
            done,
            updatedAt:new Date().toISOString()
          }
        },
        updatedAt:admin.firestore.FieldValue.serverTimestamp()
      },{merge:true});

      return res.status(200).json({
        ok:true,
        collection,
        offset,
        migrated:result.rows.length,
        images:imageRows.length,
        nextOffset,
        total:totalForCollection,
        done
      });
    }

    if (action === 'verify') {
      const targetCounts = {};
      for (const name of COLLECTIONS) {
        const aggregate = await db.collection(name).count().get();
        targetCounts[name] = Number(aggregate.data().count || 0);
      }
      const mismatches = COLLECTIONS
        .map(name => ({collection:name,source:sourceCounts[name] || 0,target:targetCounts[name]}))
        .filter(item => item.source !== item.target);
      const targetTotal = Object.values(targetCounts).reduce((sum,count) => sum + count,0);
      const complete = mismatches.length === 0 && unknownCollections.length === 0 && targetTotal === sourceTotal;
      await marker.set({
        status:complete ? 'complete' : 'verification_failed',
        verifiedAt:admin.firestore.FieldValue.serverTimestamp(),
        sourceTotal,
        targetTotal,
        mismatches
      },{merge:true});
      return res.status(200).json({
        ok:complete,
        status:complete ? 'complete' : 'verification_failed',
        sourceTotal,
        targetTotal,
        sourceCounts,
        targetCounts,
        mismatches,
        unknownCollections
      });
    }

    return jsonError(res,400,'Unknown action.');
  } catch (error) {
    console.error('Temporary Firestore migration error:',error);
    return jsonError(res,500,'Migration request failed. Check the protected preview runtime logs.');
  } finally {
    await pool.end();
  }
}
