/* Optimum Dungeon: gifts from a LIVE that do things in the game.

   ACTIONS below is the list of things a gift can do. To add one, add an entry: it then shows up in the settings panel
   by itself. Each has: name, icon, what (one line for the panel), say (what the banner says), and run(o), where
   o = { n: how many, by: who sent it, gift: the gift's name }. run returns false when there is nothing to do.

   Gifts arrive in one of three ways:
   - from Optimum Creator Studio on the same computer (its gift alerts feed, ws://127.0.0.1:7477), when switched on
   - window.OptimumDungeon.gift({ name, coins, count, by }) or .action('heal', { by, count })
   - postMessage from the page around the game: { type: 'optimum-dungeon', gift: {…} } or { type: 'optimum-dungeon', action: 'heal', by, count }
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const J = G.J, now = () => performance.now();
const hero = () => $K.Dungeon.hero, level = () => $K.Dungeon.$level;
const playing = () => { const g = G.game; return !!(g && g.$scene instanceof $K.GameScene && !g.requestedReset && hero() && hero().isAlive() && hero().$sprite && level()); };
const closeWindows = () => { for (const m of [...G.game.$scene.members.a]) if (m && m instanceof $K.Window) m.hide(); };
const float = (text, good) => hero().$sprite.showStatus(good ? $K.CharSprite.POSITIVE : $K.CharSprite.NEGATIVE, text);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** take off a piece of equipment even if it's cursed (the gift is stronger than the curse, the item stays cursed) */
function takeOff(item, collect) {
  const cursed = item.cursed; item.cursed = false;
  try { return item.doUnequip(hero(), collect, false); } finally { item.cursed = cursed; $K.QuickSlot.refresh(); }
}

/* ---------- the player's controls, held while the hero is frozen or running ---------- */
const hold = { until: 0, run: null };
G.ODHeld = () => !!hold.run || now() < hold.until;

const ACTIONS = {
  heal: { name: 'Increase health', icon: '💚', what: 'Gives back a quarter of full health.', say: 'healed you',
    run(o) { const h = hero(), v = Math.min(h.HT - h.HP, Math.ceil(h.HT * 0.25) * o.n); if (v <= 0) return false;
      h.HP += v; float('+' + v, true); h.$sprite.emitter().burst($K.Speck.factory($K.Speck.HEALING), 6); play('SND_DRINK'); } },
  hurt: { name: 'Decrease health', icon: '💔', what: 'Takes away 15% of full health.', say: 'hurt you',
    run(o) { const h = hero(), v = Math.min(cfg.canKill ? h.HP : h.HP - 1, Math.ceil(h.HT * 0.15) * o.n); if (v <= 0) return false;
      h.$sprite.bloodBurstA(h.$sprite.center(), v); h.$sprite.flash(); play('SND_HIT');
      if (v >= h.HP) { h.HP = 0; float(String(v)); $K.Dungeon.fail(`Finished off by a gift from ${o.by || 'a viewer'} on floor ${$K.Dungeon.depth}`); h.die(null); } else { h.HP -= v; float(String(v)); } } },
  freeze: { name: 'Stand still for 5 seconds', icon: '🧊', what: 'You can\'t do anything for 5 seconds, and monsters keep moving.', say: 'froze you',
    run(o) { const h = hero(); h.interrupt(); hold.until = Math.min(Math.max(now(), hold.until) + 5000 * o.n, now() + 30000); hold.tick = now() + 1000;
      if (!hold.ice) { hold.ice = true; h.$sprite.add($K.CharSprite_State.FROZEN); } play('SND_SHATTER'); } },
  dropWeapon: { name: 'Drop weapon', icon: '🗡️', what: 'Your weapon falls on the floor. Pick it up and equip it again to use it.', say: 'made you drop your weapon',
    run() { const h = hero(), w = h.belongings.$weapon; if (!w) return false; if (!takeOff(w, false)) return false;
      const heap = level().drop(w, h.$pos); if (heap.$sprite) heap.$sprite.drop(); float('dropped ' + w.name()); play('SND_MISS'); } },
  removeArmour: { name: 'Remove armour', icon: '🛡️', what: 'Your armour comes off and goes in your backpack.', say: 'took your armour off',
    run() { const h = hero(), a = h.belongings.$armor; if (!a) return false; if (!takeOff(a, true)) return false; float('no armour!'); play('SND_ITEM'); } },
  nextFloor: { name: 'Run to the next floor', icon: '🏃', what: 'You run for the stairs and go down. Boss floors have to be beaten first.', say: 'sent you running to the next floor',
    run() { const L = level(), T = $K.Terrain; if (L.exit <= 0 || !$K.Level.passable[L.exit] && L.$map[L.exit] !== T.EXIT && L.$map[L.exit] !== T.UNLOCKED_EXIT || L.$map[L.exit] === T.LOCKED_EXIT || $K.Dungeon.depth >= 25) return false;
      closeWindows(); L.mapped.fill(true); hero().interrupt(); hold.run = { level: L, start: now(), next: 0 }; float('run!', true); } },
};
const play = (s) => { try { $K.Sample.INSTANCE.play($K.Assets[s]); } catch {} };

