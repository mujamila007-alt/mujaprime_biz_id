// Local fixtures only. No HTTP routes or production credentials.
import {createHmac,timingSafeEqual} from 'node:crypto'
import {identity,settleSandbox} from './business.mjs'

function requireValid(ok) {
  if (!ok) throw Error('Rejected')
}

// verify must validate the Google token server-side. lookup reads the D1 session.
export async function member(db, {verify,lookup}, token, session) {
  requireValid(typeof session==='string' && session.length>0)
  const claims=await verify(token)
  requireValid(claims?.email_verified===true && typeof claims.sub==='string' && claims.sub.length>0)
  const uid=identity(db,'google',claims.sub)
  requireValid(uid)
  const row=await lookup(session)
  requireValid(row?.scope==='sandbox' && row.user_id===uid && row.google_sub===claims.sub &&
    row.revoked===false && Number.isSafeInteger(row.expires) && row.expires>Date.now()/1000)
  return uid
}

export function setup(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sandbox_receipts(
      object_key TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sandbox_outbox(
      order_id TEXT PRIMARY KEY REFERENCES orders, event_ref TEXT UNIQUE NOT NULL REFERENCES payment_events(ref)
    ) STRICT;
    CREATE TRIGGER IF NOT EXISTS sandbox_notify AFTER INSERT ON payment_events
    BEGIN
      INSERT INTO sandbox_outbox VALUES(NEW.order_id, NEW.ref);
    END;
  `)
}

// Server-side reference to a private object. Never changes order status.
export function receipt(db,uid,id,key) {
  requireValid(typeof key==='string' && /^sandbox\/[a-z0-9-]{8,80}$/.test(key))
  requireValid(db.prepare(`INSERT INTO sandbox_receipts
    SELECT ?,id FROM orders WHERE user_id=? AND id=? AND state='pending'`).run(key,uid,id).changes===1)
}

export function history(db,uid) {
  return db.prepare('SELECT id,amount,state FROM orders WHERE user_id=? ORDER BY created DESC,id LIMIT 100').all(uid)
}

// Internal accounting view. Excludes imported orders without sandbox events.
export function report(db) {
  return db.prepare('SELECT count(*) AS paid, coalesce(sum(amount),0) AS total FROM payment_events').get()
}

// Synthetic provider protocol only. Sign timestamp + dot + unparsed bytes.
export function confirm(db,secret,ts,raw,signature) {
  requireValid(Buffer.isBuffer(secret) && secret.length>=32 && Buffer.isBuffer(raw) && raw.length<=4096)
  requireValid(Number.isSafeInteger(ts) && Math.abs(Math.floor(Date.now()/1000)-ts)<=300)
  requireValid(typeof signature==='string' && /^[0-9a-f]{64}$/.test(signature))
  const mac=createHmac('sha256',secret).update(String(ts)+'.').update(raw).digest()
  requireValid(timingSafeEqual(mac,Buffer.from(signature,'hex')))
  const e=JSON.parse(raw.toString())
  requireValid(e?.type==='sandbox.paid' && e.currency==='IDR' && Number.isSafeInteger(e.amount) && e.amount>0)
  for (const field of [e.id,e.ref]) requireValid(typeof field==='string' && /^[a-zA-Z0-9_-]{1,100}$/.test(field))
  return settleSandbox(db,e)
}
