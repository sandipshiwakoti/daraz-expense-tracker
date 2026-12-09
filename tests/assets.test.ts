import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REGIONS } from '../lib/regions';

describe('graphics', () => {
  it('every icon name has a file in public/icons', () => {
    const src = readFileSync('lib/assets.ts', 'utf8');
    const union = src.slice(src.indexOf('export type IconName'), src.indexOf(';', src.indexOf('export type IconName')));
    const names = [...union.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
    const states = [...src.matchAll(/StateKind = ([^;]+);/g)][0][1].match(/'([a-z]+)'/g)!.map((s) => `state-${s.slice(1, -1)}`);
    for (const name of [...names, ...states]) expect(existsSync(`public/icons/${name}.svg`), name).toBe(true);
  });

  it('every supported country has its flag in public/flags (copied from flag-icons)', () => {
    for (const r of REGIONS) expect(existsSync(`public/flags/${r.id}.svg`), r.id).toBe(true);
    expect(existsSync('public/flags/LICENSE-flag-icons.txt')).toBe(true);
  });
});
