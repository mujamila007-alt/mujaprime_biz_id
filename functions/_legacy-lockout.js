// Internal helpers only; no public route. All updates require current account version.
export const LOCK_MS=900000;
export const MAX_FAILURES=8;
function args(email,id,version,now){
 if(typeof email!=="string"||!email||email.length>320||typeof id!=="string"||!id||id.length>220||!Number.isSafeInteger(version)||version<1||!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-LOCK_MS)throw Error("Invalid auth state");
}
export async function recordLegacyFailure(db,email,id,version,now=Date.now()){
 args(email,id,version,now);
 return db.prepare("UPDATE muja_member_auth SET failed_attempts=CASE WHEN locked_until IS NOT NULL AND locked_until<=? THEN 1 ELSE failed_attempts+1 END,locked_until=CASE WHEN locked_until IS NOT NULL AND locked_until<=? THEN NULL WHEN failed_attempts+1>=8 THEN ? ELSE NULL END WHERE email=? AND registration_id=? AND session_version=? AND status='active' AND (locked_until IS NULL OR locked_until<=?) RETURNING failed_attempts,locked_until").bind(now,now,now+LOCK_MS,email,id,version,now).first();
}
export async function clearLegacyFailures(db,email,id,version,now=Date.now()){
 args(email,id,version,now);
 return db.prepare("UPDATE muja_member_auth SET failed_attempts=0,locked_until=NULL WHERE email=? AND registration_id=? AND session_version=? AND status='active' AND (locked_until IS NULL OR locked_until<=?) RETURNING session_version").bind(email,id,version,now).first();
}
