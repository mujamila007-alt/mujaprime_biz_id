import { getMemberPhoto } from '../db.js';
import { createMemberSession, ensureMemberAuthSchema, getMemberFirestore, getMemberPool, hashMemberPassword, memberSessionCookie, normalizeMemberEmail, publicMemberProfile, validateMemberPassword, verifyMemberSetupCode } from '../_member-auth.js';
function body(req){return typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});}
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  res.setHeader('Cache-Control','no-store');
  let client;
  try{
    const b=body(req),email=normalizeMemberEmail(b.email),code=String(b.code||'').trim(),password=validateMemberPassword(b.password);
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{8}$/.test(code))return res.status(400).json({error:'Email atau kode aktivasi tidak valid.'});
    if(b.confirmPassword!==undefined&&String(b.confirmPassword)!==password)return res.status(400).json({error:'Konfirmasi password tidak sama.'});
    await ensureMemberAuthSchema();client=await getMemberPool().connect();await client.query('BEGIN');
    const challenge=await client.query('SELECT code_hash,expires_at,attempts,used_at FROM muja_member_setup_codes WHERE email=$1 FOR UPDATE',[email]),c=challenge.rows[0];
    if(!c||c.used_at||new Date(c.expires_at).getTime()<=Date.now()||Number(c.attempts)>=5){await client.query('ROLLBACK');return res.status(400).json({error:'Kode aktivasi tidak berlaku atau sudah kedaluwarsa. Minta kode baru kepada admin.'});}
    if(!verifyMemberSetupCode(email,code,c.code_hash)){
      await client.query('UPDATE muja_member_setup_codes SET attempts=attempts+1,used_at=CASE WHEN attempts+1>=5 THEN NOW() ELSE used_at END WHERE email=$1',[email]);
      await client.query('COMMIT');return res.status(400).json({error:'Kode aktivasi salah. Periksa kembali kode dari admin.'});
    }
    const auth=await client.query('SELECT registration_id,password_hash FROM muja_member_auth WHERE email=$1 FOR UPDATE',[email]),account=auth.rows[0];
    if(!account||account.password_hash){await client.query('ROLLBACK');return res.status(409).json({error:'Akun sudah memiliki password atau belum siap diaktifkan.'});}
    const passwordHash=await hashMemberPassword(password);
    const updated=await client.query('UPDATE muja_member_auth SET password_hash=$1,password_set_at=NOW(),failed_attempts=0,locked_until=NULL,session_version=session_version+1 WHERE email=$2 RETURNING session_version,registration_id',[passwordHash,email]);
    await client.query('UPDATE muja_member_setup_codes SET used_at=NOW(),code_hash=$1 WHERE email=$2',['used:'+Date.now(),email]);
    await client.query('COMMIT');
    const saved=updated.rows[0],db=await getMemberFirestore(),profile=await db.collection('registrations').doc(saved.registration_id).get();
    if(!profile.exists)return res.status(404).json({error:'Data member tidak ditemukan. Hubungi admin.'});
    const user=publicMemberProfile(profile.data(),saved.registration_id);user.photo=await getMemberPhoto(saved.registration_id);
    res.setHeader('Set-Cookie',memberSessionCookie(createMemberSession(email,saved.registration_id,saved.session_version)));
    return res.status(200).json({ok:true,user});
  }catch(error){
    if(client)await client.query('ROLLBACK').catch(()=>{});
    if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
    console.error('[member-set-password]',error?.code||error?.name||'error');
    return res.status(500).json({error:'Password belum dapat disimpan. Silakan coba kembali.'});
  }finally{if(client)client.release();}
}
