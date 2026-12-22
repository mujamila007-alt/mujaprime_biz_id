// Only the public document and group query shapes used by the storefront.
export async function catalog(client,p) {
  const child=p.collection==='collection_items'
  if(!child && p.collection!=='products') throw Error('collection')
  let where=child?'p.parent IS NOT NULL AND parent.active=1':'p.parent IS NULL'
  const args=[]
  const doc=p.action==='getDoc'
  if(doc){
    where+=' AND p.id=?'
    args.push(p.id)
  }else{
    const f=p.filters?.[0]
    if(p.action!=='query'||!Array.isArray(p.filters)||p.filters.length!==1||f?.op!=='=='||
       p.limit!=null||p.orderBy||p.excludeFields?.length||
       (child?f.field!=='groupId':f.field!=='status'||f.value!=='active'))throw Error('query')
    if(child){where+=' AND p.parent=?';args.push(f.value)}
  }
  if(args.some(x=>typeof x!=='string'||!/^[-\w]{1,128}$/.test(x)))throw Error('id')
  const {rows}=await client.execute({sql:`SELECT p.id,p.name,p.price,p.stock,p.kind,p.description,p.parent,p.category,
    c.name AS group_name,d.product,d.sold,d.reward,d.old_price,d.discount,d.position,d.public_image,d.public_fields
    FROM products p LEFT JOIN products parent ON parent.id=p.parent
    LEFT JOIN catalog_details d ON d.product=p.id LEFT JOIN categories c ON c.id=d.category_id
    WHERE p.active=1 AND ${where} ORDER BY d.position,p.id LIMIT 501`,args})
  if(rows.length>500)throw Error('incomplete catalog')
  const docs=rows.map(r=>{
    if(!r.product||![r.price,r.stock,r.reward,r.sold].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('unmapped')
    const data={name:r.name,price:r.price,stock:r.stock,status:'active',productType:r.kind==='single'?'direct':r.kind,
      description:r.description,category:r.category,groupName:r.group_name,groupId:r.parent,
      order:r.position,sold:r.sold,poinReward:r.reward,oldPrice:r.old_price,discount:r.discount}
    const fields=JSON.parse(r.public_fields)
    for(const k of ['requireGuide','guideRequired'])if(typeof fields[k]==='boolean')data[k]=fields[k]
    for(const k of ['demoUrl','guideUrl','panduanUrl'])if(typeof fields[k]==='string'&&/^https:\/\/[^\s"'<>]+$/.test(fields[k]))data[k]=fields[k]
    if(fields.guideUrl==='/panduan-backup-restore/')data.guideUrl=fields.guideUrl
    if(['status-aktif','status-whatsapp','status-whatsapp-admin2'].includes(fields.redirectPage))data.redirectPage=fields.redirectPage
    if(Number.isFinite(fields.rating)&&fields.rating>=0&&fields.rating<=5)data.rating=fields.rating
    if(r.public_image){
      if(!/^[a-f0-9]{64}\.(png|webp|jpg|avif)$/.test(r.public_image))throw Error('unmapped media')
      data.imageUrl='/media/products/'+r.public_image
    }
    return {id:r.id,exists:true,version:null,data}
  })
  return doc?{doc:docs[0]??{id:p.id,exists:false}}:{docs}
}
