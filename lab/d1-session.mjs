// Bind only a dedicated test D1. No fallback to the existing backup database.
export const schema = `CREATE TABLE IF NOT EXISTS mp_preview_sessions (
  digest TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, google_sub TEXT NOT NULL,
  expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1))
) STRICT`

const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
async function digest(token) {
  if(typeof token!=='string'||! /^[0-9a-f]{64}$/.test(token)) throw Error('Invalid session')
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))))
}

export function sessions(db,now=()=>Math.floor(Date.now()/1000)) {
  return {
    // Resolve uid from an existing binding after verifying the Google token server-side.
    async issue(verify,resolve,idToken) {
      const c=await verify(idToken)
      if(!c || c.email_verified!==true || typeof c.sub!=='string'|| !c.sub.trim() ||
          !Number.isSafeInteger(c.exp)|| c.exp<=now()) throw Error('Rejected')
      const uid=await resolve('google',c.sub)
      if(typeof uid!=='string'||!uid.trim()) throw Error('Unbound')
      const token=hex(crypto.getRandomValues(new Uint8Array(32)))
      const expires=Math.min(now()+1800,c.exp)
      const result=await db.prepare('INSERT INTO mp_preview_sessions(digest,user_id,google_sub,expires) VALUES(?,?,?,?)')
        .bind(await digest(token),uid,c.sub,expires).run()
      if(result.meta?.changes!==1) throw Error('Session unavailable')
      return {token,expires}
    },
    async lookup(token) {
      const row=await db.prepare('SELECT user_id,google_sub,expires,revoked FROM mp_preview_sessions WHERE digest=? AND revoked=0 AND expires>?')
        .bind(await digest(token),now()).first()
      if(!row || row.revoked!==0) return null
      return {...row,scope:'sandbox',revoked:false}
    },
    async revoke(token) {
      await db.prepare('UPDATE mp_preview_sessions SET revoked=1 WHERE digest=?').bind(await digest(token)).run()
    }
  }
}
