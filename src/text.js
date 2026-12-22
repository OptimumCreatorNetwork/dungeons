/* Optimum Dungeon: sharp text.
   The original draws its text from small pixel pictures. Here each size is drawn from a real typeface (Barlow Semi
   Condensed, art/fonts) at exactly the screen's pixels, white with a dark outline, into one picture per size. The game
   tints it as before. Letters the picture doesn't have yet (viewers' names, accents) are added when first used.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const J = G.J, W = 1024, FAMILY = '"Optimum Dungeon", "Barlow Semi Condensed", "Segoe UI", system-ui, sans-serif';
const START = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~';

J.def('CrispFont', 'com.optimum.dungeon.CrispFont', () => class CrispFont extends $K.BitmapText_Font {
  static cache = new Map();
  /** the font for text this many game pixels high, on a camera with this zoom */
  static get(size, zoom) {
    const px = Math.max(8, Math.round(size * zoom)), key = px + '/' + zoom;
    let f = CrispFont.cache.get(key); if (!f) CrispFont.cache.set(key, f = new CrispFont(px, 1 / zoom)); return f;
  }
  constructor(px, unit) {
    const em = px, cell = Math.ceil(px * 1.12), pad = Math.max(1, Math.round(px / 14)), rowH = cell + 2;
    // room for the usual letters, and as much again for others
    const need = Math.ceil(START.length * (px * 0.62 + pad * 2 + 2) / W) + Math.max(2, Math.ceil(px / 24)), H = Math.max(64, 2 ** Math.ceil(Math.log2(need * rowH)));
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    super(new $K.SmartTexture(new J.rt.Bitmap(W, H)));
    this.unit = unit; this.px = px; this.cell = cell; this.pad = pad; this.rowH = rowH; this.canvas = canvas; this.penX = 0; this.penY = 0; this.glyphs = new Map();
    const c = this.ctx = canvas.getContext('2d'); c.font = `600 ${em}px ${FAMILY}`; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.miterLimit = 2;
    this.lineHeight = cell; this.$baseLine = Math.round(px * 0.86); this.tracking = -2 * pad;
    for (const ch of START) this.glyph(ch);
    this.changed = true;
    // send the picture to the graphics card just before it is used, with straight (not premultiplied) alpha
    const tx = this.$texture, bind = tx.bind;
    tx.bind = () => { bind.call(tx); if (this.changed) { this.changed = false; const gl = J.rt.GLES20.gl; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); } };
  }
  glyph(ch) {
    const c = this.ctx, adv = Math.max(1, Math.round(c.measureText(ch).width)), w = adv + this.pad * 2;
    if (this.penX + w > W) { this.penX = 0; this.penY += this.rowH; }
    if (this.penY + this.cell > this.canvas.height) { const q = this.glyphs.get('?'); this.glyphs.set(ch, q); return q; }   // full
    const x = this.penX + this.pad, y = this.penY + this.$baseLine;
    c.save(); c.beginPath(); c.rect(this.penX, this.penY, w, this.cell); c.clip();
    c.strokeStyle = 'rgba(6,3,18,.92)'; c.lineWidth = this.pad * 2; c.strokeText(ch, x, y); c.fillStyle = '#fff'; c.fillText(ch, x, y); c.restore();
    const r = new J.rt.RectF(this.penX / W, this.penY / this.canvas.height, (this.penX + w) / W, (this.penY + this.cell) / this.canvas.height);
    this.penX += w + 2; this.glyphs.set(ch, r); this.changed = true; return r;
  }
  get(code) { const ch = typeof code === 'number' ? String.fromCharCode(code) : String(code); return this.glyphs.get(ch) || (/[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/.test(ch) ? this.glyphs.get(' ') : this.glyph(ch)); }
});

/** the typeface is loaded before the game starts (src/boot.js waits for it) */
G.ODText = { load: async () => {
  if (typeof FontFace === 'undefined') return;
  const base = G.ART_BASE || 'art/';
  const faces = [['fonts/game.woff2', 'U+0000-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212'], ['fonts/game-ext.woff2', 'U+0100-0130, U+0132-0151, U+0154-02C5, U+1E00-1EFF']];
  await Promise.all(faces.map(async ([f, range]) => { try { const x = new FontFace('Optimum Dungeon', `url(${base + f})`, { weight: '600', unicodeRange: range }); document.fonts.add(x); await x.load(); } catch (e) { console.warn('font', f, e); } }));
} };
})(window);
