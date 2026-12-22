// Versioned, public catalog objects only. Never forward signed URLs or inline images.
export function mediaURL(image,host=process.env.MP_PUBLIC_MEDIA_HOST){
 if(!host||!/^([a-z0-9-]+[.])+[a-z]{2,}$/.test(host)||typeof image!=='string')return ''
 const origin='https://'+host
 const path=image.startsWith(origin+'/')?image.slice(origin.length):image
 return /^\/catalog\/[a-zA-Z0-9_-]{1,100}\/[a-f0-9]{16,64}\.(webp|avif|png|jpg)$/.test(path)?origin+path:''
}
export function clean(rows,host){
 if(!Array.isArray(rows)||rows.length>500)throw Error('invalid snapshot')
 return rows.map(({id,name,category,image,price,stock,parent,kind})=>{
 if(!/^[\w-]{1,100}$/.test(id)||typeof name!=='string'||!name.trim()||name.length>150||!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(stock)||stock<0)throw Error('invalid row')
 return {id,name,category:String(category||'Umum').slice(0,80),price,available:stock>0,parent,kind,image:mediaURL(image,host)}
 })
}
export async function read(env=process.env,send=fetch){
 if(env.VERCEL_ENV!=='preview'||!env.MP_TEST_TURSO_TOKEN)throw Error('disabled')
 // Manual Preview has no Git ref. Only this project and exact staging host may read.
 if(env.VERCEL_PROJECT_ID!=='prj_rbGJx0LYZCwA3OY164sTrRrpDBYx'||env.MP_STAGING_PROJECT_ID!==env.VERCEL_PROJECT_ID)throw Error('project')
 const host='mujaprime-staging-mujamila.aws-ap-southeast-1.turso.io'
 if(!['https://','libsql://'].some(prefix=>[prefix+host,prefix+host+'/'].includes(env.MP_TEST_TURSO_URL)))throw Error('host')
 const url=new URL('https://'+host)
 const stmt={sql:"SELECT id,name,category,CASE WHEN length(image)<=512 AND (image LIKE '/catalog/%' OR image LIKE 'https://%/catalog/%') THEN image END AS image,price,stock,parent,kind FROM products WHERE active=1 ORDER BY parent,id LIMIT ?",args:[{type:'integer',value:'501'}]}
 const r=await send(url.origin+'/v2/pipeline',{method:'POST',redirect:'error',signal:AbortSignal.timeout(2300),headers:{Authorization:'Bearer '+env.MP_TEST_TURSO_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({requests:[{type:'execute',stmt},{type:'close'}]})})
 if(!r.ok)throw Error('offline')
 const {cols,rows}=(await r.json()).results[0].response.result
 return clean(rows.map(row=>Object.fromEntries(row.map(({type,value},i)=>[cols[i].name,type==='integer'?Number(value):value??null]))),env.MP_PUBLIC_MEDIA_HOST)
}
export function catalog(load,snapshot,clock=Date.now){
 let current,until=0,retry=0,task
 return async()=>{
 if(current&&until>clock())return {items:current,mode:'cache'}
 if(clock()<retry)return {items:current??snapshot,mode:'snapshot'}
 if(!task)task=Promise.resolve().then(load).then(items=>{
 current=clean(items.map(x=>({...x,stock:x.available?1:0})));until=clock()+300000
 return {items:current,mode:'database'}
 }).catch(()=>{retry=clock()+30000;return {items:current??snapshot,mode:'snapshot'}}).finally(()=>{task=null})
 return task
 }
}
