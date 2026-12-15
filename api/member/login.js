import { getMemberPhoto } from '../db.js';
import { createMemberSession, ensureMemberAuthSchema, getMemberFirestore, getMemberPool, memberSessionCookie, normalizeMemberEmail, publicMemberProfile, verifyMemberPassword } from '../_member-auth.js';
function body(req){return typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});}
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  res.setHeader('Cache-Control','no-store');
  try{
    const b=body(req),email=normalizeMemberEmail(b.email),password=String(b.password||'');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Masukkan email yang valid.'});
    await ensureMemberAuthSchema();
    const q=await getMemberPool().query('SELECT email,whatsapp,registration_id,password_hash,locked_until,session_version FROM muja_member_auth WHERE email=$1 LIMIT 1',[email]);
    const row=q.rows[0];
    if(!row||!row.password_hash){
      const db=await getMemberFirestore(),legacy=await db.collection('registrations').where('email','==',email).limit(1).get();
      if(!legacy.empty)return res.status(403).json({error:'Akun lama Anda belum memiliki password. Minta kode aktivasi kepada admin untuk mengamankan akun.',code:'PASSWORD_SETUP_REQUIRED'});
      return res.status(401).json({error:'Email atau password salah.'});
    }
    if(!password)return res.status(400).json({error:'Password wajib diisi.'});
    if(row.locked_until&&new Date(row.locked_until).getTime()>Date.now())return res.status(429).json({error:'Terlalu banyak percobaan login. Coba lagi setelah 15 menit.',code:'LOGIN_TEMPORARILY_LOCKED'});
    if(!await verifyMemberPassword(password,row.password_hash)){
      await getMemberPool().query("UPDATE muja_member_auth SET failed_attempts=failed_attempts+1,locked_until=CASE WHEN failed_attempts+1>=8 THEN NOW()+INTERVAL '15 minutes' ELSE locked_until END WHERE email=$1",[email]);
      return res.status(401).json({error:'Email atau password salah.'});
    }
    await getMemberPool().query('UPDATE muja_member_auth SET failed_attempts=0,locked_until=NULL WHERE email=$1',[email]);
    const db=await getMemberFirestore(),snap=await db.collection('registrations').doc(row.registration_id).get();
    if(!snap.exists)return res.status(401).json({error:'Data akun tidak ditemukan. Hubungi admin.'});
    const profile=publicMemberProfile(snap.data(),row.registration_id);profile.photo=await getMemberPhoto(row.registration_id);
    res.setHeader('Set-Cookie',memberSessionCookie(createMemberSession(email,row.registration_id,row.session_version)));
    return res.status(200).json({ok:true,user:profile});
  }catch(error){
    if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
    console.error('[member-login]',error?.code||error?.name||'error');
    return res.status(500).json({error:'Login belum dapat diproses. Silakan coba kembali.'});
  }
}
