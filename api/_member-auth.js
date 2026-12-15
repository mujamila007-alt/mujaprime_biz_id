import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { Pool } from '@neondatabase/serverless';
import { getFirestore, getFirestoreForBackend } from './_firebase.js';
import {
  acquireAutoWriteLock, cloneForTargetFirestore, getAutoBackendState,
  markTemporaryNotReady, resolveAutoBackend, resolveManualBackend,
  restoreTemporaryFailoverAfterMirror, suspendTemporaryFailoverForMirror
} from './_firebase-auto.js';

const scrypt = promisify(crypto.scrypt);
const COOKIE_NAME = 'muja_member_session';
const SESSION_AGE_SECONDS = 60 * 60 * 24 * 7;
let pool, schemaPromise;

export function getMemberPool() {
  const url = process.env.DATABASE_URL || process.env.DATABASE_POSTGRES_URL || process.env.DATABASE_POSTGRES_PRISMA_URL;
  if (!url) throw new Error('Koneksi Neon belum tersedia untuk layanan autentikasi member.');
  if (!pool) pool = new Pool({ connectionString:url, max:4 });
  return pool;
}

export async function ensureMemberAuthSchema() {
  if (!schemaPromise) {
    const db = getMemberPool();
    schemaPromise = (async () => {
      await db.query('CREATE TABLE IF NOT EXISTS muja_member_auth (' +
        'email TEXT PRIMARY KEY, whatsapp TEXT NOT NULL, registration_id TEXT NOT NULL UNIQUE, ' +
        'password_hash TEXT, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until TIMESTAMPTZ, ' +
        'session_version INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), ' +
        'password_set_at TIMESTAMPTZ)');
      await db.query('CREATE INDEX IF NOT EXISTS muja_member_auth_whatsapp_idx ON muja_member_auth (whatsapp)');
      await db.query('CREATE TABLE IF NOT EXISTS muja_member_setup_codes (' +
        'email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, ' +
        'attempts INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), used_at TIMESTAMPTZ)');
    })().catch(error => { schemaPromise=null; throw error; });
  }
  await schemaPromise;
}

