import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('licenses', () => {
  it('ships the notices of the packages that are installed', () => {
    // A license asks for its notice with every copy. After changing what ships: node tools/licenses/notices.mjs
    const now = execFileSync('node', ['tools/licenses/notices.mjs', '--print'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
    expect(read('public/THIRD-PARTY-NOTICES.txt')).toBe(now);
  });

  it('names the same paths in LICENSE.md as in REUSE.toml', () => {
    const page = read('LICENSE.md');
    const paths = [...read('REUSE.toml').matchAll(/^\s*(?:path = )?\[?"([^"]+)",?\]?$/gm)].map((m) => m[1]!).filter((p) => p !== '**');
    expect(paths.length).toBeGreaterThan(20);
    for (const path of paths) {
      const plain = path.replace(/\/\*\*$/, '/');
      const file = plain.split('/').pop()!;
      expect(page.includes(plain) || page.includes(file), path).toBe(true);
    }
  });

  it('has the text of every license it names, and the notice the code license asks for', () => {
    for (const id of new Set([...read('REUSE.toml').matchAll(/SPDX-License-Identifier = "([^"]+)"/g)].map((m) => m[1]!))) {
      expect(existsSync(new URL(`../LICENSES/${id}.txt`, import.meta.url)), id).toBe(true);
    }
    expect(read('LICENSE.md')).toMatch(/^Required Notice: Copyright \(c\) \d{4} Ruy Adorno/m);
    expect(read('LICENSES/PolyForm-Noncommercial-1.0.0.txt')).toContain('# PolyForm Noncommercial License 1.0.0');
  });
});
