import {createHmac,timingSafeEqual} from "node:crypto";
import {Buffer} from "node:buffer";
export function historicalGoogleSecret(env){
 const secret=env.LEGACY_GOOGLE_BINDING_SECRET ?? env.AUTH_SECRET;
 return typeof secret==="string"&&secret.length>=24?secret:null;
}
export function legacyGoogleBinding(env,row,sub){
 const secret=historicalGoogleSecret(env);
 if(!secret||!row?.registration_id||!row?.password_hash||typeof sub!=="string"||!sub||sub.length>255)throw Error("Invalid binding input");
 return createHmac("sha256",secret).update(JSON.stringify(["google-member-v1",row.registration_id,row.password_hash,sub])).digest("hex");
}
// Identity must originate from a verified Google ID token, not client JSON.
export function matchesLegacyGoogleBinding(env,row,verifiedIdentity,stored){
 try{
 if(row.status!=="active"||verifiedIdentity.email_verified!==true||typeof verifiedIdentity.email!=="string"||verifiedIdentity.email.trim().toLowerCase()!==row.email||! /^[a-f0-9]{64}$/.test(stored))return false;
 return timingSafeEqual(Buffer.from(stored,"hex"),Buffer.from(legacyGoogleBinding(env,row,verifiedIdentity.sub),"hex"));
 }catch{return false;}
}
