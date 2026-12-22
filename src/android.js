/* Optimum Dungeon: browser stand-ins for the Android and OpenGL ES parts the original engine calls.
   OpenGL ES 2 → WebGL, java.nio buffers → typed arrays, Bitmap → canvas, touches and keys → MotionEvent / KeyEvent.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const J = G.J, rt = J.rt, Obj = J.Obj;

/* ---------- java.nio buffers over typed arrays ---------- */
class NioBuffer extends Obj {
  constructor(arr) { super(); this.arr = arr; this.pos = 0; this.lim = arr.length; }
  position(p) { if (p === undefined) return this.pos; this.pos = p; return this; }
  limit(l) { if (l === undefined) return this.lim; this.lim = l; return this; }
  capacity() { return this.arr.length; } remaining() { return this.lim - this.pos; } hasRemaining() { return this.pos < this.lim; }
  rewind() { this.pos = 0; return this; } flip() { this.lim = this.pos; this.pos = 0; return this; } clear() { this.pos = 0; this.lim = this.arr.length; return this; }
  order() { return this; }
  put(a, b, c) {
    if (a && typeof a === 'object' && 'length' in a) {   // put(array) / put(array, offset, length) / put(buffer)
      const src = a instanceof NioBuffer ? a.arr.subarray(a.pos, a.lim) : a, off = b || 0, n = c === undefined ? src.length - off : c;
      if (off === 0 && n === src.length && src.length > 16) this.arr.set(src, this.pos); else for (let i = 0; i < n; i++) this.arr[this.pos + i] = src[off + i];
      this.pos += n; if (a instanceof NioBuffer) a.pos = a.lim; return this;
    }
    if (b !== undefined) { this.arr[a] = b; return this; }   // put(index, value)
    this.arr[this.pos++] = a; return this;
  }
  get(i, off, n) { if (i && typeof i === 'object') { for (let k = 0; k < (n === undefined ? i.length : n); k++) i[(off || 0) + k] = this.arr[this.pos++]; return this; } if (i === undefined) return this.arr[this.pos++]; return this.arr[i]; }
  array() { return this.arr; }
}
class ByteBuffer extends NioBuffer {
  constructor(n) { super(new Uint8Array(n)); }
  static allocateDirect(n) { return new ByteBuffer(n); } static allocate(n) { return new ByteBuffer(n); }
  static wrap(a) { const b = new ByteBuffer(0); b.arr = a instanceof Uint8Array ? a : Uint8Array.from(a, x => x & 255); b.lim = b.arr.length; return b; }
  asFloatBuffer() { return new NioBuffer(new Float32Array(this.arr.buffer)); }
  asShortBuffer() { return new NioBuffer(new Int16Array(this.arr.buffer)); }
  asIntBuffer() { return new NioBuffer(new Int32Array(this.arr.buffer)); }
}
rt.ByteBuffer = ByteBuffer; rt.FloatBuffer = NioBuffer; rt.ShortBuffer = NioBuffer; rt.IntBuffer = NioBuffer; rt.Buffer = NioBuffer;
rt.ByteOrder = { nativeOrder: () => 'little', LITTLE_ENDIAN: 'little', BIG_ENDIAN: 'big' };
rt.Short = { SIZE: 16, MAX_VALUE: 32767, MIN_VALUE: -32768, $rt: (o) => typeof o === 'number' };
rt.Float.SIZE = 32; rt.Integer.SIZE = 32; rt.Byte = { SIZE: 8, MAX_VALUE: 127, MIN_VALUE: -128, $rt: (o) => typeof o === 'number' };

