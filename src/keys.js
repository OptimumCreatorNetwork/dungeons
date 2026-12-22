/* Optimum Dungeon: keyboard controls.
   Arrows / WASD / numpad move (Q E Z C or numpad 7 9 1 3 for diagonals), Space or numpad 5 waits a turn,
   Enter acts on the hero's own tile (pick up, stairs), I or B opens the backpack, S searches, F toggles the
   glow effects. Escape is Back, as before.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyX: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0], Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};
// with WASD, S is search; X moves down (and the arrows/numpad always move)

/** true when the game is on a dungeon floor, the hero can act, and no window is open */
function canAct() {
  const sc = G.game && G.game.$scene;
  if (!sc || !(sc instanceof $K.GameScene)) return false;
  const h = $K.Dungeon.hero; if (!h || !h.$ready) return false;
  for (let i = sc.length - 1; i >= 0; i--) { const m = sc.members.get(i); if (m && m instanceof $K.Window) return false; }
  return true;
}

const held = new Set();
G.onGameKey = (e, down) => {
  if (!down) { held.delete(e.code); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyF' && !e.repeat) { const on = G.ODPost && G.ODPost.toggle(); try { $K.GLog.i(on ? 'Glow effects on.' : 'Glow effects off.'); } catch {} return; }
  const dir = DIRS[e.code];
  const act = () => {
    const h = $K.Dungeon.hero, W = $K.Level.WIDTH;
    if (dir) { const to = h.$pos + dir[0] + dir[1] * W; if (to >= 0 && to < $K.Level.LENGTH) $K.GameScene.handleCell(to); return true; }
    switch (e.code) {
      case 'Space': case 'Numpad5': case 'Period': h.rest(false); return true;
      case 'Enter': case 'NumpadEnter': $K.GameScene.handleCell(h.$pos); return true;
      case 'KeyI': case 'KeyB': $K.GameScene.show(new $K.WndBag(h.belongings.backpack, null, $K.WndBag_Mode.ALL, null)); return true;
      case 'KeyS': h.search(true); return true;
    }
    return false;
  };
  if (!dir && !['Space', 'Numpad5', 'Period', 'Enter', 'NumpadEnter', 'KeyI', 'KeyB', 'KeyS'].includes(e.code)) return;
  e.preventDefault();
  if (canAct()) { try { act(); } catch (err) { (G.onGameError || console.error)(err); } }
  else if (dir) held.add(e.code);   // the hero is busy: try again when ready (holding a key keeps walking)
};
// a held movement key keeps walking once the hero is ready again
setInterval(() => { if (!held.size || !canAct()) return; const code = [...held].pop(); G.onGameKey({ code, repeat: true, preventDefault() {} }, true); held.delete(code); }, 60);
})(window);
