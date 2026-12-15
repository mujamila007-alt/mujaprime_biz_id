import crypto from 'node:crypto';
import { readAdminSession } from './_auth.js';
import { getAutoBackendState, bootstrapTemporaryReplica, repairTemporaryReplica } from './_firebase-auto.js';
function safeEqual(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length>0&&x.length===y.length&&crypto.timingSafeEqual(x,y);}
function authorized(req){if(readAdminSession(req))return true;const expected=process.env.FIRESTORE_AUDIT_TOKEN||process.env.FIREBASE_MIGRATION_TOKEN||'';const supplied=req.headers['x-muja-audit-token'];return safeEqual(expected,Array.isArray(supplied)?supplied[0]:supplied);}
function body(req){return !req.body?{}:typeof req.body==='string'?JSON.parse(req.body||'{}'):req.body;}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store, max-age=0');
  if(!authorized(req))return res.status(404).json({error:'Not found'});
  if(req.method==='GET'){try{return res.status(200).json({ok:true,...await getAutoBackendState()});}catch(_){return res.status(503).json({ok:false,error:'Status Firebase auto belum tersedia.'});}}
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  if(String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase()!=='auto')return res.status(409).json({ok:false,error:'Aktifkan FIREBASE_BACKEND=auto terlebih dahulu.'});
  try{const input=body(req);if(input.action==='bootstrap')return res.status(200).json(await bootstrapTemporaryReplica());if(input.action==='repair'&&input.confirmReplace===true)return res.status(200).json(await repairTemporaryReplica(true));return res.status(400).json({ok:false,error:'Gunakan bootstrap atau repair dengan confirmReplace=true.'});}
  catch(error){console.error('[firebase-replica] Failed',{code:error.code||error.name||'unknown'});return res.status(503).json({ok:false,error:error.message||'Replica setup failed',code:error.code||error.name||'REPLICA_SETUP_FAILED'});}
}
