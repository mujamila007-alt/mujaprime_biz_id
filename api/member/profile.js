import admin from 'firebase-admin';
import { ensureMemberAuthSchema, getMemberFirestore, getMemberPool, getValidatedMemberSession, writeMemberRegistration } from '../_member-auth.js';
function body(req){return typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});}
export default async function handler(req,res){
  if(req.method!=='PATCH')return res.status(405).json({error:'Method not allowed'});
  res.setHeader('Cache-Control','no-store');
  let client;
  try{
    const session=await getValidatedMemberSession(req);
    if(!session)return res.status(401).json({error:'Silakan login kembali.'});
    const b=body(req),name=String(b.name||'').trim(),whatsapp=String(b.whatsapp||'').replace(/\D/g,'');
    if(name.length<2||name.length>80)return res.status(400).json({error:'Nama harus terdiri dari 2 sampai 80 karakter.'});
    if(!/^[0-9]{10,15}$/.test(whatsapp))return res.status(400).json({error:'Nomor WhatsApp harus terdiri dari 10 sampai 15 digit.'});
    await ensureMemberAuthSchema();
    const db=await getMemberFirestore(),dupes=await db.collection('registrations').where('whatsapp','==',whatsapp).limit(5).get();
    if(dupes.docs.some(doc=>doc.id!==session.registrationId))return res.status(409).json({error:'Nomor WhatsApp sudah digunakan akun lain.'});
    client=await getMemberPool().connect();await client.query('BEGIN');
    await client.query('UPDATE muja_member_auth SET whatsapp=$1 WHERE email=$2',[whatsapp,session.email]);
    await writeMemberRegistration(session.registrationId,{name,whatsapp,updatedAt:admin.firestore.FieldValue.serverTimestamp()},true);
    await client.query('COMMIT');
    return res.status(200).json({ok:true,name,whatsapp,email:session.email});
  }catch(error){
    if(client)await client.query('ROLLBACK').catch(()=>{});
    if(error.code==='23505')return res.status(409).json({error:'Nomor WhatsApp sudah digunakan akun lain.'});
    if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
    console.error('[member-profile]',error?.code||error?.name||'error');
    return res.status(500).json({error:'Profil belum dapat diperbarui.'});
  }finally{if(client)client.release();}
}
