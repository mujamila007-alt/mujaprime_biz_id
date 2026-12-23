import { readAdminToken } from "../_admin-auth.js";
import { tursoExecute } from "../_turso.js";

const statements = [
"CREATE TABLE IF NOT EXISTS muja_collections (name TEXT PRIMARY KEY NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch())) STRICT",
"CREATE TABLE IF NOT EXISTS muja_documents (collection_name TEXT NOT NULL REFERENCES muja_collections(name), document_id TEXT NOT NULL, data TEXT NOT NULL CHECK (json_valid(data) AND json_type(data) = 'object'), version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0), created_at INTEGER NOT NULL DEFAULT (unixepoch()), updated_at INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY (collection_name, document_id)) STRICT",
"CREATE INDEX IF NOT EXISTS idx_muja_documents_collection_updated ON muja_documents(collection_name, updated_at DESC)",
"CREATE TABLE IF NOT EXISTS muja_images (collection_name TEXT NOT NULL, document_id TEXT NOT NULL, field_name TEXT NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY (collection_name, document_id, field_name), FOREIGN KEY (collection_name, document_id) REFERENCES muja_documents(collection_name, document_id) ON DELETE CASCADE) STRICT",
"CREATE TABLE IF NOT EXISTS muja_migration_checkpoints (source TEXT PRIMARY KEY NOT NULL, last_collection TEXT, last_document_id TEXT, documents_copied INTEGER NOT NULL DEFAULT 0 CHECK (documents_copied >= 0), images_copied INTEGER NOT NULL DEFAULT 0 CHECK (images_copied >= 0), source_fingerprint TEXT, completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)), updated_at INTEGER NOT NULL DEFAULT (unixepoch())) STRICT",
"CREATE INDEX IF NOT EXISTS idx_muja_documents_json_email ON muja_documents(collection_name, json_extract(data, '$.email'))"
];
export async function onRequest({request,env}) {
  const headers={"Cache-Control":"no-store, max-age=0"};
  const reply=(body,status=200)=>Response.json(body,{status,headers});
  if(request.method!=="POST")return reply({error:"Method not allowed"},405);
  const origin=request.headers.get("Origin");
  if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origin tidak diizinkan."},403);
  if(!await readAdminToken(request,env))return reply({error:"Silakan login admin."},401);
  try{
    const results=await tursoExecute(env,statements.map(sql=>({sql})));
    return reply({ok:true,createdOrVerified:statements.length,results:results.length,mode:"additive",dataChanged:false,message:"Fondasi penyimpanan dokumen siap. Belum ada data pelanggan yang dipindahkan dan API produksi belum dialihkan."});
  }catch(error){
    console.error("[turso-prepare]",error?.message||"error");
    return reply({ok:false,error:error?.message||"Persiapan Turso gagal"},503);
  }
}
