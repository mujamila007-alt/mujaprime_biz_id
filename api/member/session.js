import { getMemberPhoto } from '../db.js';
import { clearMemberSessionCookie, getMemberFirestore, getValidatedMemberSession, publicMemberProfile } from '../_member-auth.js';
export default async function handler(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
  res.setHeader('Cache-Control','no-store');
  try{
    const session=await getValidatedMemberSession(req);
    if(!session)return res.status(200).json({authenticated:false});
    const db=await getMemberFirestore(),snap=await db.collection('registrations').doc(session.registrationId).get();
    if(!snap.exists){res.setHeader('Set-Cookie',clearMemberSessionCookie());return res.status(200).json({authenticated:false});}
    const user=publicMemberProfile(snap.data(),session.registrationId);user.photo=await getMemberPhoto(session.registrationId);
    return res.status(200).json({authenticated:true,user});
  }catch(error){
    console.error('[member-session]',error?.code||error?.name||'error');
    return res.status(503).json({authenticated:false,error:'Layanan akun sedang tidak tersedia.'});
  }
}