/* ---------- OpenGL ES 2 → WebGL ---------- */
const H = { tex: [null], prog: [null], shader: [null], fb: [null], rb: [null], uni: [null] };
const handle = (table, obj) => { table.push(obj); return table.length - 1; };
let gl = null;
const attribs = new Map();   // client-side vertex arrays, uploaded when something is drawn
let vbo = null, ibo = null;
const GLES20 = {
  attach(context) { gl = context; vbo = gl.createBuffer(); ibo = gl.createBuffer();
    // the GL_ constants: WebGL uses the same numbers
    for (const k in WebGLRenderingContext) if (/^[A-Z0-9_]+$/.test(k)) GLES20['GL_' + k] = WebGLRenderingContext[k];
  },
  get gl() { return gl; },
  glEnable: (c) => gl.enable(c), glDisable: (c) => gl.disable(c), glBlendFunc: (a, b) => gl.blendFunc(a, b), glBlendFuncSeparate: (a, b, c, d) => gl.blendFuncSeparate(a, b, c, d),
  glScissor: (x, y, w, h) => gl.scissor(x, y, w, h), glViewport: (x, y, w, h) => gl.viewport(x, y, w, h), glClear: (m) => gl.clear(m), glClearColor: (r, g, b, a) => gl.clearColor(r, g, b, a),
  glPixelStorei: (p, v) => gl.pixelStorei(p, v), glFlush: () => gl.flush(), glFinish: () => gl.finish(), glGetError: () => gl.getError(), glLineWidth: (w) => gl.lineWidth(w),
  // textures
  glGenTextures(n, ids, off) { for (let i = 0; i < n; i++) ids[(off || 0) + i] = handle(H.tex, gl.createTexture()); },
  glDeleteTextures(n, ids, off) { for (let i = 0; i < n; i++) { const t = H.tex[ids[(off || 0) + i]]; if (t) gl.deleteTexture(t); H.tex[ids[(off || 0) + i]] = null; } },
  glActiveTexture: (u) => gl.activeTexture(u), glBindTexture: (t, id) => gl.bindTexture(t, H.tex[id] || null),
  glTexParameterf: (t, p, v) => gl.texParameteri(t, p, v), glTexParameteri: (t, p, v) => gl.texParameteri(t, p, v),
  glTexImage2D(target, level, ifmt, w, h, border, fmt, type, buf) {
    const data = buf == null ? null : buf.arr ? new Uint8Array(buf.arr.buffer, buf.arr.byteOffset, buf.arr.byteLength) : buf;
    gl.texImage2D(target, level, ifmt, w, h, 0, fmt, type, data);
  },
  // shaders and programs
  glCreateShader: (t) => handle(H.shader, gl.createShader(t)), glShaderSource: (s, src) => gl.shaderSource(H.shader[s], src), glCompileShader: (s) => gl.compileShader(H.shader[s]),
  glGetShaderiv(s, p, out, off) { out[off || 0] = +gl.getShaderParameter(H.shader[s], p); }, glGetShaderInfoLog: (s) => gl.getShaderInfoLog(H.shader[s]), glDeleteShader(s) { gl.deleteShader(H.shader[s]); H.shader[s] = null; },
  glCreateProgram: () => handle(H.prog, gl.createProgram()), glAttachShader: (p, s) => gl.attachShader(H.prog[p], H.shader[s]), glLinkProgram: (p) => gl.linkProgram(H.prog[p]),
  glGetProgramiv(p, q, out, off) { out[off || 0] = +gl.getProgramParameter(H.prog[p], q); }, glGetProgramInfoLog: (p) => gl.getProgramInfoLog(H.prog[p]),
  glUseProgram: (p) => gl.useProgram(H.prog[p] || null), glDeleteProgram(p) { gl.deleteProgram(H.prog[p]); H.prog[p] = null; },
  glGetAttribLocation: (p, n) => gl.getAttribLocation(H.prog[p], n), glGetUniformLocation: (p, n) => handle(H.uni, gl.getUniformLocation(H.prog[p], n)),
  glEnableVertexAttribArray: (l) => gl.enableVertexAttribArray(l), glDisableVertexAttribArray: (l) => gl.disableVertexAttribArray(l),
  glUniform1i: (l, v) => gl.uniform1i(H.uni[l], v), glUniform1f: (l, v) => gl.uniform1f(H.uni[l], v), glUniform2f: (l, a, b) => gl.uniform2f(H.uni[l], a, b), glUniform4f: (l, a, b, c, d) => gl.uniform4f(H.uni[l], a, b, c, d),
  glUniformMatrix3fv: (l, n, t, v, off) => gl.uniformMatrix3fv(H.uni[l], false, off ? v.slice(off, off + 9) : v), glUniformMatrix4fv: (l, n, t, v, off) => gl.uniformMatrix4fv(H.uni[l], false, off ? v.slice(off, off + 16) : v),
  // drawing from client-side arrays (OpenGL ES allows it; WebGL needs buffers, so they are uploaded at draw time)
  glVertexAttribPointer(loc, size, type, norm, stride, ptr) { if (typeof ptr === 'number') { gl.vertexAttribPointer(loc, size, type, norm, stride, ptr); attribs.delete(loc); } else attribs.set(loc, { size, type, norm, stride, buf: ptr, off: ptr.pos * 4 }); },
  glDrawElements(mode, count, type, idx) {
    let src = null;
    for (const [loc, a] of attribs) { if (src !== a.buf.arr) { src = a.buf.arr; gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, src, gl.STREAM_DRAW); } gl.vertexAttribPointer(loc, a.size, a.type, a.norm, a.stride, a.off); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    if (typeof idx === 'number') gl.drawElements(mode, count, type, idx);
    else { const arr = idx.arr; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(arr.buffer, arr.byteOffset + idx.pos * 2, count), gl.STREAM_DRAW); gl.drawElements(mode, count, type, 0); }
  },
  glDrawArrays(mode, first, count) { let src = null; for (const [loc, a] of attribs) { if (src !== a.buf.arr) { src = a.buf.arr; gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, src, gl.STREAM_DRAW); } gl.vertexAttribPointer(loc, a.size, a.type, a.norm, a.stride, a.off); } gl.drawArrays(mode, first, count); },
  // framebuffers
  glGenFramebuffers(n, ids, off) { for (let i = 0; i < n; i++) ids[(off || 0) + i] = handle(H.fb, gl.createFramebuffer()); }, glBindFramebuffer: (t, id) => gl.bindFramebuffer(t, H.fb[id] || null),
  glFramebufferTexture2D: (t, a, tt, tex, l) => gl.framebufferTexture2D(t, a, tt, H.tex[tex], l), glFramebufferRenderbuffer: (t, a, rt2, rb) => gl.framebufferRenderbuffer(t, a, rt2, H.rb[rb]),
  glDeleteFramebuffers(n, ids, off) { for (let i = 0; i < n; i++) gl.deleteFramebuffer(H.fb[ids[(off || 0) + i]]); }, glCheckFramebufferStatus: (t) => gl.checkFramebufferStatus(t),
  glGenRenderbuffers(n, ids, off) { for (let i = 0; i < n; i++) ids[(off || 0) + i] = handle(H.rb, gl.createRenderbuffer()); }, glBindRenderbuffer: (t, id) => gl.bindRenderbuffer(t, H.rb[id] || null),
  glRenderbufferStorage: (t, f, w, h) => gl.renderbufferStorage(t, f, w, h), glDeleteRenderbuffers(n, ids, off) { for (let i = 0; i < n; i++) gl.deleteRenderbuffer(H.rb[ids[(off || 0) + i]]); },
};
rt.GLES20 = GLES20; rt.GL10 = GLES20;
// constants are needed before there is a canvas (classes read them when they are set up)
if (typeof WebGLRenderingContext !== 'undefined') for (const k in WebGLRenderingContext) if (/^[A-Z0-9_]+$/.test(k)) GLES20['GL_' + k] = WebGLRenderingContext[k];
rt.GLUtils = { texImage2D(target, level, bmp) {   // Android uploads bitmaps with their colours premultiplied by alpha
  bmp.sync(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  // the bitmap's own pixel data when it has it (exact), otherwise its canvas
  if (bmp.data) gl.texImage2D(target, level, gl.RGBA, bmp.width, bmp.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(bmp.data.data.buffer));
  else gl.texImage2D(target, level, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp.canvas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
} };

/* ---------- android.graphics.Bitmap on a canvas (pixels kept in memory for getPixel) ---------- */
const mkCanvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
class Bitmap extends Obj {
  constructor(w, h, source) {
    super(); this.width = w; this.height = h; this.canvas = mkCanvas(Math.max(1, w), Math.max(1, h)); this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.data = null; this.dirty = false; this.recycled = false;
    if (source && source.rgba) {   // exact pixels from src/png.js: kept as the bitmap's data, so reading never goes through the canvas
      this.data = new ImageData(source.rgba, source.width, source.height); this.u32 = new Uint32Array(this.data.data.buffer);
      this.ctx.putImageData(this.data, 0, 0);
    } else if (source) this.ctx.drawImage(source, 0, 0);
  }
  pixels() { if (!this.data) { this.data = this.ctx.getImageData(0, 0, this.width, this.height); this.u32 = new Uint32Array(this.data.data.buffer); } return this.u32; }
  sync() { if (this.dirty && this.data) { this.ctx.putImageData(this.data, 0, 0); this.dirty = false; } }
  getWidth() { return this.width; } getHeight() { return this.height; } getConfig() { return Bitmap.Config.ARGB_8888; } isRecycled() { return this.recycled; } recycle() { this.recycled = true; }
  // Android colours are 0xAARRGGBB; the canvas keeps RGBA bytes (0xAABBGGRR on little-endian machines)
  getPixel(x, y) { const v = this.pixels()[x + y * this.width]; return ((v & 0xff000000) | ((v & 0xff) << 16) | (v & 0xff00) | ((v >>> 16) & 0xff)) | 0; }
  setPixel(x, y, c) { this.pixels()[x + y * this.width] = (c & 0xff000000) | ((c & 0xff) << 16) | (c & 0xff00) | ((c >>> 16) & 0xff); this.dirty = true; }
  getPixels(out, off, stride, x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out[off + j * stride + i] = this.getPixel(x + i, y + j); }
  setPixels(src, off, stride, x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.setPixel(x + i, y + j, src[off + j * stride + i]); }
  eraseColor(c) { this.pixels().fill((c & 0xff000000) | ((c & 0xff) << 16) | (c & 0xff00) | ((c >>> 16) & 0xff)); this.dirty = true; }
  copy() { this.sync(); return new Bitmap(this.width, this.height, this.canvas); }
  static createBitmap(a, b, c, d, e) {
    if (a instanceof Bitmap) { a.sync(); const out = new Bitmap(d, e); out.ctx.drawImage(a.canvas, b, c, d, e, 0, 0, d, e); return out; }   // a piece of another bitmap
    return new Bitmap(a, b);
  }
}
Bitmap.Config = { ARGB_8888: 'ARGB_8888', RGB_565: 'RGB_565', ALPHA_8: 'ALPHA_8', ARGB_4444: 'ARGB_4444' };
rt.Bitmap = Bitmap;
// pictures are loaded before the game starts (the original loads them on the spot from the app's files)
J.assets = new Map();
rt.BitmapFactory = { Options: class extends Obj { inDither = true; inScaled = true; inPreferredConfig = null; inPremultiplied = true; },
  decodeStream: (stream) => { const b = J.assets.get(stream.asset); if (!b) throw new rt.IOException('No asset: ' + stream.asset); return b; },
  decodeResource: (res, id) => { const b = J.assets.get(id); if (!b) throw new rt.IOException('No resource: ' + id); return b; } };
// the translated code reads clashing field names with a $ in front (rect.$left): both spellings work
const alias = (C, names) => { for (const n of names) Object.defineProperty(C.prototype, '$' + n, { get() { return this[n]; }, set(v) { this[n] = v; }, configurable: true }); };
rt.RectF = class RectF extends Obj { constructor(l, t, r, b) { super(); if (l && typeof l === 'object') ({ left: l, top: t, right: r, bottom: b } = l); this.left = l || 0; this.top = t || 0; this.right = r || 0; this.bottom = b || 0; } width() { return this.right - this.left; } height() { return this.bottom - this.top; } set(l, t, r, b) { if (l && typeof l === 'object') ({ left: l, top: t, right: r, bottom: b } = l); Object.assign(this, { left: l, top: t, right: r, bottom: b }); } union(x, y) { if (typeof x === 'number') { this.left = Math.min(this.left, x); this.top = Math.min(this.top, y); this.right = Math.max(this.right, x); this.bottom = Math.max(this.bottom, y); } else { this.left = Math.min(this.left, x.left); this.top = Math.min(this.top, x.top); this.right = Math.max(this.right, x.right); this.bottom = Math.max(this.bottom, x.bottom); } } isEmpty() { return this.left >= this.right || this.top >= this.bottom; } contains(x, y) { return x >= this.left && x < this.right && y >= this.top && y < this.bottom; } offset(dx, dy) { this.left += dx; this.right += dx; this.top += dy; this.bottom += dy; } };
alias(rt.RectF, ['left', 'top', 'right', 'bottom']); rt.RectF.prototype.width$ = rt.RectF.prototype.width;
rt.Canvas = class Canvas extends Obj { constructor(b) { super(); this.b = b; } drawBitmap(src, x, y) { this.b.sync(); src.sync(); this.b.ctx.drawImage(src.canvas, x, y); this.b.data = null; } drawColor(c) { this.b.eraseColor(c); } };
rt.Paint = class Paint extends Obj { setShader(s) { this.shader = s; return s; } setColor(c) { this.color = c; } };
rt.LinearGradient = class LinearGradient extends Obj { constructor(x0, y0, x1, y1, colors, pos) { super(); Object.assign(this, { x0, y0, x1, y1, colors, pos }); } };
rt.Shader = { TileMode: { CLAMP: 0, REPEAT: 1, MIRROR: 2 } }; rt.TileMode = rt.Shader.TileMode;
const css = (c) => `rgba(${(c >>> 16) & 255},${(c >>> 8) & 255},${c & 255},${((c >>> 24) & 255) / 255})`;
rt.Canvas.prototype.drawPaint = function (p) { const b = this.b, x = b.ctx; b.sync(); if (p.shader) { const s = p.shader, g = x.createLinearGradient(s.x0, s.y0, s.x1, s.y1); s.colors.forEach((c, i) => g.addColorStop(s.pos ? s.pos[i] : i / Math.max(1, s.colors.length - 1), css(c))); x.fillStyle = g; } else x.fillStyle = css(p.color | 0); x.clearRect(0, 0, b.width, b.height); x.fillRect(0, 0, b.width, b.height); b.data = null; };
rt.Canvas.prototype.drawCircle = function (cx, cy, r, p) { const b = this.b, x = b.ctx; b.sync(); x.fillStyle = css(p.color | 0); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); b.data = null; };
// android.opengl.Matrix (column-major 4×4)
rt.Matrix = { multiplyMM(r, ro, a, ao, b, bo) { const t = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[ao + k * 4 + j] * b[bo + i * 4 + k]; t[i * 4 + j] = s; } for (let i = 0; i < 16; i++) r[ro + i] = t[i]; },
  setIdentityM(m, o) { for (let i = 0; i < 16; i++) m[o + i] = i % 5 === 0 ? 1 : 0; } };

