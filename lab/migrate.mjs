import {DatabaseSync} from 'node:sqlite'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {transaction} from './business.mjs'
import {pathToFileURL} from 'node:url'
export function open(path=':memory:'){
 const db=new DatabaseSync(path)
 db.exec('PRAGMA busy_timeout=3000')
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
 return db
}
// Reject ambiguous source rows before any batch or checkpoint is committed.
function preflight(input) {
 const ids = new Map()
 for (const key of ['registrations','products','collection_items','orders']) {
  if (!Array.isArray(input[key])) throw Error('Missing collection: '+key)
  const table = key==='collection_items' ? 'products' : key
  if (!ids.has(table)) ids.set(table,new Set())
  for (const row of input[key]) {
   if (typeof row?.id!=='string' || !/^[a-zA-Z0-9_-]+$/.test(row.id)) throw Error('id')
   if (ids.get(table).has(row.id)) throw Error('Duplicate id: '+table)
   ids.get(table).add(row.id)
   const amounts = key==='registrations' ? ['points','balance'] : key==='orders' ? ['price'] : ['price','stock']
   for (const field of amounts) {
    if (!Number.isSafeInteger(row[field]) || row[field]<0) throw Error('Invalid '+field)
   }
   if (key==='orders' && !['pending','paid','cancelled'].includes(row.state)) throw Error('Unmapped payment state')
   if (table==='products' && !['active','inactive'].includes(row.status)) throw Error('Unmapped product status')
  }
 }
 const parents = new Set(input.products.map(row=>row.id))
 for (const item of input.collection_items) {
  if (!parents.has(item.groupId)) throw Error('Missing parent')
 }
 for (const order of input.orders) {
  if (!ids.get('registrations').has(order.memberId) || !ids.get('products').has(order.productId))
   throw Error('FOREIGN KEY: missing order owner or product')
 }
}

export function migrate(db,input){
 preflight(input)
 const source=createHash('sha256').update(JSON.stringify(input)).digest('hex')
 const info=db.prepare('SELECT source,offset FROM checkpoints').get()
 if(info&&info.source!==source)throw Error('Different input')
 const rows=['registrations','products','collection_items','orders'].flatMap(k=>input[k].map(v=>[k,v]))
 for(let i=info?.offset||0;i<rows.length;i+=100)transaction(db,()=>{
 for(const [k,x] of rows.slice(i,i+100)){
 if(!/^[a-zA-Z0-9_-]+$/.test(x.id)||typeof x.id!=='string')throw Error('id')
 if(k==='registrations'){
 db.prepare('INSERT INTO users(id,name,email,whatsapp,membership,points,balance,active) VALUES(?,?,?,?,?,?,?,?)').run(x.id,x.name,x.email,x.whatsapp??null,x.membership??null,x.points,x.balance,x.active)
 db.prepare("INSERT INTO identities VALUES('legacy',?,?)").run(x.id,x.id)
 db.prepare("INSERT INTO ledger(user_id,reason,points,balance) VALUES(?,'opening',?,?)").run(x.id,x.points,x.balance)
 }else if(k==='orders'){
 db.prepare('INSERT INTO orders(id,user_id,idem,product,qty,unit,amount,state,created) VALUES(?,?,?,?,1,?,?,?,?)').run(x.id,x.memberId,'legacy:'+x.id,x.productId,x.price,x.price,x.state,x.created)
 }else{
 if(k==='collection_items'&&!x.groupId)throw Error('parent')
 db.prepare('INSERT INTO products(id,name,category,price,stock,active,parent,kind) VALUES(?,?,?,?,?,?,?,?)').run(x.id,x.name,x.groupName??null,x.price,x.stock,Number(x.status==='active'),x.groupId??null,x.productType)
 }
 }
 db.prepare('INSERT OR REPLACE INTO checkpoints VALUES(?,?)').run(source,Math.min(i+100,rows.length))
 })
 const result={}
 for(const [table,items,fields] of [['users',input.registrations,['points','balance']],['products',[...input.products,...input.collection_items],['stock']],['orders',input.orders,['amount']]]){
 const check=db.prepare('SELECT count(*) AS n,'+fields.map(f=>'coalesce(sum('+f+'),0) AS '+f).join(',')+' FROM '+table).get()
 if(check.n!==items.length||fields.some(f=>check[f]!==items.reduce((n,x)=>n+x[f==='amount'?'price':f],0)))throw Error('Reconciliation failed')
 result[table]=check
 }
 return result
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const path=process.argv[3]
 if(path&&(!/^sandbox-[\w-]+\.sqlite$/.test(path)||existsSync(path)))throw Error('New sandbox only')
 const db=open(path)
 console.log(migrate(db,JSON.parse(readFileSync(process.argv[2],'utf8'))));db.close()
}
