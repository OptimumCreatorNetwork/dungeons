J.def('PixelDungeon', 'com.watabou.pixeldungeon.PixelDungeon', () => class PixelDungeon extends J.Obj {
  static challenges() { return 0; } static landscape() { return false; } static reportException(e) { console.error('REPORT', e); } static soundFx() { return false; } static music() { return false; } static switchNoFade() {} static scene() { return null; }
});
J.def('Game', 'com.watabou.noosa.Game', () => class Game extends J.Obj {
  static instance = { openFileInput: (n) => J.openIn(n), openFileOutput: (n) => J.openOut(n), deleteFile: (n) => J.files.del(n) };
  static elapsed = 0; static timeScale = 1; static width = 480; static height = 800; static density = 1; static version = '1.0';
  static scene() { return null; } static switchScene() {} static resetScene() {}
});
J.def('Sample', 'com.watabou.noosa.audio.Sample', () => class Sample extends J.Obj { static INSTANCE = { load() {}, play() { return 0; }, unload() {}, enable() {}, volume() {} }; });
J.def('Music', 'com.watabou.noosa.audio.Music', () => class Music extends J.Obj { static INSTANCE = { play() {}, stop() {}, pause() {}, resume() {}, mute() {}, enable() {}, volume() {}, isPlaying() { return false; } }; });
