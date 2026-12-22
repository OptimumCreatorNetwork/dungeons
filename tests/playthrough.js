// Automatic player: runs the real game in a browser (needs playwright and Chrome) through every floor, using items,
// fighting everything, opening windows and saving / loading. Reports every error, including ones the game swallows.
//   node tests/playthrough.js [warrior|mage|rogue|huntress] [seed] [turns per floor] [first floor] [last floor]
const path = require('path'), http = require('http'), fs = require('fs');
let pw; for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright']) { try { pw = require(p); break; } catch {} }
const [cls = 'warrior', seed = '1', turns = '350', from = '1', to = '26'] = process.argv.slice(2);
const ROOT = path.join(__dirname, '..'), types = { html: 'text/html', js: 'text/javascript', json: 'application/json', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); } }); });
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
  const p = await b.newPage({ viewport: { width: 360, height: 640 } });
  p.on('pageerror', e => console.log('PAGE ERROR', e.stack)); p.on('console', m => { const t = m.text(); if (t.startsWith('BOT')) console.log(t.slice(4)); });
  await p.addInitScript((s) => { let a = s * 7919 + 13; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, +seed);
  const mark = (m) => process.env.VERBOSE && console.log('..', m); mark('open');
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  await p.waitForFunction(() => window.game && window.game.$scene, null, { timeout: 60000 });
  mark('running');
  await p.addScriptTag({ path: path.join(__dirname, 'bot.js') });
  // if the page stops answering, say where it is looping
  const cdp = await p.context().newCDPSession(p); await cdp.send('Debugger.enable'); let beat = Date.now();
  p.on('console', () => { beat = Date.now(); });
  cdp.on('Debugger.paused', (e) => { console.log('HANG:\n' + e.callFrames.slice(0, 14).map(f => '   ' + f.functionName + ' ' + f.url.split('/').pop() + ':' + (f.location.lineNumber + 1) + ':' + f.location.columnNumber).join('\n')); process.exit(2); });
  setInterval(() => { if (Date.now() - beat > 15000) cdp.send('Debugger.pause'); }, 5000).unref();
  mark('bot added');
  const res = await p.evaluate((o) => window.runBot(o), { cls, turns: +turns, from: +from, to: +to, verbose: !!process.env.VERBOSE, draw: +(process.env.DRAW || 0) });
  console.log(`${cls} seed ${seed}: reached floor ${res.depth}; floors ${res.floors}; items used ${res.items}; monsters met ${res.mobs.length}; windows ${res.windows.length}; bosses ${res.bosses}`);
  console.log(res.errors.length ? `${res.errors.length} different errors:\n` + res.errors.map(e => `[floor ${e.depth}, x${e.n}] ${e.what}\n   ${e.stack}`).join('\n') : 'no errors');
  await b.close(); srv.close(); process.exit(res.errors.length ? 1 : 0);
})();
