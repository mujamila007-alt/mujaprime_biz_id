import { getFirebaseBackendInfo, getFirestore } from './_firebase.js';

export default async function handler(req,res) {
  try {
    const backend = getFirebaseBackendInfo();
    const db = getFirestore();
    await db.collection('settings').limit(1).get();

    // Preview-only, non-sensitive data-presence check for the temporary backup.
    // Never return document contents or run this diagnostic in production.
    let dataPresence;
    if (backend.backend === 'temporary' && process.env.VERCEL_ENV === 'preview') {
      const names = ['registered_emails','registrations','orders','user_poins','access_tokens','manual_members','capcut_members','settings','products','collection_items','poin_products'];
      const checks = await Promise.all(names.map(async name => {
        const snapshot = await db.collection(name).limit(1).get();
        return [name, !snapshot.empty];
      }));
      dataPresence = Object.fromEntries(checks);
    }

    return res.status(200).json({
      ok:true,
      database:'firestore',
      backend:backend.backend,
      projectId:backend.projectId,
      imageStorage:process.env.DATABASE_URL?'neon':'not_configured',
      ...(dataPresence ? {dataPresence} : {})
    });
  } catch(error) {
    return res.status(503).json({ok:false,database:'firestore',message:error.message});
  }
}
