import {readAdminToken} from "../_admin-auth.js";
export async function onRequestGet({request,env}){
 const headers={"Cache-Control":"no-store"};
 if(new URL(request.url).origin!=="https://www.mujaprime.biz.id"||!await readAdminToken(request,env))return Response.json({ok:false},{status:403,headers});
 return Response.json({ok:true,enabled:env.LEGACY_PASSWORD_RESET_ENABLED==="true",operational:false},{headers});
}
