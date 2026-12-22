/* The automatic player used by tests/playthrough.js (runs inside the page). */
window.runBot = async function (o) {
  const say = (m) => console.log('BOT ' + m);
  const K = $K, errs = new Map(), windows = new Set(), mobs = new Set(); let items = 0, floors = 0, doing = 'start';
  const note = (e, how) => { const st = (e && e.stack) || String(e), key = (e && e.message || String(e)) + (st.split('\n')[1] || ''); const x = errs.get(key);
    if (x) x.n++; else { errs.set(key, { n: 1, depth: K.Dungeon.depth, what: `${how} during ${doing}: ${e && e.message || e}`, stack: st.split('\n').slice(1, 6).map(l => l.trim().replace(/http\S*\/(\w+\.js)/, '$1')).join('\n   ') }); const v = errs.get(key); say('ERR [' + v.depth + '] ' + v.what + '\n   ' + v.stack); } };
  // errors the game catches itself: file-not-found is normal, the rest is a fault
  const old = J.caught; J.caught = (e) => { old(e); const st = String(e && e.stack);
    if (/FileNotFound|ClassNotFound|No such file|not found/i.test(String(e && e.message) + (e && e.constructor.name))) return;
    if (/getMethod/.test(e.message) && /Type\.\$ct0/.test(st)) return;                     // Room.Type.NULL has no painter: the original does this too
    if (e instanceof J.rt.InstantiationException || /effectiveLevel/.test(e.message) && /RingBuff/.test(st)) return;   // inner classes in a save, dropped on purpose
    if (/Bundle\.(getString|getCollection|get\$v)|QuickSlot\.restore/.test(st) && /optString|Not an array|ClassNotFound/.test(e.message + st.slice(0, 200))) return;   // optional parts of a save
    note(e, 'swallowed'); };
  const app = window.game, R = (n) => Math.floor(Math.random() * n), pick = (a) => a[R(a.length)];
  window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 100));
  let clock = K.SystemTime.now; K.SystemTime.tick = () => { clock += 100; K.SystemTime.now = clock; };
