import { Filter } from 'firebase-admin/firestore';
import thumbnails from '../catalog-thumbnails.js';
import {storeAction} from './_store.js';
import { googleReservationKey, googleIdentity, googleBinding, googleClientId } from './_google-member.js';
import admin from 'firebase-admin';
import { useR2Images, readR2Images, writeR2Images, deleteR2Images } from './_r2-images.js';
import crypto from 'node:crypto';
import { getFirestore, getFirestoreForBackend } from './_firebase.js';
import { acquireAutoWriteLock, getAutoBackendState, resolveAutoBackend, resolveManualBackend, cloneForTargetFirestore, isQuotaExceeded, isSafeToRestoreReplicaAfterWriteFailure, markTemporaryNotReady, restoreTemporaryFailoverAfterMirror, suspendTemporaryFailoverForMirror, switchToTemporaryOnQuota, switchToTemporaryOnReadQuota } from './_firebase-auto.js';
import { Pool } from '@neondatabase/serverless';
import { isPublicCatalogRead, isNeonUnavailable, readPublicCatalog, isFirestoreReadUnavailable } from './_catalog-recovery.js';
import { readAdminSession } from './_auth.js';
import { clearMemberSessionCookie, createMemberSession, memberAuthRequest, getMemberFirestore, getValidatedMemberSession, hashMemberPassword, memberSessionCookie, normalizeMemberEmail, publicMemberProfile, validateMemberPassword, verifyMemberPassword, writeMemberRegistration } from './_member-auth.js';

const COLLECTIONS = new Set(['access_tokens','ai_chat_logs','app_installs','app_stats','collection_items','deleted_accounts','email_logs','leaderboard','manual_members','capcut_members','orders','poin_products','poin_redeems','products','registered_emails','registrations','sections','settings','user_poins']);
const PUBLIC_READ_ALL = new Set(['products','collection_items','settings','sections','leaderboard','poin_products']);
const PUBLIC_ADD = new Set(['registered_emails','user_poins','poin_redeems','ai_chat_logs']);
const PUBLIC_UPDATE = new Set(['registered_emails','access_tokens','poin_products','ai_chat_logs']);
const PUBLIC_SET = new Set(['poin_redeems','ai_chat_logs']);

// Neon is read-only for archived media. New uploads use R2 or Firestore.
const IMAGE_FIELDS = new Set(['image','imageUrl','imageURL','photo','photoUrl','photoURL','avatar','avatarUrl','banner','bannerUrl','logo','logoUrl','paymentProof','proofImage','thumbnail','thumbnailUrl']);
let neonPool;
let archiveRetryAt=0;

function getNeonPool() {
  // Production keeps using the existing DATABASE_URL. Preview deployments can
  // use the Vercel Neon integration variables without exposing production secrets.
  const connectionString = process.env.DATABASE_URL || process.env.DATABASE_POSTGRES_URL || process.env.DATABASE_POSTGRES_PRISMA_URL;
  if (!connectionString) return null;
  if (!neonPool) neonPool = new Pool({ connectionString, max: 3,connectionTimeoutMillis:1800,query_timeout:2400 });
  return neonPool;
}

function jsonBody(req) { return !req.body ? {} : (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body); }
function validateCollection(name) { if (!COLLECTIONS.has(name)) throw Object.assign(new Error('Collection tidak diizinkan: ' + name), { status: 400 }); }
function validateId(id) { if (!id || !/^[A-Za-z0-9_.:@+-]{1,220}$/.test(String(id))) throw Object.assign(new Error('Document ID tidak valid.'), { status: 400 }); }

function decode(value) {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === 'object') {
    if (value.__mujaType === 'timestamp' && value.iso) return admin.firestore.Timestamp.fromDate(new Date(value.iso));
    const out = {}; for (const [k,v] of Object.entries(value)) out[k] = decode(v); return out;
  }
  return value;
}

function encode(value) {
  if (value == null) return value;
  if (value instanceof admin.firestore.Timestamp) return { __mujaType: 'timestamp', iso: value.toDate().toISOString() };
  if (value instanceof Date) return { __mujaType: 'timestamp', iso: value.toISOString() };
  if (Array.isArray(value)) return value.map(encode);
  if (typeof value === 'object') { const out = {}; for (const [k,v] of Object.entries(value)) out[k] = encode(v); return out; }
  return value;
}

function fieldValue(value) {
  if (!value || typeof value !== 'object' || !value.__mujaFieldValue) return decode(value);
  if (value.__mujaFieldValue === 'serverTimestamp') return admin.firestore.FieldValue.serverTimestamp();
  if (value.__mujaFieldValue === 'increment') return admin.firestore.FieldValue.increment(Number(value.amount) || 0);
  if (value.__mujaFieldValue === 'arrayUnion') return admin.firestore.FieldValue.arrayUnion(...(value.values || []).map(decode));
  return decode(value);
}
function decodeWrite(data) { const out = {}; for (const [k,v] of Object.entries(data || {})) out[k] = fieldValue(v); return out; }
function splitImages(data) { const document = {}, images = {}; for (const [k,v] of Object.entries(data || {})) { if (IMAGE_FIELDS.has(k) && typeof v === 'string') images[k] = v; else document[k] = v; } return { document, images }; }

async function saveImages(collection,id,images){
  if(!Object.keys(images).length)return;
  if(useR2Images(collection))return writeR2Images(collection,id,images);
  throw Object.assign(new Error('Layanan gambar belum tersedia.'),{status:503});
}

async function loadLegacyImages(collection,ids,excluded=[]){
  const map=new Map();
  if(!ids.length||Date.now()<archiveRetryAt||!getNeonPool())return map;
  try {
    const {rows}=await getNeonPool().query('SELECT document_id,field_name,value FROM muja_images WHERE collection_name=$1 AND document_id=ANY($2::text[]) AND NOT (field_name=ANY($3::text[]))',[collection,ids,excluded]);
    for(const row of rows){
      if(!map.has(row.document_id))map.set(row.document_id,{});
      map.get(row.document_id)[row.field_name]=row.value;
    }
  }catch{
    archiveRetryAt=Date.now()+300000;
    console.warn('[images] Arsip Neon tidak tersedia');
  }
  return map;
}

async function loadImages(collection,ids,excluded=[],recovery=null){
  if(!ids.length)return new Map();
  if(!useR2Images(collection)){
    if(['settings','sections','registrations'].includes(collection)&&!excluded.includes('photo'))
      return loadLegacyImages(collection,ids,excluded);
    return new Map();
  }
  let stored=new Map();
  try{stored=await readR2Images(collection,ids,excluded);}
  catch{if(recovery)recovery.imagesUnavailable=true;}
  const missing=ids.filter(id=>!stored.has(id));
  const archive=await loadLegacyImages(collection,missing,excluded);
  return new Map([...archive,...stored]);
}

async function removeImages(collection,id){
  if(collection==='orders'){
    await (await getMemberFirestore()).collection('_mp_receipts').doc(id).delete();
  }
  if(useR2Images(collection))await deleteR2Images(collection,id);
}
function storedFields(op){
  if(['products','collection_items','poin_products','orders'].includes(op.collection))return splitImages(op.data||{});
  return {document:op.data||{},images:{}};
}

function memberActionBody(payload) { return payload && typeof payload === 'object' ? payload : {}; }

