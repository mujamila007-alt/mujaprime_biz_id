import crypto from 'node:crypto';
import { readAdminSession } from '../_auth.js';
import { ensureMemberAuthSchema, getMemberFirestore, getMemberPool, hashMemberSetupCode, normalizeMemberEmail } from '../_member-auth.js';
function body(req){return typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});}
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  res.setHeader('Cache-Control','no-store');
  if(!readAdminSession(req))return res.status(401).json({error:'Akses admin diperlukan.'});
  try{
    const email=normalizeMemberEmail(body(req).email);
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Email member tidak valid.'});
    const db=await getMemberFirestore(),snap=await db.collection('registrations').where('email','==',email).limit(2).get();
    if(snap.empty)return res.status(404).json({error:'Member dengan email tersebut tidak ditemukan.'});
    if(snap.size!==1)return res.status(409).json({error:'Email ditemukan pada lebih dari satu akun. Periksa data member terlebih dahulu.'});
    const doc=snap.docs[0],member=doc.data()||{};
    await ensureMemberAuthSchema();
    const code=String(crypto.randomInt(10000000,99999999)),codeHash=hashMemberSetupCode(email,code),expiresAt=new Date(Date.now()+20*60*1000);
    const client=await getMemberPool().connect();
    try{
      await client.query('BEGIN');
      await client.query('INSERT INTO muja_member_auth(email,whatsapp,registration_id,password_hash) VALUES($1,$2,$3,NULL) ON CONFLICT(email) DO UPDATE SET whatsapp=EXCLUDED.whatsapp WHERE muja_member_auth.password_hash IS NULL AND muja_member_auth.registration_id=EXCLUDED.registration_id',[email,String(member.whatsapp||''),doc.id]);
      const auth=await client.query('SELECT password_hash,registration_id FROM muja_member_auth WHERE email=$1 FOR UPDATE',[email]);
      if(!auth.rows[0]||auth.rows[0].registration_id!==doc.id||auth.rows[0].password_hash){await client.query('ROLLBACK');return res.status(409).json({error:'Akun sudah diamankan atau data autentikasi tidak cocok.'});}
      await client.query('INSERT INTO muja_member_setup_codes(email,code_hash,expires_at,attempts,created_at,used_at) VALUES($1,$2,$3,0,NOW(),NULL) ON CONFLICT(email) DO UPDATE SET code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,attempts=0,created_at=NOW(),used_at=NULL',[email,codeHash,expiresAt]);
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    return res.status(200).json({ok:true,email,name:String(member.name||''),whatsapp:String(member.whatsapp||''),code,expiresInMinutes:20});
  }catch(error){
    console.error('[member-setup-code]',error?.code||error?.name||'error');
    return res.status(500).json({error:'Kode aktivasi belum dapat dibuat.'});
  }
}
