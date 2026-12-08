import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};

const allPages = vercel.headers.find((rule) => rule.source === '/(.*)');
const header = (key: string) => allPages?.headers.find((h) => h.key === key)?.value;

describe('security headers in vercel.json', () => {
  it('sends the expected headers on every path', () => {
    expect(header('X-Content-Type-Options')).toBe('nosniff');
    expect(header('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(header('X-Frame-Options')).toBe('DENY');
    expect(header('Content-Security-Policy')).toContain("frame-ancestors 'none'");
  });

  it('allows each inline script of index.html by its hash', () => {
    // Edit the theme script in index.html → copy the new hash printed below into vercel.json.
    const scriptSrc = (header('Content-Security-Policy') ?? '')
      .split(';')
      .find((d) => d.trim().startsWith('script-src'));
    const inline = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(inline.length).toBeGreaterThan(0);
    for (const script of inline) {
      const hash = `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
      expect(scriptSrc).toContain(hash);
    }
  });

  it('keeps index.html in LF, which the hash depends on', () => {
    expect(indexHtml.includes('\r')).toBe(false);
  });
});
