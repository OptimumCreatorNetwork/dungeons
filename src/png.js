/* Optimum Dungeon: reads PNG pictures itself, byte for byte.
   The game measures its fonts and some pictures pixel by pixel. Reading pixels back from a browser canvas is not
   exact everywhere: privacy features (Brave Shields, Firefox's fingerprinting protection, some extensions) add
   noise to canvas reads, and colour management can shift values. That breaks the font measuring (letters come out
   wrong). Decoding the files directly gives the same pixels in every browser.
   Handles what the game's pictures use: 8-bit RGBA and RGB, plus greyscale and palette, not interlaced.
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');   // zlib-wrapped deflate, as PNG uses
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

/** PNG file bytes → { width, height, rgba: Uint8ClampedArray } (straight, not premultiplied, alpha) */
async function decode(buf) {
  const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) if (b[i] !== SIG[i]) throw new Error('not a PNG');
  let p = 8, w = 0, h = 0, depth = 0, type = 0, interlace = 0, palette = null, trns = null; const idat = [];
  while (p < b.length) {
    const len = dv.getUint32(p), kind = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]), d = b.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); depth = d[8]; type = d[9]; interlace = d[12]; }
    else if (kind === 'PLTE') palette = d;
    else if (kind === 'tRNS') trns = d;
    else if (kind === 'IDAT') idat.push(d);
    else if (kind === 'IEND') break;
    p += 12 + len;
  }
  if (interlace || depth !== 8 && type !== 3) throw new Error('PNG kind not handled');
  const all = new Uint8Array(idat.reduce((n, c) => n + c.length, 0)); let o = 0; for (const c of idat) { all.set(c, o); o += c.length; }
  const raw = await inflate(all);
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], bpp = Math.max(1, (ch * depth) >> 3), stride = (w * ch * depth + 7) >> 3;
  const px = new Uint8Array(stride * h); let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), cur = px.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      cur[x] = v;
    }
    prev = cur;
  }
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const r = y * stride;
    if (type === 6) { const s = r + x * 4; rgba[i] = px[s]; rgba[i + 1] = px[s + 1]; rgba[i + 2] = px[s + 2]; rgba[i + 3] = px[s + 3]; }
    else if (type === 2) { const s = r + x * 3; rgba[i] = px[s]; rgba[i + 1] = px[s + 1]; rgba[i + 2] = px[s + 2]; rgba[i + 3] = 255;
      if (trns && trns.length >= 6 && px[s] === trns[1] && px[s + 1] === trns[3] && px[s + 2] === trns[5]) rgba[i + 3] = 0; }
    else if (type === 0) { const g = px[r + x]; rgba[i] = rgba[i + 1] = rgba[i + 2] = g; rgba[i + 3] = trns && trns.length >= 2 && g === trns[1] ? 0 : 255; }
    else if (type === 4) { const s = r + x * 2; rgba[i] = rgba[i + 1] = rgba[i + 2] = px[s]; rgba[i + 3] = px[s + 1]; }
    else if (type === 3) { const per = 8 / depth, byte = px[r + Math.floor(x / per)], shift = 8 - depth * (x % per + 1), k = (byte >> shift) & ((1 << depth) - 1);
      rgba[i] = palette[k * 3]; rgba[i + 1] = palette[k * 3 + 1]; rgba[i + 2] = palette[k * 3 + 2]; rgba[i + 3] = trns && k < trns.length ? trns[k] : 255; }
  }
  // like Android's decoder: fully transparent pixels carry no colour
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] === 0) rgba[i] = rgba[i + 1] = rgba[i + 2] = 0;
  return { width: w, height: h, rgba };
}

G.ODPng = { decode, supported: typeof DecompressionStream !== 'undefined' };
})(window);
