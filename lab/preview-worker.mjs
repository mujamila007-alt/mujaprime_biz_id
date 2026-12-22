import {memberHandler} from './member-http.mjs'
const expectedOrigin='https://mujaprime-turso-preview-mujahiid.vercel.app'
const expectedPath='/api/mp-session'
async function sameSecret(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!a||a.length!==b.length)return false
 const enc=new TextEncoder()
 const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(a)),crypto.subtle.digest('SHA-256',enc.encode(b))])
 const left=new Uint8Array(x),right=new Uint8Array(y);let diff=0
 for(let i=0;i<left.length;i++)diff|=left[i]^right[i]
 return diff===0
}
export default {
 async fetch(request,env) {
  const reply=(status,code)=>new Response(JSON.stringify({ok:false,code}),{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}})
  if(!env.MP_PREVIEW_DB)return reply(503,'d1-binding')
  if(env.MP_SCOPE!=='staging')return reply(503,'scope')
  if(!env.MP_VERCEL_BRIDGE_TOKEN)return reply(503,'bridge-secret')
  const url=new URL(request.url)
  if(url.pathname!==expectedPath||url.search)return reply(404,'path')
  if(!await sameSecret(request.headers.get('x-mp-bridge-token'),env.MP_VERCEL_BRIDGE_TOKEN))return reply(403,'bridge-auth')
  if(!['GET','POST','DELETE'].includes(request.method))return reply(405,'method')
  async function resolveActive(provider,sub){
   if(provider!=='google')return null
   const row=await env.MP_PREVIEW_DB.prepare('SELECT user_id FROM mp_preview_members WHERE google_sub=? AND active=1').bind(sub).first()
   return row?.user_id??null
  }
  async function verifyGoogle(token){
   const response=await env.MP_GOOGLE_VERIFIER.fetch('https://verifier.internal/google',{method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),headers:{Authorization:'Bearer '+token}})
   if(response.status===401||response.status===403)throw Error('Rejected')
   if(!response.ok)throw Error('Verifier unavailable')
   const c=await response.json()
   if(c.aud!==env.MP_GOOGLE_CLIENT_ID||!['accounts.google.com','https://accounts.google.com'].includes(c.iss))throw Error('Rejected')
   return c
  }
  if(request.method==='POST'&&(!env.MP_GOOGLE_VERIFIER||!env.MP_GOOGLE_CLIENT_ID))return reply(503,'google-verifier')
  return memberHandler({db:env.MP_PREVIEW_DB,verifyGoogle,resolveActive})(new Request(expectedOrigin+expectedPath,request))
 }
}
