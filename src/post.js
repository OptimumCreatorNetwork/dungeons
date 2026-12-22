/* Optimum Dungeon: the modern look's final pass.
   The game draws into an offscreen picture; this pass then adds a soft glow around bright, coloured light
   (torches, magic, fire), a gentle vignette and a light colour grade, and puts the result on screen.
   Plain white (text, menus) hardly glows, so the interface stays crisp.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {

const VS = `attribute vec2 p; varying vec2 uv; void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// bright, saturated light only: luminance above a threshold, weighted by how colourful it is
const BRIGHT = `precision mediump float; varying vec2 uv; uniform sampler2D t; uniform vec2 px; uniform float threshold;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(t, uv + px * vec2(-0.5, -0.5)).rgb; c += texture2D(t, uv + px * vec2(0.5, -0.5)).rgb;
  c += texture2D(t, uv + px * vec2(-0.5, 0.5)).rgb;  c += texture2D(t, uv + px * vec2(0.5, 0.5)).rgb;
  c *= 0.25;
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  float sat = hi > 0.0 ? (hi - lo) / hi : 0.0;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float k = smoothstep(threshold, threshold + 0.25, lum) * (0.08 + 0.92 * sat);
  gl_FragColor = vec4(c * k, 1.0);
}`;

// a 9-tap gaussian along one direction
const BLUR = `precision mediump float; varying vec2 uv; uniform sampler2D t; uniform vec2 dir;
void main() {
  vec3 c = texture2D(t, uv).rgb * 0.2270270270;
  c += texture2D(t, uv + dir * 1.3846153846).rgb * 0.3162162162; c += texture2D(t, uv - dir * 1.3846153846).rgb * 0.3162162162;
  c += texture2D(t, uv + dir * 3.2307692308).rgb * 0.0702702703; c += texture2D(t, uv - dir * 3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(c, 1.0);
}`;

// scene + two glow sizes, then vignette and grade
const COMPOSITE = `precision mediump float; varying vec2 uv; uniform sampler2D scene; uniform sampler2D glowA; uniform sampler2D glowB;
uniform float strength; uniform float vignette; uniform vec2 aspect; uniform float time;
void main() {
  vec3 c = texture2D(scene, uv).rgb;
  vec3 g = texture2D(glowA, uv).rgb * 0.65 + texture2D(glowB, uv).rgb * 0.85;
  c += g * strength;
  // grade: a touch more contrast, cool shadows, warm light
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
  c += vec3(-0.010, 0.000, 0.022) * (1.0 - smoothstep(0.0, 0.35, lum));
  c += vec3(0.020, 0.008, -0.012) * smoothstep(0.45, 1.0, lum);
  c = mix(vec3(lum), c, 1.08);
  // vignette (oval, follows the screen's shape)
  vec2 d = (uv - 0.5) * aspect;
  c *= 1.0 - vignette * smoothstep(0.35, 0.95, dot(d, d) * 2.0);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const Post = {
  enabled: true, strength: 0.9, threshold: 0.48, vignette: 0.28,
  gl: null, ok: false, w: 0, h: 0,

  init(gl) {
    this.gl = gl;
    try {
      const mk = (fs) => {
        const prog = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
          const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
          gl.attachShader(prog, s);
        }
        gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        const u = {}; const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(prog, i).name; u[name] = gl.getUniformLocation(prog, name); }
        return { prog, u };
      };
      this.bright = mk(BRIGHT); this.blur = mk(BLUR); this.comp = mk(COMPOSITE);
      this.quad = gl.createBuffer();
      const prevBuf = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
      this.ok = true;
    } catch (e) { console.warn('Optimum Dungeon: effects off (' + e.message + ')'); this.ok = false; }
    try { const s = localStorage.getItem('od:fx'); if (s === '0') this.enabled = false; } catch {}
  },

  target(w, h, linear) {
    const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  },
  free(t) { if (t) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); } },

  /** make the offscreen pictures for this screen size */
  size(w, h) {
    if (w === this.w && h === this.h) return;
    const gl = this.gl, prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
    for (const k of ['scene', 'a1', 'a2', 'b1', 'b2']) { this.free(this[k]); this[k] = null; }
    this.w = w; this.h = h;
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 3), qh = Math.max(1, h >> 3);
    this.scene = this.target(w, h, true);
    this.a1 = this.target(hw, hh, true); this.a2 = this.target(hw, hh, true);
    this.b1 = this.target(qw, qh, true); this.b2 = this.target(qw, qh, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, prevTex);
  },

  active() { return this.ok && this.enabled; },

  /** before the game draws: draw into the offscreen picture instead of the screen */
  begin(w, h) {
    if (!this.active()) return false;
    this.size(w, h);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.scene.fb);
    return true;
  },

  /** after the game draws: glow, grade, and onto the screen, leaving the game's GL state as it was */
  end() {
    const gl = this.gl;
    const saved = {
      prog: gl.getParameter(gl.CURRENT_PROGRAM), tex: gl.getParameter(gl.TEXTURE_BINDING_2D), unit: gl.getParameter(gl.ACTIVE_TEXTURE),
      buf: gl.getParameter(gl.ARRAY_BUFFER_BINDING), vp: gl.getParameter(gl.VIEWPORT), sc: gl.getParameter(gl.SCISSOR_BOX),
      blend: gl.isEnabled(gl.BLEND), scissor: gl.isEnabled(gl.SCISSOR_TEST),
      a0: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_ENABLED),
      a0buf: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),
      a0size: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_SIZE), a0stride: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_STRIDE),
      a0type: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_TYPE), a0norm: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),
      a0off: gl.getVertexAttribOffset(0, gl.VERTEX_ATTRIB_ARRAY_POINTER),
    };
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    const pass = (P, out, src, set) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
      gl.viewport(0, 0, out ? out.w : this.w, out ? out.h : this.h);
      gl.useProgram(P.prog);
      src.forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, s.tex); });
      set(P.u);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    // glow at half size, blurred; then a wider glow at an eighth
    pass(this.bright, this.a1, [this.scene], (u) => { gl.uniform1i(u.t, 0); gl.uniform2f(u.px, 1 / this.w, 1 / this.h); gl.uniform1f(u.threshold, this.threshold); });
    pass(this.blur, this.a2, [this.a1], (u) => { gl.uniform1i(u.t, 0); gl.uniform2f(u.dir, 1 / this.a1.w, 0); });
    pass(this.blur, this.a1, [this.a2], (u) => { gl.uniform1i(u.t, 0); gl.uniform2f(u.dir, 0, 1 / this.a1.h); });
    pass(this.blur, this.b1, [this.a1], (u) => { gl.uniform1i(u.t, 0); gl.uniform2f(u.dir, 1 / this.b1.w, 0); });
    pass(this.blur, this.b2, [this.b1], (u) => { gl.uniform1i(u.t, 0); gl.uniform2f(u.dir, 0, 1 / this.b1.h); });
    pass(this.blur, this.b1, [this.b2], (u) => { gl.uniform1i(u.t, 0); gl.uniform2f(u.dir, 1.6 / this.b1.w, 0); });
    pass(this.blur, this.b2, [this.b1], (u) => { gl.uniform1i(u.t, 0); gl.uniform2f(u.dir, 0, 1.6 / this.b1.h); });
    const asp = this.w > this.h ? [1, this.h / this.w] : [this.w / this.h, 1];
    pass(this.comp, null, [this.scene, this.a1, this.b2], (u) => {
      gl.uniform1i(u.scene, 0); gl.uniform1i(u.glowA, 1); gl.uniform1i(u.glowB, 2);
      gl.uniform1f(u.strength, this.strength); gl.uniform1f(u.vignette, this.vignette); gl.uniform2f(u.aspect, asp[0] * 1.15, asp[1] * 1.15);
      gl.uniform1f(u.time, performance.now() / 1000);
    });
    // put everything back for the game's own renderer
    for (let i = 2; i >= 0; i--) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, i === 0 ? saved.tex : null); }
    gl.activeTexture(saved.unit); gl.bindTexture(gl.TEXTURE_2D, saved.tex);
    gl.useProgram(saved.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, saved.a0buf);
    if (saved.a0buf) gl.vertexAttribPointer(0, saved.a0size, saved.a0type, saved.a0norm, saved.a0stride, saved.a0off);
    if (!saved.a0) gl.disableVertexAttribArray(0);
    gl.bindBuffer(gl.ARRAY_BUFFER, saved.buf);
    gl.viewport(saved.vp[0], saved.vp[1], saved.vp[2], saved.vp[3]); gl.scissor(saved.sc[0], saved.sc[1], saved.sc[2], saved.sc[3]);
    if (saved.blend) gl.enable(gl.BLEND); if (saved.scissor) gl.enable(gl.SCISSOR_TEST);
  },

  toggle(on) { this.enabled = on === undefined ? !this.enabled : !!on; try { localStorage.setItem('od:fx', this.enabled ? '1' : '0'); } catch {} return this.enabled; },
};

G.ODPost = Post;
})(window);
