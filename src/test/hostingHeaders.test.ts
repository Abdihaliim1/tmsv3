// @vitest-environment node
import { readFileSync } from 'node:fs';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { expect, it } from 'vitest';
import applyHeaders from 'superstatic/lib/middleware/headers.js';

// Exercise the Hosting emulator's actual header middleware without opening a port.
function headers(url: string) {
  const req = Object.assign(new IncomingMessage(new Socket()), {
    url, superstatic: JSON.parse(readFileSync('firebase.json', 'utf8')).hosting,
  });
  const res = new ServerResponse(req);
  applyHeaders({})(req, res, () => res.writeHead(200));
  return res.getHeaders();
}

it.each(['/', '/index.html', '/reports/ifta?q=1', '/loads/42'])('protects the app shell on %s', url => {
  const h = headers(url);
  expect(h['cache-control']).toContain('no-store');
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(h['strict-transport-security']).toContain('max-age=31536000');
  expect(h['x-frame-options']).toBe('DENY');
  const csp = String(h['content-security-policy']);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toMatch(/script-src 'self'[^;]*;/);
  expect(csp).not.toMatch(/script-src [^;]*'unsafe-(inline|eval)'/);
  expect(csp).toMatch(/connect-src [^;]*https:\/\/firestore\.googleapis\.com/);
});

it('reserves immutable cache for fingerprinted Vite assets', () => {
  for (const path of ['/assets/index-6aZ3PQ_q.js', '/assets/style-7xdRm45K.css']) {
    expect(headers(path)['cache-control']).toContain('immutable');
    expect(headers(path)['x-content-type-options']).toBe('nosniff');
  }
  for (const path of ['/assets/app.js', '/assets/css/design-system.css', '/images/logo.png']) {
    expect(headers(path)['cache-control']).toContain('no-store');
  }
});
