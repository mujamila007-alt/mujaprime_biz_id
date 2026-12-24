import { readAdminToken } from "../_admin-auth.js";
import { tursoExecute } from "../_turso.js";

const tables = ["users","products","orders","identities","ledger","payment_events","cart_items","vouchers","categories","catalog_details","business_settings","legacy_archives","legacy_point_history","point_products"];
const reply = (body,status=200) => Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
export async function status(request,env,authenticate=readAdminToken,execute=tursoExecute){
  if(request.method!=="GET") return reply({ok:false,code:"METHOD_NOT_ALLOWED"},405);
  if(!await authenticate(request,env)) return reply({ok:false,code:"ADMIN_REQUIRED"},401);
  try {
    const url=new URL(env.TURSO_DATABASE_URL);
    if(url.protocol!=="libsql:" || !((hostname)=>hostname === "mujaprime-production-mujamila.aws-ap-southeast-1.turso.io")(url.hostname) || url.username || url.password || url.port || !["","/"].includes(url.pathname) || url.search || url.hash) return reply({ok:false,code:"DESTINATION_MISMATCH"},503);
    const results=await execute(env,tables.map(name=>({sql:"SELECT COUNT(*) AS n FROM "+name})));
    const counts={};
    for(const [i,name] of tables.entries()){
      const result=results[i];
      const cell=result?.response?.result?.rows?.[0]?.[0];
      const n=Number(cell?.value);
      if(result?.type!=="ok" || cell?.type!=="integer" || !Number.isSafeInteger(n) || n<0) throw Error("Invalid count");
      counts[name]=n;
    }
    return reply({ok:true,mode:"migration_pending",authoritative:false,checkoutEnabled:false,counts,identityReconciliationRequired:true,customerAccessEnabled:false});
  } catch {
    return reply({ok:false,code:"DESTINATION_UNAVAILABLE",authoritative:false},503);
  }
}
export const onRequest=({request,env})=>status(request,env);
