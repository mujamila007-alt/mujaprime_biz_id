import {sessions} from './d1-session.mjs'
import {createClient} from '@libsql/client'
import {randomUUID} from 'node:crypto'
import {checkoutSteps} from './business.mjs'
import {stageURL} from './isolation.mjs'

export function connect(env=process.env){
 const url=stageURL(env)
 if(env.MP_ALLOW_STAGING_WRITES!=='yes'||!env.MP_TEST_TURSO_WRITE_TOKEN||
    env.MP_TEST_TURSO_WRITE_TOKEN===env.MP_TEST_TURSO_TOKEN)throw Error('writes disabled')
 return createClient({url:url.origin,authToken:env.MP_TEST_TURSO_WRITE_TOKEN})
}

async function atomic(client,run){
 const tx=await client.transaction('write')
 try{
  const value=await run(tx)
  await tx.commit()
  return value
 }catch(error){
  if(!tx.closed)await tx.rollback()
  throw error
 }finally{tx.close()}
}
async function one(db,sql,...args){
 return (await db.execute({sql,args})).rows[0]
}

// Server only. auth must be bound to the specific staging Firebase app.
export async function member(client,auth,token,{register=false,session,d1}={}){
 const project='mujaprime-cadangan'
 if(process.env.FIREBASE_AUTH_EMULATOR_HOST||auth.app.options.projectId!==project)throw Error('project')
 const claims=await auth.verifyIdToken(token,true)
 if(!Number.isSafeInteger(claims.exp)||claims.exp<=Date.now()/1000||claims.mp_staging!==true||claims.aud!==project||claims.iss!=='https://securetoken.google.com/'+project||
    !claims.uid||claims.sub!==claims.uid||claims.email_verified!==true||
    !['google.com','password'].includes(claims.firebase?.sign_in_provider))throw Error('identity')
 const subjects=claims.firebase.identities?.['google.com']
 const google=claims.firebase.sign_in_provider==='google.com'||subjects!==undefined
 async function checkSession(){
  if(!google)return
  if(!d1||!session||!Array.isArray(subjects)||subjects.length!==1||typeof subjects[0]!=='string')throw Error('session')
  const row=await sessions(d1).lookup(session)
  if(!row||row.google_sub!==subjects[0])throw Error('session')
  const allowed=await d1.prepare('SELECT user_id FROM mp_preview_members WHERE google_sub=? AND active=1').bind(row.google_sub).first()
  if(allowed?.user_id!==row.user_id)throw Error('session')
  return row.user_id
 }
 const bound=await checkSession()
 const find=db=>one(db,"SELECT users.id,active FROM identities JOIN users ON users.id=user_id WHERE provider='firebase' AND subject=?",claims.uid)
 let user=await find(client)
 if(!user&&register&&!google)user=await atomic(client,async tx=>{
  const found=await find(tx)
  if(found)return found
  const email=claims.email?.trim().toLowerCase()
  if(!email||await one(tx,'SELECT 1 FROM users WHERE lower(email)=?',email))throw Error('link required')
  const id=randomUUID()
  await tx.execute({sql:'INSERT INTO users(id,name,email) VALUES(?,?,?)',args:[id,String(claims.name||'Member').slice(0,100),email]})
  await tx.execute({sql:"INSERT INTO identities(provider,subject,user_id) VALUES('firebase',?,?)",args:[claims.uid,id]})
  return {id,active:1}
 })
 if(!user?.active)throw Error('access')
 const uid=user.id
 async function guard(){
  if(claims.exp<=Date.now()/1000)throw Error('expired')
  if(!google&&await one(client,"SELECT 1 FROM identities WHERE provider='google' AND user_id=?",uid))throw Error('binding')
  if(google&&(bound!==uid||await checkSession()!==uid||
    !await one(client,"SELECT 1 FROM identities WHERE provider='google' AND subject=? AND user_id=?",subjects[0],uid)))throw Error('binding')
 }
 // Request-scoped. Never retain a member object across HTTP requests.
 await guard()
 const guarded=fn=>async(...args)=>{await guard();return fn(...args)}
 return {
  cart:guarded(async()=> (await client.execute({sql:`SELECT product,qty,p.price,p.stock,p.active FROM cart_items c
    JOIN products p ON p.id=c.product JOIN users u ON u.id=c.user_id WHERE c.user_id=? AND u.active=1`,args:[uid]})).rows),
  setQuantity:guarded(async(product,qty)=>{
   if(!Number.isSafeInteger(qty)||qty<0||qty>100)throw Error('quantity')
   if(!qty)return atomic(client,async tx=>{
    if(!await one(tx,'SELECT 1 FROM users WHERE id=? AND active=1',uid))throw Error('access')
    await tx.execute({sql:'DELETE FROM cart_items WHERE user_id=? AND product=?',args:[uid,product]})
   })
   const result=await client.execute({sql:`INSERT INTO cart_items(user_id,product,qty)
    SELECT u.id,p.id,? FROM users u,products p WHERE u.id=? AND u.active=1 AND p.id=? AND p.active=1 AND p.kind='single' AND p.stock>=?
    ON CONFLICT(user_id,product) DO UPDATE SET qty=excluded.qty`,args:[qty,uid,product,qty]})
   if(!result.rowsAffected)throw Error('unavailable')
  }),
  order:guarded(id=>one(client,'SELECT o.id,amount,state FROM orders o JOIN users u ON u.id=o.user_id WHERE user_id=? AND o.id=? AND u.active=1',uid,id)),
  checkout:guarded(input=>atomic(client,async tx=>{
   const plan=checkoutSteps(uid,input)
   let step=plan.next()
   while(!step.done){
    const {sql,args,op}=step.value
    const result=await tx.execute({sql,args})
    step=plan.next(op==='get'?result.rows[0]:{changes:result.rowsAffected})
    if(step.done&&op==='run')await tx.execute({sql:'DELETE FROM cart_items WHERE user_id=? AND product=? AND qty=?',args:[uid,input.product,input.qty]})
   }
   return step.value
  }))
 }
}
