import crypto from 'node:crypto';
import { probeFirebaseBackends } from './_firebase-diagnostics.js';
import { readAdminSession } from './_auth.js';
import { getAutoBackendState, backupTemporaryReplica, bootstrapTemporaryReplica, repairTemporaryReplica, switchManualBackend, usesDedicatedControl, getDedicatedControlReport, verifyDedicatedControl } from './_firebase-auto.js';
function safeEqual(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length>0&&x.length===y.length&&crypto.timingSafeEqual(x,y);}
function authorized(req){if(readAdminSession(req))return true;const expected=process.env.FIRESTORE_AUDIT_TOKEN||process.env.FIREBASE_MIGRATION_TOKEN||'';const supplied=req.headers['x-muja-audit-token'];return safeEqual(expected,Array.isArray(supplied)?supplied[0]:supplied);}
function body(req){return !req.body?{}:typeof req.body==='string'?JSON.parse(req.body||'{}'):req.body;}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store, max-age=0');
  if(!authorized(req))return res.status(404).json({error:'Not found'});
  const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
  if(req.method==='GET'){
    if(!['auto','manual'].includes(mode)) return res.status(200).json({ok:true,mode,controlAvailable:null,activeBackend:mode,temporaryReady:false,...await probeFirebaseBackends()});
    try{return res.status(200).json({ok:true,mode,controlAvailable:true,controlStore:usesDedicatedControl()?'dedicated_neon':'legacy_neon',...await getAutoBackendState(),...await probeFirebaseBackends()});}
    catch(error){return res.status(200).json({ok:false,mode,controlAvailable:false,controlStore:usesDedicatedControl()?'dedicated_neon':'legacy_neon',verificationRequired:error.code==='FIREBASE_CONTROL_UNVERIFIED',verificationReport:await getDedicatedControlReport().catch(()=>null),activeBackend:null,temporaryReady:null,syncInProgress:null,code:String(error.code||error.name||'STATUS_UNAVAILABLE'),...await probeFirebaseBackends()});}
  }
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  // Read-only audit token cannot initiate writes, repair, or backend changes.
  if(!readAdminSession(req))return res.status(404).json({error:'Not found'});
  try{
    const input=body(req);
    if(input.action==='verifyDedicatedControl')return res.status(200).json(await verifyDedicatedControl());
    if(input.action==='backupTemporary')return res.status(200).json(await backupTemporaryReplica());
    if(input.action==='bootstrap')return res.status(200).json(await bootstrapTemporaryReplica());
    if(input.action==='repair'&&input.confirmReplace===true)return res.status(200).json(await repairTemporaryReplica(true));
    if(input.action==='switchToTemporary'&&['manual','auto'].includes(mode))return res.status(200).json(await switchManualBackend('temporary'));
    if(input.action==='switchToPrimary'&&['manual','auto'].includes(mode))return res.status(200).json(await switchManualBackend('primary'));
    return res.status(409).json({ok:false,error:['manual','auto'].includes(mode)?'Perintah tidak dikenal.':'Aktifkan mode auto/manual untuk menggunakan kontrol perpindahan.'});
  }
  catch(error){console.error('[firebase-replica] Failed',{code:error.code||error.name||'unknown'});return res.status(503).json({ok:false,error:error.message||'Replica operation failed',code:error.code||error.name||'REPLICA_OPERATION_FAILED'});}
}

