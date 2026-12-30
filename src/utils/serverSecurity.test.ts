import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSecurityHeaders,
  CONTENT_SECURITY_POLICY,
  csvEscapeSafe,
  isAllowedWsOrigin,
  isStaticAssetRequestPath,
  maskEmailForPublic,
  resolveClientIp,
  signWorkspaceSession,
  verifyWorkspaceSession,
  WORKSPACE_SESSION_TTL_MS,
} from './serverSecurity.ts';

test('csvEscapeSafe neutralizes formula injection strings and preserves numeric values', () => {
  assert.equal(csvEscapeSafe('=HYPERLINK("https://evil.example","Click")'), '"\'=HYPERLINK(""https://evil.example"",""Click"")"');
  assert.equal(csvEscapeSafe('+cmd|\' /C calc\'!A0'), "'+cmd|' /C calc'!A0");
  assert.equal(csvEscapeSafe('-1+1'), "'-1+1");
  assert.equal(csvEscapeSafe('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(csvEscapeSafe('\t=1+1'), "'\t=1+1");
  assert.equal(csvEscapeSafe('\r+1+1'), '"\'\r+1+1"');
  assert.equal(csvEscapeSafe('normal, "quoted" text'), '"normal, ""quoted"" text"');
  assert.equal(csvEscapeSafe(-15), '-15');
  assert.equal(csvEscapeSafe(0), '0');
  assert.equal(csvEscapeSafe(42), '42');
});

test('maskEmailForPublic masks local part cleanly', () => {
  assert.equal(maskEmailForPublic('thuanlevan72@gmail.com'), 'th***@gmail.com');
  assert.equal(maskEmailForPublic('ab@example.com'), 'a***@example.com');
  assert.equal(maskEmailForPublic('x@example.com'), 'x***@example.com');
  assert.equal(maskEmailForPublic('invalid'), '***');
});

test('buildSecurityHeaders returns baseline headers, conditional HSTS, and CSP for HTML only', () => {
  const httpPage = buildSecurityHeaders({ isHttps: false, isApi: false });
  assert.equal(httpPage['X-Content-Type-Options'], 'nosniff');
  assert.equal(httpPage['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(httpPage['Permissions-Policy'], 'camera=(), geolocation=(), payment=(), usb=()');
  assert.equal(httpPage['X-Frame-Options'], 'SAMEORIGIN');
  assert.equal(httpPage['Strict-Transport-Security'], undefined);
  assert.equal(httpPage['Content-Security-Policy'], CONTENT_SECURITY_POLICY);

  const httpsApi = buildSecurityHeaders({ isHttps: true, isApi: true });
  assert.equal(httpsApi['Strict-Transport-Security'], 'max-age=31536000; includeSubDomains');
  assert.equal(httpsApi['Content-Security-Policy'], undefined);
});

test('signWorkspaceSession and verifyWorkspaceSession round-trip, deduplicate, and reject tampering/expiry', () => {
  const secret = 'test-workspace-secret-abcdef-123456';
  const now = 1_700_000_000_000;
  const manyIds = Array.from({ length: 30 }, (_, i) => `usr-test-${i}`);
  const token = signWorkspaceSession(['usr-alpha', 'usr-alpha', 'bad id!', ...manyIds], secret, now);
  const verified = verifyWorkspaceSession(token, secret, now + 1000);
  assert.equal(verified[0], 'usr-alpha');
  assert.ok(verified.length <= 24);
  assert.equal(new Set(verified).size, verified.length);

  // Tampered signature
  assert.deepEqual(verifyWorkspaceSession(`${token}x`, secret, now + 1000), []);
  // Wrong secret
  assert.deepEqual(verifyWorkspaceSession(token, 'wrong-secret', now + 1000), []);
  // Expired
  assert.deepEqual(verifyWorkspaceSession(token, secret, now + WORKSPACE_SESSION_TTL_MS), []);
  // Tampered payload
  const parts = token.split('.');
  const fakePayload = Buffer.from(
    JSON.stringify({ v: 1, ids: ['victim-user'], iat: now, exp: now + 999999 })
  ).toString('base64url');
  assert.deepEqual(verifyWorkspaceSession(`${parts[0]}.${fakePayload}.${parts[2]}`, secret, now), []);
  // Malformed
  assert.deepEqual(verifyWorkspaceSession(undefined, secret, now), []);
});

test('isAllowedWsOrigin allows same-origin, loopback, and non-browser clients; blocks cross-origin', () => {
  assert.equal(isAllowedWsOrigin(undefined, 'thuanlevan.vercel.app'), true);
  assert.equal(isAllowedWsOrigin('', 'thuanlevan.vercel.app'), true);
  assert.equal(isAllowedWsOrigin('https://thuanlevan.vercel.app', 'thuanlevan.vercel.app'), true);
  assert.equal(isAllowedWsOrigin('http://localhost:3000', '127.0.0.1:3199'), true);
  assert.equal(isAllowedWsOrigin('https://evil.example', 'thuanlevan.vercel.app'), false);
  assert.equal(isAllowedWsOrigin('https://evil.example', 'localhost:3000'), false);
  assert.equal(isAllowedWsOrigin('not-a-url', 'localhost:3000'), false);
  assert.equal(isAllowedWsOrigin('https://thuanlevan.vercel.app', undefined), false);
});

test('resolveClientIp ignores X-Forwarded-For unless trustProxy is true', () => {
  assert.equal(
    resolveClientIp({
      forwardedFor: '1.2.3.4, 5.6.7.8',
      remoteAddress: '10.0.0.9',
      trustProxy: false,
    }),
    '10.0.0.9'
  );
  assert.equal(
    resolveClientIp({
      forwardedFor: '1.2.3.4, 5.6.7.8',
      remoteAddress: '10.0.0.9',
      trustProxy: true,
    }),
    '1.2.3.4'
  );
  assert.equal(
    resolveClientIp({
      forwardedFor: ['9.9.9.9, 8.8.8.8'],
      remoteAddress: '10.0.0.9',
      trustProxy: true,
    }),
    '9.9.9.9'
  );
  assert.equal(resolveClientIp({ trustProxy: false }), 'unknown');
});

test('isStaticAssetRequestPath identifies static asset paths and leaves SPA routes untouched', () => {
  assert.equal(isStaticAssetRequestPath('/assets/index-BMNAo0dp.js'), true);
  assert.equal(isStaticAssetRequestPath('/assets/index-DlBPYCTK.css'), true);
  assert.equal(isStaticAssetRequestPath('/audio/piano/C4.mp3'), true);
  assert.equal(isStaticAssetRequestPath('/fonts/DejaVuSans.ttf'), true);
  assert.equal(isStaticAssetRequestPath('/src/assets/images/foo.webp'), true);
  assert.equal(isStaticAssetRequestPath('/sw.js'), true);
  assert.equal(isStaticAssetRequestPath('/version.json'), true);
  assert.equal(isStaticAssetRequestPath('/og-cover.jpg?v=2'), true);

  assert.equal(isStaticAssetRequestPath('/'), false);
  assert.equal(isStaticAssetRequestPath('/cv'), false);
  assert.equal(isStaticAssetRequestPath('/studio'), false);
  assert.equal(isStaticAssetRequestPath('/trien-lam'), false);
  assert.equal(isStaticAssetRequestPath('/game'), false);
  assert.equal(isStaticAssetRequestPath('/chronos'), false);
  assert.equal(isStaticAssetRequestPath('/khong-ton-tai-404'), false);
});
