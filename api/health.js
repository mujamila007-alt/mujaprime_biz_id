import { getFirebaseBackendInfo, getFirestore } from './_firebase.js';

export default async function handler(req,res) {
  try {
    const backend = getFirebaseBackendInfo();
    const db = getFirestore();
    await db.collection('settings').limit(1).get();
    return res.status(200).json({
      ok:true,
      database:'firestore',
      backend:backend.backend,
      projectId:backend.projectId,
      imageStorage:process.env.DATABASE_URL?'neon':'not_configured'
    });
  } catch(error) {
    return res.status(503).json({ok:false,database:'firestore',message:error.message});
  }
}
