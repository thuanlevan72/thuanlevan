import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_MS,
  DEFAULT_ADMIN_EMAIL,
  extractAdminTokenFromHeaders,
  extractByokKeyFromHeaders,
  getAllowedAdminEmails,
  isAllowedAdminEmail,
  parseCookieHeader,
  resolveAiExecutionKeys,
  signAdminSessionToken,
  verifyAdminPasscode,
  verifyAdminSessionToken,
  verifyGoogleIdToken,
} from './aiAuth.ts';

const TEST_ENV = {
  ADMIN_SESSION_SECRET: 'super-secret-for-unit-tests-only-123456',
  GEMINI_API_KEY: 'server-gemini-key-secret-value-0001',
  GEMINI_API_KEY_BACKUP: 'server-gemini-key-backup-value-0002',
};

const TEST_SERVER_KEYS = [TEST_ENV.GEMINI_API_KEY, TEST_ENV.GEMINI_API_KEY_BACKUP];

test('getAllowedAdminEmails defaults to thuanlevan72@gmail.com and supports comma list', () => {
  assert.deepEqual(getAllowedAdminEmails({}), [DEFAULT_ADMIN_EMAIL]);
  assert.equal(isAllowedAdminEmail('THUANLEVAN72@GMAIL.COM', {}), true);
  assert.equal(isAllowedAdminEmail('other@gmail.com', {}), false);

  const customEnv = { ADMIN_EMAILS: ' Admin@Example.com, second@example.com , ' };
  assert.deepEqual(getAllowedAdminEmails(customEnv), ['admin@example.com', 'second@example.com']);
  assert.equal(isAllowedAdminEmail('admin@example.com', customEnv), true);
  assert.equal(isAllowedAdminEmail('thuanlevan72@gmail.com', customEnv), false);
});

test('signAdminSessionToken and verifyAdminSessionToken round-trip and reject tampering/expiry', () => {
  const now = 1_700_000_000_000;
  const signed = signAdminSessionToken(
    { email: 'ThuanLeVan72@gmail.com', name: 'Thuận Lê', picture: 'https://example.com/a.png' },
    TEST_ENV,
    now
  );
  assert.ok(signed);
  assert.equal(signed.expiresAt, now + ADMIN_SESSION_TTL_MS);

  const verified = verifyAdminSessionToken(signed.token, TEST_ENV, now + 1000);
  assert.ok(verified);
  assert.equal(verified.email, DEFAULT_ADMIN_EMAIL);
  assert.equal(verified.name, 'Thuận Lê');

  // Expired
  assert.equal(verifyAdminSessionToken(signed.token, TEST_ENV, signed.expiresAt), null);
  // Tampered signature
  assert.equal(verifyAdminSessionToken(`${signed.token}x`, TEST_ENV, now + 1000), null);
  // Tampered payload
  const parts = signed.token.split('.');
  const fakePayload = Buffer.from(
    JSON.stringify({ v: 1, email: DEFAULT_ADMIN_EMAIL, iat: now, exp: now + 99999999 })
  ).toString('base64url');
  assert.equal(verifyAdminSessionToken(`${parts[0]}.${fakePayload}.${parts[2]}`, TEST_ENV, now), null);
  // Wrong secret
  assert.equal(
    verifyAdminSessionToken(signed.token, { ADMIN_SESSION_SECRET: 'different-secret' }, now),
    null
  );
  // Non-admin email cannot be signed
  assert.equal(signAdminSessionToken({ email: 'stranger@gmail.com' }, TEST_ENV, now), null);
});

test('signing and verifying fail closed when no secret or gemini key is configured', () => {
  assert.equal(signAdminSessionToken({ email: DEFAULT_ADMIN_EMAIL }, {}), null);
  assert.equal(verifyAdminSessionToken('chronos-admin-v1.abc.def', {}), null);
});

