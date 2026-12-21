import { r2Configured,r2Request } from './_r2-images.js';
import { d1MemberConfigured,memberAuthRequest } from './_member-auth.js';
import { getAutoBackendState } from './_firebase-auto.js';
import { probeFirebaseBackend, probeFirebaseBackends } from './_firebase-diagnostics.js';

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store, max-age=0');
  const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
  const memberAuthStorage=d1MemberConfigured()?'cloudflare_d1':'not_configured';
  let memberAuthReachable=null;
  if(d1MemberConfigured()){try{memberAuthReachable=(await memberAuthRequest({action:'health'})).ok===true;}catch(_){memberAuthReachable=false;}}
  const imageStorage=r2Configured()?'r2_and_firestore':'firestore_only';
  let r2Reachable=null;
  if(r2Configured()){try{r2Reachable=(await r2Request({action:'health'})).ok===true;}catch(_){r2Reachable=false;}}
  if (['auto','manual'].includes(mode)) {
    let state;
    try { state=await getAutoBackendState(); }
    catch(error) {
      const {primary,temporary}=await probeFirebaseBackends();
      return res.status(503).json({ok:false,database:'firestore',mode,backend:null,controlAvailable:false,primaryReachable:primary.reachable,primaryCode:primary.code,temporaryReachable:temporary.reachable,temporaryCode:temporary.code,imageStorage,r2Reachable,memberAuthStorage,memberAuthReachable,code:'FAILOVER_CONTROL_UNAVAILABLE'});
    }
    const active=await probeFirebaseBackend(state.activeBackend);
    return res.status(active.reachable?200:503).json({ok:active.reachable&&r2Reachable===true&&memberAuthReachable===true,database:'firestore',mode,backend:state.activeBackend,projectId:active.projectId,controlAvailable:true,temporaryReady:state.temporaryReady,imageStorage,r2Reachable,memberAuthStorage,memberAuthReachable,code:active.code});
  }
  const selected=await probeFirebaseBackend(mode);
  return res.status(selected.reachable?200:503).json({ok:selected.reachable&&r2Reachable===true&&memberAuthReachable===true,database:'firestore',backend:mode,projectId:selected.projectId,imageStorage,r2Reachable,memberAuthStorage,memberAuthReachable,code:selected.code});
}
