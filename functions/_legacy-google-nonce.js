import {Buffer} from "node:buffer";
const digest=async s=>Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))).toString("hex");
const valid=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s);
export async function issueGoogleNonce(db,browserSecret,now=Date.now()){
 if(!valid(browserSecret))throw Error("Invalid browser secret");
 const nonce=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
 await db.prepare("INSERT INTO muja_google_nonce(nonce_hash,browser_hash,expires_at) VALUES(?,?,?)").bind(await digest(nonce),await digest(browserSecret),now+300000).run();
 return nonce;
}
export async function consumeGoogleNonce(db,nonce,browserSecret,now=Date.now()){
 if(!valid(nonce)||!valid(browserSecret))return false;
 const row=await db.prepare("DELETE FROM muja_google_nonce WHERE nonce_hash=? AND browser_hash=? AND expires_at>? RETURNING nonce_hash").bind(await digest(nonce),await digest(browserSecret),now).first();
 return !!row;
}
