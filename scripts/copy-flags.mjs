/**
 * Copies the flag of every supported country (lib/regions.ts) from the
 * flag-icons package (MIT, https://flagicons.lipis.dev) into public/flags,
 * along with its licence. Runs after `npm install`.
 */
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = dirname(createRequire(import.meta.url).resolve('flag-icons/package.json'));
const ids = [...readFileSync(join(root, 'lib/regions.ts'), 'utf8').matchAll(/\{\s*id:\s*'([a-z]{2})'/g)].map((m) => m[1]);
if (!ids.length) throw new Error('No countries found in lib/regions.ts');

const out = join(root, 'public/flags');
mkdirSync(out, { recursive: true });
for (const id of ids) copyFileSync(join(pkg, 'flags/4x3', `${id}.svg`), join(out, `${id}.svg`));
copyFileSync(join(pkg, 'LICENSE'), join(out, 'LICENSE-flag-icons.txt'));
console.log(`flags: copied ${ids.join(', ')} from flag-icons`);