async function handleMemberAuthAction(req,res,payload) {
  const action=String(payload.action||'').replace(/^member:/,'');
  const b=memberActionBody(payload);
  res.setHeader('Cache-Control','no-store');

  if(action==='redeem-points'||action==='add-points') {
    const session=await getValidatedMemberSession(req);
    if(!session)return res.status(401).json({error:'Silakan login dengan email dan password sebelum menggunakan poin.'});
    const result=await runMemberPointsMutation(req,session,action,b);
    return res.status(result.status).json(result.body);
  }

  if(action==='register'||action==='google-register') {
    try {
      const google=action==='google-register';
      const identity=google ? await googleIdentity(req,b.credential).catch(()=>null) : null;
      if(google&&!identity)return res.status(401).json({error:'Pilih kembali akun Google Anda.'});
      const email=normalizeMemberEmail(google?identity.email:b.email);
      const password=google?googleReservationKey(identity):validateMemberPassword(b.password);
      const name=String(b.name||'').trim(),whatsapp=String(b.whatsapp||'').replace(/\D/g,'');
      if(name.length<2||name.length>80)return res.status(400).json({error:'Nama harus terdiri dari 2 sampai 80 karakter.'});
      if(!/^[0-9]{10,15}$/.test(whatsapp))return res.status(400).json({error:'Nomor WhatsApp harus terdiri dari 10 sampai 15 digit.'});
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Format email tidak valid.'});
      const photo=String(b.photo||'');
      if(photo&&(!/^data:image\/(png|jpeg|webp);base64,/i.test(photo)||photo.length>700000))return res.status(400).json({error:'Foto profil tidak valid atau terlalu besar.'});
      const db=await getMemberFirestore();
      const [byEmail,byWa]=await Promise.all([db.collection('registrations').where('email','==',email).limit(1).get(),db.collection('registrations').where('whatsapp','==',whatsapp).limit(1).get()]);
      if(!byEmail.empty||!byWa.empty)return res.status(409).json({error:'Email atau WhatsApp sudah terdaftar. Gunakan Login atau aktivasi akun lama.',code:'ACCOUNT_EXISTS'});
      let id=crypto.randomUUID();
      const passwordHash=await hashMemberPassword(password);
      let reserved=await memberAuthRequest({action:'reserve',email,id,whatsapp,hash:passwordHash});
      if(!reserved.row){
        const {row}=await memberAuthRequest({action:'get',email});
        if(!row||row.status!=='pending'||row.whatsapp!==whatsapp||!await verifyMemberPassword(password,row.password_hash))return res.status(409).json({error:'Email sudah terdaftar atau pendaftaran sebelumnya belum selesai. Hubungi admin.',code:'ACCOUNT_EXISTS'});
        id=row.registration_id;reserved={row};
      }
      const user={name,whatsapp,email,poin:0,registeredAt:admin.firestore.FieldValue.serverTimestamp()};
      if(google)user.googleBinding=googleBinding({registration_id:id,password_hash:reserved.row.password_hash||passwordHash},identity.sub);
      user.photo=photo;
      await writeMemberRegistration(id,user,false);
      const activated=await memberAuthRequest({action:'success',email,id,ver:reserved.row.session_version});
      if(!activated.row)return res.status(503).json({error:'Pendaftaran belum dapat dikonfirmasi. Coba login atau hubungi admin.'});
      const profile=publicMemberProfile({...user,registeredAt:new Date()},id);profile.photo=photo;
      res.setHeader('Set-Cookie',memberSessionCookie(createMemberSession(email,id,activated.row.session_version)));
      return res.status(201).json({ok:true,user:profile});
    } catch(error) {
      if(error.code==='23505')return res.status(409).json({error:'Email sudah memiliki akun. Silakan login.',code:'ACCOUNT_EXISTS'});
      if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
      console.error('[member-register]',error?.code||error?.name||'error');
      return res.status(500).json({error:'Pendaftaran belum berhasil. Silakan coba kembali.'});
    }
  }

  if(action==='google-config')return res.status(200).json({clientId:googleClientId()});

  if(action==='login'||action==='google-login') {
    try {
      const google=action==='google-login';
      const identity=google ? await googleIdentity(req,b.credential).catch(()=>null) : null;
      if(google&&!identity)return res.status(401).json({error:'Login Google tidak valid. Pilih kembali akun Google Anda.'});
      const email=normalizeMemberEmail(google?identity.email:b.email),password=String(b.password||'');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Masukkan email yang valid.'});
      const {row}=await memberAuthRequest({action:'get',email});
      if(google&&(!row||row.status==='pending')){
        const db=await getMemberFirestore();
        const existing=await db.collection('registrations').where('email','==',email).limit(1).get();
        if(existing.empty)return res.status(200).json({code:'REGISTRATION_REQUIRED',email,name:identity.name});
        if(row?.status==='pending'&&existing.docs[0].id===row.registration_id&&
           existing.docs[0].data().googleBinding===googleBinding(row,identity.sub)){
          // Retry activation only when the saved profile belongs to this Google account.
          const activated=await memberAuthRequest({action:'success',email,id:row.registration_id,ver:row.session_version});
          if(activated.row)row.status='active';
        }
        if(row?.status!=='active')return res.status(403).json({error:'Akun lama ditemukan. Hubungi admin untuk mengaktifkan akun Anda.'});
      }
      if(google&&(!row?.password_hash||row.status!=='active'))return res.status(403).json({error:'Gunakan email anggota aktif. Jika belum punya akun, daftar terlebih dahulu.'});
      if(!row||!row.password_hash) {
        const db=await getMemberFirestore(),legacy=await db.collection('registrations').where('email','==',email).limit(1).get();
        if(!legacy.empty)return res.status(403).json({error:'Password akun lama belum tersedia di sistem login baru. Hubungi admin untuk mengatur ulang password. Setelah itu Anda dapat login dan mengganti password sendiri.',code:'LEGACY_PASSWORD_NOT_SET'});
        return res.status(401).json({error:'Email atau password salah.'});
      }
      if((!google&&!password)||password.length>128)return res.status(400).json({error:'Password tidak valid.'});
      if(row.locked_until&&new Date(row.locked_until).getTime()>Date.now())return res.status(429).json({error:'Terlalu banyak percobaan login. Coba lagi setelah 15 menit.',code:'LOGIN_TEMPORARILY_LOCKED'});
      if(!google&&!await verifyMemberPassword(password,row.password_hash)) {
        await memberAuthRequest({action:'fail',email,id:row.registration_id,ver:row.session_version});
        return res.status(401).json({error:'Email atau password salah.'});
      }
      const db=await getMemberFirestore(),snap=await db.collection('registrations').doc(row.registration_id).get();
      if(!snap.exists||normalizeMemberEmail(snap.data()?.email)!==email)return res.status(401).json({error:'Data akun tidak ditemukan. Hubungi admin.'});
      let binding;
      if(google) {
        binding=googleBinding(row,identity.sub);
        if(snap.data().googleBinding===binding)binding=null;
        else if(!password)return res.status(409).json({code:'LINK_REQUIRED',email});
        else if(!await verifyMemberPassword(password,row.password_hash)){
          await memberAuthRequest({action:'fail',email,id:row.registration_id,ver:row.session_version});
          return res.status(401).json({error:'Password MUJA PRIME salah.'});
        }
      }
      const accepted=await memberAuthRequest({action:'success',email,id:row.registration_id,ver:row.session_version});
      if(!accepted.row)return res.status(409).json({error:'Status akun berubah. Silakan login kembali.'});
      if(binding)await writeMemberRegistration(row.registration_id,{googleBinding:binding},true);
      const profile=publicMemberProfile(snap.data(),row.registration_id);profile.photo=String(snap.data().photo??(await loadLegacyImages('registrations',[row.registration_id],[])).get(row.registration_id)?.photo??'');
      res.setHeader('Set-Cookie',memberSessionCookie(createMemberSession(email,row.registration_id,accepted.row.session_version)));
      return res.status(200).json({ok:true,user:profile});
    } catch(error) {
      if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
      console.error('[member-login]',error?.code||error?.name||'error');
      return res.status(500).json({error:'Login belum dapat diproses. Silakan coba kembali.'});
    }
  }

  if(action==='session') {
    try {
      const session=await getValidatedMemberSession(req);
      if(!session)return res.status(200).json({authenticated:false});
      const db=await getMemberFirestore(),snap=await db.collection('registrations').doc(session.registrationId).get();
      if(!snap.exists){res.setHeader('Set-Cookie',clearMemberSessionCookie());return res.status(200).json({authenticated:false});}
      const user=publicMemberProfile(snap.data(),session.registrationId);user.photo=String(snap.data().photo??(await loadLegacyImages('registrations',[session.registrationId],[])).get(session.registrationId)?.photo??'');
      return res.status(200).json({authenticated:true,user});
    } catch(error) {
      console.error('[member-session]',error?.code||error?.name||'error');
      return res.status(503).json({authenticated:false,error:'Layanan akun sedang tidak tersedia.'});
    }
  }

  if(action==='logout') {
    try {
      const session=await getValidatedMemberSession(req);
      if(session)await memberAuthRequest({action:'logout',email:session.email,id:session.registrationId,ver:session.sessionVersion});
    } catch(error) { console.error('[member-logout]',error?.code||error?.name||'error'); }
    res.setHeader('Set-Cookie',clearMemberSessionCookie());
    return res.status(200).json({ok:true});
  }

  if(action==='admin-set-password') {
    if(!readAdminSession(req))return res.status(401).json({error:'Akses admin diperlukan.'});
    try {
      const email=normalizeMemberEmail(b.email),password=validateMemberPassword(b.password);
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Email member tidak valid.'});
      if(b.confirmPassword!==undefined&&String(b.confirmPassword)!==password)return res.status(400).json({error:'Konfirmasi password tidak sama.'});
      const db=await getMemberFirestore(),snap=await db.collection('registrations').where('email','==',email).limit(2).get();
      if(snap.empty)return res.status(404).json({error:'Member dengan email tersebut tidak ditemukan.'});
      if(snap.size!==1)return res.status(409).json({error:'Email terhubung ke lebih dari satu akun. Periksa data member terlebih dahulu.'});
      const doc=snap.docs[0],member=doc.data()||{},passwordHash=await hashMemberPassword(password);
      const result=await memberAuthRequest({action:'adminSet',email,id:doc.id,whatsapp:String(member.whatsapp||''),hash:passwordHash});
      if(!result.row)return res.status(409).json({error:'Data autentikasi email dan akun tidak cocok. Periksa akun ini sebelum mengubah password.'});
      return res.status(200).json({ok:true,email,name:String(member.name||''),passwordUpdated:true});
    }catch(error){
      if(error.code==='23505')return res.status(409).json({error:'Email atau akun sudah terhubung ke data autentikasi lain.'});
      if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
      console.error('[member-admin-password]',error?.code||error?.name||'error');
      return res.status(500).json({error:'Password member belum dapat diperbarui.'});
    }
  }

  if(action==='change-password') {
    try {
      const session=await getValidatedMemberSession(req);
      if(!session)return res.status(401).json({error:'Silakan login kembali sebelum mengganti password.'});
      const currentPassword=String(b.currentPassword||''),newPassword=validateMemberPassword(b.password);
      if(b.confirmPassword!==undefined&&String(b.confirmPassword)!==newPassword)return res.status(400).json({error:'Konfirmasi password tidak sama.'});
      if(!currentPassword)return res.status(400).json({error:'Password saat ini wajib diisi.'});
      if(currentPassword===newPassword)return res.status(400).json({error:'Password baru harus berbeda dari password saat ini.'});
      const {row}=await memberAuthRequest({action:'get',email:session.email});
      if(!row||row.registration_id!==session.registrationId||Number(row.session_version)!==session.sessionVersion)return res.status(401).json({error:'Sesi akun sudah berubah. Silakan login kembali.'});
      if(!await verifyMemberPassword(currentPassword,row.password_hash))return res.status(401).json({error:'Password saat ini tidak benar.'});
      const passwordHash=await hashMemberPassword(newPassword);
      const updated=await memberAuthRequest({action:'change',email:session.email,id:session.registrationId,ver:session.sessionVersion,hash:passwordHash});
      if(!updated.row)return res.status(401).json({error:'Sesi akun sudah berubah. Silakan login kembali.'});
      res.setHeader('Set-Cookie',memberSessionCookie(createMemberSession(session.email,session.registrationId,updated.row.session_version)));
      return res.status(200).json({ok:true,message:'Password berhasil diganti.'});
    }catch(error){
      if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
      console.error('[member-change-password]',error?.code||error?.name||'error');
      return res.status(500).json({error:'Password belum dapat diganti. Silakan coba kembali.'});
    }
  }

  if(action==='profile') {
    try {
      const session=await getValidatedMemberSession(req);
      if(!session)return res.status(401).json({error:'Silakan login kembali.'});
      const name=String(b.name||'').trim(),whatsapp=String(b.whatsapp||'').replace(/\D/g,'');
      if(name.length<2||name.length>80)return res.status(400).json({error:'Nama harus terdiri dari 2 sampai 80 karakter.'});
      if(!/^[0-9]{10,15}$/.test(whatsapp))return res.status(400).json({error:'Nomor WhatsApp harus terdiri dari 10 sampai 15 digit.'});
      const db=await getMemberFirestore(),dupes=await db.collection('registrations').where('whatsapp','==',whatsapp).limit(5).get();
      if(dupes.docs.some(doc=>doc.id!==session.registrationId))return res.status(409).json({error:'Nomor WhatsApp sudah digunakan akun lain.'});
      await writeMemberRegistration(session.registrationId,{name,whatsapp,updatedAt:admin.firestore.FieldValue.serverTimestamp()},true);
      const updated=await memberAuthRequest({action:'profile',email:session.email,id:session.registrationId,ver:session.sessionVersion,whatsapp});
      if(!updated.row)return res.status(409).json({error:'Sesi akun berubah. Silakan login kembali.'});
      return res.status(200).json({ok:true,name,whatsapp,email:session.email});
    } catch(error) {
      if(error.code==='23505')return res.status(409).json({error:'Nomor WhatsApp sudah digunakan akun lain.'});
      if(error.status&&error.status<500)return res.status(error.status).json({error:error.message});
      console.error('[member-profile]',error?.code||error?.name||'error');
      return res.status(500).json({error:'Profil belum dapat diperbarui.'});
    }
  }

  return res.status(400).json({error:'Aksi autentikasi member tidak dikenal.'});
}