const draw = app.draw, fx = window.ODPost; let fr = 0, real = false; if (fx) { const begin = fx.begin; fx.begin = function (...a) { return real && begin.apply(this, a); }; }
  app.draw = function () { if (real) draw.call(this); };
  window.__st = { f: 0 };   const frame = (n = 1) => { for (let i = 0; i < n; i++) { try { real = !!o.draw && fr++ % o.draw === 0; app.onDrawFrame(); } catch (e) { note(e, 'crash'); app.requestedReset = false; } } };
  const list = (c) => c && c.a ? c.a.slice() : [...c];
  const D = K.Dungeon, sceneIs = (c) => app.$scene instanceof c;
  const kids = (g, out = []) => { if (!g || !g.members) return out; for (const m of list(g.members)) { if (!m) continue; out.push(m); kids(m, out); } return out; };
  const top = () => { const w = list(app.$scene.members).filter(m => m && m instanceof K.Window && m.exists !== false && m.$parent !== null); return w[w.length - 1]; };
  const closeAll = () => { for (let i = 0; i < 12; i++) { const w = top(); if (!w) return; try { w.hide(); } catch (e) { note(e, 'crash'); return; } frame(1); } };
  const god = () => { const h = D.hero; if (h && h.HP > 0) { h.HT = Math.max(h.HT, 400); h.HP = h.HT; const hu = h.buff(K.Hunger); if (hu) hu.satisfy(500); } };
  const cat = [K.Potion, K.Scroll, K.Wand, K.Ring, K.Armor, K.Weapon, K.Food];
  J.loadAll();
  const all = Object.keys($K).map(k => $K[k]).filter(c => typeof c === 'function' && c.prototype instanceof K.Item && !cat.includes(c) && !/^(EquipableItem|KindOfWeapon|MeleeWeapon|MissileWeapon|ClassArmor|Bag|Key|Plant_Seed|WndBag_Placeholder|InventoryScroll|SimpleWand|Item)$/.test(c.$key || ''));
  const mobTypes = ['Rat', 'Albino', 'Gnoll', 'Crab', 'Swarm', 'Thief', 'Bandit', 'Skeleton', 'Shaman', 'Shielded', 'Brute', 'Bat', 'Spinner', 'Elemental', 'Monk', 'Senior', 'Golem', 'Warlock', 'Succubus', 'Eye', 'Scorpio', 'Acidic', 'FetidRat', 'Wraith', 'Mimic', 'Piranha', 'Statue', 'Bee', 'King_Undead', 'Yog_Larva', 'BogToad', 'Jailer', 'CrystalBeetle', 'ClockworkBomber', 'VoidStalker', 'TreasureGoblin'];
  let itemQ = [], mobQ = [];
  const freeNear = () => { const h = D.hero, c = [...K.Level.NEIGHBOURS8].map(d => h.$pos + d).filter(c => K.Level.passable[c] && !K.Actor.findChar(c)); return c.length ? pick(c) : -1; };
  const press = () => { const w = top(); if (!w) return false; windows.add(w.constructor.$key || w.constructor.name || 'inline');
    const bs = kids(w).filter(m => m instanceof K.Button && m.$visible !== false && m.active !== false);
    doing = 'window ' + (w.constructor.$key || Object.getPrototypeOf(w.constructor).$key);
    try { if (bs.length && R(10) < 7) { const b = pick(bs); if (R(8) === 0 && b.onLongClick) b.onLongClick(); else b.onClick(); } else w.onBackPressed(); } catch (e) { note(e, 'crash'); try { w.hide(); } catch {} } return true; };
  const wait = (test, max = 400) => { for (let i = 0; i < max; i++) { if (test()) return true; frame(1); } return test(); };
  const playable = () => sceneIs(K.GameScene) && D.hero && D.hero.isAlive();
  const start = () => { closeAll(); D.hero = null; K.StartScene.curClass = K.HeroClass[o.cls.toUpperCase()]; K.InterlevelScene.noStory = false; K.InterlevelScene.mode = K.InterlevelScene_Mode.DESCEND; K.Game.switchScene(K.InterlevelScene); if (!wait(playable)) note(new Error('no game scene'), 'stuck'); };
  // every other screen first
  for (const s of ['TitleScene', 'StartScene', 'RankingsScene', 'BadgesScene', 'AboutScene']) { doing = s; K.Game.switchScene(K[s]); frame(8); for (let i = 0; i < 6; i++) { const w = top(); if (w) press(); frame(2); if (!sceneIs(K[s])) break; } closeAll(); }
  say('screens ok'); doing = 'new game'; start(); say('in the game');
  // jump to the first floor asked for by descending, so the state is what a player would have
  while (D.depth < o.from) { god(); closeAll(); K.InterlevelScene.mode = K.InterlevelScene_Mode.DESCEND; K.Game.switchScene(K.InterlevelScene); frame(2); wait(playable); }
  for (;;) {
    const dep = D.depth; floors++; doing = 'arriving'; if (o.verbose) say('arriving ' + dep); frame(5); if (o.verbose) say('arrived ' + app.$scene.constructor.$key + ' ' + (D.hero && D.hero.$ready)); wait(() => !K.Camera.$main || D.hero.$ready, 60);
    if (sceneIs(K.InterlevelScene)) note(new Error('stuck between floors'), 'stuck');
    if (dep >= 2 && D.hero.$STR < 18) D.hero.$STR = 18; if (dep >= 6 && D.hero.lvl < 12) D.hero.lvl = 12;
    let moved = null;
    for (let t = 0; t < o.turns; t++) { if (o.verbose) say(t + ' ' + doing); if (t % 20 === 0) say.beat = console.debug('beat'), await new Promise(r => setTimeout(r));
      if (!playable()) { if (D.hero && !D.hero.isAlive()) { doing = 'death'; frame(30); closeAll(); note(new Error('hero died'), 'info'); start(); while (D.depth < dep) { god(); closeAll(); K.InterlevelScene.mode = K.InterlevelScene_Mode.DESCEND; K.Game.switchScene(K.InterlevelScene); frame(2); wait(playable); } } else if (!wait(playable)) { K.Game.switchScene(K.GameScene); frame(5); } continue; }
      if (D.depth !== dep) { doing = 'returning to the floor'; closeAll(); K.InterlevelScene.returnDepth = dep; K.InterlevelScene.returnPos = moved || 0; K.InterlevelScene.mode = D.depth > dep ? K.InterlevelScene_Mode.ASCEND : K.InterlevelScene_Mode.DESCEND; K.Game.switchScene(K.InterlevelScene); frame(2); wait(playable); continue; }
      god(); moved = D.hero.$pos;
      if (top()) { press(); frame(1); continue; }
      const h = D.hero, L = D.$level;
      if (!h.$ready) { frame(1); if (!wait(() => !playable() || h.$ready || top() || D.hero !== h, 250)) { note(new Error('hero never got a turn; paralysed=' + h.paralysed + ' cur=' + (K.Actor.current && K.Actor.current.constructor.$key)), 'stuck'); K.Actor.current = null; h.curAction = null; h.spendAndNext(0); frame(5); } continue; }
      const cs = K.GameScene.cellSelector, special = cs && cs.listener && cs.listener !== K.GameScene.defaultCellListener;
      try {
        if (special) { cs.enabled = true; const near = [...L.mobs].filter(m => K.Level.fieldOfView[m.$pos]); const c = near.length && R(3) ? pick(near).$pos : h.$pos + pick([1, 2, 3, -1, -2, 32, 64, -32, -64, 33, -33]); K.GameScene.handleCell(Math.max(33, Math.min(990, c))); }
        else {
          const r = R(100);
          if (r < 38) {   // use an item: any kind of item, any of its actions
            if (!itemQ.length) itemQ = all.slice().sort(() => Math.random() - .5);
            const C = itemQ.pop(); doing = 'item ' + C.$key; let it = C.newInstance(); if (R(2)) it.identify && it.identify(); if (R(4) === 0 && it.random) it = it.random() || it;
            while (h.belongings.backpack.items.size() > 14) h.belongings.backpack.items.get(R(14)).detachAll(h.belongings.backpack);
            if (it.collect(h.belongings.backpack)) { it.name(); it.info(); it.price(); it.toString(); it.status(); const ac = list(it.actions(h)); if (ac.length) { const a = pick(ac); doing += ' ' + a; it.execute(h, a); items++; } }
          } else if (r < 46) {   // meet a monster
            if (!mobQ.length) mobQ = mobTypes.slice().sort(() => Math.random() - .5);
            const c = freeNear(); if (c >= 0 && L.mobs.size() < 25) { const n = mobQ.pop(); doing = 'monster ' + n; const m = K[n].newInstance(); m.$pos = c; if (n === 'Statue' || n === 'Mimic') m.items = m.items || new J.rt.ArrayList(); if (m.level === 0 && m.adjustStats) m.adjustStats(dep); K.GameScene.add(m); mobs.add(n); m.description(); }
          } else if (r < 70 && [...L.mobs].some(m => K.Level.fieldOfView[m.$pos])) { const m = pick([...L.mobs].filter(m => K.Level.fieldOfView[m.$pos])); doing = 'fighting ' + m.constructor.$key; mobs.add(m.constructor.$key); K.GameScene.handleCell(m.$pos); if (R(4) === 0 && !(m instanceof K.NPC)) { m.damage(m.HT, h); } }
          else if (r < 78 && L.heaps.size()) { const hp = L.heaps.valueAt(R(L.heaps.size())); doing = 'item pile ' + hp.type; if (K.Level.passable[hp.$pos] || true) { const c = [hp.$pos]; if (!K.Actor.findChar(c[0])) { h.$pos = c[0]; h.$sprite.place(c[0]); D.observe(); K.GameScene.handleCell(c[0]); } } }
          else if (r < 81) { doing = 'npc'; const n = [...L.mobs].filter(m => m instanceof K.NPC); if (n.length) n.length && pick(n).interact(); }
          else if (r < 83) { doing = 'menus'; app.$scene.add(pick([() => new K.WndGame(), () => new K.WndHero(), () => new K.WndCatalogus(), () => new K.WndJournal(), () => new K.WndSettings(true)])()); }
          else if (r < 85) { doing = 'search'; h.search(true); }
          else if (r < 86) { doing = 'save and load'; closeAll(); app.$scene.pause(); K.InterlevelScene.mode = K.InterlevelScene_Mode.CONTINUE; K.Game.switchScene(K.InterlevelScene); frame(2); if (!wait(playable)) { note(new Error('could not load the save: ' + app.$scene.constructor.$key), 'stuck'); start(); } }
          else if (r < 88) { doing = 'trap'; const c = freeNear(); if (c >= 0) { const tr = pick(['TOXIC_TRAP', 'FIRE_TRAP', 'PARALYTIC_TRAP', 'POISON_TRAP', 'ALARM_TRAP', 'LIGHTNING_TRAP', 'GRIPPING_TRAP', 'SUMMONING_TRAP']); K.Level.set(c, K.Terrain[tr]); K.GameScene.updateMap(c); K.GameScene.handleCell(c); } }
          else if (r < 91 && window.OptimumDungeon) { const g = pick(Object.keys(OptimumDungeon.actions())); if (g !== 'nextFloor') { doing = 'gift ' + g; OptimumDungeon.action(g, { by: 'Zoë 🌹 名前', count: 1 + R(3), gift: 'Rose' }); await new Promise(r => setTimeout(r, 70)); } }
          else { doing = 'walking'; let c; do { c = R(1024); } while (!K.Level.passable[c]); if (R(3) === 0 && !K.Actor.findChar(c)) { h.$pos = c; h.$sprite.place(c); D.observe(); } else { L.mapped.fill && L.mapped.fill(true); K.GameScene.handleCell(c); } }
        }
      } catch (e) { note(e, 'crash'); closeAll(); }
      frame(2);
    }
    // finish the floor: beat a boss, then leave the way a player would
    doing = 'leaving floor ' + dep; closeAll(); if (!playable()) wait(playable);
    if (D.bossLevel()) { doing = 'boss on floor ' + dep; const boss = () => [...D.$level.mobs].filter(m => /^(Goo|Tengu|DM300|King|Yog|Yog_RottingFist|Yog_BurningFist)$/.test(m.constructor.$key));
      if (!boss().length) { const L = D.$level; for (let i = 0; i < 300 && !boss().length; i++) { god(); closeAll(); const h = D.hero; if (h.$ready) { let c; do { c = R(1024); } while (!K.Level.passable[c] || K.Actor.findChar(c)); h.$pos = c; h.$sprite.place(c); try { L.press(c, h); } catch (e) { note(e, 'crash'); } K.Dungeon.observe(); h.rest(false); } frame(3); } }
      const saw = boss().map(m => m.constructor.$key); saw.forEach(x => mobs.add(x)); const keyThere = () => D.hero.belongings.getKey(K.SkeletonKey, dep) || [...Array(D.$level.heaps.size()).keys()].some(i => list(D.$level.heaps.valueAt(i).items).some(x => x instanceof K.SkeletonKey)) || D.$level.$map[D.$level.exit] !== K.Terrain.LOCKED_EXIT;
      if (!saw.length && !keyThere()) note(new Error('no boss appeared'), 'check');
      for (let i = 0; i < 600 && boss().length; i++) { god(); if (top()) { closeAll(); } const m = boss()[0], h = D.hero; if (!playable()) break; if (h.$ready) { const c = [...K.Level.NEIGHBOURS8].map(d => m.$pos + d).find(c => K.Level.passable[c] && !K.Actor.findChar(c)); try { if (c && !K.Level.adjacent(h.$pos, m.$pos)) { h.$pos = c; h.$sprite.place(c); D.observe(); } K.GameScene.handleCell(m.$pos); if (i > 40) m.damage(Math.ceil(m.HT / 6), h); } catch (e) { note(e, 'crash'); } } frame(4); }
      if (boss().length) note(new Error('boss would not die: ' + boss()[0].constructor.$key), 'check'); frame(20); }
    if (dep >= o.to) break;
    closeAll(); doing = 'leaving floor ' + dep; const L = D.$level, h = D.hero;
    try { for (const b of ['Paralysis', 'Roots', 'Vertigo', 'Frost', 'Levitation']) h.buff(K[b]) && K.Buff.detach(h, K[b]); wait(() => h.$ready || top(), 200); closeAll();
      if (L.$map[L.exit] === K.Terrain.LOCKED_EXIT || (L.map && L.map[L.exit] === K.Terrain.LOCKED_EXIT)) { if (!h.belongings.getKey(K.SkeletonKey, dep)) { const got = [...Array(L.heaps.size()).keys()].some(i => list(L.heaps.valueAt(i).items).some(x => x instanceof K.SkeletonKey)); if (!got) note(new Error('no skeleton key was dropped'), 'check'); } K.Level.set(L.exit, K.Terrain.UNLOCKED_EXIT); K.GameScene.updateMap(L.exit); }
    } catch (e) { note(e, 'crash'); }
    let ok = false; for (let i = 0; i < 60 && !ok; i++) { god(); closeAll(); const hh = D.hero; if (playable() && D.depth === dep && hh.$ready) { hh.$pos = D.$level.exit; hh.$sprite.place(hh.$pos); const on = [...D.$level.mobs].find(m => m.$pos === hh.$pos); if (on) { on.$pos = freeNear() > 0 ? freeNear() : on.$pos; on.$sprite.place(on.$pos); } K.GameScene.handleCell(hh.$pos); } frame(6); ok = D.depth > dep && playable(); }
    if (!ok) { const hh = D.hero, e = D.$level.exit, w = top(), hp = D.$level.heaps.get(e), c = K.Actor.findChar(e);
      note(new Error(`could not leave the floor: scene ${app.$scene.constructor.$key}, ready ${hh.$ready}, alive ${hh.isAlive()}, paralysed ${hh.paralysed}, rooted ${hh.rooted}, at ${hh.$pos} exit ${e} tile ${D.$level.$map[e]}, window ${w && w.constructor.$key}, pile ${hp && hp.type + ' ' + hp.peek().constructor.$key}, on it ${c && c.constructor.$key}, buffs ${[...hh.buffs()].map(b => b.constructor.$key)}, action ${hh.curAction && hh.curAction.constructor.$key}, turn ${K.Actor.current && K.Actor.current.constructor.$key}`), 'stuck'); K.InterlevelScene.mode = K.InterlevelScene_Mode.DESCEND; K.Game.switchScene(K.InterlevelScene); frame(2); wait(playable); if (D.depth <= dep) break; }
    console.log(`BOT floor ${dep} done, ${errs.size} different errors so far`); await new Promise(r => setTimeout(r));
  }
  // the end of the game
  doing = 'amulet and ending'; closeAll(); try { new K.Amulet().doPickUp(D.hero); frame(20); if (sceneIs(K.AmuletScene)) { K.Game.switchScene(K.GameScene); frame(10); } D.win('test'); K.Game.switchScene(K.SurfaceScene); frame(30); K.Game.switchScene(K.RankingsScene); frame(10); } catch (e) { note(e, 'crash'); }
  // dying
  doing = 'dying'; try { start(); closeAll(); D.hero.damage(9999, D.hero); frame(60); K.Game.switchScene(K.RankingsScene); frame(10); } catch (e) { note(e, 'crash'); }
  return { bosses: [...mobs].filter(m => /Goo|Tengu|DM300|^King$|Yog/.test(m)), depth: D.depth, floors, items, mobs: [...mobs], windows: [...windows], errors: [...errs.values()].filter(e => !/^info/.test(e.what)) };
};
