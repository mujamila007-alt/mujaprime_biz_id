import { OAuth2Client } from 'google-auth-library';
import { createHmac } from 'node:crypto';

const client = new OAuth2Client();

export function googleClientId() {
  const id = (process.env.GOOGLE_CLIENT_ID || '').trim();
  return /^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(id) ? id : '';
}

export async function googleIdentity(req, credential, verifier = client) {
  const audience = googleClientId();
  if (!audience || req.headers.origin !== 'https://' + req.headers.host ||
      req.headers['x-muja-google'] !== '1' || typeof credential !== 'string' ||
      !credential || credential.length > 8192) return null;
  const ticket = await verifier.verifyIdToken({idToken:credential, audience});
  const p = ticket.getPayload();
  if (!p?.sub || !p.email || p.email_verified !== true || !(p.exp > Date.now()/1000)) return null;
  return {email:p.email, sub:p.sub, name:typeof p.name==='string'?p.name.slice(0,80):''};
}

// Invalidate the link on password reset, even when reading a replica.
export function googleBinding(row, sub) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 24) throw new Error('Missing session secret');
  return createHmac('sha256',secret)
    .update(JSON.stringify(['google-member-v1',row.registration_id,row.password_hash,sub]))
    .digest('hex');
}

// D1 requires a scrypt hash. This server-only value exceeds the password
// input limit and allows a retry of an interrupted reservation for the same Google subject.
export function googleReservationKey(identity) {
  const secret=process.env.AUTH_SECRET;
  if(!secret || secret.length<24)throw new Error('Missing session secret');
  return 'google:'+createHmac('sha512',secret)
    .update(JSON.stringify(['member-reservation',identity.sub,identity.email]))
    .digest('hex');
}