function secret() {
  const value=process.env.AUTH_SECRET||'';
  if(value.length<24) throw new Error('AUTH_SECRET belum dikonfigurasi dengan benar.');
  return value;
}
function safeEqual(a,b) {
  const x=Buffer.from(String(a||'')), y=Buffer.from(String(b||''));
  return x.length===y.length && crypto.timingSafeEqual(x,y);
}
function sign(value) { return crypto.createHmac('sha256',secret()).update(value).digest('base64url'); }
function cookies(header='') {
  const out={};
  for(const part of String(header).split(';')) {
    const i=part.indexOf('=');
    if(i<0) continue;
    try { out[part.slice(0,i).trim()]=decodeURIComponent(part.slice(i+1).trim()); } catch (_) {}
  }
  return out;
}
export function normalizeMemberEmail(value) { return String(value||'').trim().toLowerCase(); }
export function validateMemberPassword(value) {
  const p=String(value||'');
  if(p.length<10) throw Object.assign(new Error('Password minimal 10 karakter.'),{status:400});
  if(p.length>128) throw Object.assign(new Error('Password maksimal 128 karakter.'),{status:400});
  return p;
}
export async function hashMemberPassword(password) {
  const salt=crypto.randomBytes(16);
  const hash=await scrypt(String(password),salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
  return 'scrypt$16384$8$1$'+salt.toString('base64url')+'$'+Buffer.from(hash).toString('base64url');
}
export async function verifyMemberPassword(password,encoded) {
  try {
    const [algo,n,r,p,saltText,hashText]=String(encoded||'').split('$');
    if(algo!=='scrypt'||n!=='16384'||r!=='8'||p!=='1'||!saltText||!hashText) return false;
    const expected=Buffer.from(hashText,'base64url');
    const actual=Buffer.from(await scrypt(String(password||''),Buffer.from(saltText,'base64url'),expected.length,{N:16384,r:8,p:1,maxmem:64*1024*1024}));
    return actual.length===expected.length && crypto.timingSafeEqual(actual,expected);
  } catch (_) { return false; }
}
export function createMemberSession(email,registrationId,sessionVersion=1) {
  const payload={email:normalizeMemberEmail(email),registrationId:String(registrationId),ver:Number(sessionVersion)||1,exp:Math.floor(Date.now()/1000)+SESSION_AGE_SECONDS};
  const body=Buffer.from(JSON.stringify(payload)).toString('base64url');
  return body+'.'+sign(body);
}
export function readMemberSession(req) {
  try {
    const token=cookies(req?.headers?.cookie||'')['muja_member_session'];
    if(!token) return null;
    const [body,sig]=token.split('.');
    if(!body||!sig||!safeEqual(sig,sign(body))) return null;
    const p=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
    if(!p.email||!p.registrationId||!p.exp||p.exp<Math.floor(Date.now()/1000)) return null;
    return p;
  } catch (_) { return null; }
}
export async function getValidatedMemberSession(req) {
  const p=readMemberSession(req);
  if(!p) return null;
  await ensureMemberAuthSchema();
  const q=await getMemberPool().query('SELECT email,whatsapp,registration_id,session_version FROM muja_member_auth WHERE email=$1 LIMIT 1',[p.email]);
  const row=q.rows[0];
  if(!row||row.registration_id!==p.registrationId||Number(row.session_version)!==Number(p.ver)) return null;
  return {email:row.email,whatsapp:row.whatsapp,registrationId:row.registration_id,sessionVersion:Number(row.session_version)};
}
export function memberSessionCookie(token) {
  const secure=process.env.VERCEL_ENV==='production'?'; Secure':'';
  return 'muja_member_session='+encodeURIComponent(token)+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+SESSION_AGE_SECONDS+secure;
}
export function clearMemberSessionCookie() {
  const secure=process.env.VERCEL_ENV==='production'?'; Secure':'';
  return 'muja_member_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'+secure;
}
export function hashMemberSetupCode(email,code) {
  return crypto.createHmac('sha256',secret()).update('member-setup:'+normalizeMemberEmail(email)+':'+String(code)).digest('hex');
}
export function verifyMemberSetupCode(email,code,hash) {
  return safeEqual(hashMemberSetupCode(email,code),hash);
}

export async function getMemberFirestore() {
  const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
  if(mode==='auto') { const state=await resolveAutoBackend(); return getFirestoreForBackend(state.activeBackend); }
  if(mode==='manual') { const state=await resolveManualBackend(); return getFirestoreForBackend(state.activeBackend); }
  return getFirestore();
}

// Server-side profile writes share the Firebase failover lock and mirror protocol.
export async function writeMemberRegistration(id,data,merge=false) {
  const mode=String(process.env.FIREBASE_BACKEND||'primary').trim().toLowerCase();
  if(mode!=='auto'&&mode!=='manual') {
    await getFirestore().collection('registrations').doc(id).set(data,{merge}); return;
  }
  if(mode==='auto') await resolveAutoBackend(); else await resolveManualBackend();
  const release=await acquireAutoWriteLock();
  let suspended=false,committed=false;
  try {
    const state=await getAutoBackendState();
    if(state.syncInProgress) throw Object.assign(new Error('Sinkronisasi Firebase sedang berlangsung. Coba kembali sebentar lagi.'),{status:503});
    const source=getFirestoreForBackend(state.activeBackend);
    if(mode==='auto'&&state.activeBackend==='primary'&&state.temporaryReady) suspended=await suspendTemporaryFailoverForMirror();
    await source.collection('registrations').doc(id).set(data,{merge});
    committed=true;
    if(suspended) {
      try {
        const snap=await source.collection('registrations').doc(id).get();
        const target=getFirestoreForBackend('temporary');
        await target.collection('registrations').doc(id).set(cloneForTargetFirestore(snap.data(),target),{merge:false});
        await restoreTemporaryFailoverAfterMirror();
      } catch(error) {
        await markTemporaryNotReady(error).catch(()=>{});
        console.error('[member-auth] Temporary mirror disabled after member write.');
      }
    }
  } catch(error) {
    if(suspended&&!committed) await markTemporaryNotReady(error).catch(()=>{});
    throw error;
  } finally { await release(); }
}
export function publicMemberProfile(data,id) {
  if(!data) return null;
  const registeredAt=data.registeredAt?.toDate?data.registeredAt.toDate().toISOString():(data.registeredAt||null);
  return {registrationId:String(id||''),name:String(data.name||''),email:normalizeMemberEmail(data.email),whatsapp:String(data.whatsapp||''),poin:Number(data.poin||0),registeredAt};
}
