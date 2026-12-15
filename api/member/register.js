import crypto from 'node:crypto';
import admin from 'firebase-admin';
import { saveMemberPhoto } from '../db.js';
import { createMemberSession, ensureMemberAuthSchema, getMemberFirestore, getMemberPool, hashMemberPassword, memberSessionCookie, normalizeMemberEmail, publicMemberProfile, validateMemberPassword, writeMemberRegistration } from '../_member-auth.js';
function body(req){return typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});}
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  res.setHeader('Cache-Control','no-store');
  let client;
  try{
    const b=body(req),name=String(b.name||'').trim(),whatsapp=String(b.whatsapp||'').replace(/\D/g,''),email=normalizeMemberEmail(b.email),password=validateMemberPassword(b.password);
    if(name.length<2||name.length>80)return res.status(400).json({error:'Nama harus terdiri dari 2 sampai 80 karakter.'});
    if(!/^[0-9]{10,15}$/.test(whatsapp))return res.status(400).json({error:'Nomor WhatsApp harus terdiri dari 10 sampai 15 digit.'});
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Format email tidak valid.'});
    const photo=String(b.photo||'');
    if(photo&&(!/^data:image\/(png|jpeg|webp);base64,/i.test(photo)||photo.length>700000))return res.status(400).json({error:'Foto profil tidak valid atau terlalu besar.'});
    const db=await getMemberFirestore();
    const [byEmail,byWa]=await Promise.all([db.collection('registrations').where('email','==',email).limit(1).get(),db.collection('registrations').where('whatsapp','==',whatsapp).limit(1).get()]);
    if(!byEmail.empty||!byWa.empty)return res.status(409).json({error:'Email atau WhatsApp sudah terdaftar. Gunakan Login atau aktivasi akun lama.',code:'ACCOUNT_EXISTS'});
    await ensureMemberAuthSchema();
    const id=crypto.randomUUID(),passwordHash=await hashMemberPassword(password);
    client=await getMemberPool().connect();await client.query('BEGIN');
    await client.query('INSERT INTO muja_member_auth(email,whatsapp,registration_id,password_hash) VALUES($1,$2,$3,$4)',[email,whatsapp,id,passwordHash]);
    const user={name,whatsapp,email,poin:0,registeredAt:admin.firestore.FieldValue.serverTimestamp()};
    await writeMemberRegistration(id,user,false);
    if(photo) await saveMemberPhoto(id,photo).catch(error=>console.error('[member-register] Optional profile photo was not saved.'));
    await client.query('COMMIT');
    const profile=publicMemberProfile({...user,registeredAt:new Date()},id);profile.photo=photo;
    res.setHeader('Set-Cookie',memberSessionCookie(createMemberSession(email,id,1)));
    return res.status(201).json({ok:true,user:profile});
  }catch(error){
    if(client)await client.query('ROLLBACK').catch(()=>{});
    if(error.code==='23505')return res.status(409).json({error:'Email sudah memiliki akun. Silakan login.',code:'ACCOUNT_EXISTS'});
    if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
    console.error('[member-register]',error?.code||error?.name||'error');
    return res.status(500).json({error:'Pendaftaran belum berhasil. Silakan coba kembali.'});
  }finally{if(client)client.release();}
}
