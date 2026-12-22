// Staging-only proxy between the Vercel Preview site and the private Cloudflare auth Worker.
const projectId='prj_rbGJx0LYZCwA3OY164sTrRrpDBYx'
const publicHost='mujaprime-turso-preview-mujahiid.vercel.app'
const allowedHost=host=>host===publicHost||/^mujaprime-turso-staging-[a-z0-9]+-mujahiid\.vercel\.app$/.test(host)
const workerUrl='https://mujaprime-member-auth-staging.mujaprime-backup.workers.dev'
const browserOriginFor=host=>'https://'+host

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 const reply=(status,body={ok:false})=>res.status(status).json(body)
 const env=process.env
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_PROJECT_ID!==projectId)return reply(404)
 if(!allowedHost(req.headers.host))return reply(404)
 if(!['GET','POST','DELETE'].includes(req.method))return reply(405)
 if(req.method!=='GET'&&req.headers.origin!==browserOriginFor(req.headers.host))return reply(403)
 if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return reply(403)
 if(env.MP_D1_MEMBER_AUTH_URL!==workerUrl||!env.MP_D1_MEMBER_AUTH_TOKEN)return res.status(503).json({code:'bridge-config'})
 const headers=new Headers({
  'x-mp-bridge-token':env.MP_D1_MEMBER_AUTH_TOKEN,
  'origin':browserOriginFor(publicHost),
  'sec-fetch-site':'same-origin',
  'accept':'application/json'
 })
 const cookie=req.headers.cookie
 const authorization=req.headers.authorization
 if(cookie)headers.set('cookie',cookie)
 if(authorization)headers.set('authorization',authorization)
 try{
  const upstream=await fetch(workerUrl+'/api/mp-session',{
   method:req.method,headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)
  })
  const setCookie=upstream.headers.get('set-cookie')
  if(setCookie)res.setHeader('Set-Cookie',setCookie)
  res.status(upstream.status)
  res.setHeader('Content-Type','application/json; charset=utf-8')
  const body=await upstream.text()
  return res.send(body||'{"ok":false}')
 }catch{
  return res.status(502).json({code:'bridge-upstream'})
 }
}