function parseNeonDocumentData(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch (_) { return {}; }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function catalogFieldValue(data, field) {
  return String(field || '').split('.').reduce((value, key) => value == null ? undefined : value[key], data);
}

function catalogValuesEqual(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return a === b;
  if (typeof a === 'object' || typeof b === 'object') {
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (_) { return false; }
  }
  return false;
}

function catalogSortValue(value) {
  if (value && typeof value === 'object' && value.__mujaType === 'timestamp') {
    const time = Date.parse(value.iso);
    return Number.isNaN(time) ? 0 : time;
  }
  return value;
}

function compareCatalogValues(a, b) {
  const left = catalogSortValue(a);
  const right = catalogSortValue(b);
  if (left == null) return right == null ? 0 : -1;
  if (right == null) return 1;
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
}

// Read-only catalog fallback. It deliberately handles only public product
// collections; all writes and all member/order data continue through Firestore.
async function runNeonCatalogRead(payload, isAdmin) {
  const action = String(payload.action || '');
  const collection = String(payload.collection || '');
  validateCollection(collection);

  if (!['products', 'collection_items'].includes(collection) || !['getDoc', 'query'].includes(action)) {
    throw Object.assign(new Error('Permintaan bukan pembacaan katalog.'), { status: 400 });
  }
  if (!isAdmin && !publicReadAllowed(action, collection, payload)) {
    throw Object.assign(new Error('Data katalog ini memerlukan login admin.'), { status: 403 });
  }

  const pool = getNeonPool();
  if (!pool) throw Object.assign(new Error('Koneksi Neon untuk katalog belum dikonfigurasi.'), { status: 503 });

  const excluded = Array.isArray(payload.excludeFields) ? payload.excludeFields.map(String) : [];

  if (action === 'getDoc') {
    validateId(payload.id);
    const { rows } = await pool.query(
      'SELECT document_id, data FROM muja_documents WHERE collection_name=$1 AND document_id=$2 LIMIT 1',
      [collection, String(payload.id)]
    );
    if (!rows.length) return { doc: { id: String(payload.id), exists: false } };

    const id = String(rows[0].document_id);
    const data = parseNeonDocumentData(rows[0].data);
    for (const field of excluded) delete data[field];
    const images = await loadImages(collection, [id], excluded);
    return { doc: { id, data: { ...data, ...(images.get(id) || {}) }, version: null, exists: true } };
  }

  const { rows } = await pool.query(
    'SELECT document_id, data FROM muja_documents WHERE collection_name=$1',
    [collection]
  );
  let docs = rows.map(row => ({
    id: String(row.document_id),
    data: parseNeonDocumentData(row.data)
  }));

  for (const filter of (Array.isArray(payload.filters) ? payload.filters : [])) {
    if (filter?.op !== '==' || !filter.field) continue;
    docs = docs.filter(doc => catalogValuesEqual(catalogFieldValue(doc.data, filter.field), filter.value));
  }

  if (payload.orderBy?.field && !IMAGE_FIELDS.has(payload.orderBy.field)) {
    const direction = payload.orderBy.direction === 'desc' ? -1 : 1;
    docs.sort((a, b) => direction * compareCatalogValues(
      catalogFieldValue(a.data, payload.orderBy.field),
      catalogFieldValue(b.data, payload.orderBy.field)
    ));
  }

  const max = isAdmin ? 5000 : 500;
  const limit = Math.min(Math.max(Number(payload.limit) || max, 1), max);
  docs = docs.slice(0, limit);

  const images = await loadImages(collection, docs.map(doc => doc.id), excluded);
  return {
    docs: docs.map(doc => {
      const data = { ...doc.data };
      for (const field of excluded) delete data[field];
      return {
        id: doc.id,
        data: { ...data, ...(images.get(doc.id) || {}) },
        version: null,
        exists: true
      };
    })
  };
}

async function hydrateDocs(collection, snapshots, excluded = [], recovery = null) {
  if(collection==='orders'&&excluded.includes('paymentProof'))return snapshots.map(s=>{
    const data=encode(s.data());for(const field of excluded)delete data[field];
    return {id:s.id,data,version:s.updateTime?.toMillis()||null,exists:true};
  });
  let images;
  try {
    images = recovery?.skipImages
      ? new Map()
      : await loadImages(collection, snapshots.filter(s=>!s.data().proofStored && !(collection==='registrations'&&'photo' in s.data())).map(s => s.id), excluded,recovery);
  } catch (error) {
    // Neon hanya menyimpan field gambar. Gangguan/kuota Neon tidak boleh
    // menggagalkan pembacaan dokumen katalog yang sumber utamanya Firestore.
    // Kembalikan data produk tanpa gambar sampai layanan gambar pulih.
    if (!isNeonUnavailable(error)) throw error;
    if (recovery) recovery.imagesUnavailable = true;
    console.warn('[db] image store unavailable; returning Firestore documents without image fields', {
      collection,
      code: safeErrorCode(error)
    });
    images = new Map();
  }
  return snapshots.map(s => { const data = encode(s.data()); for (const field of excluded) delete data[field]; return { id:s.id, data:useR2Images(collection)?{...data,...images.get(s.id)}:{...images.get(s.id),...data}, version:s.updateTime ? s.updateTime.toMillis() : null, exists:true }; });
}

function hasFilter(filters, fields) { return (filters || []).some(f => fields.includes(f.field) && f.op === '==' && String(f.value || '').length > 0); }
function memberOwnsFilter(filters, memberSession) {
  if (!memberSession) return false;
  return (filters || []).some(f => f?.op === '==' && (
    (['email','customerEmail','userEmail'].includes(f.field) && String(f.value || '').trim().toLowerCase() === memberSession.email) ||
    (['whatsapp','customerWa','userWa'].includes(f.field) && String(f.value || '').replace(/\D/g,'') === String(memberSession.whatsapp || '').replace(/\D/g,''))
  ));
}
function publicReadAllowed(action, collection, payload, memberSession = null) {
  if (PUBLIC_READ_ALL.has(collection)) return true;
  if (action === 'getDoc' && collection === 'ai_chat_logs') return true;
  if (action === 'getDoc' && collection === 'access_tokens') return true;
  if (action === 'getDoc' && collection === 'registrations') return !!memberSession && payload.id === memberSession.registrationId;
  if (action !== 'query') return false;
  const filters = payload.filters || [];
  if (collection === 'registrations') return !!memberSession && memberOwnsFilter(filters,memberSession) && (!payload.limit || payload.limit <= 5);
  if (collection === 'orders' || collection === 'poin_redeems') return !!memberSession && memberOwnsFilter(filters,memberSession) && (!payload.limit || payload.limit <= 80);
  if (collection === 'registered_emails') return hasFilter(filters,['email']) && (!payload.limit || payload.limit <= 20);
  if (collection === 'access_tokens') return hasFilter(filters,['token']) && (!payload.limit || payload.limit <= 5);
  if (collection === 'deleted_accounts') return hasFilter(filters,['email','whatsapp']) && (!payload.limit || payload.limit <= 10);
  return false;
}
function publicWriteAllowed(op, exists) {
  if (op.type === 'add') return PUBLIC_ADD.has(op.collection);
  if (op.type === 'set') return (!exists && PUBLIC_ADD.has(op.collection)) || PUBLIC_SET.has(op.collection) || (op.collection === 'settings' && op.id === 'canva_config' && !exists);
  if (op.type === 'update') {
    if (!PUBLIC_UPDATE.has(op.collection)) return false;
if (op.collection === 'access_tokens') {
      // Aktivasi pelanggan: hanya boleh mengunci token menjadi status selesai.
      // Izinkan update dari halaman status-aktif melalui compatibility API.
      return ['used','completed'].includes(op.data?.status) &&
        Object.keys(op.data||{}).every(key=>['status','usedAt','poinAdded','source'].includes(key));
    }
    if (op.collection === 'poin_products') return Object.keys(op.data || {}).every(k => ['stock','updatedAt'].includes(k)) && Number(op.data?.stock) >= 0;
    return true;
  }
  return false;
}

async function runQuery(db, payload, isAdmin, memberSession = null, recovery = null) {
  validateCollection(payload.collection);
  if (!isAdmin && !publicReadAllowed('query',payload.collection,payload,memberSession)) throw Object.assign(new Error('Query ini memerlukan login admin.'), {status:403});
  let query = db.collection(payload.collection);
  for (const f of (payload.filters || [])) if (f?.op === '==' && f.field && !IMAGE_FIELDS.has(f.field)) query = query.where(f.field,'==',decode(f.value));
  if (payload.orderBy?.field && !IMAGE_FIELDS.has(payload.orderBy.field)) query = query.orderBy(payload.orderBy.field,payload.orderBy.direction === 'desc' ? 'desc':'asc');
  const max = isAdmin ? 5000 : 500; query = query.limit(Math.min(Math.max(Number(payload.limit)||max,1),max));
  const exclusions=[...(payload.excludeFields||[])];
  if(!isAdmin&&payload.collection==='orders')exclusions.push('paymentProof');
  return hydrateDocs(payload.collection,(await query.get()).docs,exclusions,recovery);
}

async function authorizeWrite(db, op, isAdmin, current, memberSession = null) {
  const ownProfileUpdate = !isAdmin && !!memberSession && op.collection === 'registrations' &&
    op.type === 'update' && op.id === memberSession.registrationId &&
    Object.keys(op.data || {}).every(key => ['name','whatsapp','photo','updatedAt'].includes(key));
  if (!isAdmin && !ownProfileUpdate && !publicWriteAllowed(op,current.exists)) throw Object.assign(new Error('Operasi database ini memerlukan sesi akun yang sah.'), {status:403});
  if (op.type === 'delete' && !isAdmin) throw Object.assign(new Error('Hapus data memerlukan login admin.'), {status:403});
  if (op.type === 'update' && !current.exists) throw Object.assign(new Error('Dokumen tidak ditemukan.'), {status:404});
  if (op.expectedVersion != null && current.exists && current.updateTime && Number(op.expectedVersion) !== current.updateTime.toMillis()) throw Object.assign(new Error('DATA_CHANGED'), {status:409,code:'DATA_CHANGED'});
  if (!isAdmin && op.collection === 'poin_products' && op.type === 'update' && Number(op.data?.stock) > Number(current.data()?.stock || 0)) throw Object.assign(new Error('Stok tidak boleh ditambah dari halaman publik.'), {status:403});
}

async function singleWrite(db, op, isAdmin, memberSession = null) {
  validateCollection(op.collection); validateId(op.id); const ref = db.collection(op.collection).doc(op.id); const current = op.type === 'add' ? { exists:false, data:() => undefined, updateTime:null } : await ref.get();
  await authorizeWrite(db,op,isAdmin,current,memberSession); const {document,images} = storedFields(op);
  if (op.type === 'delete') { await ref.delete(); await removeImages(op.collection,op.id); return {id:op.id,deleted:true}; }
  const decoded = decodeWrite(document);
  if (op.type === 'update') await ref.update(decoded); else await ref.set(decoded,{merge:op.type === 'set' && !!op.merge});
  await saveImages(op.collection,op.id,images); return {id:op.id};
}

async function batchWrite(db, ops, isAdmin, memberSession = null) {
  // Semua pembacaan dilakukan sebelum penulisan seperti syarat transaksi Firestore.
  const prepared = await db.runTransaction(async tx => {
    const items = [];
    for (const op of ops) { validateCollection(op.collection); validateId(op.id); const ref=db.collection(op.collection).doc(op.id); const current=await tx.get(ref); items.push({op,ref,current,...storedFields(op)}); }
    for (const item of items) {
      await authorizeWrite(db,item.op,isAdmin,item.current,memberSession);
      if (item.op.type === 'delete') tx.delete(item.ref);
      else if (item.op.type === 'update') tx.update(item.ref,decodeWrite(item.document));
      else tx.set(item.ref,decodeWrite(item.document),{merge:item.op.type === 'set' && !!item.op.merge});
    }
    return items.map(({op,images}) => ({collection:op.collection,id:op.id,deleted:op.type==='delete',images}));
  });
  for (const item of prepared) {
    if (item.deleted) { await removeImages(item.collection,item.id); }
    else await saveImages(item.collection,item.id,item.images);
  }
  return prepared.map(x => ({id:x.id,deleted:x.deleted||undefined}));
}

const historyFields = {
  orders: ['memberId','customerEmail','email','productName','product','productId','price',
    'total','paymentMethod','method','invoice','verification','status','createdAt','updatedAt'],
  poin_redeems: ['userId','userEmail','email','productName','hadiah','cost','poinCost',
    'points','status','createdAt','redeemedAt','updatedAt']
};

function historyDate(value) {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (value?.seconds != null) return Number(value.seconds) * 1000;
  return new Date(value?.iso ?? value).getTime() || 0;
}

async function readHistory(db, collection, session) {
  const orders = collection === 'orders';
  const owner = orders ? 'memberId' : 'userId';
  const email = orders ? 'customerEmail' : 'userEmail';
  const filters = [
    Filter.where(owner, '==', session.registrationId),
    Filter.where(email, '==', session.email),
    Filter.where('email', '==', session.email)
  ];
  const phone = String(session.whatsapp || '').trim();
  if (/\d/.test(phone)) {
    filters.push(Filter.where(orders ? 'customerWa' : 'userWa', '==', phone),
                 Filter.where('whatsapp', '==', phone));
  }

  // OR returns each document once. Legacy records can lack createdAt, so
  // ordering on that field in Firestore would silently discard them.
  const snapshot = await db.collection(collection).where(Filter.or(...filters))
    .select(...historyFields[collection]).get();
  const items = [];
  for (const doc of snapshot.docs) {
    const row = doc.data();
    const address = normalizeMemberEmail(row[email] || row.email || '');
    if (row[owner] && row[owner] !== session.registrationId) continue;
    if (!row[owner] && address && address !== '-' && address !== session.email) continue;
    const createdAt = historyDate(row.createdAt || row.redeemedAt || row.updatedAt);
    const item = {createdAt};
    for (const field of historyFields[collection]) {
      if ([owner, email, 'email', 'createdAt', 'redeemedAt', 'updatedAt'].includes(field)) continue;
      const value = row[field];
      if (typeof value === 'string' || Number.isFinite(value)) item[field] = value;
    }
    items.push(item);
  }
  items.sort((a,b) => b.createdAt - a.createdAt);
  return {count: items.length, items: items.slice(0,12)};
}

async function accountHistory(db, session, payload) {
  if (!session) return {status:401,body:{error:'Silakan masuk kembali.'}};
  if (session.registrationId !== payload.registrationId) {
    return {status:403,body:{error:'Sesi akun telah berubah.'}};
  }
  const [orders, redeems] = await Promise.all([
    readHistory(db, 'orders', session),
    readHistory(db, 'poin_redeems', session)
  ]);
  return {status:200,body:{registrationId:session.registrationId, orders, redeems}};
}

async function executeDatabaseRequest(db, payload, isAdmin, memberSession = null, recovery = null) {
  const action = String(payload.action || '');
  if (action === 'accountHistory') return accountHistory(db, memberSession, payload);
  if (action === 'getDoc') {
    validateCollection(payload.collection); validateId(payload.id);
    if (!isAdmin && !publicReadAllowed(action,payload.collection,payload,memberSession)) return {status:403,body:{error:'Data ini memerlukan login admin.'}};
    const snap = await db.collection(payload.collection).doc(payload.id).get();
    if (!snap.exists) return {status:200,body:{doc:{id:payload.id,exists:false}}};
    return {status:200,body:{doc:(await hydrateDocs(payload.collection,[snap],payload.excludeFields || [],recovery))[0]}};
  }
  if (action === 'query') return {status:200,body:{docs:await runQuery(db,payload,isAdmin,memberSession,recovery)}};
  if (action === 'multiQuery') {
    if (!isAdmin) return {status:403,body:{error:'Multi query memerlukan login admin.'}};
    const queries=Array.isArray(payload.queries)?payload.queries.slice(0,12):[];
    const results=await Promise.all(queries.map(q=>runQuery(db,q,true,memberSession,recovery)));
    return {status:200,body:{results:results.map(docs=>({docs}))}};
  }
  if (process.env.CATALOG_SOURCE === 'neon') {
    const catalogWrite=['add','set','update','delete'].includes(action)&&['products','collection_items'].includes(String(payload.collection||''));
    const batchTouchesCatalog=action==='batch'&&Array.isArray(payload.ops)&&payload.ops.some(op=>['products','collection_items'].includes(String(op?.collection||'')));
    if(catalogWrite||batchTouchesCatalog)return {status:503,body:{error:'Katalog sementara hanya-baca. Perubahan produk dibuka kembali setelah Firestore dipulihkan.'}};
  }
  if (['add','set','update','delete'].includes(action)) return {status:200,body:{ok:true,...await singleWrite(db,{type:action,collection:payload.collection,id:payload.id,data:payload.data,merge:payload.merge,expectedVersion:payload.expectedVersion},isAdmin,memberSession)}};
  if (action === 'batch') {
    const ops=Array.isArray(payload.ops)?payload.ops:[];
    if(!ops.length||ops.length>500)return {status:400,body:{error:'Batch kosong atau terlalu besar.'}};
    return {status:200,body:{ok:true,results:await batchWrite(db,ops,isAdmin,memberSession)}};
  }
  return {status:400,body:{error:'Action database tidak dikenal.'}};
}

async function mirrorWrite(sourceDb, targetDb, payload) {
  const action = String(payload.action || '');
  const operations = ['add','set','update','delete'].includes(action)
    ? [{ collection:payload.collection, id:payload.id }]
    : action === 'batch' && Array.isArray(payload.ops)
      ? payload.ops.map(op => ({ collection:op.collection, id:op.id }))
      : [];
  const unique = new Map();
  for (const op of operations) {
    validateCollection(op.collection);
    validateId(op.id);
    unique.set(op.collection + '/' + op.id, op);
  }
  const refs = [...unique.values()];
  for (let start=0; start<refs.length; start+=400) {
    const chunk = refs.slice(start,start+400);
    const snapshots = await Promise.all(chunk.map(op => sourceDb.collection(op.collection).doc(op.id).get()));
    const batch = targetDb.batch();
    snapshots.forEach((snapshot, index) => {
      const op = chunk[index];
      const targetRef = targetDb.collection(op.collection).doc(op.id);
      if (!snapshot.exists) batch.delete(targetRef);
      else batch.set(targetRef, cloneForTargetFirestore(snapshot.data(), targetDb));
    });
    if (snapshots.length) await batch.commit();
  }
}

function safeErrorCode(error) { return String(error&&(error.code||error.name)||'unknown').slice(0,80); }


async function runMemberPointsMutation(req,session,kind,payload) {
  const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
  const auto=mode==='auto',managed=auto||mode==='manual';
  let backend='primary',state=null,release=null,mirrorSuspended=false;
  const digits=value=>String(value||'').replace(/\D/g,'');
  const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};

  async function perform(db) {
    if(kind==='redeem-points') {
      const productId=String(payload.productId||'').trim();
      if(!productId||productId.length>180)fail(400,'Produk penukaran tidak valid.');
      const productRef=db.collection('poin_products').doc(productId);
      const profileRef=db.collection('registrations').doc(session.registrationId);
      const redeemRef=db.collection('poin_redeems').doc(crypto.randomUUID());
      const result=await db.runTransaction(async tx=>{
        const [productSnap,profileSnap]=await Promise.all([tx.get(productRef),tx.get(profileRef)]);
        if(!productSnap.exists)fail(404,'Produk penukaran tidak ditemukan.');
        if(!profileSnap.exists)fail(404,'Data akun member tidak ditemukan.');
        const product=productSnap.data()||{},profile=profileSnap.data()||{};
        if(product.status!=='active')fail(409,'Produk penukaran sedang tidak tersedia.');
        const cost=Number(product.cost||0),stock=product.stock===undefined||product.stock===null?1:Number(product.stock);
        if(!Number.isFinite(cost)||cost<=0||cost>10000000)fail(400,'Nilai poin produk tidak valid.');
        if(!Number.isFinite(stock)||stock<1)fail(409,'Stok produk habis.');
        const currentPoin=Number(profile.poin||0);
        if(currentPoin<cost)fail(400,'Poin Anda tidak mencukupi.');
        const remainingPoin=currentPoin-cost,now=admin.firestore.FieldValue.serverTimestamp();
        const userName=String(profile.name||''),userWa=String(profile.whatsapp||''),userEmail=String(profile.email||session.email);
        tx.update(productRef,{stock:stock-1,updatedAt:now});
        tx.update(profileRef,{poin:remainingPoin,lastPoinUpdate:now});
        tx.set(redeemRef,{
          userId:session.registrationId,userName:userName||'-',userWa:userWa||'-',userEmail:userEmail||'-',
          whatsapp:userWa||'-',email:userEmail||'-',productId,productName:String(product.name||product.title||'Produk Poin'),
          cost,poinCost:cost,previousPoin:currentPoin,remainingPoin,sisaPoin:remainingPoin,
          stockBefore:stock,stockAfter:stock-1,status:'pending',statusText:'Menunggu',
          source:'tukar-point-page',userAgent:String(req.headers['user-agent']||'').slice(0,300),
          createdAt:now,updatedAt:now
        });
        return {ok:true,credited:true,remainingPoin,productName:String(product.name||product.title||'Produk Poin'),redeemId:redeemRef.id,cost};
      });
      return {body:result,mirrorPayload:{action:'batch',ops:[
        {collection:'poin_products',id:productId},
        {collection:'registrations',id:session.registrationId},
        {collection:'poin_redeems',id:result.redeemId}
      ]}};
    }

    const token=String(payload.token||'').trim();
    if(!token||token.length>300)fail(400,'Token pembayaran tidak valid.');
    const tokenQuery=await db.collection('access_tokens').where('token','==',token).limit(1).get();
    if(tokenQuery.empty)fail(404,'Token pembayaran tidak ditemukan.');
    const tokenDoc=tokenQuery.docs[0],tokenRef=tokenDoc.ref,tokenId=tokenDoc.id;
    const profileRef=db.collection('registrations').doc(session.registrationId);
    const logRef=db.collection('user_poins').doc(crypto.randomUUID());
    const result=await db.runTransaction(async tx=>{
      const [freshToken,profileSnap]=await Promise.all([tx.get(tokenRef),tx.get(profileRef)]);
      if(!freshToken.exists||!profileSnap.exists)fail(404,'Data pembayaran atau akun member tidak ditemukan.');
      const tokenData=freshToken.data()||{},profile=profileSnap.data()||{};
      if(!['used','completed'].includes(String(tokenData.status||'')))fail(409,'Pembayaran belum diverifikasi. Poin belum dapat ditambahkan.');
      const tokenEmail=normalizeMemberEmail(tokenData.customerEmail),tokenWa=digits(tokenData.customerWa);
      const emailMatch=!!tokenEmail&&tokenEmail===session.email;
      const waMatch=!!tokenWa&&tokenWa===digits(session.whatsapp);
      if(!emailMatch&&!waMatch)fail(403,'Token pembayaran tidak cocok dengan akun yang sedang login.');
      const currentPoin=Number(profile.poin||0);
      if(tokenData.poinCredited===true)return {ok:true,credited:false,alreadyCredited:true,remainingPoin:currentPoin,poinAdded:0};
      const productName=String(tokenData.productName||'Produk');
      let poinAmount=Number(tokenData.poinReward||0);
      if(!poinAmount){
        const productQuery=await tx.get(db.collection('products').where('name','==',productName).limit(1));
        if(!productQuery.empty)poinAmount=Number(productQuery.docs[0].data().poinReward||0);
      }
      if(!Number.isFinite(poinAmount)||poinAmount<0||poinAmount>1000000)fail(400,'Jumlah poin reward tidak valid.');
      const now=admin.firestore.FieldValue.serverTimestamp();
      if(poinAmount<=0){
        tx.update(tokenRef,{poinCredited:true,poinCreditedAt:now,poinCreditNote:'no_reward'});
        return {ok:true,credited:false,alreadyCredited:false,remainingPoin:currentPoin,poinAdded:0};
      }
      const remainingPoin=currentPoin+poinAmount;
      tx.update(profileRef,{poin:remainingPoin,lastPoinUpdate:now});
      tx.update(tokenRef,{poinCredited:true,poinCreditedAt:now,creditedMemberId:session.registrationId});
      tx.set(logRef,{
        email:session.email,whatsapp:session.whatsapp,poinAdded:poinAmount,productName,
        orderId:String(tokenData.orderId||''),accessTokenId:tokenId,createdAt:now
      });
      return {ok:true,credited:true,alreadyCredited:false,remainingPoin,poinAdded:poinAmount,productName};
    });
    return {body:result,mirrorPayload:result.credited?{action:'batch',ops:[
      {collection:'registrations',id:session.registrationId},
      {collection:'access_tokens',id:tokenId},
      {collection:'user_poins',id:logRef.id}
    ]}:null};
  }

  try {
    if(managed) {
      state=auto?await resolveAutoBackend():await resolveManualBackend();
      release=await acquireAutoWriteLock();
      state=await getAutoBackendState();
      if(state.syncInProgress)return {status:503,body:{error:'Sinkronisasi Firebase sedang berlangsung. Coba kembali sebentar lagi.',code:'FIREBASE_SYNC_IN_PROGRESS'}};
      backend=state.activeBackend;
    }
    const selectedDb=managed?getFirestoreForBackend(backend):getFirestore();
    if(managed&&backend==='primary'&&state.temporaryReady)mirrorSuspended=await suspendTemporaryFailoverForMirror();
    let outcome;
    try {
      outcome=await perform(selectedDb);
    } catch(error) {
      if(mirrorSuspended) {
        if(isSafeToRestoreReplicaAfterWriteFailure(error))await restoreTemporaryFailoverAfterMirror();
        else await markTemporaryNotReady(error);
        mirrorSuspended=false;
      }
      if(auto&&backend==='primary'&&isQuotaExceeded(error)) {
        const switched=await switchToTemporaryOnQuota();
        if(switched) {
          backend='temporary';
          outcome=await perform(getFirestoreForBackend('temporary'));
        } else throw error;
      } else throw error;
    }
    if(mirrorSuspended) {
      if(outcome.mirrorPayload) {
        try {
          await mirrorWrite(selectedDb,getFirestoreForBackend('temporary'),outcome.mirrorPayload);
          await restoreTemporaryFailoverAfterMirror();
        } catch(mirrorError) {
          await markTemporaryNotReady(mirrorError);
          console.error('[member-points] Temporary mirror disabled after points transaction.');
        }
      } else await restoreTemporaryFailoverAfterMirror();
      mirrorSuspended=false;
    }
    return {status:200,body:outcome.body};
  } catch(error) {
    if(mirrorSuspended) {
      try {
        if(isSafeToRestoreReplicaAfterWriteFailure(error))await restoreTemporaryFailoverAfterMirror();
        else await markTemporaryNotReady(error);
      } catch(stateError) { console.error('[member-points] Replica state recovery failed.'); }
    }
    if(isQuotaExceeded(error))return {status:429,body:{error:'Kuota Firebase tercapai dan database cadangan belum dapat digunakan.',code:'RESOURCE_EXHAUSTED'}};
    return {status:error.status||500,body:{error:error.message||'Transaksi poin gagal.'}};
  } finally { if(release)await release().catch(()=>{}); }
}

