// SQLite-only integration exercise. Never imported by the Worker or Pages.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
for(const file of ['schema.sql','005.sql'])db.exec(readFileSync(new URL(file,import.meta.url),'utf8'))
db.exec(`
 INSERT INTO customers(id,email) VALUES('a','a@example.invalid'),('b','b@example.invalid'),('admin','admin@example.invalid');
 INSERT INTO catalog_admins VALUES('admin');
 INSERT INTO products(id,name,method,price,stock,points,active) VALUES('p','Test','direct',100,1,8,1);
 CREATE TABLE reservations(id TEXT PRIMARY KEY REFERENCES orders(id),expires INTEGER,reward INTEGER);
 CREATE TABLE proofs(id TEXT PRIMARY KEY REFERENCES orders(id),image BLOB);
 CREATE TABLE deliveries(id TEXT PRIMARY KEY REFERENCES orders(id));
 INSERT INTO admin_records(id,area,payload) VALUES('r','rewards','{"status":"Aktif","points":"5","stock":"1","name":"Test"}');
`)
const get=(sql,...args)=>db.prepare(sql).get(...args)
const run=(sql,...args)=>{if(db.prepare(sql).run(...args).changes!==1)throw Error('conflict')}
const atomic=fn=>(...args)=>{
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn(...args);db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
const reserve=atomic((actor,key,now)=>{
 const old=get('SELECT id FROM orders WHERE customer_id=? AND request_id=?',actor,key)
 if(old)return old.id
 const item=get("SELECT * FROM products WHERE id='p' AND active=1 AND method='direct'")
 run('UPDATE products SET stock=stock-1 WHERE id=? AND stock>0',item.id)
 const id=crypto.randomUUID()
 run('INSERT INTO orders(id,customer_id,request_id,total) VALUES(?,?,?,?)',id,actor,key,item.price)
 run('INSERT INTO order_items VALUES(?,?,?,1,?)',id,item.id,item.name,item.price)
 run('INSERT INTO reservations VALUES(?,?,?)',id,now+900,item.points)
 return id
})
const proof=atomic((actor,id,now,image)=>{
 run("INSERT INTO proofs SELECT o.id,? FROM orders o JOIN reservations r ON r.id=o.id WHERE o.id=? AND o.customer_id=? AND o.status='pending' AND r.expires>?",image,id,actor,now)
})
const confirm=atomic((actor,id,amount,ref,now)=>{
 if(!get('SELECT 1 FROM catalog_admins WHERE customer_id=?',actor))throw Error('denied')
 run("UPDATE orders SET status='paid' WHERE id=? AND total=? AND status='pending' AND EXISTS(SELECT 1 FROM reservations r JOIN proofs p USING(id) WHERE r.id=orders.id AND expires>?)",id,amount,now)
 run("INSERT INTO payments(id,order_id,provider_ref,amount,status) VALUES(?,?,?,?,'confirmed')",crypto.randomUUID(),id,ref,amount)
 const x=get('SELECT * FROM orders JOIN reservations USING(id) WHERE id=?',id)
 if(x.reward)run("INSERT INTO ledger(id,customer_id,reference,unit,amount) VALUES(?,?,?,'points',?)",crypto.randomUUID(),x.customer_id,'paid/'+id,x.reward)
})
const fulfill=atomic(id=>run("INSERT INTO deliveries SELECT id FROM orders WHERE id=? AND status='paid'",id))
const cancel=atomic((actor,id)=>{
 run("UPDATE orders SET status='cancelled' WHERE id=? AND customer_id=? AND status='pending'",id,actor)
 run('UPDATE products SET stock=stock+1 WHERE id=(SELECT product_id FROM order_items WHERE order_id=?)',id)
})
const balance=user=>get("SELECT coalesce(sum(amount),0) n FROM ledger WHERE customer_id=? AND unit='points'",user).n
const redeem=atomic((actor,key)=>{
 const gift=JSON.parse(get("SELECT payload FROM admin_records WHERE id='r' AND area='rewards'").payload)
 if(gift.status!=='Aktif'||gift.stock<1||balance(actor)<+gift.points)throw Error('unavailable')
 gift.stock=String(+gift.stock-1)
 run("UPDATE admin_records SET payload=? WHERE id='r'",JSON.stringify(gift))
 run("INSERT INTO reward_requests(id,customer_id,gift,name,cost,status) VALUES(?,?,'r',?,?,'pending')",key,actor,gift.name,+gift.points)
 run("INSERT INTO ledger(id,customer_id,reference,unit,amount) VALUES(?,?,?,'points',?)",crypto.randomUUID(),actor,'gift/'+key,-gift.points)
})
const reverse=atomic((actor,key)=>{
 run("UPDATE reward_requests SET status='cancelled' WHERE id=? AND status='pending' AND EXISTS(SELECT 1 FROM catalog_admins WHERE customer_id=?)",key,actor)
 run("UPDATE admin_records SET payload=json_set(payload,'$.stock',CAST(json_extract(payload,'$.stock')+1 AS TEXT)) WHERE id=(SELECT gift FROM reward_requests WHERE id=?)",key)
 run("INSERT INTO ledger(id,customer_id,reference,unit,amount) SELECT ?,customer_id,?,'points',cost FROM reward_requests WHERE id=?",crypto.randomUUID(),'return/'+key,key)
})
const first=reserve('a','first',0)
assert.equal(reserve('a','first',2),first)
assert.throws(()=>reserve('b','first',0))
assert.throws(()=>proof('b',first,10,new Uint8Array(1)))
assert.throws(()=>proof('a',first,900,new Uint8Array(1)))
assert.throws(()=>cancel('b',first))
cancel('a',first)
assert.throws(()=>cancel('a',first))
const id=reserve('a','second',10)
assert.throws(()=>fulfill(id))
proof('a',id,11,new Uint8Array(1))
for(const args of [['a',id,100,'ref',30],['admin',id,99,'ref',30],['admin',id,100,'ref',910]])assert.throws(()=>confirm(...args))
confirm('admin',id,100,'ref',40)
assert.throws(()=>confirm('admin',id,100,'another',41))
fulfill(id)
assert.throws(()=>fulfill(id))
assert.equal(balance('a'),8)
assert.throws(()=>redeem('b','gift'))
redeem('a','gift')
assert.throws(()=>redeem('a','gift'))
assert.equal(balance('a'),3)
assert.throws(()=>reverse('a','gift'))
reverse('admin','gift')
assert.throws(()=>reverse('admin','gift'))
assert.equal(balance('a'),8)
const refund=atomic((actor,id)=>{
 if(!get('SELECT 1 FROM catalog_admins WHERE customer_id=?',actor))throw Error('denied')
 const order=get('SELECT * FROM orders JOIN reservations USING(id) WHERE id=?',id)
 if(balance(order.customer_id)<order.reward)throw Error('review required')
 run("UPDATE orders SET status='refunded' WHERE id=? AND status='paid'",id)
 run("UPDATE payments SET status='refunded' WHERE order_id=? AND status='confirmed'",id)
 run("INSERT INTO ledger(id,customer_id,reference,unit,amount) VALUES(?,?,?,'points',?)",crypto.randomUUID(),order.customer_id,'refund/'+id,-order.reward)
 run('UPDATE products SET stock=stock+1 WHERE id=(SELECT product_id FROM order_items WHERE order_id=?)',id)
})
assert.throws(()=>refund('a',id))
refund('admin',id)
assert.throws(()=>refund('admin',id))
assert.throws(()=>fulfill(id))
assert.equal(balance('a'),0)
assert.equal(get("SELECT stock FROM products WHERE id='p'").stock,1)
// Independent settled purchase for approval and evidence access checks.
const nextId=reserve('b','approval',100)
proof('b',nextId,110,new Uint8Array([42]))
const readProof=(actor,order)=>get('SELECT image FROM proofs JOIN orders USING(id) WHERE id=? AND (customer_id=? OR EXISTS(SELECT 1 FROM catalog_admins WHERE customer_id=?))',order,actor,actor)?.image
assert.equal(readProof('a',nextId),undefined)
assert.deepEqual(readProof('admin',nextId),readProof('b',nextId))
assert.equal(readProof('b',nextId)[0],42)
confirm('admin',nextId,100,'ref-2',120)
redeem('b','second-gift')
const approve=atomic((actor,key)=>run("UPDATE reward_requests SET status='approved' WHERE id=? AND status='pending' AND EXISTS(SELECT 1 FROM catalog_admins WHERE customer_id=?)",key,actor))
assert.throws(()=>approve('a','second-gift'))
assert.throws(()=>approve('b','second-gift'))
approve('admin','second-gift')
assert.throws(()=>approve('admin','second-gift'))
assert.throws(()=>reverse('admin','second-gift'))
assert.throws(()=>refund('admin',nextId))
assert.equal(balance('b'),3)
assert.equal(get("SELECT status FROM reward_requests WHERE id='second-gift'").status,'approved')
assert.equal(get("SELECT status FROM orders WHERE id=?",nextId).status,'paid')
assert.equal(get('PRAGMA integrity_check').integrity_check,'ok')
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
db.close()
console.log('PASS SQLite-only reservation, expiration, proof ownership, settlement, fulfillment and reward reversals')
