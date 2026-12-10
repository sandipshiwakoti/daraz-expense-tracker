/**
 * Guarantees anyone can check: run `npm test`. These read the source itself,
 * so a change that adds network access, form posts, remote code or HTML
 * injection fails the build.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allowedPage, BlockedUrlError, clickNextPage, safeImageUrl } from '../lib/daraz/guard';

const ROOT = process.cwd();
const files: string[] = [];
for (const dir of ['lib', 'entrypoints', 'components']) {
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|html)$/.test(f)) files.push(p);
    }
  };
  walk(join(ROOT, dir));
}
const source = files.map((f) => ({ file: relative(ROOT, f), text: readFileSync(f, 'utf8') }));

/** Files matching `re`, except those listed as allowed. */
const offenders = (re: RegExp, allowed: string[] = []) =>
  source.filter((s) => !allowed.includes(s.file) && re.test(s.text)).map((s) => s.file);

describe('source rules', () => {
  it('only the guard makes network requests', () => {
    // daraz-net.content.ts wraps Daraz's own fetch to read its responses; it never starts a request.
    expect(offenders(/\bfetch\s*\(/, ['lib/daraz/guard.ts', 'entrypoints/daraz-net.content.ts'])).toEqual([]);
  });

  it('never sends data: no POST/PUT/PATCH/DELETE, beacons, sockets or new XHRs', () => {
    expect(offenders(/method\s*:\s*['"`](?:POST|PUT|PATCH|DELETE)/i)).toEqual([]);
    expect(offenders(/sendBeacon|new\s+WebSocket|new\s+EventSource|new\s+XMLHttpRequest|\.submit\s*\(/)).toEqual([]);
  });

  it('never runs code from text', () => {
    expect(offenders(/\beval\s*\(|new\s+Function\s*\(|set(?:Timeout|Interval)\s*\(\s*['"`]/)).toEqual([]);
  });

  it('never injects raw HTML', () => {
    expect(offenders(/innerHTML|outerHTML\s*=|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML/)).toEqual([]);
  });

  it('uses no browser APIs beyond what it needs', () => {
    expect(offenders(/chrome\.(?:cookies|history|webRequest|declarativeNetRequest|scripting|downloads|identity|bookmarks)/)).toEqual([]);
  });

  it("doesn't spread browser iterators (they throw in Firefox's content-script sandbox)", () => {
    expect(offenders(/\[\.\.\.[^\]]*(searchParams|querySelectorAll|\.headers|classList|childNodes|\.children)/)).toEqual([]);
  });

  it('opens frames and clicks only through the guard', () => {
    expect(offenders(/\.src\s*=\s*(?!['"`]about:blank)/, ['lib/daraz/guard.ts'])).toEqual([]);
    // export.ts clicks its own download link to save a file.
    expect(offenders(/\.click\s*\(\s*\)/, ['lib/daraz/guard.ts', 'lib/export.ts'])).toEqual([]);
  });

  it('names no web addresses outside the country list and the guard', () => {
    const urls = source
      .filter((s) => !['lib/regions.ts', 'lib/daraz/guard.ts'].includes(s.file))
      .flatMap((s) => (s.text.match(/https?:\/\/[a-z0-9.-]+/gi) || []).map((u) => `${s.file}: ${u}`))
      // Excel's file format names (identifiers, never fetched), and the
      // project's own source code link (a link people click, never fetched).
      .filter((u) => !/schemas\.openxmlformats\.org/.test(u))
      .filter((u) => u !== 'lib/config.ts: https://github.com');
    expect(urls).toEqual([]);
  });

  it('asks for the smallest set of permissions', () => {
    const config = readFileSync(join(ROOT, 'wxt.config.ts'), 'utf8');
    // Chrome/Edge: storage and the side panel. Firefox: storage only (its sidebar needs no permission).
    expect(config).toMatch(/permissions:\s*firefox\s*\?\s*\['storage'\]\s*:\s*\['storage',\s*'sidePanel'\]/);
    expect(config).toMatch(/data_collection_permissions:\s*\{\s*required:\s*\['none'\]\s*\}/);
    expect(config).toMatch(/connect-src 'self'/);
    expect(config).toMatch(/script-src 'self'/);
  });
});

describe('guard', () => {
  it('allows only Daraz order pages', () => {
    expect(allowedPage('https://my.daraz.com.np/customer/order/index')).toBe('order list');
    expect(allowedPage('https://my.daraz.pk/customer/order/index/?spm=a2a0e.x')).toBe('order list');
    expect(allowedPage('https://my.daraz.lk/customer/order/view/?tradeOrderId=200000000000202')).toBe('order details');
  });

  it('refuses everything else', () => {
    for (const url of [
      'https://my.daraz.com.np/customer/account/profile',
      'https://my.daraz.com.np/customer/address/index',
      'https://my.daraz.com.np/customer/order/cancel/?tradeOrderId=1234567',
      'https://my.daraz.com.np/customer/order/view/?tradeOrderId=12345678&action=cancel',
      'https://my.daraz.com.np/customer/order/view/?tradeOrderId=abc',
      'https://my.daraz.com.np/customer/order/index?redirect=https://evil.com',
      'https://www.daraz.com.np/customer/order/index',
      'https://my.daraz.com.np.evil.com/customer/order/index',
      'http://my.daraz.com.np/customer/order/index',
      'https://user:pw@my.daraz.com.np/customer/order/index',
      'https://evil.com/customer/order/index',
      'javascript:alert(1)'
    ]) {
      expect(allowedPage(url), url).toBeNull();
    }
  });

  it('clicks only a next-page control, never a form or a link away', () => {
    const doc = new DOMParser().parseFromString(
      `<body>
        <button id="next">Next</button>
        <form><button id="submit" type="submit">Next</button></form>
        <a id="away" href="/customer/order/cancel/?tradeOrderId=1234567">Next</a>
        <a id="hash" href="#">Next</a>
      </body>`,
      'text/html'
    );
    const el = (id: string) => doc.getElementById(id) as HTMLElement;
    expect(() => clickNextPage(el('next'))).not.toThrow();
    expect(() => clickNextPage(el('hash'))).not.toThrow();
    expect(() => clickNextPage(el('submit'))).toThrow(BlockedUrlError);
    expect(() => clickNextPage(el('away'))).toThrow(BlockedUrlError);
  });

  it('keeps only https product photos', () => {
    expect(safeImageUrl('//img.drz.lazcdn.com/p/a.jpg')).toBe('https://img.drz.lazcdn.com/p/a.jpg');
    expect(safeImageUrl('javascript:alert(1)')).toBe('');
    expect(safeImageUrl('data:image/png;base64,xx')).toBe('');
    expect(safeImageUrl('http://img.example.com/a.jpg')).toBe('');
  });
});
