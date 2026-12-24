import {scrypt,timingSafeEqual} from "node:crypto";
import {Buffer} from "node:buffer";
// Internal only. No endpoint, session issuance, or database writes.
export async function classifyLegacyPassword(password,encoded){
 if(typeof password!=="string"||password.length<1||password.length>128||typeof encoded!=="string")return "unavailable";
 const match=/^scrypt\$16384\$8\$1\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{86})$/.exec(encoded);
 if(!match)return "unavailable";
 try{
 const salt=Buffer.from(match[1],"base64url"),expected=Buffer.from(match[2],"base64url");
 if(salt.length!==16||expected.length!==64||salt.toString("base64url")!==match[1]||expected.toString("base64url")!==match[2])return "unavailable";
 const actual=await new Promise((resolve,reject)=>scrypt(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024},(err,key)=>err?reject(err):resolve(key)));
 return timingSafeEqual(actual,expected)?"match":"mismatch";
 }catch{return "unavailable";}
}

export async function verifyLegacyPassword(password,encoded){return await classifyLegacyPassword(password,encoded)==="match";}
