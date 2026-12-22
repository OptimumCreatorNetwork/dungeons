// Lists the game's pictures and sounds (build/assets.json), so the page can load them before the game starts.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'original', 'pixel-dungeon', 'assets');
const files = fs.readdirSync(dir).filter(f => /\.(png|jpg|mp3|ogg)$/i.test(f)).sort();
fs.writeFileSync(path.join(__dirname, '..', 'build', 'assets.json'), JSON.stringify({ images: files.filter(f => /\.(png|jpg)$/i.test(f)), sounds: files.filter(f => /\.(mp3|ogg)$/i.test(f)) }));
console.log(files.length, 'assets listed');
