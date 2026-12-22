# Optimum Dungeon

The official Optimum Creator Network dungeon game: a modernised, expanded version of
**Pixel Dungeon** by Watabou, rebuilt to run in the browser and on stream with Optimum Creator Studio.

## Credits and licence

Optimum Dungeon is a modified version of [Pixel Dungeon](https://github.com/watabou/pixel-dungeon)
and its engine [PD-classes](https://github.com/watabou/PD-classes), both by Watabou (Oleg Dolya)
and released under the GNU General Public License version 3. The original sources are kept,
unchanged, in `original/`.

The logo and banner lettering are drawn from the Anton typeface by Vernon Adams (SIL Open Font
License 1.1); the font itself is not included. Text in the game uses Barlow Semi Condensed by The
Barlow Project Authors (SIL Open Font License 1.1, see `art/fonts/OFL.txt`).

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

## Gift actions

On a LIVE, viewers' gifts can do things in the game: give or take health, freeze the hero for five seconds, make the hero
drop their weapon, take off their armour, or send them running to the next floor. Open **Gift actions** from the game menu
(or press G) to choose which gift does what, by name or by coins, and to try each one.

- **From Optimum Creator Studio:** switch on "Use gifts from Optimum Creator Studio". The game listens to its gift alerts
  on the same computer (`ws://127.0.0.1:7477/api/ws?w=giftAlerts`). Gifts below the minimum coins set in Creator Studio's
  Gift Alerts don't arrive. When the game is embedded in a page on another address, that page's iframe needs
  `allow="loopback-network; local-network-access"`, or the game can be opened in its own tab.
- **From anything else:** `OptimumDungeon.gift({ name, coins, count, by })` or `OptimumDungeon.action('heal', { by, count })`,
  or a message from the page around the game: `{ type: 'optimum-dungeon', action: 'heal', by: 'Jade', count: 1 }`.
- **Adding an action:** add an entry to `ACTIONS` in `src/gifts.js`; it appears in the panel by itself.

## New in Optimum Dungeon

| Where | Monster | What it does |
|---|---|---|
| Sewers | Bog toad | Its tongue reaches two tiles |
| Prison | Jailer | Can chain you to the spot |
| Caves | Crystal beetle | Hitting it from beside it hurts you too |
| City | Clockwork bomber | Blows up when beaten |
| Demon halls | Void stalker | Appears beside you from a distance, can blind |
| Any floor, rarely | Treasure goblin | Runs away, drops gold if caught |

Weapons: rapier, twin blades, scythe (hits everything beside you), storm hammer (can stun).
Items: frost bomb, throwing net, bandage. The monsters and items are drawn by `tools/art/content.py`.

## Controls

Tap or click to move, attack and pick things up, as in the original. On a keyboard:

| Key | Does |
|---|---|
| Arrows, W A S D, numpad | Move one step (Q E Z C or numpad 7 9 1 3 for diagonals); hold to keep walking |
| Space, numpad 5 | Wait a turn |
| Enter | Act on your own tile (pick up, take the stairs) |
| I or B | Backpack |
| R | Search |
| M | Small map on or off |
| G | Gift actions |
| Mouse wheel | Zoom |
| F | Glow effects on or off |
| Escape | Back / close a window |

## Status

The whole game plays in the browser, from floor 1 to the end. `node tests/playthrough.js warrior 1` plays every floor
automatically (all four heroes, every item and monster, saving and loading, random gifts) and reports any error;
`node tests/gifts.js` checks the gift actions through a stand-in for Creator Studio. Both need Playwright and Chrome.

The look: Optimum Dungeon logo and colours, lighting, glow, sharp text at any size, and layouts for wide and tall screens.
