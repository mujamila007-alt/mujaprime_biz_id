// Internal evidence only. No route, authorization or automatic schema migration.
export async function storeReviewerProvenance(env,proof){
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true"||!env.DB)return false;
 const p=proof?.provenance;
 if(!p||p.version!==1||p.source!=="google-oidc"||typeof p.subjectDigest!=="string"||typeof p.nonceDigest!=="string"||!/^[0-9a-f]{64}$/.test(p.subjectDigest)||!/^[0-9a-f]{64}$/.test(p.nonceDigest)||!Number.isSafeInteger(p.verifiedAt)||p.verifiedAt<=0||Math.abs(Date.now()-p.verifiedAt)>300000)return false;
 try{
 const row=await env.DB.prepare("INSERT INTO muja_reviewer_provenance (nonce_digest,subject_digest,version,source,verified_at) VALUES (?,?,?,?,?) ON CONFLICT(nonce_digest) DO NOTHING RETURNING nonce_digest").bind(p.nonceDigest,p.subjectDigest,p.version,p.source,p.verifiedAt).first();
 return row?.nonce_digest===p.nonceDigest;
 }catch{return false;}
}
