// Single-site architecture: legacy replica control is retired.
// No backend probes, credentials, database operations or failover imports.
export default function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");
 res.setHeader("X-Content-Type-Options","nosniff");
 return res.status(410).json({ok:false,code:"REPLICA_CONTROL_RETIRED",checkoutEnabled:false});
}
