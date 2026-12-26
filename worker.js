const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
async function catalog({request,env}){
  if(request.method!=='GET') return reply({error:'method'},405)
  if(!env.CLEAN_DB) return reply({error:'unavailable'},503)
  const parent=new URL(request.url).searchParams.get('parent')
  if(parent!==null&&!/^[a-zA-Z0-9_-]{1,80}$/.test(parent)) return reply({error:'parent'},400)
  try {
    const sql=`SELECT id,parent_id,name,method,price,stock,points FROM products
      WHERE active=1 AND parent_id IS ? AND (parent_id IS NULL OR EXISTS
        (SELECT 1 FROM products p WHERE p.id=products.parent_id AND p.parent_id IS NULL
         AND p.active=1 AND p.method IN ('list','list2')))
      ORDER BY position,id LIMIT 500`
    const {results}=await env.CLEAN_DB.prepare(sql).bind(parent).all()
    return reply({products:results})
  }catch{return reply({error:'unavailable'},503)}
}

async function admin({request,env}){
  if(request.method!=='POST')return reply({error:'method'},405)
  if(!env.CLEAN_DB||!env.CLEAN_ADMIN_KEY||env.CLEAN_ADMIN_KEY.length<32)return reply({error:'unavailable'},503)
  if(request.headers.get('authorization')!=='Bearer '+env.CLEAN_ADMIN_KEY)return reply({error:'unauthorized'},401)
  if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'origin'},403)
  const body=await request.json().catch(()=>null)
  const bad=()=>reply({error:'invalid'},400)
  if(!body||typeof body.name!=='string'||!body.name.trim()||body.name.length>120)return bad()
  const {method,price=0,stock=0,points=0,parent=null,active=false}=body
  if(!['direct','list','list2'].includes(method)||typeof active!=='boolean')return bad()
  if(parent!==null&&(typeof parent!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(parent)||method!=='direct'))return bad()
  if(![price,stock,points].every(n=>Number.isSafeInteger(n)&&n>=0)||price>999999999999||stock>999999999||points>999999999||(method==='direct'&&!price))return bad()
  const id=crypto.randomUUID()
  try{
    const r=await env.CLEAN_DB.prepare(`INSERT INTO products(id,parent_id,name,method,price,stock,points,active)
      SELECT ?,?,?,?,?,?,?,? WHERE ? IS NULL OR EXISTS
      (SELECT 1 FROM products WHERE id=? AND parent_id IS NULL AND method IN ('list','list2'))`)
      .bind(id,parent,body.name.trim(),method,price,stock,points,Number(active),parent,parent).run()
    return r.meta.changes===1?reply({id},201):reply({error:'parent'},409)
  }catch{return reply({error:'unavailable'},503)}
}

export default {fetch(request,env){const p=new URL(request.url).pathname;return p==='/api/catalog'?catalog({request,env}):p==='/api/admin-products'?admin({request,env}):reply({error:'missing'},404)}}