/* ---------- touches and keys ---------- */
class MotionEvent extends Obj {
  constructor(action, pointers, index) { super(); this.action = action; this.ptrs = pointers; this.index = index || 0; }
  static obtain(e) { return e; } recycle() {}
  getAction() { return this.action | (this.index << 8); } getActionMasked() { return this.action; } getActionIndex() { return this.index; }
  getPointerCount() { return this.ptrs.length; } getPointerId(i) { return this.ptrs[i].id; } getX(i) { return this.ptrs[i || 0].x; } getY(i) { return this.ptrs[i || 0].y; }
}
Object.assign(MotionEvent, { ACTION_MASK: 255, ACTION_DOWN: 0, ACTION_UP: 1, ACTION_MOVE: 2, ACTION_CANCEL: 3, ACTION_POINTER_DOWN: 5, ACTION_POINTER_UP: 6 });
rt.MotionEvent = MotionEvent;
class KeyEvent extends Obj { constructor(action, code) { super(); this.action = action; this.code = code; } getAction() { return this.action; } getKeyCode() { return this.code; } }
Object.assign(KeyEvent, { ACTION_DOWN: 0, ACTION_UP: 1, KEYCODE_BACK: 4, KEYCODE_MENU: 82, KEYCODE_VOLUME_UP: 24, KEYCODE_VOLUME_DOWN: 25 });
rt.KeyEvent = KeyEvent;

/* ---------- the rest of Android the app class touches ---------- */
rt.DisplayMetrics = class DisplayMetrics extends Obj { constructor() { super(); this.widthPixels = typeof innerWidth !== 'undefined' ? innerWidth : 480; this.heightPixels = typeof innerHeight !== 'undefined' ? innerHeight : 800; this.density = 1; } };
rt.View = { SYSTEM_UI_FLAG_LAYOUT_STABLE: 256, SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION: 512, SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN: 1024, SYSTEM_UI_FLAG_HIDE_NAVIGATION: 2, SYSTEM_UI_FLAG_FULLSCREEN: 4, SYSTEM_UI_FLAG_IMMERSIVE_STICKY: 4096 };
rt.ActivityInfo = { SCREEN_ORIENTATION_LANDSCAPE: 0, SCREEN_ORIENTATION_PORTRAIT: 1 };
rt.Intent = class Intent extends Obj { constructor(a, u) { super(); this.u = u; } static ACTION_VIEW = 'view'; };
rt.Uri = { parse: (s) => s };
rt.Context = { MODE_PRIVATE: 0 };
})(typeof window !== 'undefined' ? window : globalThis);