test('parseCookieHeader and extractAdminTokenFromHeaders prefer x-admin-token over cookie', () => {
  const parsed = parseCookieHeader(`foo=bar; ${ADMIN_COOKIE_NAME}=tok%2E123; baz=qux`);
  assert.equal(parsed[ADMIN_COOKIE_NAME], 'tok.123');
  assert.equal(
    extractAdminTokenFromHeaders({
      Cookie: `${ADMIN_COOKIE_NAME}=from-cookie`,
      'X-Admin-Token': 'from-header',
    }),
    'from-header'
  );
  assert.equal(
    extractAdminTokenFromHeaders({ cookie: `${ADMIN_COOKIE_NAME}=from-cookie` }),
    'from-cookie'
  );
});

test('extractByokKeyFromHeaders validates length and rejects whitespace', () => {
  assert.equal(extractByokKeyFromHeaders({ 'x-gemini-api-key': 'short' }), null);
  assert.equal(extractByokKeyFromHeaders({ 'x-gemini-api-key': 'valid_key_with space_12345' }), null);
  assert.equal(
    extractByokKeyFromHeaders({ 'x-gemini-api-key': '  AIzaSyTestPersonalKey_123456  ' }),
    'AIzaSyTestPersonalKey_123456'
  );
});

test('verifyAdminPasscode returns false when unset and validates securely when set', () => {
  assert.equal(verifyAdminPasscode('anything', {}), false);
  const env = { ADMIN_PASSCODE: 'MyStrongPass!2026' };
  assert.equal(verifyAdminPasscode('MyStrongPass!2026', env), true);
  assert.equal(verifyAdminPasscode('wrong', env), false);
  assert.equal(verifyAdminPasscode('', env), false);
});

test('verifyGoogleIdToken handles valid admin, non-admin 403, wrong aud 401, unverified email 401, expired 401', async () => {
  const now = 1_700_000_000_000;
  const futureExp = Math.floor((now + 3600_000) / 1000);
  const pastExp = Math.floor((now - 60_000) / 1000);
  const clientId = '123456.apps.googleusercontent.com';
  const fakeCred = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.fake.signature';

  const makeFetch = (status: number, body: unknown): typeof fetch =>
    (async () => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    })) as unknown as typeof fetch;

  // Missing client id
  const missingCfg = await verifyGoogleIdToken(fakeCred, '', TEST_ENV, makeFetch(200, {}), now);
  assert.equal(missingCfg.ok, false);
  assert.equal(missingCfg.status, 503);

  // Valid admin
  const ok = await verifyGoogleIdToken(
    fakeCred,
    clientId,
    TEST_ENV,
    makeFetch(200, {
      aud: clientId,
      iss: 'https://accounts.google.com',
      email: DEFAULT_ADMIN_EMAIL,
      email_verified: 'true',
      exp: String(futureExp),
      name: 'Thuận Lê',
    }),
    now
  );
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.email, DEFAULT_ADMIN_EMAIL);
    assert.equal(ok.name, 'Thuận Lê');
  }

  // Non-admin email -> 403
  const forbidden = await verifyGoogleIdToken(
    fakeCred,
    clientId,
    TEST_ENV,
    makeFetch(200, {
      aud: clientId,
      iss: 'https://accounts.google.com',
      email: 'random@gmail.com',
      email_verified: true,
      exp: futureExp,
    }),
    now
  );
  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.status, 403);

  // Wrong aud -> 401
  const wrongAud = await verifyGoogleIdToken(
    fakeCred,
    clientId,
    TEST_ENV,
    makeFetch(200, {
      aud: 'other-client.apps.googleusercontent.com',
      iss: 'https://accounts.google.com',
      email: DEFAULT_ADMIN_EMAIL,
      email_verified: true,
      exp: futureExp,
    }),
    now
  );
  assert.equal(wrongAud.ok, false);
  assert.equal(wrongAud.status, 401);

  // Unverified email -> 401
  const unverified = await verifyGoogleIdToken(
    fakeCred,
    clientId,
    TEST_ENV,
    makeFetch(200, {
      aud: clientId,
      iss: 'https://accounts.google.com',
      email: DEFAULT_ADMIN_EMAIL,
      email_verified: 'false',
      exp: futureExp,
    }),
    now
  );
  assert.equal(unverified.ok, false);
  assert.equal(unverified.status, 401);

  // Expired -> 401
  const expired = await verifyGoogleIdToken(
    fakeCred,
    clientId,
    TEST_ENV,
    makeFetch(200, {
      aud: clientId,
      iss: 'https://accounts.google.com',
      email: DEFAULT_ADMIN_EMAIL,
      email_verified: 'true',
      exp: pastExp,
    }),
    now
  );
  assert.equal(expired.ok, false);
  assert.equal(expired.status, 401);
});

