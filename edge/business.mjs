import {resolveSession} from './session.mjs'
import {checkoutSteps} from '../lab/business.mjs'

// Internal only. Principal comes from a validated session, never from the body.
export async function transact(client,d1,sessionToken,input){
  const userId=(await resolveSession(d1,sessionToken))?.user_id
  if(!userId||typeof input.product!=='string'||!input.product||
    (input.voucher!=null&&typeof input.voucher!=='string'))throw Error('Rejected')
  const tx=await client.transaction('write')
  try{
    const run=(sql,...args)=>tx.execute({sql,args})
    const owner=await run('SELECT id FROM users WHERE active=1 AND id=?',userId)
    if(!owner.rows.length)throw Error('Unbound')
    let value
    if(input.action==='cart'){
      const qty=input.qty
      if(!Number.isSafeInteger(qty)||qty<0||qty>100)throw Error('Rejected')
      if(qty===0)await run('DELETE FROM cart_items WHERE user_id=? AND product=?',userId,input.product)
      else{
        const result=await run(`INSERT INTO cart_items(user_id,product,qty)
          SELECT ?,id,? FROM products WHERE id=? AND kind='single' AND stock>=? AND active=1
          AND (parent IS NULL OR parent IN (SELECT id FROM products WHERE active=1))
          ON CONFLICT(user_id,product) DO UPDATE SET qty=excluded.qty`,userId,qty,input.product,qty)
        if(result.rowsAffected!==1)throw Error('Unavailable')
      }
      value=qty
    }else if(input.action==='checkout'){
      const steps=checkoutSteps(userId,input)
      let step=steps.next(),created=false
      while(!step.done){
        const {sql,args,op}=step.value
        if(op==='run')created=true
        const result=await tx.execute({sql,args})
        step=steps.next(op==='get'?result.rows[0]:{changes:result.rowsAffected})
      }
      if(created){
        const ok=await run(`SELECT id FROM products WHERE id=? AND
          (parent IS NULL OR parent IN (SELECT id FROM products WHERE active=1))`,input.product)
        if(!ok.rows.length)throw Error('Parent inactive')
        await run('DELETE FROM cart_items WHERE user_id=? AND product=? AND qty=?',userId,input.product,input.qty)
      }
      value=step.value
    }else throw Error('Action')
    if((await resolveSession(d1,sessionToken))?.user_id!==userId)throw Error('Revoked')
    await tx.commit()
    return value
  }catch(e){if(!tx.closed)await tx.rollback();throw e}
  finally{tx.close()}
}