/* ---------- every moment: the freeze, the run, and the next gift in line ---------- */
const queue = [];
function tick() {
  if (!G.game || !G.$K || !queue.length && !hold.ice && !hold.run) return;
  if (!playing()) { if (hold.ice || hold.run) { hold.until = 0; hold.ice = false; hold.run = null; } return; }
  const h = hero(), t = now();
  if (hold.ice) {
    if (t >= hold.until) { hold.ice = false; h.$sprite.remove($K.CharSprite_State.FROZEN); }
    else if (t >= hold.tick && h.$ready) { hold.tick = t + 1000; h.spendAndNext(1); float(String(Math.ceil((hold.until - t) / 1000))); }   // a turn a second
  }
  if (hold.run) {
    const r = hold.run, L = r.level;
    if (L !== level()) hold.run = null;
    else if (t - r.start > 9000) {   // the way is blocked (a locked door, a crowd): down they go anyway
      hold.run = null; h.curAction = null; $K.InterlevelScene.mode = $K.InterlevelScene_Mode.DESCEND; $K.Game.switchScene($K.InterlevelScene);
    } else if (h.$ready && !hold.ice && t >= r.next) { r.next = t + 60; closeWindows(); h.curAction = new $K.HeroAction_Descend(L.exit); if (h.act()) h.next(); }
    return;
  }
  if (!queue.length || !h.$ready && t - queue[0].at < 4000) return;
  const o = queue.shift(), A = ACTIONS[o.id]; let ok = false;
  try { ok = A.run(o) !== false; } catch (e) { console.error('gift action', o.id, e); }
  banner(o, A, ok);
}
setInterval(tick, 50);

/** put an action in line */
function action(id, o = {}) {
  if (!ACTIONS[id]) return false;
  const n = clamp(Math.floor(+o.count || 1), 1, 20);
  queue.push({ id, n, by: String(o.by || '').slice(0, 40), gift: String(o.gift || ''), image: o.image || '', at: now() });
  if (queue.length > 100) queue.shift();
  return true;
}

/* ---------- settings (kept in this browser) ---------- */
const DEFAULTS = { studio: false, canKill: false, banner: true, rules: [
  { on: true, action: 'heal', gift: 'Rose', coins: 0 }, { on: true, action: 'hurt', gift: 'GG', coins: 0 }, { on: true, action: 'freeze', gift: 'Ice Cream Cone', coins: 0 },
  { on: true, action: 'dropWeapon', gift: 'Finger Heart', coins: 0 }, { on: true, action: 'removeArmour', gift: 'Perfume', coins: 0 }, { on: true, action: 'nextFloor', gift: 'Doughnut', coins: 0 } ] };
let cfg = JSON.parse(JSON.stringify(DEFAULTS)), seen = [];
try { const s = JSON.parse(localStorage.getItem('od:gifts') || 'null'); if (s && Array.isArray(s.rules)) cfg = { ...cfg, ...s }; seen = JSON.parse(localStorage.getItem('od:giftsSeen') || '[]'); } catch {}
const save = () => { try { localStorage.setItem('od:gifts', JSON.stringify(cfg)); } catch {} };

const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** a gift arrived: do what its rules say. A rule naming the gift wins over the "any gift worth at least" rules,
    and of those the highest one the gift reaches is used */
