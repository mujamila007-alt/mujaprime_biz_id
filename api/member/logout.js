import { clearMemberSessionCookie, getMemberPool, getValidatedMemberSession } from '../_member-auth.js';
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  res.setHeader('Cache-Control','no-store');
  try{
    const session=await getValidatedMemberSession(req);
    if(session)await getMemberPool().query('UPDATE muja_member_auth SET session_version=session_version+1 WHERE email=$1',[session.email]);
  }catch(error){console.error('[member-logout]',error?.code||error?.name||'error');}
  res.setHeader('Set-Cookie',clearMemberSessionCookie());
  return res.status(200).json({ok:true});
}
