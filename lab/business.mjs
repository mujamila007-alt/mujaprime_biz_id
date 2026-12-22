// Local contract tests only. Never expose settle as an HTTP handler.
import {randomUUID} from 'node:crypto'
export function transaction(db,fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
function requireValid(ok){if(!ok)throw Error('Rejected')}
export function identity(db,provider,verifiedSubject){
 return db.prepare('SELECT user_id FROM identities JOIN users ON users.id=user_id WHERE provider=? AND subject=? AND active=1').get(provider,verifiedSubject)?.user_id
}
export function* checkoutSteps(uid,{product,qty,key,voucher=null,points=0}){
 requireValid(typeof key==='string'&&/^[a-zA-Z0-9_-]{8,80}$/.test(key)&&Number.isSafeInteger(qty)&&qty>0&&qty<=100&&Number.isSafeInteger(points)&&points>=0)

 requireValid((yield {sql:'SELECT id FROM users WHERE id=? AND active=1',args:[uid],op:'get'}))
 const old=(yield {sql:'SELECT id,product,qty,voucher,points FROM orders WHERE user_id=? AND idem=?',args:[uid,key],op:'get'})
 if(old){requireValid(old.product===product&&old.qty===qty&&old.voucher===voucher&&old.points===points);return old.id}
 const item=(yield {sql:"UPDATE products SET stock=stock-? WHERE id=? AND active=1 AND kind='single' AND stock>=? RETURNING price",args:[qty,product,qty],op:'get'})
 requireValid(item)
 let total=item.price*qty
 requireValid(Number.isSafeInteger(total))
 if(voucher!==null){
 const v=(yield {sql:'UPDATE vouchers SET remaining=remaining-1 WHERE code=? AND remaining>0 AND minimum<=? AND expires>unixepoch() RETURNING discount',args:[voucher,total],op:'get'})
 requireValid(v);total-=v.discount
 }
 requireValid(total>points)
 requireValid((yield {sql:'UPDATE users SET points=points-? WHERE id=? AND active=1 AND points>=?',args:[points,uid,points],op:'run'}).changes)
 const id=randomUUID()
 ;(yield {sql:"INSERT INTO orders(id,user_id,idem,product,qty,unit,amount,voucher,points,state) VALUES(?,?,?,?,?,?,?,?,?,'pending')",args:[id,uid,key,product,qty,item.price,total-points,voucher,points],op:'run'})
 if(points)(yield {sql:"INSERT INTO ledger(user_id,order_id,reason,points,balance) VALUES(?,?,'redeem',?,0)",args:[uid,id,-points],op:'run'})
 return id
}
export function checkout(db,uid,input){
 return transaction(db,()=>{
  const plan=checkoutSteps(uid,input)
  let step=plan.next()
  while(!step.done){
   const {sql,args,op}=step.value
   step=plan.next(db.prepare(sql)[op](...args))
  }
  return step.value
 })
}
export function settleSandbox(db,{ref,id,amount}){
 return transaction(db,()=>{
 const old=db.prepare('SELECT order_id,amount FROM payment_events WHERE ref=?').get(ref)
 if(old){requireValid(old.order_id===id&&old.amount===amount);return false}
 const o=db.prepare("UPDATE orders SET state='paid' WHERE id=? AND amount=? AND state='pending' RETURNING user_id").get(id,amount)
 requireValid(o)
 db.prepare('INSERT INTO payment_events(ref,order_id,amount) VALUES(?,?,?)').run(ref,id,amount)
 const reward=Math.floor(amount/1000)
 db.prepare('UPDATE users SET points=points+? WHERE id=?').run(reward,o.user_id)
 db.prepare("INSERT INTO ledger(user_id,order_id,reason,points,balance) VALUES(?,?,'reward',?,0)").run(o.user_id,id,reward)
 return true
 })
}
export function order(db,uid,id){return db.prepare('SELECT id,amount,state FROM orders WHERE user_id=? AND id=?').get(uid,id)}
