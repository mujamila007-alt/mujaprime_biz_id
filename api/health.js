import { getFirebaseBackendInfo, getFirestore, getFirestoreForBackend } from './_firebase.js';
import { resolveAutoBackend, resolveManualBackend, isQuotaExceeded, switchToTemporaryOnQuota, getAutoBackendState } from './_firebase-auto.js';

export default async function handler(req,res) {
  try {
    const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
    if(mode==='manual'){
      const state=await resolveManualBackend();
      const backend=state.activeBackend;
      const db=getFirestoreForBackend(backend);
      await db.collection('settings').limit(1).get();
      const info=getFirebaseBackendInfo(backend);
      return res.status(200).json({ok:true,database:'firestore',mode:'manual',backend,projectId:info.projectId,temporaryReady:state.temporaryReady,imageStorage:process.env.DATABASE_URL?'neon':'not_configured'});
    }
    if(mode==='auto'){
      let state=await resolveAutoBackend();let backend=state.activeBackend;let db=getFirestoreForBackend(backend);
      try{await db.collection('settings').limit(1).get();}
      catch(error){
        if(backend!=='primary'||!isQuotaExceeded(error))throw error;
        let switched=await switchToTemporaryOnQuota();
        if(!switched){const current=await getAutoBackendState();switched=current.activeBackend==='temporary'&&current.temporaryReady;}
        if(!switched)throw error;
        backend='temporary';db=getFirestoreForBackend(backend);await db.collection('settings').limit(1).get();state=await getAutoBackendState();
      }
      const info=getFirebaseBackendInfo(backend);
      return res.status(200).json({ok:true,database:'firestore',mode:'auto',backend,projectId:info.projectId,temporaryReady:state.temporaryReady,imageStorage:process.env.DATABASE_URL?'neon':'not_configured'});
    }
    const backend=getFirebaseBackendInfo();const db=getFirestore();await db.collection('settings').limit(1).get();
    return res.status(200).json({ok:true,database:'firestore',backend:backend.backend,projectId:backend.projectId,imageStorage:process.env.DATABASE_URL?'neon':'not_configured'});
  }catch(error){return res.status(503).json({ok:false,database:'firestore',message:error.message});}
}
