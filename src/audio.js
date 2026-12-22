/* Optimum Dungeon: sound effects (Sample) and music (Music) with the browser's Web Audio.
   Same API as the original's Android versions. Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const J = G.J;
let ctx = null; const ac = () => ctx || (ctx = new (G.AudioContext || G.webkitAudioContext)());
// browsers start sound only after the player touches the page
const unlock = () => { try { ac().resume(); } catch {} }; addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
// Optimum Dungeon's own artwork (art/) replaces the original's file of the same name
J.ownAssets = J.ownAssets || new Set();
J.assetUrl = (n) => J.ownAssets.has(n) ? (G.ART_BASE || 'art/') + n : (G.ASSET_BASE || 'assets/') + n;

const buffers = new Map();
function load(name) {
  if (!buffers.has(name)) buffers.set(name, fetch(J.assetUrl(name)).then(r => r.arrayBuffer()).then(b => ac().decodeAudioData(b)).catch(() => null));
  return buffers.get(name);
}

J.def('Sample', 'com.watabou.noosa.audio.Sample', () => class Sample extends J.Enum {
  static INSTANCE = null; static MAX_STREAMS = 8;
  static $clinit() { Sample.INSTANCE = J.enumConst(new Sample(), 'INSTANCE', 0); Sample.$values = [Sample.INSTANCE]; }
  enabled = true; vol = 1; playing = 0;
  reset() {} pause() { } resume() {}
  load(...assets) { if (assets.length === 1 && Array.isArray(assets[0])) assets = assets[0]; for (const a of assets) load(a); }
  unload() {}
  play(id, a, b, rate) {
    if (!this.enabled || this.playing >= Sample.MAX_STREAMS) return 0;
    const vol = (b === undefined ? (a === undefined ? 1 : a) : (a + b) / 2) * this.vol;
    load(id).then(buf => { if (!buf) return; const c = ac(); const s = c.createBufferSource(); s.buffer = buf; if (rate) s.playbackRate.value = rate;
      const g = c.createGain(); g.gain.value = vol; s.connect(g).connect(G.gameSoundOut || c.destination); this.playing++; s.onended = () => this.playing--; s.start(); });
    return 1;
  }
  enable(v) { this.enabled = v; } isEnabled() { return this.enabled; } volume(v) { this.vol = v; }
});

J.def('Music', 'com.watabou.noosa.audio.Music', () => class Music extends J.Enum {
  static INSTANCE = null;
  static $clinit() { Music.INSTANCE = J.enumConst(new Music(), 'INSTANCE', 0); Music.$values = [Music.INSTANCE]; }
  enabled = true; vol = 1; lastPlayed = null; looping = false; el = null;
  play(name, looping) {
    if (this.isPlaying() && this.lastPlayed === name) return;
    this.stop(); this.lastPlayed = name; this.looping = looping;
    if (!this.enabled || !name) return;
    const a = this.el = new Audio(J.assetUrl(name)); a.loop = !!looping; a.volume = this.vol; a.play().catch(() => { const go = () => { removeEventListener('pointerdown', go); if (this.el === a) a.play().catch(() => {}); }; addEventListener('pointerdown', go); });
  }
  mute() { this.lastPlayed = null; this.stop(); }
  pause() { if (this.el) this.el.pause(); }
  resume() { if (this.el && this.enabled) this.el.play().catch(() => {}); }
  stop() { if (this.el) { this.el.pause(); this.el.src = ''; this.el = null; } }
  volume(v) { this.vol = v; if (this.el) this.el.volume = v; }
  isPlaying() { return !!this.el && !this.el.paused; }
  enable(v) { this.enabled = v; if (this.isPlaying() && !v) this.stop(); else if (v && this.lastPlayed) this.play(this.lastPlayed, this.looping); }
  isEnabled() { return this.enabled; }
});
})(window);
