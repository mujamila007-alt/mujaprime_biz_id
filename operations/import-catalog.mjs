// Inputs are the validated in-memory restore and an independently verified R2 manifest.
// Explicit INSERTs only. An existing or partially populated destination is rejected.
import {createHash} from 'node:crypto'
const idPattern=/^[-\w]{1,128}$/
function requireValue(ok){if(!ok)throw Error('Catalog mapping rejected')}
function decode(fields){
  return (key,fallback=null)=>{
    const v=fields[key]
    if(v===undefined||v.nullValue===null)return fallback
    if(typeof v.stringValue==='string')return v.stringValue
    if(typeof v.booleanValue==='boolean')return v.booleanValue
    if(typeof v.integerValue==='string'&&/^-?\d+$/.test(v.integerValue)&&Number.isSafeInteger(+v.integerValue))return +v.integerValue
    if(typeof v.doubleValue==='number'&&Number.isFinite(v.doubleValue))return v.doubleValue
    throw Error('Unmapped Firestore value')
  }
}
const insertCategory='INSERT INTO categories(id,name) VALUES(?,?)'
const insertProduct='INSERT INTO products(id,name,category,description,kind,price,stock,active,parent) VALUES(?,?,?,?,?,?,?,?,?)'
const insertDetails='INSERT INTO catalog_details(product,category_id,position,sold,reward,old_price,discount,public_image,public_fields) VALUES(?,?,?,?,?,?,?,?,?)'
export function planCatalog(db,images){
  const products=new Map(),categories=new Map(),writes=[]
  for(const collection of ['products','collection_items']){
    const child=collection==='collection_items'
    for(const {path,raw} of db.prepare('SELECT path,raw FROM documents WHERE path GLOB ? ORDER BY path').iterate(collection+'/*')){
      const [,id,...extra]=path.split('/')
      requireValue(!extra.length&&idPattern.test(id)&&!products.has(id))
      const get=decode(JSON.parse(raw).fields)
      const parent=child?get('groupId'):null
      const type=child?'direct':get('productType')
      const kind=type==='direct'?'single':type
      const status=get('status',child?'active':null)
      requireValue(['direct','collection','collection2'].includes(type)&&['active','inactive'].includes(status))
      if(child)requireValue(['collection','collection2'].includes(products.get(parent)?.kind))
      const group=child?products.get(parent).group:get('groupName','Umum')
      const name=get('name'),price=get('price'),stock=get('stock'),sold=get('sold',0),reward=get('poinReward',0)
      const old=get('oldPrice'),discount=get('discount',0),order=get('order',0)
      requireValue([group,name].every(v=>typeof v==='string'&&v.trim())&&Number.isSafeInteger(order))
      requireValue([price,stock,sold,reward,old??0,discount].every(n=>Number.isSafeInteger(n)&&n>=0)&&discount<=100)
      const info={}
      for(const field of ['demoUrl','guideUrl','panduanUrl','redirectPage','rating','requireGuide','guideRequired']){
        const value=get(field)
        if(value!==null&&value!=='')info[field]=value
      }
      if(info.redirectPage!==undefined)requireValue(['status-aktif','status-whatsapp','status-whatsapp-admin2'].includes(info.redirectPage))
      const image=images.get(path)
      requireValue(typeof image==='string'&&/^[a-f0-9]{64}\.(jpg|png|webp|avif)$/.test(image))
      const categoryId=createHash('sha256').update(group).digest('hex')
      if(!categories.has(group)){
        categories.set(group,categoryId)
        writes.push({sql:insertCategory,args:[categoryId,group]})
      }
      products.set(id,{kind,group,price,stock,parent,active:Number(status==='active')})
      writes.push({sql:insertProduct,args:[id,name,get('category'),get('description'),kind,price,stock,Number(status==='active'),parent]},
        {sql:insertDetails,args:[id,categoryId,order,sold,reward,old,discount,image,JSON.stringify(info)]})
    }
  }
  requireValue(products.size>0)
  return {products,writes}
}
export async function importCatalog(client,plan){
  const tx=await client.transaction('write')
  try{
    const existing=await tx.execute({sql:'SELECT (SELECT count(*) FROM products)+(SELECT count(*) FROM categories)+(SELECT count(*) FROM orders) AS n',args:[]})
    requireValue(existing.rows[0].n===0)
    for(const op of plan.writes)requireValue((await tx.execute(op)).rowsAffected===1)
    const {rows}=await tx.execute({sql:'SELECT id,kind,price,stock,parent,active FROM products JOIN catalog_details ON product=id',args:[]})
    requireValue(rows.length===plan.products.size)
    for(const {id,...row} of rows){
      const expected=plan.products.get(id)
      requireValue(expected&&Object.keys(row).every(k=>expected[k]===row[k]))
    }
    requireValue(!(await tx.execute({sql:'PRAGMA foreign_key_check',args:[]})).rows.length)
    await tx.commit()
    return rows.length
  }catch(e){if(!tx.closed)await tx.rollback();throw e}
  finally{tx.close()}
}