function gift(g) {
  const name = String(g.name || ''), coins = +g.coins || 0, count = Math.max(1, Math.floor(+g.count || 1));
  if (name && !seen.some(x => x.name === name)) { seen.push({ name, coins }); seen = seen.slice(-200); try { localStorage.setItem('od:giftsSeen', JSON.stringify(seen)); } catch {} if (panel) fillNames(); }
  const on = cfg.rules.filter(r => r.on && ACTIONS[r.action]);
  let hits = on.filter(r => r.gift && norm(r.gift) === norm(name));
  if (!hits.length) { const c = on.filter(r => !r.gift && r.coins > 0 && coins >= r.coins), top = Math.max(0, ...c.map(r => r.coins)); hits = c.filter(r => r.coins === top); }
  for (const r of hits) action(r.action, { by: g.by, count, gift: name, image: g.image });
  return hits.length;
}

/* ---------- Optimum Creator Studio on this computer ---------- */
// Browsers now ask before a website may talk to an app on the computer, and don't even ask when the game sits inside
// another site's page. So after a few tries, say so and offer the game in a tab of its own.
let misses = 0;
async function help() {
  const el = panel && panel.querySelector('.why'); if (!el) return;
  if (!cfg.studio || misses < 3) { el.replaceChildren(); return; }
  let denied = false; try { denied = (await navigator.permissions.query({ name: 'loopback-network' })).state === 'denied'; } catch {}
  el.replaceChildren(denied ? 'Your browser is blocking the connection. ' : 'Can\'t find Creator Studio yet. Check that it\'s open on this computer. ');
  if (G.top !== G) el.append('Inside a web page the browser may not allow it, so try ', Object.assign(document.createElement('a'), { href: location.href, target: '_blank', rel: 'noopener', textContent: 'opening the game in its own tab' }), '.');
  else if (denied) el.append('Click the icon beside the address, open the site\'s settings, and allow access to apps on this device.');
}
let ws = null, wsState = 'off', port = 7477, retry = 0; const streaks = new Map();
function setState(s) { wsState = s; const el = panel && panel.querySelector('.st'); if (el) { el.className = 'st ' + s; el.textContent = { off: 'Off', trying: 'Looking for Creator Studio…', on: 'Connected to Creator Studio' }[s]; } }
function connect() {
  clearTimeout(retry); if (ws) { const w = ws; ws = null; try { w.close(); } catch {} }
  if (!cfg.studio) return setState('off');
  if (wsState !== 'on') setState('trying');
  let w; try { w = ws = new WebSocket(`ws://127.0.0.1:${port}/api/ws?w=giftAlerts`); } catch { retry = setTimeout(connect, 5000); return; }
  w.onopen = () => { if (ws === w) { misses = 0; setState('on'); help(); } };
  w.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.kind !== 'gift' || !m.gift) return; const g = m.gift;
    // a run of the same gift arrives as a growing count: only what's new counts
    const key = g.key || (g.user && g.user.username) + '|' + g.name, last = streaks.get(key), total = Math.max(1, +g.count || 1);
    const fresh = last && Date.now() - last.t < 15000 && total >= last.n && !last.end ? total - last.n : last && last.end && Date.now() - last.t < 3000 && total === last.n ? 0 : total;
    streaks.set(key, { n: total, t: Date.now(), end: !!g.end }); if (streaks.size > 500) streaks.delete(streaks.keys().next().value);
    if (fresh > 0) gift({ name: g.name, coins: g.coins, count: fresh, by: g.user && (g.user.nickname || g.user.username), image: g.image }); };
  w.onclose = () => { if (ws !== w) return; misses = wsState === 'on' ? 0 : misses + 1; help(); ws = null; const was = wsState === 'on'; setState(cfg.studio ? 'trying' : 'off'); if (!was) port = port >= 7480 ? 7477 : port + 1; if (cfg.studio) retry = setTimeout(connect, was ? 1000 : 2500); };
}

