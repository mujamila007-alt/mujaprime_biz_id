const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
export async function onRequest({request,env}){
  if(request.method!=='GET') return reply({error:'method'},405)
  if(!env.CLEAN_DB) return reply({error:'unavailable'},503)
  const parent=new URL(request.url).searchParams.get('parent')
  if(parent!==null&&!/^[a-zA-Z0-9_-]{1,80}$/.test(parent)) return reply({error:'parent'},400)
  try {
    const sql=`SELECT id,parent_id,name,method,price,stock,points,old_price,guide,demo,image,category,description,rating,discount,sold,kind FROM products
      WHERE active=1 AND parent_id IS ? AND (parent_id IS NULL OR EXISTS
        (SELECT 1 FROM products p WHERE p.id=products.parent_id AND p.parent_id IS NULL
         AND p.active=1 AND p.method IN ('list','list2')))
      ORDER BY position,id LIMIT 500`
    const {results}=await env.CLEAN_DB.prepare(sql).bind(parent).all()
    return reply({products:results})
  }catch{return reply({error:'unavailable'},503)}
}
