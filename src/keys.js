/* Optimum Dungeon: keyboard controls.
   Arrows / WASD / numpad move (Q E Z C or numpad 7 9 1 3 for diagonals), Space or numpad 5 waits a turn,
   Enter acts on the hero's own tile (pick up, stairs), I or B opens the backpack, R searches, M shows or hides the
   small map, G opens the gift actions, F toggles the glow effects. The mouse wheel zooms. Escape is Back, as before.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyX: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0], Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};
// R searches (S is down, with WASD)

/** true when the game is on a dungeon floor, the hero can act, and no window is open */
function canAct() {
  if (G.ODHeld && G.ODHeld()) return false;
  const sc = G.game && G.game.$scene;
  if (!sc || !(sc instanceof $K.GameScene)) return false;
  const h = $K.Dungeon.hero; if (!h || !h.$ready) return false;
  for (let i = sc.length - 1; i >= 0; i--) { const m = sc.members.get(i); if (m && m instanceof $K.Window) return false; }
  return true;
}

const held = new Set();
let pending = null;   // a key pressed while the hero was busy: used as soon as the hero can act (if pressed recently)
G.onGameKey = (e, down) => {
  if (!down) { held.delete(e.code); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyF' && !e.repeat) { const on = G.ODPost && G.ODPost.toggle(); try { $K.GLog.i(on ? 'Glow effects on.' : 'Glow effects off.'); } catch {} return; }
  if (e.code === 'KeyG' && !e.repeat) { G.OptimumDungeon && G.OptimumDungeon.settings(); e.preventDefault && e.preventDefault(); return; }
  if (e.code === 'KeyM' && !e.repeat && G.game && G.game.$scene instanceof $K.GameScene) { $K.Minimap.toggle(); return; }
  const dir = DIRS[e.code];
  if (!dir && !['Space', 'Numpad5', 'Period', 'Enter', 'NumpadEnter', 'KeyI', 'KeyB', 'KeyR'].includes(e.code)) return;
  e.preventDefault && e.preventDefault();
  if (dir) held.add(e.code);
  if (canAct()) run(e.code); else pending = { code: e.code, until: performance.now() + 700 };
};
// the mouse wheel zooms the dungeon, like pinching on a phone
let wheel = 0;
G.onWheel = (dy) => {
  const sc = G.game && G.game.$scene; if (!sc || !(sc instanceof $K.GameScene) || !$K.Camera.main) return;
  wheel += dy; if (Math.abs(wheel) < 60) return; const step = wheel > 0 ? -1 : 1; wheel = 0;
  const P = $K.PixelScene, z = Math.max(Math.max(P.minZoom, 2), Math.min(P.maxZoom, Math.round($K.Camera.main.$zoom) + step));
  $K.Camera.main.zoom(z); $K.PixelDungeon.zoom(z - P.defaultZoom); const h = $K.Dungeon.hero; if (h && h.$sprite) $K.Camera.main.$target = h.$sprite;
};
function run(code) {
  try {
    const h = $K.Dungeon.hero, W = $K.Level.WIDTH, dir = DIRS[code];
    if (dir) { const to = h.$pos + dir[0] + dir[1] * W; if (to >= 0 && to < $K.Level.LENGTH) $K.GameScene.handleCell(to); return; }
    switch (code) {
      case 'Space': case 'Numpad5': case 'Period': h.rest(false); return;
      case 'Enter': case 'NumpadEnter': $K.GameScene.handleCell(h.$pos); return;
      case 'KeyI': case 'KeyB': $K.GameScene.show(new $K.WndBag(h.belongings.backpack, null, $K.WndBag_Mode.ALL, null)); return;
      case 'KeyR': h.search(true); return;
    }
  } catch (err) { (G.onGameError || console.error)(err); }
}
// when the hero is ready again: a key pressed meanwhile, else a movement key still held down (keeps walking)
setInterval(() => {
  if (!canAct()) return;
  if (pending) { const p = pending; pending = null; if (performance.now() <= p.until) { run(p.code); return; } }
  if (held.size) run([...held].pop());
}, 50);
})(window);