/* ---------- the banner ---------- */
const css = `
.od-b{position:fixed;left:50%;top:max(9vh,64px);transform:translate(-50%,-14px);display:flex;align-items:center;gap:12px;max-width:min(560px,86vw);padding:10px 18px 10px 12px;border-radius:14px;color:#fff;font:600 clamp(15px,2.1vmin,24px)/1.25 "Optimum Dungeon",system-ui,sans-serif;background:rgba(16,9,44,.92);box-shadow:0 0 0 2px #ff2d95,0 10px 34px rgba(255,45,149,.35);opacity:0;transition:.25s;pointer-events:none;z-index:5}
.od-b.in{opacity:1;transform:translate(-50%,0)}.od-b i{font-style:normal;font-size:1.7em;line-height:1}.od-b img{width:1.9em;height:1.9em;object-fit:contain}.od-b b{color:#ff9fd6}.od-b.no{box-shadow:0 0 0 2px #6d5fc0,0 10px 30px rgba(0,0,0,.4)}
.od-p{position:fixed;inset:0;z-index:8;display:flex;align-items:center;justify-content:center;background:rgba(4,2,14,.72);font:500 15px/1.45 "Optimum Dungeon",system-ui,sans-serif;color:#ece9ff;touch-action:auto;user-select:text;-webkit-user-select:text}
.od-p>div{box-sizing:border-box;width:min(720px,96vw);max-height:94vh;overflow:auto;padding:22px;border-radius:16px;background:#130b33;box-shadow:0 0 0 2px #5a4ba6,0 24px 70px rgba(0,0,0,.6)}
.od-p h2{margin:0 0 4px;font-size:23px;color:#ff9fd6}.od-p p{margin:0 0 14px;color:#b9b2dd}.od-p label{display:flex;gap:9px;align-items:flex-start;margin:8px 0;cursor:pointer}.od-p label small{display:block;color:#a49ccc;font-size:13px}
.od-p input[type=checkbox]{width:18px;height:18px;margin:2px 0 0;accent-color:#ff2d95;flex:none}
.od-p .row{display:grid;grid-template-columns:22px minmax(0,1.25fr) minmax(0,1.5fr) auto auto;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #2c2160}
.od-p select,.od-p input[type=text],.od-p input[type=number]{box-sizing:border-box;width:100%;min-width:0;padding:8px 9px;border:1px solid #4b3f8f;border-radius:8px;background:#0b0622;color:#fff;font:inherit}
.od-p .when{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:6px}
.od-p button{padding:8px 13px;border:0;border-radius:8px;background:#35297a;color:#fff;font:inherit;font-weight:600;cursor:pointer}.od-p button:hover{background:#4637a0}.od-p button.go{background:#c9116b}.od-p button.go:hover{background:#ec1f85}.od-p :is(button,input,select):focus-visible{outline:2px solid #5fd0ff;outline-offset:1px}
.od-p .foot{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;margin-top:16px}.od-p .st{display:inline-block;margin:0 0 6px 27px;font-size:13px;color:#a49ccc}.od-p .why{margin:0 0 6px 27px;font-size:13px;color:#ffd34a}.od-p .why:empty{display:none}.od-p a{color:#5fd0ff}.od-p .st.on{color:#53fc88}.od-p .st.trying{color:#ffd34a}
@media(max-width:620px){.od-p .row{grid-template-columns:22px minmax(0,1fr) auto auto}.od-p .when{grid-column:2/5;grid-row:2}}
@media(prefers-reduced-motion:reduce){.od-b{transition:none}}`;
const st = document.createElement('style'); st.textContent = css; document.head.append(st);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
let shown = null, hideT = 0;
function banner(o, A, ok) {
  if (!cfg.banner) return;
  if (shown) shown.remove(); clearTimeout(hideT);
  const b = shown = el('div', { className: 'od-b' + (ok ? '' : ' no') });
  b.append(/^https:\/\//.test(o.image) ? el('img', { src: o.image, alt: '' }) : el('i', { textContent: A.icon }));
  const line = el('span'); line.append(el('b', { textContent: o.by || 'A viewer' }), ok ? ` ${A.say}` : ` tried “${A.name}”, but there was nothing to do`, o.gift ? ` (${o.gift}${o.n > 1 ? ' ×' + o.n : ''})` : o.n > 1 ? ` ×${o.n}` : ''); b.append(line);
  document.body.append(b); requestAnimationFrame(() => b.classList.add('in')); void b.offsetWidth;
  hideT = setTimeout(() => { b.classList.remove('in'); setTimeout(() => { b.remove(); if (shown === b) shown = null; }, 300); }, 3500);
}

/* ---------- the settings panel ---------- */
let panel = null;
const fillNames = () => { const d = panel.querySelector('datalist'); d.replaceChildren(...[...seen].sort((a, b) => a.name.localeCompare(b.name)).map(g => el('option', { value: g.name, label: g.coins ? g.coins + ' coins' : '' }))); };
function open() {
  if (panel) return close();
  const rows = el('div');
  const draw = () => rows.replaceChildren(...cfg.rules.map((r, i) => {
    const row = el('div', { className: 'row' }), when = el('div', { className: 'when' });
    const byCoins = !r.gift && r.coins > 0 || r.by === 'coins';
    const val = byCoins ? el('input', { type: 'number', min: 1, value: r.coins || 1, title: 'Coins', oninput() { r.coins = Math.max(1, +this.value || 1); save(); } })
      : el('input', { type: 'text', value: r.gift || '', placeholder: 'Gift name', oninput() { r.gift = this.value.trim(); save(); } });
    val.setAttribute('aria-label', byCoins ? 'Coins' : 'Gift name'); if (!byCoins) val.setAttribute('list', 'od-gifts');
    const kind = el('select', { onchange() { r.by = this.value; if (this.value === 'coins') { r.gift = ''; r.coins = r.coins || 100; } else r.coins = 0; save(); draw(); } }, new Option('This gift', 'gift', false, !byCoins), new Option('Coins or more', 'coins', false, byCoins)); kind.setAttribute('aria-label', 'When');
    when.append(kind, val);
    const act = el('select', { onchange() { r.action = this.value; save(); } }, ...Object.entries(ACTIONS).map(([id, a]) => new Option(a.icon + ' ' + a.name, id, false, r.action === id))); act.setAttribute('aria-label', 'What it does');
    const on = el('input', { type: 'checkbox', checked: r.on, onchange() { r.on = this.checked; save(); } }); on.setAttribute('aria-label', 'On');
    row.append(on, act, when, el('button', { textContent: 'Test', onclick() { if (!playing()) return note('Start a game first, then test.'); close(); action(r.action, { by: 'Test', gift: r.gift }); } }), el('button', { textContent: '✕', title: 'Remove', onclick() { cfg.rules.splice(i, 1); save(); draw(); } }));
    return row;
  }));
  const msg = el('p'), note = (t) => { msg.textContent = t; };
  const check = (key, title, small, then) => el('label', {}, el('input', { type: 'checkbox', checked: cfg[key], onchange() { cfg[key] = this.checked; save(); then && then(); } }), el('span', {}, title, el('small', { textContent: small })));
  const box = el('div', {}, el('h2', { textContent: 'Gift actions' }), el('p', { textContent: 'Choose what your viewers\' gifts do in the game.' }),
    check('studio', 'Use gifts from Optimum Creator Studio', 'Creator Studio must be open on this computer and connected to your LIVE. Your browser may ask to allow access to apps on this device: choose Allow.', () => { port = 7477; misses = 0; connect(); help(); }), el('span', { className: 'st' }), el('div', { className: 'why' }),
    check('banner', 'Show who sent it', 'A short message on the game each time a gift does something.'), check('canKill', 'Gifts can finish you off', 'When this is off, “Decrease health” always leaves you with at least 1 health.'),
    rows, msg, el('datalist', { id: 'od-gifts' }),
    el('div', { className: 'foot' }, el('span', {}, el('button', { textContent: '+ Add another', onclick() { cfg.rules.push({ on: true, action: 'heal', gift: '', coins: 0 }); save(); draw(); } })), el('button', { className: 'go', textContent: 'Done', onclick: () => close() })));
  panel = el('div', { className: 'od-p', onpointerdown(e) { if (e.target === panel) close(); } }, box); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Gift actions');
  for (const ev of ['keydown', 'keyup']) panel.addEventListener(ev, (e) => { if (e.key === 'Escape' && ev === 'keydown') close(); e.stopPropagation(); });
  document.body.append(panel); draw(); fillNames(); setState(wsState); help(); box.querySelector('input').focus();
}
function close() { if (panel) { panel.remove(); panel = null; try { document.getElementById('game').focus(); } catch {} } }

J.def('GiftActions', 'com.optimum.dungeon.GiftActions', () => class GiftActions extends J.Obj { static open() { open(); } });
G.OptimumDungeon = { gift, action, settings: open, actions: () => Object.fromEntries(Object.entries(ACTIONS).map(([k, a]) => [k, a.name])) };
addEventListener('message', (e) => {
  if (e.source !== G.parent && e.source !== G && e.source !== G.opener) return;
  const m = e.data; if (!m || m.type !== 'optimum-dungeon') return;
  if (m.gift && typeof m.gift === 'object') gift(m.gift); else if (typeof m.action === 'string') action(m.action, m);
});
connect();
})(window);
