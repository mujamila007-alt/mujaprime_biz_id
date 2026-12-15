import test from 'node:test';
import assert from 'node:assert/strict';

process.env.AUTH_SECRET = 'muja-prime-member-auth-test-secret-2026';

const {
  hashMemberPassword, verifyMemberPassword, createMemberSession, readMemberSession,
  hashMemberSetupCode, verifyMemberSetupCode, memberSessionCookie, clearMemberSessionCookie
} = await import('../api/_member-auth.js');

test('password hashing uses a salted scrypt hash and verifies correctly', async () => {
  const first = await hashMemberPassword('password aman 2026');
  const second = await hashMemberPassword('password aman 2026');
  assert.notEqual(first, second);
  assert.ok(first.startsWith('scrypt' + '$' + '16384' + '$' + '8' + '$' + '1' + '$'));
  assert.equal(await verifyMemberPassword('password aman 2026', first), true);
  assert.equal(await verifyMemberPassword('password salah', first), false);
});

test('member session is signed and rejects tampering', () => {
  const token = createMemberSession('member@example.com', 'registration-123', 4);
  const req = { headers: { cookie: memberSessionCookie(token).split(';')[0] } };
  const session = readMemberSession(req);
  assert.equal(session.email, 'member@example.com');
  assert.equal(session.registrationId, 'registration-123');
  assert.equal(session.ver, 4);
  req.headers.cookie = memberSessionCookie(token + 'tampered').split(';')[0];
  assert.equal(readMemberSession(req), null);
  assert.match(clearMemberSessionCookie(), /Max-Age=0/);
});

test('legacy setup codes are HMAC-bound to the email and code', () => {
  const code = '12345678';
  const hash = hashMemberSetupCode('Member@Example.com', code);
  assert.equal(verifyMemberSetupCode('member@example.com', code, hash), true);
  assert.equal(verifyMemberSetupCode('other@example.com', code, hash), false);
  assert.equal(verifyMemberSetupCode('member@example.com', '87654321', hash), false);
});
