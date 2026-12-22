/* Optimum Dungeon: the main loop (com.watabou.noosa.Game), written for the browser.
   Same behaviour as the original: scenes, a step and a draw each frame, touches and keys queued between frames.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const J = G.J, rt = J.rt;

/* SharedPreferences, kept in the browser's storage */
class Prefs extends J.Obj {
  constructor() { super(); try { this.o = JSON.parse(J.files.read('prefs.json') || '{}'); } catch { this.o = {}; } }
  getInt(k, d) { return k in this.o ? this.o[k] | 0 : d; } getBoolean(k, d) { return k in this.o ? !!this.o[k] : d; } getString(k, d) { return k in this.o ? String(this.o[k]) : d; }
  getFloat(k, d) { return k in this.o ? +this.o[k] : d; } contains(k) { return k in this.o; }
  edit() { const self = this, ed = { putInt: (k, v) => { self.o[k] = v; return ed; }, putBoolean: (k, v) => { self.o[k] = !!v; return ed; }, putString: (k, v) => { self.o[k] = v; return ed; }, putFloat: (k, v) => { self.o[k] = v; return ed; }, remove: (k) => { delete self.o[k]; return ed; }, commit: () => { J.files.write('prefs.json', JSON.stringify(self.o)); return true; }, apply: () => ed.commit() }; return ed; }
}

