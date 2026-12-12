import { getFirebaseBackendInfo, getFirestore } from './_firebase.js';
import { Pool } from '@neondatabase/serverless';

export default async function handler(req,res) {
  try {
    const backend = getFirebaseBackendInfo();
    const db = getFirestore();
    await db.collection('settings').limit(1).get();

    // Preview-only diagnostics: aggregate counts only, never return document data.
    let dataPresence;
    let neonSource;
    if (backend.backend === 'temporary' && process.env.VERCEL_ENV === 'preview') {
      const names = ['access_tokens','ai_chat_logs','app_installs','app_stats','collection_items','deleted_accounts','email_logs','leaderboard','manual_members','capcut_members','orders','poin_products','poin_redeems','products','registered_emails','registrations','sections','settings','user_poins'];
      const checks = await Promise.all(names.map(async name => {
        const snapshot = await db.collection(name).limit(1).get();
        return [name, !snapshot.empty];
      }));
      dataPresence = Object.fromEntries(checks);

      if (process.env.DATABASE_URL) {
        const pool = new Pool({ connectionString: process.env.DATABASE_URL });
        try {
          const { rows } = await pool.query('SELECT collection_name, COUNT(*)::int AS total FROM muja_documents GROUP BY collection_name');
          const counts = Object.fromEntries(rows.map(row => [String(row.collection_name), Number(row.total)]));
          neonSource = {
            connected:true,
            totalDocuments:Object.values(counts).reduce((sum,n) => sum+n,0),
            collections:Object.fromEntries(names.map(name => [name, counts[name] || 0]))
          };
        } catch (_) {
          neonSource = { connected:false, reason:'Neon source table could not be queried.' };
        } finally {
          await pool.end();
        }
      } else {
        neonSource = { connected:false, reason:'DATABASE_URL is not available in this preview.' };
      }
    }

    return res.status(200).json({
      ok:true,
      database:'firestore',
      backend:backend.backend,
      projectId:backend.projectId,
      imageStorage:process.env.DATABASE_URL?'neon':'not_configured',
      ...(dataPresence ? {dataPresence} : {}),
      ...(neonSource ? {neonSource} : {})
    });
  } catch(error) {
    return res.status(503).json({ok:false,database:'firestore',message:error.message});
  }
}
