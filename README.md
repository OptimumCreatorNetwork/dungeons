# Optimum Dungeon

The official Optimum Creator Network dungeon game: a modernised, expanded version of
**Pixel Dungeon** by Watabou, rebuilt to run in the browser and on stream with Optimum Creator Studio.

## Credits and licence

Optimum Dungeon is a modified version of [Pixel Dungeon](https://github.com/watabou/pixel-dungeon)
and its engine [PD-classes](https://github.com/watabou/PD-classes), both by Watabou (Oleg Dolya)
and released under the GNU General Public License version 3. The original sources are kept,
unchanged, in `original/`.

Optimum Dungeon is released under the same licence: GPL-3.0 (see `LICENSE`). You may copy, change
and share it under those terms. It comes with no warranty.

## How it is built

The game's rules are translated from the original Java to JavaScript by `tools/jtrans.js`, so the
game plays like the original. The engine underneath (graphics, input, sound) is rebuilt for modern
browsers, which is where the new look comes from.

    npm install          # the Java parser used by the translator
    npm run translate    # original/ → build/game.js
    npm test             # starts a game and generates floor 1, without graphics

| Folder | What it holds |
|---|---|
| `original/` | Pixel Dungeon and PD-classes, as published by Watabou |
| `tools/` | The Java-to-JavaScript translator |
| `src/runtime.js` | The parts of Java the translated code uses (lists, maps, maths, saving) |
| `build/game.js` | The translated game (generated: change the translator, not this file) |
| `tests/` | Headless checks |

## Status

Stage 1 (in progress): translator and engine. All 547 game and engine files translate, and a new
game starts and generates its first floor headless. Next: the graphics engine (WebGL) and a modern look.
