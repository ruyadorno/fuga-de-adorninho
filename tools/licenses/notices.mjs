/**
 * Writes public/THIRD-PARTY-NOTICES.txt: the license of everything from someone else that a build
 * of the game carries. Their licenses ask for the notice to travel with every copy, and a file in
 * public/ lands beside the game wherever it is hosted.
 *
 *     node tools/licenses/notices.mjs            # writes the file
 *     node tools/licenses/notices.mjs --print    # prints it instead (tests/licenses.test.ts)
 *
 * What ships is read from package-lock.json: every package that is not a development one, and the
 * fonts, which are development packages only because the build copies them in.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const OUT = new URL('public/THIRD-PARTY-NOTICES.txt', ROOT);

/** How the game uses a font, for the fonts that do not ship as they came. */
const FONT_NOTES = {
  '@fontsource/press-start-2p':
    'Also the source of the bitmap font assets/fonts/arcade.png and arcade.xml, a changed version: rendered to pixels, with the accented capitals redrawn.',
  '@fontsource/tiny5': 'Ships only as the bitmap font assets/fonts/tiny.png and tiny.xml, a changed version: rendered to pixels.',
};

function shipped() {
  const lock = JSON.parse(readFileSync(new URL('package-lock.json', ROOT), 'utf8'));
  return Object.entries(lock.packages)
    .filter(([path, entry]) => path && (!entry.dev || path.startsWith('node_modules/@fontsource/')))
    .map(([path]) => path)
    .toSorted((a, b) => a.localeCompare(b));
}

function licenseText(dir) {
  const file = readdirSync(dir).find((name) => /^licen[cs]e(\.md|\.txt)?$/i.test(name));
  if (!file) throw new Error(`no license file in ${fileURLToPath(dir)}`);
  return readFileSync(new URL(file, dir), 'utf8').replace(/\r\n/g, '\n').trim();
}

export function notices() {
  const rule = '='.repeat(78);
  const parts = [
    "Adorninho's Escape: third-party notices",
    '',
    'The game is Copyright (c) 2026 Ruy Adorno (https://ruyadorno.com). It carries the',
    'software and the fonts below, which belong to their authors and come under their',
    'own licenses. This file is written by tools/licenses/notices.mjs.',
  ];
  for (const path of shipped()) {
    const dir = new URL(`${path}/`, ROOT);
    const pkg = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8'));
    const note = FONT_NOTES[pkg.name];
    parts.push('', rule, `${pkg.name} ${pkg.version}`, `License: ${pkg.license}`);
    if (note) parts.push(note);
    parts.push(rule, '', licenseText(dir));
  }
  return `${parts.join('\n')}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--print')) process.stdout.write(notices());
  else {
    writeFileSync(OUT, notices());
    console.log(`wrote ${fileURLToPath(OUT)}: ${shipped().join(', ')}`);
  }
}
