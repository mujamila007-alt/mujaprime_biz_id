import { getAutoBackendState, usesDedicatedControl } from './_firebase-auto.js';
import { probeFirebaseBackend, probeFirebaseBackends } from './_firebase-diagnostics.js';

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store, max-age=0');
  const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
  const imageStorage=process.env.DATABASE_URL?'neon':'not_configured';
  if (['auto','manual'].includes(mode)) {
    let state;
    try { state=await getAutoBackendState(); }
    catch(error) {
      const {primary,temporary}=await probeFirebaseBackends();
      return res.status(503).json({ok:false,database:'firestore',mode,backend:null,controlAvailable:false,controlStore:usesDedicatedControl()?'dedicated_neon':'legacy_neon',controlCode:String(error.code||error.name||'unknown'),primaryReachable:primary.reachable,primaryCode:primary.code,temporaryReachable:temporary.reachable,temporaryCode:temporary.code,imageStorage,code:'FAILOVER_CONTROL_UNAVAILABLE'});
    }
    const active=await probeFirebaseBackend(state.activeBackend);
    return res.status(active.reachable?200:503).json({ok:active.reachable,database:'firestore',mode,backend:state.activeBackend,projectId:active.projectId,controlAvailable:true,controlStore:usesDedicatedControl()?'dedicated_neon':'legacy_neon',temporaryReady:state.temporaryReady,imageStorage,code:active.code});
  }
  const selected=await probeFirebaseBackend(mode);
  return res.status(selected.reachable?200:503).json({ok:selected.reachable,database:'firestore',backend:mode,projectId:selected.projectId,imageStorage,code:selected.code});
}
