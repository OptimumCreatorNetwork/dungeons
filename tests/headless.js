// Headless check: start a Warrior game and generate floor 1 with the translated code (no graphics).
const path = require('path');
require(path.join(__dirname, '..', 'src', 'runtime.js')); require(path.join(__dirname, '..', 'build', 'game.js')); require('./stubs.js');
const D = $K.Dungeon, T = $K.Terrain, t0 = Date.now();
$K.StartScene.curClass = $K.HeroClass.WARRIOR; $K.Generator.reset(); D.init();
const lv = D.newLevel(); D.switchLevel(lv, lv.entrance);
const W = $K.Level.WIDTH, map = lv.map || lv.$map;
const sym = { [T.WALL]: '#', [T.WALL_DECO]: '#', [T.EMPTY]: '.', [T.EMPTY_DECO]: '.', [T.EMPTY_SP]: '.', [T.GRASS]: '"', [T.HIGH_GRASS]: '"', [T.WATER]: '~', [T.DOOR]: '+', [T.OPEN_DOOR]: "'", [T.LOCKED_DOOR]: 'L', [T.ENTRANCE]: '<', [T.EXIT]: '>', [T.EMBERS]: ',', [T.BOOKSHELF]: 'B', [T.CHASM]: ' ', [T.BARRICADE]: '=', [T.STATUE]: 'S', [T.PEDESTAL]: 'P', [T.WELL]: 'O', [T.ALCHEMY]: 'A', [T.CHASM_FLOOR]: ' ' };
const mobs = new Map([...lv.mobs].map(m => [m.pos, m])), heaps = lv.heaps;
const rows = [];
for (let y = 0; y < $K.Level.HEIGHT; y++) { let r = ''; for (let x = 0; x < W; x++) { const c = x + y * W, t = map[c];
  r += c === D.hero.pos ? '@' : mobs.has(c) ? 'm' : heaps.get(c) ? '*' : (sym[t] ?? (t === T.CHASM ? ' ' : $K.Terrain.flags[t] & T.PASSABLE ? '.' : t === 0 ? ' ' : '^')); }
  if (r.replace(/[ #]/g, '').length) rows.push(r.replace(/\s+$/, '')); }
console.log(`floor ${D.depth}: ${lv.constructor.name}, ${lv.mobs.size()} monsters, ${heaps.size()} item piles, ${Date.now() - t0} ms`);
console.log(rows.join('\n'));
const h = D.hero;
console.log('hero:', h.className(), 'HP', h.HP + '/' + h.HT, 'STR', h.$STR, '| weapon:', h.belongings.$weapon && h.belongings.$weapon.name(), '| armour:', h.belongings.$armor && h.belongings.$armor.name(), '| bag:', [...h.belongings.backpack.items].map(i => i.name()).join(', '));
console.log('monsters:', [...lv.mobs].map(m => m.$name + ' (' + m.HP + ' HP)').join(', '));
console.log('items:', [...Array(heaps.size()).keys()].map(i => heaps.valueAt(i).peek().name()).join(', '));
