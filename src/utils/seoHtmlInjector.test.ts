import assert from 'node:assert/strict';
import test from 'node:test';
import { injectRouteSeoHtml } from './seoHtmlInjector.ts';

const SAMPLE_HTML = `<!doctype html><html><head>
<title>Default</title>
<link id="canonical-link" rel="canonical" href="/" />
<meta id="meta-robots" name="robots" content="index, follow" />
<meta id="meta-description" name="description" content="old" />
<meta id="og-title" property="og:title" content="old" />
<meta id="og-description" property="og:description" content="old" />
<meta id="og-url" property="og:url" content="/" />
<meta id="og-image" property="og:image" content="/old.jpg" />
<meta id="twitter-title" name="twitter:title" content="old" />
</head><body></body></html>`;

test('injectRouteSeoHtml updates route meta for /cv cleanly', () => {
  const out = injectRouteSeoHtml(SAMPLE_HTML, '/cv', {}, 'https://thuanle.dev');
  assert.match(out, /<title>.*CV.*<\/title>/i);
  assert.match(out, /id="canonical-link"[^>]*href="https:\/\/thuanle\.dev\/cv"/);
  assert.match(out, /id="og-image"[^>]*content="https:\/\/thuanle\.dev\/og-cover\.jpg\?v=2"/);
});

test('injectRouteSeoHtml generates live room invite card for /game?play=tienlen&room=AB12CD', () => {
  const out = injectRouteSeoHtml(
    SAMPLE_HTML,
    '/game',
    { play: 'tienlen', room: 'ab12cd' },
    'https://thuanle.dev'
  );
  assert.match(out, /#AB12CD/);
  assert.match(out, /Tiến Lên Miền Nam Online/);
  assert.match(out, /id="og-title"[^>]*content="Mời vào phòng #AB12CD/);
});

test('injectRouteSeoHtml escapes dangerous characters in room query', () => {
  const out = injectRouteSeoHtml(
    SAMPLE_HTML,
    '/game',
    { play: 'chess', room: '"><script>' },
    'https://thuanle.dev'
  );
  assert.ok(!out.includes('<script>'));
});

test('injectRouteSeoHtml marks unknown routes as noindex, nofollow', () => {
  const out = injectRouteSeoHtml(SAMPLE_HTML, '/khong-ton-tai-abc', {}, 'https://thuanlevan.vercel.app');
  assert.match(out, /id="meta-robots"[^>]*content="noindex, nofollow"/);
  assert.match(out, /<title>.*404.*<\/title>/);
});

test('injectRouteSeoHtml marks valid routes as index, follow', () => {
  const out = injectRouteSeoHtml(SAMPLE_HTML, '/chronos', {}, 'https://thuanlevan.vercel.app');
  assert.match(out, /id="meta-robots"[^>]*content="index, follow"/);
});