const storefrontFields = [
  'name', 'groupName', 'productType', 'order', 'price', 'oldPrice',
  'discount', 'sold', 'stock', 'poinReward', 'imageUrl'
];

async function storefrontCatalog(res, summary) {
  // Keep the existing public failover path, isolated from user cookies and inputs.
  const body = {
    action: 'query', collection: 'products', publicCatalog: true,
    filters: [{ field: 'status', op: '==', value: 'active' }]
  };
  const response = {
    setHeader() {},
    status(code) {
      return { json: data => ({ code, data }) };
    }
  };
  const {code, data} = await databaseRequest({method: 'POST', headers: {}, body}, response);
  if (code !== 200 || !Array.isArray(data?.docs)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({error: 'Katalog sementara tidak tersedia'});
  }
  const products = [];
  for (const doc of data.docs) {
    if (doc.data?.status !== 'active') continue;
    const item = {id: doc.id};
    for (const field of storefrontFields) {
      if (summary && field === 'imageUrl') continue;
      const value = doc.data[field];
      if (typeof value === 'string' || Number.isFinite(value)) item[field] = value;
    }
    if (item.imageUrl?.startsWith('data:image/')) {
      const thumb = thumbnails[item.id];
      const hash = crypto.createHash('sha256').update(item.imageUrl).digest('hex').slice(0,16);
      if (thumb?.hash === hash) item.imageUrl = thumb.url;
    }
    products.push(item);
  }
  res.setHeader('Cache-Control', 'public, max-age=15');
  res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=180, stale-while-revalidate=60');
  return res.status(200).json({products});
}

