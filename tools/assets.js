// Lists the game's pictures and sounds (build/assets.json), so the page can load them before the game starts.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'original', 'pixel-dungeon', 'assets');
const files = fs.readdirSync(dir).filter(f => /\.(png|jpg|mp3|ogg)$/i.test(f)).sort();
// Optimum Dungeon's own artwork in art/ is used instead of the original file of the same name
const artDir = path.join(__dirname, '..', 'art');
const own = fs.existsSync(artDir) ? fs.readdirSync(artDir).filter(f => /\.(png|jpg|mp3|ogg)$/i.test(f)).sort() : [];
const all = [...new Set([...files, ...own])].sort();
fs.writeFileSync(path.join(__dirname, '..', 'build', 'assets.json'), JSON.stringify({ images: all.filter(f => /\.(png|jpg)$/i.test(f)), sounds: all.filter(f => /\.(mp3|ogg)$/i.test(f)), own }));
console.log(files.length, 'assets listed');