J.def('Game', 'com.watabou.noosa.Game', () => class Game extends J.Obj {
  static instance = null; static $width = 0; static $height = 0; static density = 1; static version = '0.2.0';
  static timeScale = 1; static elapsed = 0; static MODE_PRIVATE = 0; static VIBRATOR_SERVICE = 'vibrator';
  $scene = null; requestedScene = null; requestedReset = true; sceneClass = null; now = 0; $step = 0;
  motionEvents = new rt.ArrayList(); keysEvents = new rt.ArrayList();
  constructor(c) { super(); this.sceneClass = c || null; }

  /* ---- starting up (Android's onCreate / onSurfaceCreated) ---- */
  onCreate() {
    Game.instance = this; $K.BitmapCache.context = $K.TextureCache.context = this;
    Game.density = 1;
    const c = this.canvas = document.getElementById('game');
    const gl = c.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true, stencil: false, depth: false });
    if (!gl) throw new Error('This browser can\'t run WebGL, which the game needs.');
    rt.GLES20.attach(gl); G.ODPost && G.ODPost.init(gl);
    this.resize(); addEventListener('resize', () => this.resize());
    this.input(c);
    // onSurfaceCreated
    rt.GLES20.glEnable(rt.GLES20.GL_BLEND); rt.GLES20.glBlendFunc(rt.GLES20.GL_SRC_ALPHA, rt.GLES20.GL_ONE_MINUS_SRC_ALPHA); rt.GLES20.glEnable(rt.GLES20.GL_SCISSOR_TEST);
    $K.TextureCache.reload();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.onPause(); else this.onResume(); });
    const frame = () => { try { this.onDrawFrame(); } catch (e) { (G.onGameError || console.error)(e); } requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }
  /** the canvas fills the window; the game's pixels are the screen's pixels (the game scales its art itself) */
  resize() {
    const dpr = Math.min(G.devicePixelRatio || 1, 3), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (this.canvas.width === w && this.canvas.height === h && Game.$width === w) return;
    this.canvas.width = w; this.canvas.height = h; this.dpr = dpr;
    this.onSurfaceChanged(null, w, h);
  }
  onSurfaceChanged(gl, w, h) { rt.GLES20.glViewport(0, 0, w, h); const changed = Game.$width && (Game.$width !== w || Game.$height !== h); Game.$width = w; Game.$height = h; if (changed && this.$scene) this.requestedReset = true; }
  onPause() { if (this.$scene) this.$scene.pause(); $K.Music.INSTANCE.pause(); }
  onResume() { this.now = 0; $K.Music.INSTANCE.resume(); }

  /* ---- each frame ---- */
  onDrawFrame() {
    if (Game.$width === 0 || Game.$height === 0) return;
    $K.SystemTime.tick(); const rightNow = $K.SystemTime.now;
    this.$step = this.now === 0 ? 0 : Math.min(250, rightNow - this.now); this.now = rightNow;
    this.doStep();
    $K.NoosaScript.get().resetCamera();
    const fx = G.ODPost && G.ODPost.begin(Game.$width, Game.$height);   // the modern look draws via an offscreen picture
    rt.GLES20.glScissor(0, 0, Game.$width, Game.$height); rt.GLES20.glClear(rt.GLES20.GL_COLOR_BUFFER_BIT);
    this.draw();
    if (fx) G.ODPost.end();
  }
  doStep() {
    if (this.requestedReset) { this.requestedReset = false; this.requestedScene = this.sceneClass.newInstance(); this.switchScene$(); }
    this.update();
  }
  draw() { this.$scene.draw(); }
  switchScene$() {
    $K.Camera.reset(); if (this.$scene) this.$scene.destroy();
    this.$scene = this.requestedScene; this.$scene.create();
    Game.elapsed = 0; Game.timeScale = 1;
  }
  update() {
    Game.elapsed = Game.timeScale * this.$step * 0.001;
    $K.Touchscreen.processTouchEvents(this.motionEvents); this.motionEvents.clear();
    $K.Keys.processTouchEvents(this.keysEvents); this.keysEvents.clear();
    this.$scene.update(); $K.Camera.updateAll();
  }
  static resetScene() { Game.switchScene(Game.instance.sceneClass); }
  static switchScene(c) { Game.instance.sceneClass = c; Game.instance.requestedReset = true; }
  static scene() { return Game.instance.$scene; }
  static vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} }
  destroyGame() { if (this.$scene) { this.$scene.destroy(); this.$scene = null; } }

  /* ---- mouse, touch and keyboard → the original's MotionEvent / KeyEvent queue ---- */
  input(c) {
    const ME = rt.MotionEvent, pos = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * c.width / r.width, y: (e.clientY - r.top) * c.height / r.height }; };
    const down = new Map();   // pointer id → position
    const ptrs = () => [...down].map(([id, p]) => ({ id, x: p.x, y: p.y }));
    const idx = (id) => [...down.keys()].indexOf(id);
    // stopping the browser's default on pointerdown also stops it giving the page keyboard focus, which matters when the
    // game is embedded in a frame (as on the Optimum Games pages): so take focus ourselves
    const takeFocus = () => { try { if (document.activeElement !== c) c.focus({ preventScroll: true }); G.focus(); } catch {} };
    takeFocus(); addEventListener('load', takeFocus);
    c.addEventListener('pointerdown', (e) => { e.preventDefault(); takeFocus(); if (G.ODHeld && G.ODHeld()) return;   // frozen or running because of a gift
      c.setPointerCapture(e.pointerId); const first = down.size === 0; down.set(e.pointerId, pos(e)); this.motionEvents.add(new ME(first ? ME.ACTION_DOWN : ME.ACTION_POINTER_DOWN, ptrs(), idx(e.pointerId))); });
    c.addEventListener('pointermove', (e) => { if (!down.has(e.pointerId)) { this.hover = pos(e); return; } down.set(e.pointerId, pos(e)); this.motionEvents.add(new ME(ME.ACTION_MOVE, ptrs(), 0)); });
    const up = (e) => { if (!down.has(e.pointerId)) return; down.set(e.pointerId, pos(e)); const last = down.size === 1, i = idx(e.pointerId), p = ptrs(); this.motionEvents.add(new ME(last ? ME.ACTION_UP : ME.ACTION_POINTER_UP, p, i)); down.delete(e.pointerId); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    // mouse wheel: zoom, like pinching on a phone
    c.addEventListener('wheel', (e) => { e.preventDefault(); G.onWheel && G.onWheel(e.deltaY); }, { passive: false });
    const KE = rt.KeyEvent, keyCode = (e) => e.key === 'Escape' || e.key === 'Backspace' ? KE.KEYCODE_BACK : e.key === 'Tab' || e.key === 'ContextMenu' ? KE.KEYCODE_MENU : 1000 + (e.keyCode || 0);
    addEventListener('keydown', (e) => { if (G.ODHeld && G.ODHeld()) return; if (e.repeat && keyCode(e) < 1000) return; if (e.key === 'Tab' || e.key === 'Backspace') e.preventDefault(); this.keysEvents.add(new KE(KE.ACTION_DOWN, keyCode(e))); G.onGameKey && G.onGameKey(e, true); });
    addEventListener('keyup', (e) => { this.keysEvents.add(new KE(KE.ACTION_UP, keyCode(e))); G.onGameKey && G.onGameKey(e, false); });
  }

  /* ---- what the game asks of Android ---- */
  openFileInput(n) { return J.openIn(n); } openFileOutput(n) { return J.openOut(n); } deleteFile(n) { return J.files.del(n); }
  getPreferences() { return this.prefs || (this.prefs = new Prefs()); }
  getResources() { return { getAssets: () => this.getAssets() }; } getAssets() { return { open: (name) => ({ asset: name, close() {} }), openFd: (name) => ({ asset: name }) }; }
  getWindowManager() { return { getDefaultDisplay: () => ({ getMetrics: (m) => { m.widthPixels = Game.$width; m.heightPixels = Game.$height; m.density = 1; } }) }; }
  getWindow() { return { getDecorView: () => ({ setSystemUiVisibility() {} }) }; }
  runOnUiThread(r) { r.run(); } setRequestedOrientation() {} startActivity(i) { if (i && i.u) open(String(i.u), '_blank', 'noopener'); }
  getSystemService() { return { vibrate: (ms) => Game.vibrate(ms) }; } finish() { G.onGameExit ? G.onGameExit() : null; }
});
})(window);