export default async function handler(req,res) {
  if (req.method === 'GET' && ['home', 'summary'].includes(req.query?.catalog)) {
    return storefrontCatalog(res, req.query.catalog === 'summary');
  }
  return databaseRequest(req,res);
}

async function databaseRequest(req,res) {
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  let auto=false,manual=false,managed=false,backend='primary',release=null,mirrorSuspended=false;
  let action='unknown',collection='unknown';
  try {
    const payload=jsonBody(req);
    action=String(payload.action||'');
    if(action.startsWith('shop:'))return await storeAction(req,res,payload);
    if(action.startsWith('member:'))return await handleMemberAuthAction(req,res,payload);
    const isAdmin=!!readAdminSession(req);
    const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
    collection=String(payload.collection||(action==='batch'?'batch':'unknown'));
    // Production may be pinned to the temporary Firestore while its catalog
    // replica is incomplete. For public catalog reads only, recover from the
    // primary Firestore when the temporary snapshot is empty/unavailable.
    // This is strictly read-only: it never changes the selected write backend.
    if (mode==='temporary' && isPublicCatalogRead(payload,isAdmin)) {
      const isEmptyCatalog = output => output?.status===200 &&
        (Array.isArray(output.body?.docs) ? output.body.docs.length===0 : output.body?.doc?.exists===false);
      let temporaryOutput=null;
      let temporaryError=null;
      try {
        temporaryOutput=await executeDatabaseRequest(getFirestoreForBackend('temporary'),payload,false,null,{});
      } catch (error) {
        temporaryError=error;
        if (!isFirestoreReadUnavailable(error,isQuotaExceeded) && !isNeonUnavailable(error)) throw error;
      }
      if (temporaryError || isEmptyCatalog(temporaryOutput)) {
        try {
          const primaryOutput=await executeDatabaseRequest(getFirestoreForBackend('primary'),payload,false,null,{});
          if (primaryOutput?.status===200 && !isEmptyCatalog(primaryOutput)) {
            primaryOutput.body.recovery={
              backend:'primary',
              readOnly:true,
              reason:temporaryError?'temporary_unavailable':'temporary_catalog_empty',
              imagesUnavailable:!!primaryOutput.body.recovery?.imagesUnavailable
            };
            console.warn('[db] public catalog served from primary read-only fallback', {
              collection,
              reason:primaryOutput.body.recovery.reason
            });
            return res.status(primaryOutput.status).json(primaryOutput.body);
          }
        } catch (primaryError) {
          if (!isFirestoreReadUnavailable(primaryError,isQuotaExceeded) && !isNeonUnavailable(primaryError)) throw primaryError;
          console.error('[db] both Firestore catalog reads unavailable', {
            collection,
            temporaryCode:safeErrorCode(temporaryError),
            primaryCode:safeErrorCode(primaryError)
          });
        }
      }
      if (temporaryError) throw temporaryError;
      return res.status(temporaryOutput.status).json(temporaryOutput.body);
    }
    // Public product reads have never needed a member identity. Keep credentials,
    // private collections and every mutation on the authenticated managed path.
    if (process.env.CATALOG_SOURCE !== 'neon' && ['auto','manual'].includes(mode) && isPublicCatalogRead(payload,isAdmin)) {
      const result=await readPublicCatalog({
        payload,
        resolveState: mode==='auto' ? resolveAutoBackend : resolveManualBackend,
        isFirestoreQuota: isQuotaExceeded,
        switchOnQuota: mode==='auto' ? switchToTemporaryOnReadQuota : null,
        getState: getAutoBackendState,
        onRecovery: reason => console.warn('[db] public catalog recovery',{collection,reason}),
        read: async (selectedBackend, recovery) => {
          const output=await executeDatabaseRequest(getFirestoreForBackend(selectedBackend),payload,false,null,recovery);
          if (output.status===200 && (recovery.reason || recovery.imagesUnavailable)) {
            output.body.recovery={backend:selectedBackend,readOnly:!!recovery.reason,reason:recovery.reason||'images_unavailable',imagesUnavailable:!!recovery.imagesUnavailable};
          }
          return output;
        }
      });
      return res.status(result.status).json(result.body);
    }
    // The signed-in admin dashboard may inspect a single Firestore snapshot
    // while the routing state is unavailable. Never merge counts across projects
    // or infer that a read-only snapshot is the transaction owner.
    if (isAdmin && action==='multiQuery' && payload.dashboardSnapshot===true && ['auto','manual'].includes(mode)) {
      const readSnapshot=async (selectedBackend, reason=null) => {
        const recovery={skipImages:true,reason};
        const output=await executeDatabaseRequest(getFirestoreForBackend(selectedBackend),payload,true,null,recovery);
        if(reason && output.status===200) output.body.recovery={backend:selectedBackend,scope:'admin_dashboard',readOnly:true,reason,imagesUnavailable:false};
        return output;
      };
      let state;
      try {state=await (mode==='auto'?resolveAutoBackend():resolveManualBackend());}
      catch(error){
        if(!isNeonUnavailable(error))throw error;
        let result;
        try {result=await readSnapshot('primary','control_unavailable');}
        catch(readError){if(!isFirestoreReadUnavailable(readError,isQuotaExceeded))throw readError;result=await readSnapshot('temporary','control_unavailable');}
        return res.status(result.status).json(result.body);
      }
      let result;
      try {result=await readSnapshot(state.activeBackend);}
      catch(error){
        if(state.activeBackend!=='primary'||!isQuotaExceeded(error)||state.syncInProgress)throw error;
        let changed=false;
        if(mode==='auto'){
          try{changed=await switchToTemporaryOnReadQuota();}catch(controlError){if(!isNeonUnavailable(controlError))throw controlError;}
        }
        result=await readSnapshot('temporary',changed?null:'replica_unverified');
      }
      return res.status(result.status).json(result.body);
    }
    const history = action === 'accountHistory';
    if (history) res.setHeader('Cache-Control','private, no-store');
    const memberSession = !history && (isAdmin || isPublicCatalogRead(payload,isAdmin))
      ? null : await getValidatedMemberSession(req);
    if(process.env.CATALOG_SOURCE==='neon'&&['products','collection_items'].includes(String(payload.collection||''))&&['getDoc','query'].includes(action))return res.status(200).json(await runNeonCatalogRead(payload,isAdmin));
    auto=mode==='auto';
    manual=mode==='manual';
    managed=auto||manual;
    let state=null;
    if(managed){
      state=auto?await resolveAutoBackend():await resolveManualBackend();
      if(['add','set','update','delete','batch'].includes(action)){
        release=await acquireAutoWriteLock();
        state=await getAutoBackendState();
        if(state.syncInProgress){res.setHeader('Retry-After','5');return res.status(503).json({error:'Sinkronisasi Firebase sedang berlangsung. Coba kembali sebentar lagi.',code:'FIREBASE_SYNC_IN_PROGRESS'});}
      }
      backend=state.activeBackend;
    }
    const selectedDb=managed?getFirestoreForBackend(backend):getFirestore();
    if(managed&&backend==='primary'&&state.temporaryReady&&['add','set','update','delete','batch'].includes(action))mirrorSuspended=await suspendTemporaryFailoverForMirror();
    try{
      const result=await executeDatabaseRequest(selectedDb,payload,isAdmin,memberSession);
      if(mirrorSuspended){
        if(result.status>=400)await restoreTemporaryFailoverAfterMirror();
        else{
          try{await mirrorWrite(selectedDb,getFirestoreForBackend('temporary'),payload);await restoreTemporaryFailoverAfterMirror();}
          catch(mirrorError){await markTemporaryNotReady(mirrorError);console.error('[db] Temporary mirror disabled',{action,collection,code:safeErrorCode(mirrorError)});}
        }
      }
      return res.status(result.status).json(result.body);
    }catch(error){
      if(mirrorSuspended){
        try{
          if(isSafeToRestoreReplicaAfterWriteFailure(error))await restoreTemporaryFailoverAfterMirror();
          else await markTemporaryNotReady(error);
        }catch(stateError){
          // The replica was already suspended before the Primary write. If Neon
          // cannot persist the recovery state, leave it suspended for safety.
          console.error('[db] Could not update replica readiness after Primary write failure',{code:safeErrorCode(stateError)});
        }
        mirrorSuspended=false;
      }
      if(auto&&backend==='primary'&&isQuotaExceeded(error)){
        let switched=await switchToTemporaryOnQuota();
        if(!switched){const current=await getAutoBackendState();switched=current.activeBackend==='temporary'&&current.temporaryReady;}
        if(switched){backend='temporary';const result=await executeDatabaseRequest(getFirestoreForBackend('temporary'),payload,isAdmin,memberSession);return res.status(result.status).json(result.body);}
      }
      throw error;
    }
  }catch(error){
    if(isQuotaExceeded(error)){
      let state=null;if(managed){try{state=await getAutoBackendState();}catch(_){}}
      const notReady=managed&&backend==='primary'&&!state?.temporaryReady;
      res.setHeader('Retry-After','60');
      return res.status(429).json({error:notReady?'Kuota Primary tercapai, tetapi Temporary belum siap dan terverifikasi. Sistem tidak berpindah agar data tidak hilang.':'Kuota Firestore tercapai. Coba kembali setelah kuota pulih.',code:'RESOURCE_EXHAUSTED',backend,failover:notReady?'not_ready':(auto?'automatic':(manual?'manual':'disabled'))});
    }
    if(isNeonUnavailable(error)){
      console.error('[db] Neon unavailable',{action,collection,code:safeErrorCode(error)});
      return res.status(503).json({error:'Penyimpanan Neon sedang tidak tersedia. Operasi yang membutuhkan data terverifikasi belum dapat diproses.',code:'NEON_UNAVAILABLE'});
    }
    if(!error.status||error.status>=500)console.error(error);
    return res.status(error.status||500).json({error:error.message||'Database error.',code:error.code||undefined});
  }finally{if(release){try{await release();}catch(error){console.error('[db] Auto lock release failed',{code:safeErrorCode(error)});}}}
}

