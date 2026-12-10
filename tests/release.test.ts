/** Checks that fail if a test-only setting or a missing piece would ship. */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_LIST_PAGES, ONLY_LIST_PAGE, SOURCE_CODE_URL } from '../lib/config';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const config = readFileSync('wxt.config.ts', 'utf8');

describe('release readiness', () => {
  it('reads every page of the order list (no testing page limit)', () => {
    expect(MAX_LIST_PAGES).toBe(Infinity);
  });

  it('reads every order, not just one test page', () => {
    expect(ONLY_LIST_PAGE).toBeNull();
  });

  it('links to the public source code', () => {
    expect(SOURCE_CODE_URL).toMatch(/^https:\/\/github\.com\/[\w-]+\/[\w-]+$/);
  });

  it('has a version Chrome accepts', () => {
    expect(pkg.version).toMatch(/^\d+(\.\d+){0,3}$/);
  });

  it('keeps the store description within Chrome’s 132-character limit', () => {
    const description = /description:\s*"([^"]+)"/.exec(config)?.[1] ?? '';
    expect(description.length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(132);
  });

  it('uses the same summary in the manifest and the store listing', () => {
    const description = /description:\s*"([^"]+)"/.exec(config)?.[1] ?? '';
    const listing = readFileSync('STORE_LISTING.md', 'utf8');
    const short = /## Short description[^\n]*\n([^\n]+)/.exec(listing)?.[1]?.trim();
    expect(short).toBe(description);
  });

  it('never puts real saved order pages or secrets in the sources zip', () => {
    // Firefox reviewers get a zip of the source, which doesn't follow .gitignore.
    for (const pattern of ['tests/fixtures/private/**', '.env*']) expect(config).toContain(`'${pattern}'`);
  });

  it('ships the icons, licence and policies the store needs', () => {
    for (const size of [16, 32, 48, 128]) expect(existsSync(`public/icon/${size}.png`)).toBe(true);
    for (const file of ['LICENSE', 'PRIVACY.md', 'SECURITY.md']) expect(existsSync(file), file).toBe(true);
  });
});