test('resolveAiExecutionKeys enforces Admin-or-BYOK and never leaks server keys to BYOK', () => {
  const now = 1_700_000_000_000;
  const adminSigned = signAdminSessionToken({ email: DEFAULT_ADMIN_EMAIL }, TEST_ENV, now);
  assert.ok(adminSigned);

  // 1. Unauthenticated without BYOK -> 401 AI_AUTH_REQUIRED
  const unauth = resolveAiExecutionKeys({
    headers: {},
    env: TEST_ENV,
    serverKeys: TEST_SERVER_KEYS,
    nowMs: now,
  });
  assert.equal(unauth.ok, false);
  if (!unauth.ok) {
    assert.equal(unauth.status, 401);
    assert.equal(unauth.code, 'AI_AUTH_REQUIRED');
  }

  // 2. Invalid admin token without BYOK -> 401
  const badTok = resolveAiExecutionKeys({
    headers: { 'x-admin-token': 'invalid.token.here' },
    env: TEST_ENV,
    serverKeys: TEST_SERVER_KEYS,
    nowMs: now,
  });
  assert.equal(badTok.ok, false);
  if (!badTok.ok) assert.equal(badTok.status, 401);

  // 3. Valid admin token -> uses serverKeys
  const adminOk = resolveAiExecutionKeys({
    headers: { cookie: `${ADMIN_COOKIE_NAME}=${encodeURIComponent(adminSigned.token)}` },
    env: TEST_ENV,
    serverKeys: TEST_SERVER_KEYS,
    nowMs: now + 1000,
  });
  assert.equal(adminOk.ok, true);
  if (adminOk.ok) {
    assert.equal(adminOk.authMode, 'admin');
    assert.deepEqual(adminOk.apiKeys, TEST_SERVER_KEYS);
  }

  // 4. Unauthenticated with BYOK -> ONLY personal key (never server keys)
  const personalKey = 'AIzaSyPersonalUserKey_987654321';
  const byokOk = resolveAiExecutionKeys({
    headers: { 'x-gemini-api-key': personalKey },
    env: TEST_ENV,
    serverKeys: TEST_SERVER_KEYS,
    nowMs: now,
  });
  assert.equal(byokOk.ok, true);
  if (byokOk.ok) {
    assert.equal(byokOk.authMode, 'byok');
    assert.deepEqual(byokOk.apiKeys, [personalKey]);
  }

  // 5. Admin explicitly choosing BYOK mode -> ONLY personal key
  const adminByokOverride = resolveAiExecutionKeys({
    headers: {
      'x-admin-token': adminSigned.token,
      'x-ai-auth-mode': 'byok',
      'x-gemini-api-key': personalKey,
    },
    env: TEST_ENV,
    serverKeys: TEST_SERVER_KEYS,
    nowMs: now,
  });
  assert.equal(adminByokOverride.ok, true);
  if (adminByokOverride.ok) {
    assert.equal(adminByokOverride.authMode, 'byok');
    assert.deepEqual(adminByokOverride.apiKeys, [personalKey]);
  }

  // 6. Explicit BYOK mode with missing/invalid key -> 401 (never falls back to admin token / server key)
  const adminByokMissing = resolveAiExecutionKeys({
    headers: {
      'x-admin-token': adminSigned.token,
      'x-ai-auth-mode': 'byok',
      'x-gemini-api-key': 'too-short',
    },
    env: TEST_ENV,
    serverKeys: TEST_SERVER_KEYS,
    nowMs: now,
  });
  assert.equal(adminByokMissing.ok, false);
  if (!adminByokMissing.ok) assert.equal(adminByokMissing.status, 401);
});
