import admin from 'firebase-admin';
import crypto from 'node:crypto';
import { readAdminSession } from './_auth.js';
import { ensureReplicaSchema, getNeonPool } from './_replica.js';

const COLLECTIONS = ['access_tokens','ai_chat_logs','app_installs','app_stats','collection_items','deleted_accounts','email_logs','leaderboard','manual_members','capcut_members','orders','poin_products','poin_redeems','products','registered_emails','registrations','sections','settings','user_poins'];
const IMAGE_FIELDS = new Set(['image','imageUrl','imageURL','photo','photoUrl','photoURL','avatar','avatarUrl','banner','bannerUrl','logo','logoUrl','paymentProof','proofImage','thumbnail','thumbnailUrl']);

function credential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    return admin.credential.cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')});
  }
  throw new Error('Firebase Admin credentials are not configured.');
}
function jsonBody(req) { return !req.body ? {} : (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body); }
function encode(value) {
  if (value == null) return value;
  if (value instanceof admin.firestore.Timestamp) return {__mujaType:'timestamp',iso:value.toDate().toISOString()};
  if (value instanceof Date) return {__mujaType:'timestamp',iso:value.toISOString()};
  if (Array.isArray(value)) return value.map(encode);
  if (typeof value === 'object') { const out={}; for(const [k,v] of Object.entries(value)) out[k]=encode(v); return out; }
  return value;
}
function stripImages(data) {
  const out={};
  for(const [key,value] of Object.entries(data||{})) if(!(IMAGE_FIELDS.has(key)&&typeof value==='string')) out[key]=value;
  return out;
}

export default async function handler(req,res) {
  if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
  if(!readAdminSession(req)) return res.status(401).json({error:'Admin session required.'});
  try {
    const body=jsonBody(req);
    const pool=await ensureReplicaSchema();
    if(!pool) return res.status(503).json({error:'Neon DATABASE_URL is not configured.'});
    if(!admin.apps.length) admin.initializeApp({credential:credential(),projectId:process.env.FIREBASE_PROJECT_ID});
    const db=admin.firestore();
    if(body.action==='start') {
      const generation=crypto.randomUUID();
      await pool.query("UPDATE muja_replica_meta SET status='syncing',generation=$1,last_sync_at=NULL,sync_error_count=0,details=$2::jsonb,updated_at=NOW() WHERE id='global'",[generation,JSON.stringify({completedCollections:[],counts:{}})]);
      // The old generation is never served while status=syncing. Clear it so stale versions cannot block the new snapshot.
      await pool.query('DELETE FROM muja_document_replica');
      return res.status(200).json({ok:true,status:'syncing',generation,collections:COLLECTIONS});
    }
    const meta=await pool.query("SELECT generation,status,details FROM muja_replica_meta WHERE id='global' LIMIT 1");
    if(!meta.rows.length||!meta.rows[0].generation||meta.rows[0].status!=='syncing') return res.status(409).json({error:'Start a replica sync generation first.'});
    const generation=meta.rows[0].generation;
    const details=meta.rows[0].details||{};
    if(body.action==='syncCollection') {
      const collection=String(body.collection||'');
      if(!COLLECTIONS.includes(collection)) return res.status(400).json({error:'Collection not allowed.'});
      let query=db.collection(collection).orderBy(admin.firestore.FieldPath.documentId()).limit(200);
      if(body.cursor) query=query.startAfter(String(body.cursor));
      const snapshot=await query.get();
      const client=await pool.connect();
      try {
        await client.query('BEGIN');
        for(const doc of snapshot.docs) {
          const rawData=encode(doc.data());
          const data=stripImages(rawData);
          for(const [field,value] of Object.entries(rawData)) {
            if(IMAGE_FIELDS.has(field)&&typeof value==='string') {
              if(value) await client.query('INSERT INTO muja_images(collection_name,document_id,field_name,value,updated_at) VALUES($1,$2,$3,$4,NOW()) ON CONFLICT(collection_name,document_id,field_name) DO UPDATE SET value=EXCLUDED.value,updated_at=NOW()',[collection,doc.id,field,value]);
              else await client.query('DELETE FROM muja_images WHERE collection_name=$1 AND document_id=$2 AND field_name=$3',[collection,doc.id,field]);
            }
          }
          const version=Math.max(1,doc.updateTime?doc.updateTime.toMillis():Date.now());
          await client.query(
            'INSERT INTO muja_document_replica(collection_name,document_id,data,version,generation,deleted_at,synced_at) VALUES($1,$2,$3::jsonb,$4,$5,NULL,NOW()) ON CONFLICT(collection_name,document_id) DO UPDATE SET data=EXCLUDED.data,version=EXCLUDED.version,generation=EXCLUDED.generation,deleted_at=NULL,synced_at=NOW() WHERE EXCLUDED.version>=muja_document_replica.version',
            [collection,doc.id,JSON.stringify(data),version,generation]
          );
        }
        await client.query('COMMIT');
      } catch(error) { await client.query('ROLLBACK'); throw error; }
      finally { client.release(); }
      const last=snapshot.docs.length?snapshot.docs[snapshot.docs.length-1].id:null;
      const done=snapshot.docs.length<200;
      const counts={...(details.counts||{}),[collection]:(details.counts?.[collection]||0)+snapshot.size};
      const completed=new Set(details.completedCollections||[]);
      if(done) completed.add(collection); else completed.delete(collection);
      const nextDetails={...details,counts,completedCollections:[...completed]};
      await pool.query("UPDATE muja_replica_meta SET details=$1::jsonb,last_sync_at=NOW(),updated_at=NOW() WHERE id='global'",[JSON.stringify(nextDetails)]);
      return res.status(200).json({ok:true,collection,processed:snapshot.size,totalForCollection:counts[collection],done,nextCursor:done?null:last,completedCollections:nextDetails.completedCollections});
    }
    if(body.action==='finalize') {
      const completed=new Set(details.completedCollections||[]);
      const missing=COLLECTIONS.filter(name=>!completed.has(name));
      if(missing.length) return res.status(409).json({error:'Replica is incomplete.',missingCollections:missing});
      const counts={};
      for(const collection of COLLECTIONS) {
        const result=await pool.query('SELECT COUNT(*)::int AS count FROM muja_document_replica WHERE collection_name=$1 AND generation=$2 AND deleted_at IS NULL',[collection,generation]);
        counts[collection]=result.rows[0].count;
      }
      await pool.query("UPDATE muja_replica_meta SET status='ready',last_sync_at=NOW(),details=$1::jsonb,updated_at=NOW() WHERE id='global'",[JSON.stringify({...details,verifiedCounts:counts,completedAt:new Date().toISOString()})]);
      return res.status(200).json({ok:true,status:'ready',generation,counts,readProvider:process.env.DATA_READ_PROVIDER||'firestore'});
    }
    if(body.action==='status') {
      const result=await pool.query("SELECT status,generation,last_sync_at,sync_error_count,details FROM muja_replica_meta WHERE id='global' LIMIT 1");
      return res.status(200).json({ok:true,...result.rows[0]});
    }
    return res.status(400).json({error:'Unknown replica action.'});
  } catch(error) {
    console.error('[replica-sync]',error);
    return res.status(500).json({error:'Replica sync failed.',message:error.message});
  }
}
