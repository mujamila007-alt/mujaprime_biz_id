import {memberHandler} from './member-http.mjs'

// Internal Worker. Bind a dedicated verifier service before enabling sign-in.
// Never accept identity claims supplied by the browser or an email match.
export default {
  async fetch(request,env) {
    const db=env.MP_PREVIEW_DB
    const unavailable=()=>new Response('{"ok":false}',{status:503,headers:{
      'Content-Type':'application/json','Cache-Control':'private, no-store'
    }})
    if(!db || env.MP_SCOPE!=='staging') return unavailable()
    async function resolveActive(provider,sub) {
      if(provider!=='google') return null
      const row=await db.prepare('SELECT user_id FROM mp_preview_members WHERE google_sub=? AND active=1')
        .bind(sub).first()
      return row?.user_id??null
    }
    async function verifyGoogle(token) {
      const response=await env.MP_GOOGLE_VERIFIER.fetch('https://verifier.internal/google',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),headers:{Authorization:'Bearer '+token}
      })
      if(response.status===401 || response.status===403) throw Error('Rejected')
      if(!response.ok) throw Error('Verifier unavailable')
      const c=await response.json()
      if(c.aud!==env.MP_GOOGLE_CLIENT_ID || !['accounts.google.com','https://accounts.google.com'].includes(c.iss))
        throw Error('Rejected')
      return c
    }
    if(request.method==='POST' && (!env.MP_GOOGLE_VERIFIER || !env.MP_GOOGLE_CLIENT_ID)) return unavailable()
    return memberHandler({db,verifyGoogle,resolveActive})(request)
  }
}
