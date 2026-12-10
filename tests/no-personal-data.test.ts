/** Fails if anything that looks like real personal data is added to the repository. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const SKIP = new Set(['node_modules', 'dist', '.output', '.wxt', '.git', 'private', 'public', 'store-assets']);
const TEXT = /\.(ts|tsx|js|mjs|json|md|html|css|yml|yaml)$/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return TEXT.test(name) && name !== 'package-lock.json' ? [path] : [];
  });
}

const all = files(ROOT)
  .map((path) => ({ file: path.slice(ROOT.length + 1), text: readFileSync(path, 'utf8') }))
  .filter(({ file }) => file !== 'tests/no-personal-data.test.ts');

describe('no personal data in the repository', () => {
  it('uses only synthetic order numbers (real Daraz order numbers are 15 digits; test ones start with 20000000000)', () => {
    const found = all.flatMap(({ file, text }) => (text.match(/(?<!\d)\d{15}(?!\d)/g) || []).filter((n) => !n.startsWith('20000000000')).map((n) => `${file}: ${n}`));
    expect(found).toEqual([]);
  });

  it('contains no email addresses other than the project’s placeholders', () => {
    // Placeholders: the redaction test's sample, and the security tests' disguised Daraz address (user:pw@my.daraz…).
    const allowed = /^(someone\.name@gmail\.com|pw@my\.daraz\.com\.np)$/;
    const found = all.flatMap(({ file, text }) => (text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).filter((e) => !allowed.test(e)).map((e) => `${file}: ${e}`));
    expect(found).toEqual([]);
  });
});
