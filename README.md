# Optimum Dungeon

The official Optimum Creator Network dungeon game: a modernised, expanded version of
**Pixel Dungeon** by Watabou, rebuilt to run in the browser and on stream with Optimum Creator Studio.

## Credits and licence

Optimum Dungeon is a modified version of [Pixel Dungeon](https://github.com/watabou/pixel-dungeon)
and its engine [PD-classes](https://github.com/watabou/PD-classes), both by Watabou (Oleg Dolya)
and released under the GNU General Public License version 3. The original sources are kept,
unchanged, in `original/`.

The logo and banner lettering are drawn from the Anton typeface by Vernon Adams (SIL Open Font
License 1.1); the font itself is not included.

Optimum Dungeon is released under the same licence: GPL-3.0 (see `LICENSE`). You may copy, change
and share it under those terms. It comes with no warranty.

## How it is built

The game's rules are translated from the original Java to JavaScript by `tools/jtrans.js`, so the
game plays like the original. The engine underneath (graphics, input, sound) is rebuilt for modern
browsers, which is where the new look comes from.

    npm install          # the Java parser used by the translator
    npm run translate    # original/ + mods/ → build/game.js
    npm test             # starts a game and generates floor 1, without graphics
    node tools/assets.js # lists the pictures and sounds (build/assets.json)
    python3 tools/art/logo.py && python3 tools/art/ui.py   # redraws Optimum Dungeon's own artwork

To make the playable build and its zip for the Optimum Games plugin: `npm run dist`.

To play locally, serve the folder (for example `python3 -m http.server`) and open `index.html`.

| Folder | What it holds |
|---|---|
| `original/` | Pixel Dungeon and PD-classes, as published by Watabou (unchanged) |
| `mods/` | Optimum Dungeon's changes to the game: a Java file here replaces the original file with the same package path, and a new file adds a class |
| `art/` | Optimum Dungeon's own artwork: a picture here replaces the original picture with the same name |
| `tools/` | The Java-to-JavaScript translator, the asset list, and the scripts that draw the artwork (`tools/art/`) |
| `src/runtime.js` | The parts of Java the translated code uses (lists, maps, maths, saving) |
| `src/android.js` | The parts of Android it uses (OpenGL ES on WebGL, bitmaps, touches, keys) |
| `src/game.js`, `src/audio.js` | The main loop and sound, written for the browser |
| `src/post.js` | The modern look's final pass: glow around light, vignette, colour grade |
| `src/keys.js` | Keyboard controls |
| `build/game.js` | The translated game (generated: change the translator or `mods/`, not this file) |
| `tests/` | Headless checks |

## Controls

Tap or click to move, attack and pick things up, as in the original. On a keyboard:

| Key | Does |
|---|---|
| Arrows, W A X D, numpad | Move one step (Q E Z C or numpad 7 9 1 3 for diagonals); hold to keep walking |
| Space, numpad 5 | Wait a turn |
| Enter | Act on your own tile (pick up, take the stairs) |
| I or B | Backpack |
| S | Search |
| F | Glow effects on or off |
| Escape | Back / close a window |

## Status

Stage 1: the whole game runs in the browser: title, hero select, floors, fighting, items, windows,
saving and continuing. An automatic test run goes from floor 1 to floor 5 without errors.

The modern look so far: an Optimum Dungeon logo and banners, the interface recoloured in Optimum
colours (violet stone, pink buttons and titles), a glow pass around torches, fire and magic, a
vignette and colour grade, and keyboard controls. Next: lighting in the dungeon, sharper text,
a new layout for wide and tall screens, and then the stream features (viewers affecting the game).
