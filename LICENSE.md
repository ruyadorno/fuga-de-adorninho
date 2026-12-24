# License

Copyright © 2026 Ruy Adorno (https://ruyadorno.com)

Adorninho's Escape is **source-available, not open source**. You are welcome to read the code, learn from it and build on it for anything that is not commercial. The game itself, meaning its art, its music, its levels, its words and Adorninho, stays Ruy Adorno's and is not licensed for reuse.

The repository holds three kinds of material, each under its own terms:

| What | Terms | Full text |
| --- | --- | --- |
| **Code** | PolyForm Noncommercial License 1.0.0 | [`LICENSES/PolyForm-Noncommercial-1.0.0.txt`](LICENSES/PolyForm-Noncommercial-1.0.0.txt) |
| **Content**: art, music, levels, text, and Adorninho | All rights reserved | [`LICENSES/LicenseRef-Adorninho-Content.txt`](LICENSES/LicenseRef-Adorninho-Content.txt) |
| **Third-party material** | MIT and SIL Open Font License 1.1 | [`LICENSES/MIT.txt`](LICENSES/MIT.txt), [`LICENSES/OFL-1.1.txt`](LICENSES/OFL-1.1.txt) |

The summaries below are a guide. The full texts are what counts.

## Code

Under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) you may use, change and share the code for any noncommercial purpose, as long as whoever gets a copy also gets the license terms and the notice below. Selling it, or earning money with it in any other way, is not allowed.

```
Required Notice: Copyright (c) 2026 Ruy Adorno (https://ruyadorno.com)
```

The code is these paths, apart from the content and the third-party material listed further down:

- `src/`, `tests/` and `tools/`
- `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `.oxlintrc.json`, `.gitignore` and `.github/`
- `README.md`, `CLAUDE.md`, `REUSE.toml` and `public/THIRD-PARTY-NOTICES.txt`

## Content

All rights reserved. You may play the game, build and run it on your own devices from this repository, and show it being played. You may not publish, host or redistribute the content or a build that contains it, use it in another work, change it and share the result, or earn money from it. A game built from the code has to bring its own content and its own name.

The content is everything that is not listed here as code or as third-party material. Today that is:

- `public/`, apart from the two files and the fonts named elsewhere on this page: the sprites, the scenery, the frame, the levels, the share pictures, the icons
- `src/audio/songs/`: the music
- `src/levels/`: the levels
- `src/strings/`: the story and the interface text in every language
- `tools/art/`: the scripts and the originals the pictures are painted from
- `tools/levels/build-*.mjs` and `tools/levels/pao-ways.json`: the levels as they are written
- anything in a path this page does not name

**Adorninho** (the character, his name and his logos) is Ruy Adorno's. Neither license above lets anyone use them to name, brand or promote something else, and nothing here grants a right to any trademark.

## Third-party material

| Path | From | Terms |
| --- | --- | --- |
| `.claude/skills/` | The Phaser 4 agent skills, copied from the Phaser package. Copyright (c) 2026 Richard Davey, Phaser Studio Inc. | MIT |
| `public/assets/fonts/arcade.png`, `arcade.xml` | A bitmap font made from Press Start 2P, with accented capitals redrawn. Copyright 2012 The Press Start 2P Project Authors. | SIL OFL 1.1 |
| `public/assets/fonts/tiny.png`, `tiny.xml` | A bitmap font made from Tiny5. Copyright 2026 The Tiny5 Project Authors. | SIL OFL 1.1 |

The built game also carries Phaser, EventEmitter3 and the fonts Fredoka, Lobster and Press Start 2P, which come from npm and are not in this repository. Their notices travel with every build in [`public/THIRD-PARTY-NOTICES.txt`](public/THIRD-PARTY-NOTICES.txt), which `node tools/licenses/notices.mjs` writes.

## For tools

[`REUSE.toml`](REUSE.toml) says the same thing path by path, in the format of the [REUSE specification](https://reuse.software), and `reuse lint` checks that no file is left without terms.

## Permission

For anything these terms do not allow, write to Ruy Adorno through https://ruyadorno.com.
