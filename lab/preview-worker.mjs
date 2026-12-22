import {memberHandler} from './member-http.mjs'

// Private staging gateway. Only the dedicated Vercel Preview project may call this Worker.
const expectedOrigin='https://mujaprime-turso-preview-mujahiid.vercel.app'
const expectedPath='/api/mp-session'
async function sameSecret(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!a||a.length!==b.length)return false
 const enc=new TextEncoder()
 const [x,y]=await Promise.all([
  crypto.subtle.digest('SHA-256',enc.encode(a)),
  crypto.subtle.digest('SHA-256',enc.encode(b))
 ])
 const left=new Uint8Array(x),right=new Uint8Array(y)
 let diff=0
 for(let i=0;i<left.length;i++)diff|=left[i]^right[i]
 return diff===0
}
export default {
 async fetch(request,env) {
  const unavailable=()=>new Response('{"ok":false}',{status:503,headers:{
   'Content-Type':'application/json','Cache-Control':'private, no-store'
  }})
  if(!env.MP_PREVIEW_DB || env.MP_SCOPE!=='staging' || !env.MP_VERCEL_BRIDGE_TOKEN)return unavailable()
  const url=new URL(request.url)
  if(url.pathname!==expectedPath || url.search)return new Response('{"ok":false}',{status:404,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}})
  if(!await sameSecret(request.headers.get('x-mp-bridge-token'),env.MP_VERCEL_BRIDGE_TOKEN))
   return new Response('{"ok":false}',{status:403,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}})
  if(!['GET','POST','DELETE'].includes(request.method))return new Response('{"ok":false}',{status:405,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}})
  async function resolveActive(provider,sub) {
   if(provider!=='google')return null
   const row=await env.MP_PREVIEW_DB.prepare('SELECT user_id FROM mp_preview_members WHERE google_sub=? AND active=1')
    .bind(sub).first()
   return row?.user_id??null
  }
  async function verifyGoogle(token) {
   const response=await env.MP_GOOGLE_VERIFIER.fetch('https://verifier.internal/google',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),headers:{Authorization:'Bearer '+token}
   })
   if(response.status===401||response.status===403)throw Error('Rejected')
   if(!response.ok)throw Error('Verifier unavailable')
   const c=await response.json()
   if(c.aud!==env.MP_GOOGLE_CLIENT_ID||!['accounts.google.com','https://accounts.google.com'].includes(c.iss))
    throw Error('Rejected')
   return c
  }
  if(request.method==='POST'&&(!env.MP_GOOGLE_VERIFIER||!env.MP_GOOGLE_CLIENT_ID))return unavailable()
  // memberHandler deliberately pins the browser-facing origin. Reconstruct that URL only
  // after the private bridge token has been authenticated.
  const forwarded=new Request(expectedOrigin+expectedPath,request)
  return memberHandler({db:env.MP_PREVIEW_DB,verifyGoogle,resolveActive})(forwarded)
 }
}
