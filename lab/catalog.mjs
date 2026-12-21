export function clean(rows){
 if(!Array.isArray(rows)||rows.length>500)throw Error('invalid snapshot')
 return rows.map(({id,name,category,image,price,stock,parent,kind})=>{
 if(!/^[\w-]{1,100}$/.test(id)||typeof name!=='string'||!name.trim()||name.length>150||!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(stock)||stock<0)throw Error('invalid row')
 return {id,name,category:String(category||'Umum').slice(0,80),price,available:stock>0,parent,kind,image:typeof image==='string'&&image.startsWith('https://'+process.env.MP_PUBLIC_MEDIA_HOST+'/')?image:''}
 })
}
export async function read(env=process.env,send=fetch){
 if(env.VERCEL_ENV!=='preview'||!env.MP_TEST_TURSO_TOKEN)throw Error('disabled')
 const url=new URL(env.MP_TEST_TURSO_URL.replace(/^libsql:/,'https:'))
 if(url.protocol!=='https:'||!url.hostname.endsWith('.turso.io')||url.username||url.password||url.port)throw Error('host')
 const stmt={sql:'SELECT id,name,category,image,price,stock,parent,kind FROM products WHERE active=1 ORDER BY parent,id LIMIT ?',args:[{type:'integer',value:'501'}]}
 const r=await send(url.origin+'/v2/pipeline',{method:'POST',redirect:'error',signal:AbortSignal.timeout(2300),headers:{Authorization:'Bearer '+env.MP_TEST_TURSO_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({requests:[{type:'execute',stmt},{type:'close'}]})})
 if(!r.ok)throw Error('offline')
 const {cols,rows}=(await r.json()).results[0].response.result
 return clean(rows.map(row=>Object.fromEntries(row.map(({type,value},i)=>[cols[i].name,type==='integer'?Number(value):value??null]))))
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
