/* Optimum Dungeon: light in the dungeon.
   A layer drawn over the floor (after the fog of war, before the interface): the hero carries a warm, flickering
   light; places further away fall a little darker; the stairs give off a cool light once found.
   Drawn as two full-screen passes: one darkens (multiply), one adds warm colour.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const J = G.J;
const MAX = 8;

const VS = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `precision mediump float;
uniform vec4 lights[${MAX}];   // x, y (screen pixels, from the bottom), radius, strength
uniform vec3 colours[${MAX}];
uniform int count; uniform float ambient; uniform int mode;
void main() {
  vec3 add = vec3(0.0); float lit = 0.0;
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= count) break;
    vec4 L = lights[i];
    float d = distance(gl_FragCoord.xy, L.xy) / L.z;
    float f = L.w * (1.0 - smoothstep(0.0, 1.0, d));
    lit = max(lit, f);
    add += colours[i] * f * f;
  }
  if (mode == 0) gl_FragColor = vec4(vec3(ambient + (1.0 - ambient) * clamp(lit, 0.0, 1.0)), 1.0);   // darken
  else gl_FragColor = vec4(add, 1.0);                                                                // warm light
}`;

let prog = null, u = null, quad = null, failed = false;
function setup(gl) {
  if (prog || failed) return !!prog;
  try {
    prog = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    u = { lights: gl.getUniformLocation(prog, 'lights'), colours: gl.getUniformLocation(prog, 'colours'), count: gl.getUniformLocation(prog, 'count'), ambient: gl.getUniformLocation(prog, 'ambient'), mode: gl.getUniformLocation(prog, 'mode') };
    quad = gl.createBuffer(); const prev = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, prev);
    return true;
  } catch (e) { console.warn('Optimum Dungeon: lighting off (' + e.message + ')'); failed = true; prog = null; return false; }
}

J.def('Lighting', 'com.optimum.dungeon.Lighting', () => class Lighting extends $K.Gizmo {
  constructor() { super(); this.time = 0; }
  update() { super.update(); this.time += $K.Game.elapsed; }

  /** the lights to draw now, in world pixels: [x, y, radius in tiles, strength, r, g, b] */
  lights() {
    const D = $K.Dungeon, out = []; if (!D.hero || !D.$level) return out;
    const T = $K.DungeonTilemap.SIZE, W = $K.Level.WIDTH, L = D.$level;
    const t = this.time, flicker = 1 + 0.05 * Math.sin(t * 8.3) + 0.035 * Math.sin(t * 21.7 + 1.3) + 0.02 * Math.sin(t * 47.1);
    const s = D.hero.$sprite;
    if (s) out.push([s.x + s.$width / 2, s.y + s.$height / 2, 6.2 * flicker, 1.0, 1.0, 0.62, 0.28]);
    const tile = (cell) => [(cell % W + 0.5) * T, (Math.floor(cell / W) + 0.5) * T];
    const known = (cell) => cell >= 0 && (L.visited[cell] || L.mapped[cell]);
    if (known(L.exit)) { const [x, y] = tile(L.exit); out.push([x, y, 2.6, 0.75, 0.30, 0.48, 1.0]); }
    if (known(L.entrance)) { const [x, y] = tile(L.entrance); out.push([x, y, 2.2, 0.6, 0.69, 0.17, 0.94]); }
    return out.slice(0, MAX);
  }

  draw() {
    const post = G.ODPost; if (post && !post.enabled) return;
    const gl = J.rt.GLES20.gl, cam = this.camera(); if (!gl || !cam || !setup(gl)) return;
    const lights = this.lights(); if (!lights.length) return;
    const H = $K.Game.$height, z = cam.$zoom, sx = cam.scroll.x, sy = cam.scroll.y;
    const pos = new Float32Array(MAX * 4), col = new Float32Array(MAX * 3);
    lights.forEach((l, i) => {
      const x = cam.x + (l[0] - sx) * z + (cam.shakeX || 0), y = cam.y + (l[1] - sy) * z + (cam.shakeY || 0);
      pos.set([x, H - y, l[2] * $K.DungeonTilemap.SIZE * z, l[3]], i * 4);
      col.set([l[4] * 0.22, l[5] * 0.22, l[6] * 0.22], i * 3);
    });
    // keep the game renderer's GL state
    const saved = { prog: gl.getParameter(gl.CURRENT_PROGRAM), buf: gl.getParameter(gl.ARRAY_BUFFER_BINDING), sc: gl.getParameter(gl.SCISSOR_BOX),
      a0buf: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING), a0: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_ENABLED),
      a0size: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_SIZE), a0type: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_TYPE), a0norm: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),
      a0stride: gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_STRIDE), a0off: gl.getVertexAttribOffset(0, gl.VERTEX_ATTRIB_ARRAY_POINTER) };
    gl.scissor(cam.x, H - cam.$screenHeight - cam.y, cam.$screenWidth, cam.$screenHeight);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform4fv(u.lights, pos); gl.uniform3fv(u.colours, col); gl.uniform1i(u.count, lights.length); gl.uniform1f(u.ambient, 0.5);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.uniform1i(u.mode, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);   // darken away from light
    gl.blendFunc(gl.DST_COLOR, gl.ONE); gl.uniform1i(u.mode, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);    // warm what is lit
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(saved.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, saved.a0buf);
    if (saved.a0buf) gl.vertexAttribPointer(0, saved.a0size, saved.a0type, saved.a0norm, saved.a0stride, saved.a0off);
    if (!saved.a0) gl.disableVertexAttribArray(0);
    gl.bindBuffer(gl.ARRAY_BUFFER, saved.buf);
    gl.scissor(saved.sc[0], saved.sc[1], saved.sc[2], saved.sc[3]);
  }
});
})(window);
