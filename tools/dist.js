// Optimum Dungeon: makes the playable build (dist/) and a zip for the Optimum Games plugin.
//   node tools/dist.js [out-folder]
// The zip holds index.html at the top, the scripts, the translated game, the pictures and sounds,
// the licence, and SOURCE.txt saying where the complete source code is (GPL-3).
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const outDir = process.argv[2] || DIST;

const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
fs.rmSync(DIST, { recursive: true, force: true }); fs.mkdirSync(DIST, { recursive: true });

// the page: pictures and sounds come from assets/ in the build
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .replace("window.ASSET_BASE = 'original/pixel-dungeon/assets/'", "window.ASSET_BASE = 'assets/'");
fs.writeFileSync(path.join(DIST, 'index.html'), html);
for (const m of html.matchAll(/<script src="([^"]+)"/g)) copy(path.join(ROOT, m[1]), path.join(DIST, m[1]));
copy(path.join(ROOT, 'build', 'assets.json'), path.join(DIST, 'build', 'assets.json'));
for (const f of fs.readdirSync(path.join(ROOT, 'original', 'pixel-dungeon', 'assets'))) if (/\.(png|mp3|ogg|jpg)$/i.test(f)) copy(path.join(ROOT, 'original', 'pixel-dungeon', 'assets', f), path.join(DIST, 'assets', f));
for (const f of fs.readdirSync(path.join(ROOT, 'art'))) if (/\.(png|mp3|ogg|jpg)$/i.test(f)) copy(path.join(ROOT, 'art', f), path.join(DIST, 'art', f));
copy(path.join(ROOT, 'LICENSE'), path.join(DIST, 'LICENSE'));

for (const f of fs.readdirSync(path.join(ROOT, 'art', 'fonts'))) copy(path.join(ROOT, 'art', 'fonts', f), path.join(DIST, 'art', 'fonts', f));

let commit = 'unknown', branch = 'port';
try { commit = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim(); branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: ROOT }).toString().trim(); } catch {}
fs.writeFileSync(path.join(DIST, 'SOURCE.txt'), [
  `Optimum Dungeon ${pkg.version}`,
  '',
  'A modified version of Pixel Dungeon and PD-classes by Watabou (Oleg Dolya), changed by Optimum Creator Network.',
  'Free software under the GNU General Public License version 3 (see LICENSE). There is no warranty.',
  '',
  'Complete source code for this build:',
  `  https://github.com/OptimumCreatorNetwork/dungeons/tree/${commit}`,
  `  (branch ${branch}, commit ${commit})`,
  '',
  'Original game: https://github.com/watabou/pixel-dungeon',
  'Text in Barlow Semi Condensed by The Barlow Project Authors (SIL Open Font License 1.1, art/fonts/OFL.txt).',
  'Logo lettering drawn from the Anton typeface by Vernon Adams (SIL Open Font License 1.1).',
  '',
].join('\n'));

fs.mkdirSync(outDir, { recursive: true });
const zip = path.join(path.resolve(outDir), `optimum-dungeon-${pkg.version}.zip`);
fs.rmSync(zip, { force: true });
execSync(`cd "${DIST}" && zip -qr "${zip}" .`);
const n = execSync(`unzip -l "${zip}" | tail -1`).toString().trim();
console.log(`dist/ ready; ${path.relative(process.cwd(), zip) || zip} (${(fs.statSync(zip).size / 1048576).toFixed(1)} MB, ${n})`);
