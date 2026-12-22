/* Optimum Dungeon runtime: what the translated Java code needs from Java (collections, maths, strings, classes).
   Part of Optimum Dungeon, GPL-3. */
'use strict';
(function (G) {
const J = G.J = {};
const $K = G.$K = {};
const defs = new Map(), byFqn = new Map();

/* ---------- classes: defined on first use, so the order of the file doesn't matter ---------- */
// Classes are made on first use. Their static set-up ($clinit) waits until the whole chain being made (a class and the
// parents it pulled in) exists, so set-up code that refers back to any of them finds the one and only copy.
let depth = 0; const pending = [];
const flush = () => { while (pending.length) { const C = pending.shift(); C.$clinit(); } };
J.def = (key, fqn, make) => {
  defs.set(key, make);
  Object.defineProperty($K, key, { configurable: true, enumerable: true, get() {
    depth++; let C;
    try { C = make(); } finally { depth--; }
    C.$key = key; if (!C.$fqn) C.$fqn = fqn;
    Object.defineProperty($K, key, { value: C, writable: true, enumerable: true });
    byFqn.set(fqn, C);
    if (Object.prototype.hasOwnProperty.call(C, '$clinit')) pending.push(C);
    if (depth === 0) flush();
    return C;
  } });
  byFqn.set(fqn, () => $K[key]);
};
J.byName = (fqn) => { const c = byFqn.get(fqn); return typeof c === 'function' && !c.$key ? c() : c; };
J.loadAll = () => { for (const k of defs.keys()) void $K[k]; };

class Obj {
  toString() { return (this.constructor.$fqn || this.constructor.name) + '@' + J.hash(this).toString(16); }
  equals(o) { return this === o; }
  hashCode() { return J.hash(this); }
  getClass() { return this.constructor; }
  /** by class, as when a save is read. An inner class can't be made without the object it belongs to: Java refuses, and the
      game relies on that (a wand's charger or a ring's effect in a save is dropped, then made again by its item) */
  static newInstance() { const o = J.inner(null, () => new this()); if ('$_outer' in o && !o.$_outer) throw new rt.InstantiationException(this.$fqn); return o; }
  static getName() { return this.$fqn || this.name; }
  static getSimpleName() { return (this.$fqn || this.name).split('.').pop(); }
  static isInstance(o) { return J.is(o, this); }
  static isAssignableFrom(c) { return c === this || c.prototype instanceof this || J.implements(c, this); }
  static getEnumConstants() { return this.$values ? this.$values.slice() : null; }
  static getMethod(name) { const C = this; return { invoke: (obj, ...a) => (obj == null ? C : obj)[name](...a), getName: () => name }; }
  static getDeclaredMethod(name) { return this.getMethod(name); }
}
J.Obj = Obj;
let hashN = 1; const hashes = new WeakMap();
J.hash = (o) => { if (o == null) return 0; if (typeof o === 'number') return o | 0; if (typeof o === 'string') { let h = 0; for (let i = 0; i < o.length; i++) h = Math.imul(31, h) + o.charCodeAt(i) | 0; return h; } if (typeof o === 'boolean') return o ? 1231 : 1237;
  if (o.hashCode && o.hashCode !== Obj.prototype.hashCode) return o.hashCode(); if (!hashes.has(o)) hashes.set(o, hashN++); return hashes.get(o); };

class Enum extends Obj {
  name() { return this.$enumName; } ordinal() { return this.$ordinal; } toString() { return this.$enumName; }
  compareTo(o) { return this.$ordinal - o.$ordinal; }
  static values() { return this.$values.slice(); }
  static valueOf(a, b) { if (b !== undefined) return a.valueOf(b); const v = this.$values.find(x => x.$enumName === a); if (!v) throw new J.rt.IllegalArgumentException('No enum constant ' + a); return v; }
}
J.Enum = Enum;
J.enumConst = (o, name, ord) => { o.$enumName = name; o.$ordinal = ord; return o; };

/* inner (non-static) classes: the object that made them */
const outers = [];
J.inner = (outer, make) => { outers.push(outer); try { return make(); } finally { outers.pop(); } };
J.takeOuter = () => outers[outers.length - 1] || null;

/* ---------- types ---------- */
J.implements = (C, I) => { for (let c = C; c && c !== Function.prototype; c = Object.getPrototypeOf(c)) { if (c.$ifaces) for (const k of c.$ifaces) { if (k === I.$key) return true; const IC = $K[k]; if (IC && IC !== I && J.implements(IC, I)) return true; } } return false; };
J.is = (o, C) => {
  if (o == null || C == null) return false;
  if (C.$rt) return C.$rt(o);
  if (typeof o !== 'object' && typeof o !== 'function') return false;
  if (C.$isIface) return J.implements(o.constructor, C);
  return o instanceof C;
};
J.isRt = (o, t) => { const C = J.rt[t]; return C ? J.is(o, C) : o != null; };
J.isArr = (a) => Array.isArray(a) || ArrayBuffer.isView(a);
J.cls = (o) => o == null ? null : o.constructor;
J.ov = (a, sigs, checks) => {
  const fs = checks(a);
  for (let i = 0; i < sigs.length; i++) { const s = sigs[i], spread = s.length && s[s.length - 1] === '...'; if (spread ? a.length >= s.length - 1 : a.length === s.length) if (fs[i](a)) return i; }
  for (let i = 0; i < sigs.length; i++) if (sigs[i].length === a.length) return i;
  return 0;
};

/* ---------- numbers: Java's whole-number maths ---------- */
J.i = (x) => { if (x !== x) return 0; if (x >= 2147483647) return 2147483647; if (x <= -2147483648) return -2147483648; return x < 0 ? Math.ceil(x) : Math.floor(x); };
J.l = (x) => x !== x ? 0 : Math.trunc(x);
J.div = (a, b) => (Number.isInteger(a) && Number.isInteger(b)) ? J.i(a / b) : a / b;
// numeric arrays are typed arrays, as in Java: int[] wraps round like Java's ints, and int[] can be told from byte[]
const TYPED = { int: Int32Array, float: Float32Array, byte: Int8Array, short: Int16Array, long: Float64Array, double: Float64Array, char: Uint16Array };
J.newArr = (dims, zero, kind) => { const make = (d) => { const n = dims[d]; if (d === dims.length - 1 && kind && TYPED[kind]) return new TYPED[kind](n); const a = new Array(n); if (d === dims.length - 1) a.fill(zero); else for (let i = 0; i < n; i++) a[i] = make(d + 1); return a; }; return make(0); };

/* ---------- strings ---------- */
J.cat = (v, t) => { if (v == null) return 'null'; if (typeof v === 'number') { if ((t === 'float' || t === 'double' || t === 'Float' || t === 'Double') && Number.isInteger(v)) return v + '.0'; if (t === 'char') return String.fromCharCode(v); return String(v); } if (typeof v === 'object' || typeof v === 'function') return v.toString(); return String(v); };
J.str = (o) => o == null ? 'null' : typeof o === 'object' || typeof o === 'function' ? o.toString() : String(o);
J.eq = (a, b) => a === b || (a != null && typeof a === 'object' && typeof a.equals === 'function' && a.equals(b));
J.cmp = (a, b) => typeof a === 'string' ? (a < b ? -1 : a > b ? 1 : 0) : typeof a === 'number' ? (a < b ? -1 : a > b ? 1 : 0) : a.compareTo(b);
J.S = {
  length: (s) => s.length, charAt: (s, i) => s.charCodeAt(i), substring: (s, a, b) => s.substring(a, b), indexOf: (s, x, from) => s.indexOf(typeof x === 'number' ? String.fromCharCode(x) : x, from), lastIndexOf: (s, x) => s.lastIndexOf(typeof x === 'number' ? String.fromCharCode(x) : x),
  contains: (s, x) => s.includes(x), startsWith: (s, x) => s.startsWith(x), endsWith: (s, x) => s.endsWith(x), toUpperCase: (s) => s.toUpperCase(), toLowerCase: (s) => s.toLowerCase(), trim: (s) => s.trim(),
  isEmpty: (s) => s.length === 0, equalsIgnoreCase: (s, x) => x != null && s.toLowerCase() === String(x).toLowerCase(), replace: (s, a, b) => s.split(typeof a === 'number' ? String.fromCharCode(a) : a).join(typeof b === 'number' ? String.fromCharCode(b) : b),
  replaceAll: (s, a, b) => s.replace(new RegExp(a, 'g'), b.replace(/\$(\d)/g, '$$$1')), split: (s, re) => { const r = s.split(new RegExp(re)); while (r.length > 1 && r[r.length - 1] === '') r.pop(); return r; }, matches: (s, re) => new RegExp('^(?:' + re + ')$').test(s),
  toCharArray: (s) => [...s].map(c => c.charCodeAt(0)), codePointAt: (s, i) => s.codePointAt(i), hashCode: (s) => J.hash(s), concat: (s, x) => s + x, format: (s, ...a) => J.rt.String.format(s, ...a), intern: (s) => s, getBytes: (s) => new TextEncoder().encode(s),
};
// strings reached without a known type get the Java-only methods too
for (const m of ['contains', 'isEmpty', 'equalsIgnoreCase', 'equals', 'compareTo', 'replaceAll', 'matches', 'toCharArray']) if (!String.prototype[m]) Object.defineProperty(String.prototype, m, { value: function (...a) { return m === 'equals' ? this.valueOf() === a[0] : m === 'compareTo' ? J.cmp(this.valueOf(), a[0]) : J.S[m](this.valueOf(), ...a); }, configurable: true, writable: true });

function format(f, ...args) {
  let i = 0;
  return String(f).replace(/%(\d+\$)?([-+ 0,#(]*)(\d+)?(\.\d+)?([sdfxXcbBeEgG%n])/g, (m, pos, flags, width, prec, conv) => {
    if (conv === '%') return '%'; if (conv === 'n') return '\n';
    let v = pos ? args[parseInt(pos) - 1] : args[i++], s;
    switch (conv) {
      case 'd': s = String(Math.trunc(+v)); if (flags.includes(',')) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); if (flags.includes('+') && +v >= 0) s = '+' + s; break;
      case 'f': s = (+v).toFixed(prec ? parseInt(prec.slice(1)) : 6); if (flags.includes('+') && +v >= 0) s = '+' + s; break;
      case 'x': case 'X': s = (+v >>> 0).toString(16); if (conv === 'X') s = s.toUpperCase(); break;
      case 'c': s = typeof v === 'number' ? String.fromCharCode(v) : String(v); break;
      case 'b': case 'B': s = String(!!v); break;
      case 'e': case 'E': s = (+v).toExponential(prec ? parseInt(prec.slice(1)) : 6); break;
      default: s = J.str(v); if (prec) s = s.slice(0, parseInt(prec.slice(1)));
    }
    if (width && s.length < +width) s = flags.includes('-') ? s.padEnd(+width) : s.padStart(+width, flags.includes('0') && conv !== 's' ? '0' : ' ');
    return s;
  });
}

/* ---------- iteration ---------- */
J.it = (x) => {
  if (x == null) throw new J.rt.NullPointerException('for-each over null');
  if (Array.isArray(x) || ArrayBuffer.isView(x) || typeof x[Symbol.iterator] === 'function') return x;
  if (typeof x.iterator === 'function') { return { [Symbol.iterator]() { const it = x.iterator(); return { next: () => it.hasNext() ? { value: it.next(), done: false } : { value: undefined, done: true } }; } }; }
  throw new Error('not iterable');
};

/* ---------- exceptions ---------- */
const rt = J.rt = {};
class Throwable extends Error { constructor(msg, cause) { super(msg == null ? '' : typeof msg === 'string' ? msg : String(msg)); this.cause = cause; this.$jtype = this.constructor.name; } getMessage() { return this.message || null; } printStackTrace() { console.error(this); } getCause() { return this.cause; } toString() { return this.constructor.name + (this.message ? ': ' + this.message : ''); } }
rt.Throwable = Throwable;
// JavaScript's own errors reach Java catch blocks too: give them Java's methods
for (const [m, f] of Object.entries({ printStackTrace() { console.error(this.stack || this); }, getMessage() { return this.message || null; }, getCause() { return null; }, getLocalizedMessage() { return this.message || null; } }))
  if (!Error.prototype[m]) Object.defineProperty(Error.prototype, m, { value: f, configurable: true, writable: true });
const exTree = { Exception: 'Throwable', Error: 'Throwable', RuntimeException: 'Exception', IllegalArgumentException: 'RuntimeException', IllegalStateException: 'RuntimeException', NullPointerException: 'RuntimeException', IndexOutOfBoundsException: 'RuntimeException', ArrayIndexOutOfBoundsException: 'IndexOutOfBoundsException', ClassCastException: 'RuntimeException', UnsupportedOperationException: 'RuntimeException', ConcurrentModificationException: 'RuntimeException', NumberFormatException: 'IllegalArgumentException',
  IOException: 'Exception', FileNotFoundException: 'IOException', InstantiationException: 'Exception', IllegalAccessException: 'Exception', ClassNotFoundException: 'Exception', JSONException: 'Exception', NoSuchMethodException: 'Exception', InvocationTargetException: 'Exception' };
for (const [n, p] of Object.entries(exTree)) { const P = () => rt[p]; rt[n] = { [n]: class extends (P() || Throwable) {} }[n]; }
for (const [n, p] of Object.entries(exTree)) if (Object.getPrototypeOf(rt[n]) !== rt[p] && rt[p]) Object.setPrototypeOf(rt[n], rt[p]), Object.setPrototypeOf(rt[n].prototype, rt[p].prototype);
// errors the game catches and carries on from: kept for the developer console (J.recent)
J.recent = []; J.caught = (e) => { J.recent.push(e); if (J.recent.length > 30) J.recent.shift(); };
J.isEx = (e, t) => {
  if (t === 'Throwable' || t === 'Exception' && !(e instanceof rt.Error)) return true;
  const C = rt[t]; if (C && e instanceof C) return true;
  // JavaScript's own errors: a TypeError is Java's NullPointerException / ClassCastException, a RangeError an index error
  if (!(e instanceof Throwable)) { if (t === 'RuntimeException' || t === 'Exception') return true; if (t === 'NullPointerException' || t === 'ClassCastException') return e instanceof TypeError; }
  return false;
};

/* ---------- Java library ---------- */
const JMath = rt.Math = Object.assign(Object.create(null), {
  abs: Math.abs, max: Math.max, min: Math.min, sqrt: Math.sqrt, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, atan2: Math.atan2, asin: Math.asin, acos: Math.acos, exp: Math.exp, log: Math.log, log10: Math.log10, random: () => Math.random(),
  floor: Math.floor, ceil: Math.ceil, round: (x) => Math.floor(x + 0.5), signum: (x) => Math.sign(x), hypot: Math.hypot, toRadians: (d) => d * Math.PI / 180, toDegrees: (r) => r * 180 / Math.PI, cbrt: Math.cbrt, PI: Math.PI, E: Math.E,
});
rt.FloatMath = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, floor: Math.floor, ceil: Math.ceil };
rt.Integer = { MAX_VALUE: 2147483647, MIN_VALUE: -2147483648, parseInt: (s, r) => { const v = parseInt(s, r || 10); if (isNaN(v)) throw new rt.NumberFormatException(s); return v; }, valueOf: (v) => typeof v === 'string' ? rt.Integer.parseInt(v) : v, toString: (v, r) => (v | 0).toString(r || 10), toHexString: (v) => (v >>> 0).toString(16), signum: Math.sign, $rt: (o) => typeof o === 'number', compare: (a, b) => a < b ? -1 : a > b ? 1 : 0 };
rt.Long = { MAX_VALUE: Number.MAX_SAFE_INTEGER, MIN_VALUE: Number.MIN_SAFE_INTEGER, parseLong: (s) => parseInt(s, 10), valueOf: (v) => +v, $rt: (o) => typeof o === 'number', toString: (v) => String(v) };
rt.Float = { MAX_VALUE: 3.4028235e38, MIN_VALUE: 1.4e-45, POSITIVE_INFINITY: Infinity, NEGATIVE_INFINITY: -Infinity, NaN: NaN, isNaN: (v) => v !== v, isInfinite: (v) => v === Infinity || v === -Infinity, parseFloat: (s) => parseFloat(s), valueOf: (v) => +v, $rt: (o) => typeof o === 'number', toString: (v) => J.cat(v, 'float'), compare: (a, b) => a < b ? -1 : a > b ? 1 : 0 };
rt.Double = { ...rt.Float, MAX_VALUE: Number.MAX_VALUE, parseDouble: (s) => parseFloat(s) };
rt.Boolean = { parseBoolean: (s) => String(s).toLowerCase() === 'true', valueOf: (v) => typeof v === 'string' ? v.toLowerCase() === 'true' : !!v, TRUE: true, FALSE: false, $rt: (o) => typeof o === 'boolean', toString: (v) => String(v) };
rt.Character = { isDigit: (c) => /\d/.test(String.fromCharCode(c)), isLetter: (c) => /\p{L}/u.test(String.fromCharCode(c)), isLetterOrDigit: (c) => /[\p{L}\d]/u.test(String.fromCharCode(c)), isWhitespace: (c) => /\s/.test(String.fromCharCode(c)), isUpperCase: (c) => { const s = String.fromCharCode(c); return s !== s.toLowerCase(); }, toUpperCase: (c) => String.fromCharCode(c).toUpperCase().charCodeAt(0), toLowerCase: (c) => String.fromCharCode(c).toLowerCase().charCodeAt(0), $rt: (o) => typeof o === 'number', toString: (c) => String.fromCharCode(c) };
rt.String = { format: (f, ...a) => { if (f && typeof f === 'object' && !(f instanceof String)) { f = a.shift(); } if (a.length === 1 && Array.isArray(a[0])) a = a[0]; return format(f, ...a); }, valueOf: (v) => J.str(v), $rt: (o) => typeof o === 'string', join: (sep, list) => [...J.it(list)].join(sep) };
rt.Object = Obj; rt.Class = { forName: (n) => { const c = J.byName(n); if (!c) throw new rt.ClassNotFoundException(n); return c; }, $rt: (o) => typeof o === 'function' };
rt.Enum = { valueOf: (C, n) => C.valueOf(n), $rt: (o) => o instanceof Enum };
rt.System = { currentTimeMillis: () => Date.now(), nanoTime: () => Math.round(performance.now() * 1e6), arraycopy: (s, sp, d, dp, n) => { if (s === d && sp < dp) for (let i = n - 1; i >= 0; i--) d[dp + i] = s[sp + i]; else for (let i = 0; i < n; i++) d[dp + i] = s[sp + i]; }, out: { println: (x) => console.log(x), print: (x) => console.log(x) }, err: { println: (x) => console.error(x) }, gc: () => {}, exit: () => {}, getProperty: () => null };
class Locale { constructor(tag) { this.tag = tag; } toString() { return this.tag; } }
rt.Locale = { ENGLISH: new Locale('en'), US: new Locale('en-US'), getDefault: () => rt.Locale.ENGLISH, $rt: (o) => o instanceof Locale };
rt.Log = { d: (...a) => console.debug(...a), i: (...a) => console.info(...a), w: (...a) => console.warn(...a), e: (...a) => console.error(...a) };
rt.Build = { VERSION: { SDK_INT: 19 } };
rt.Runnable = class Runnable extends Obj {}; rt.Runnable.$isIface = true; rt.Comparable = class Comparable extends Obj {}; rt.Comparable.$isIface = true; rt.Cloneable = class extends Obj {}; rt.Cloneable.$isIface = true;
rt.Iterable = class Iterable extends Obj {}; rt.Iterable.$isIface = true; rt.Comparator = class Comparator extends Obj {}; rt.Comparator.$isIface = true;
rt.StringBuilder = class StringBuilder extends Obj {
  constructor(s) { super(); this.s = typeof s === 'string' ? s : ''; }
  append(x) { this.s += typeof x === 'string' ? x : J.str(x); return this; } insert(i, x) { this.s = this.s.slice(0, i) + J.str(x) + this.s.slice(i); return this; }
  get length() { return this.s.length; } setLength(n) { this.s = this.s.slice(0, n).padEnd(n, '\0'); } charAt(i) { return this.s.charCodeAt(i); } toString() { return this.s; } reverse() { this.s = [...this.s].reverse().join(''); return this; }
  deleteCharAt(i) { this.s = this.s.slice(0, i) + this.s.slice(i + 1); return this; } indexOf(x) { return this.s.indexOf(x); }
};
rt.StringBuffer = rt.StringBuilder;
// Threads: the game only uses one, to build a level behind the loading screen; it runs straight away here
rt.Thread = class Thread extends Obj { constructor(r) { super(); this.target = r || null; this.alive = false; }
  start() { this.alive = true; try { if (this.target) this.target.run(); else this.run(); } finally { this.alive = false; } }
  run() {} isAlive() { return this.alive; } join() {} interrupt() {} setPriority() {} setDaemon() {} static sleep() {} static currentThread() { return { getName: () => 'main', interrupt() {} }; } };
rt.Date = class JDate extends Obj { constructor(t) { super(); this.t = t == null ? Date.now() : t; } getTime() { return this.t; } getHours() { return new Date(this.t).getHours(); } getMinutes() { return new Date(this.t).getMinutes(); } getDay() { return new Date(this.t).getDay(); } getDate() { return new Date(this.t).getDate(); } getMonth() { return new Date(this.t).getMonth(); } getYear() { return new Date(this.t).getFullYear() - 1900; } toString() { return new Date(this.t).toString(); } };

/* ---------- collections ---------- */
const isNum = (x) => typeof x === 'number';
class Collection extends Obj {
  [Symbol.iterator]() { return this._iter(); }
  isEmpty() { return this.size() === 0; }
  addAll(...a) { const c = a[a.length - 1]; let ch = false; if (a.length === 2) { this.insertAll(a[0], c); return true; } for (const x of J.it(c)) if (this.add(x)) ch = true; return ch; }
  removeAll(c) { const s = new Set(J.it(c)); let ch = false; for (const x of [...this]) if (s.has(x) || [...s].some(y => J.eq(x, y))) { this.remove$o(x); ch = true; } return ch; }
  retainAll(c) { const keep = [...J.it(c)]; let ch = false; for (const x of [...this]) if (!keep.some(y => J.eq(x, y))) { this.remove$o(x); ch = true; } return ch; }
  containsAll(c) { for (const x of J.it(c)) if (!this.contains(x)) return false; return true; }
  toArray(a) { const r = [...this]; return r; }
  iterator() { const self = this, arr = [...this]; let i = 0, last; return { hasNext: () => i < arr.length, next: () => (last = arr[i++]), remove: () => self.remove$o(last) }; }
  stream() { return [...this]; }
  toString() { return '[' + [...this].map(J.str).join(', ') + ']'; }
}
rt.Collection = Collection; Collection.$isIface = false;
class ArrayList extends Collection {
  constructor(x) { super(); this.a = []; if (x != null && typeof x === 'object') for (const v of J.it(x)) this.a.push(v); }
  _iter() { return this.a[Symbol.iterator](); }
  size() { return this.a.length; }
  add(a, b) { if (arguments.length === 2) { this.a.splice(a, 0, b); return; } this.a.push(a); return true; }
  insertAll(i, c) { this.a.splice(i, 0, ...J.it(c)); }
  get(i) { if (i < 0 || i >= this.a.length) throw new rt.IndexOutOfBoundsException('Index: ' + i + ', Size: ' + this.a.length); return this.a[i]; }
  set(i, v) { const o = this.a[i]; this.a[i] = v; return o; }
  remove(x) { if (isNum(x) && !this._nums) { if (x < 0 || x >= this.a.length) throw new rt.IndexOutOfBoundsException(String(x)); return this.a.splice(x, 1)[0]; } return this.remove$o(x); }
  remove$o(x) { const i = this.indexOf(x); if (i < 0) return false; this.a.splice(i, 1); return true; }
  indexOf(x) { const i = this.a.indexOf(x); if (i >= 0 || x == null || typeof x !== 'object') return i; return this.a.findIndex(y => J.eq(x, y)); }
  lastIndexOf(x) { return this.a.lastIndexOf(x); }
  contains(x) { return this.indexOf(x) >= 0; }
  clear() { this.a.length = 0; }
  toArray() { return this.a.slice(); }
  iterator() { const self = this; let i = 0; return { hasNext: () => i < self.a.length, next: () => self.a[i++], remove: () => { self.a.splice(--i, 1); } }; }
  listIterator() { return this.iterator(); }
  subList(a, b) { const l = new ArrayList(); l.a = this.a.slice(a, b); return l; }
  sort(c) { this.a.sort(c ? (x, y) => c.compare(x, y) : J.cmp); }
  ensureCapacity() {} trimToSize() {}
  // LinkedList / Deque / Queue
  addFirst(x) { this.a.unshift(x); } addLast(x) { this.a.push(x); } getFirst() { if (!this.a.length) throw new rt.RuntimeException('NoSuchElement'); return this.a[0]; } getLast() { if (!this.a.length) throw new rt.RuntimeException('NoSuchElement'); return this.a[this.a.length - 1]; }
  removeFirst() { if (!this.a.length) throw new rt.RuntimeException('NoSuchElement'); return this.a.shift(); } removeLast() { if (!this.a.length) throw new rt.RuntimeException('NoSuchElement'); return this.a.pop(); }
  poll() { return this.a.length ? this.a.shift() : null; } pollFirst() { return this.poll(); } pollLast() { return this.a.length ? this.a.pop() : null; } peek() { return this.a.length ? this.a[0] : null; } peekFirst() { return this.peek(); } peekLast() { return this.a.length ? this.a[this.a.length - 1] : null; }
  offer(x) { this.a.push(x); return true; } push(x) { this.a.unshift(x); } pop() { return this.removeFirst(); } element() { return this.getFirst(); }
  equals(o) { return o instanceof ArrayList && o.a.length === this.a.length && o.a.every((x, i) => J.eq(x, this.a[i])); }
  clone() { return new this.constructor(this); }
}
rt.ArrayList = ArrayList; rt.List = ArrayList; rt.LinkedList = class LinkedList extends ArrayList {}; rt.Vector = ArrayList; rt.Stack = ArrayList; rt.Queue = ArrayList; rt.Deque = ArrayList; rt.ArrayDeque = ArrayList;
rt.List.$rt = (o) => o instanceof ArrayList; rt.Collection.$rt = (o) => o instanceof Collection;
class HashSet extends Collection {
  constructor(x) { super(); this.s = new Set(); if (x != null && typeof x === 'object') for (const v of J.it(x)) this.add(v); }
  _iter() { return this.s[Symbol.iterator](); }
  key(x) { return x != null && typeof x === 'object' && x.hashCode !== Obj.prototype.hashCode && typeof x.hashCode === 'function' ? this._byHash(x) : x; }
  _byHash(x) { for (const y of this.s) if (J.eq(x, y)) return y; return x; }
  size() { return this.s.size; }
  add(x) { const k = this.key(x); if (this.s.has(k)) return false; this.s.add(x); return true; }
  remove(x) { return this.remove$o(x); }
  remove$o(x) { return this.s.delete(this.key(x)); }
  contains(x) { return this.s.has(this.key(x)); }
  clear() { this.s.clear(); }
  iterator() { const self = this, arr = [...this.s]; let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++], remove: () => self.s.delete(arr[i - 1]) }; }
  clone() { return new this.constructor(this); }
}
rt.HashSet = HashSet; rt.Set = HashSet; rt.LinkedHashSet = HashSet; rt.TreeSet = HashSet; rt.Set.$rt = (o) => o instanceof HashSet;
class HashMap extends Obj {
  constructor(x) { super(); this.m = new Map(); if (x instanceof HashMap) for (const [k, v] of x.m) this.m.set(k, v); }
  key(x) { if (x != null && typeof x === 'object' && typeof x.hashCode === 'function' && x.hashCode !== Obj.prototype.hashCode) { for (const y of this.m.keys()) if (J.eq(x, y)) return y; } return x; }
  get(k) { const v = this.m.get(this.key(k)); return v === undefined ? null : v; }
  put(k, v) { const kk = this.key(k), o = this.m.get(kk); this.m.set(kk, v); return o === undefined ? null : o; }
  remove(k) { const kk = this.key(k), o = this.m.get(kk); this.m.delete(kk); return o === undefined ? null : o; }
  containsKey(k) { return this.m.has(this.key(k)); } containsValue(v) { for (const x of this.m.values()) if (J.eq(x, v)) return true; return false; }
  size() { return this.m.size; } isEmpty() { return this.m.size === 0; } clear() { this.m.clear(); }
  keySet() { const s = new HashSet(); for (const k of this.m.keys()) s.s.add(k); const self = this; s.remove$o = (k) => { s.s.delete(k); return self.m.delete(k); }; return s; }
  values() { const l = new ArrayList(); l.a = [...this.m.values()]; return l; }
  entrySet() { const s = new HashSet(); for (const [k, v] of this.m) s.s.add({ getKey: () => k, getValue: () => v, setValue: (x) => this.m.set(k, x) }); return s; }
  putAll(o) { for (const [k, v] of o.m) this.m.set(k, v); }
  toString() { return '{' + [...this.m].map(([k, v]) => J.str(k) + '=' + J.str(v)).join(', ') + '}'; }
  clone() { return new this.constructor(this); }
}
rt.HashMap = HashMap; rt.Map = HashMap; rt.LinkedHashMap = HashMap; rt.TreeMap = HashMap; rt.Map.$rt = (o) => o instanceof HashMap;
rt.Iterator = class Iterator extends Obj {}; rt.Iterator.$isIface = true;
class SparseArray extends Obj {   // android.util.SparseArray: int keys kept in order
  constructor() { super(); this.k = []; this.v = []; }
  _find(key) { let lo = 0, hi = this.k.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (this.k[m] < key) lo = m + 1; else if (this.k[m] > key) hi = m - 1; else return m; } return ~lo; }
  get(key, def) { const i = this._find(key); return i >= 0 ? this.v[i] : (def === undefined ? null : def); }
  put(key, val) { const i = this._find(key); if (i >= 0) this.v[i] = val; else { const at = ~i; this.k.splice(at, 0, key); this.v.splice(at, 0, val); } }
  append(key, val) { this.put(key, val); }
  remove(key) { const i = this._find(key); if (i >= 0) { this.k.splice(i, 1); this.v.splice(i, 1); } } delete(key) { this.remove(key); }
  removeAt(i) { this.k.splice(i, 1); this.v.splice(i, 1); }
  size() { return this.k.length; } keyAt(i) { return this.k[i]; } valueAt(i) { return this.v[i]; } setValueAt(i, v) { this.v[i] = v; }
  indexOfKey(key) { const i = this._find(key); return i >= 0 ? i : -1; } indexOfValue(v) { return this.v.indexOf(v); }
  clear() { this.k = []; this.v = []; }
}
rt.SparseArray = SparseArray;
rt.Collections = {
  shuffle: (l) => { const a = l.a || l; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } },
  sort: (l, c) => { if (l.a) l.sort(c); else l.sort(c ? (x, y) => c.compare(x, y) : J.cmp); },
  addAll: (c, ...xs) => { if (xs.length === 1 && J.isArr(xs[0])) xs = xs[0]; for (const x of xs) c.add(x); return true; },
  reverse: (l) => l.a.reverse(), max: (c, cmp) => [...J.it(c)].reduce((a, b) => (cmp ? cmp.compare(a, b) : J.cmp(a, b)) >= 0 ? a : b), min: (c, cmp) => [...J.it(c)].reduce((a, b) => (cmp ? cmp.compare(a, b) : J.cmp(a, b)) <= 0 ? a : b),
  unmodifiableList: (l) => l, unmodifiableSet: (s) => s, unmodifiableCollection: (c) => c, emptyList: () => new ArrayList(), singletonList: (x) => { const l = new ArrayList(); l.add(x); return l; }, synchronizedList: (l) => l, swap: (l, i, j) => { const a = l.a; [a[i], a[j]] = [a[j], a[i]]; }, frequency: (c, x) => [...J.it(c)].filter(y => J.eq(x, y)).length, nCopies: (n, x) => { const l = new ArrayList(); l.a = new Array(n).fill(x); return l; },
};
rt.Arrays = {
  fill: (a, ...r) => { if (r.length === 3) a.fill(r[2], r[0], r[1]); else a.fill(r[0]); },
  asList: (...xs) => { if (xs.length === 1 && J.isArr(xs[0])) xs = xs[0]; const l = new ArrayList(); l.a = [...xs]; return l; },
  sort: (a, ...r) => { const c = r.find(x => x && typeof x.compare === 'function'); if (r.length >= 2 && typeof r[0] === 'number') { const part = a.slice(r[0], r[1]).sort(c ? (x, y) => c.compare(x, y) : J.cmp); for (let i = 0; i < part.length; i++) a[r[0] + i] = part[i]; } else a.sort(c ? (x, y) => c.compare(x, y) : J.cmp); },
  copyOf: (a, n) => { const r = Array.from(a).slice(0, n); while (r.length < n) r.push(typeof a[0] === 'number' ? 0 : typeof a[0] === 'boolean' ? false : null); return r; },
  copyOfRange: (a, x, y) => Array.from(a).slice(x, y), equals: (a, b) => a === b || (a && b && a.length === b.length && Array.from(a).every((x, i) => J.eq(x, b[i]))), toString: (a) => '[' + Array.from(a).map(J.str).join(', ') + ']', hashCode: (a) => Array.from(a).reduce((h, x) => Math.imul(31, h) + J.hash(x) | 0, 1),
};
class Matcher extends Obj {
  constructor(src, flags, t) { super(); this.src = src; this.flags = flags; this.t = String(t); this.reset(); }
  reset(t) { if (t !== undefined) this.t = String(t); this.re = new RegExp(this.src, 'g' + this.flags); this.m = null; this.app = 0; return this; }
  appendReplacement(sb, r) { const s = String(r).replace(/\\(.)/g, '$1').replace(/\$(\d)/g, (x, d) => this.m[+d] ?? ''); sb.append(this.t.slice(this.app, this.m.index) + s); this.app = this.end(); return this; }
  appendTail(sb) { sb.append(this.t.slice(this.app)); return sb; }
  find() { this.m = this.re.exec(this.t); if (this.m && this.m[0] === '') this.re.lastIndex++; return !!this.m; }
  matches() { this.m = new RegExp('^(?:' + this.src + ')$', this.flags).exec(this.t); return !!this.m; }
  lookingAt() { this.m = new RegExp('^(?:' + this.src + ')', this.flags).exec(this.t); return !!this.m; }
  group(i) { return this.m ? (this.m[i || 0] ?? null) : null; } groupCount() { return this.m ? this.m.length - 1 : 0; }
  start(i) { return this.m ? this.m.index : -1; } end() { return this.m ? this.m.index + this.m[0].length : -1; }
  replaceAll(r) { return this.t.replace(new RegExp(this.src, 'g' + this.flags), String(r).replace(/\$(\d)/g, '$$$1')); } replaceFirst(r) { return this.t.replace(new RegExp(this.src, this.flags), String(r).replace(/\$(\d)/g, '$$$1')); }
}
rt.Pattern = { compile: (s, f) => ({ matcher: (t) => new Matcher(s, f & 2 ? 'i' : '', t), split: (t) => String(t).split(new RegExp(s)), pattern: () => s }), matches: (s, t) => new RegExp('^(?:' + s + ')$').test(t), CASE_INSENSITIVE: 2, quote: (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') };

/* ---------- files (saves): the browser's storage, or memory when there is none ---------- */
const mem = new Map();
const store = {
  read(n) { try { if (typeof localStorage !== 'undefined') { const v = localStorage.getItem('od:' + n); if (v != null) return v; } } catch {} return mem.has(n) ? mem.get(n) : null; },
  write(n, v) { mem.set(n, v); try { if (typeof localStorage !== 'undefined') localStorage.setItem('od:' + n, v); } catch {} },
  del(n) { const had = mem.has(n) || this.read(n) != null; mem.delete(n); try { if (typeof localStorage !== 'undefined') localStorage.removeItem('od:' + n); } catch {} return had; },
};
J.files = store;
class InStream extends Obj { constructor(name) { super(); const v = store.read(name); if (v == null) throw new rt.FileNotFoundException(name); this.data = v; } close() {} read() { return -1; } }
class OutStream extends Obj { constructor(name) { super(); this.name = name; this.buf = ''; } write(x) { this.buf += typeof x === 'string' ? x : String.fromCharCode(...x); } flush() {} close() { store.write(this.name, this.buf); } }
J.openIn = (n) => new InStream(n); J.openOut = (n) => new OutStream(n);
rt.InputStream = InStream; rt.OutputStream = OutStream;
rt.InputStreamReader = class extends Obj { constructor(s) { super(); this.s = s; } close() {} };
rt.BufferedReader = class extends Obj { constructor(r) { super(); this.lines = (r.s ? r.s.data : '').split('\n'); this.i = 0; } readLine() { return this.i < this.lines.length ? this.lines[this.i++] : null; } close() {} };
rt.OutputStreamWriter = class extends Obj { constructor(s) { super(); this.s = s; } write(x) { this.s.write(x); } flush() {} close() { this.s.close(); } };
rt.BufferedWriter = class extends Obj { constructor(w) { super(); this.w = w; } write(x) { this.w.write(x); } newLine() { this.w.write('\n'); } flush() {} close() { this.w.close(); } };

/* ---------- org.json (used by Bundle for saves) ---------- */
class JSONObject extends Obj {
  constructor(x) { super(); this.o = typeof x === 'string' ? JSON.parse(x) : (x && typeof x === 'object' && !(x instanceof JSONObject) ? x : {}); }
  put(k, v) { this.o[k] = v instanceof JSONObject ? v.o : v instanceof JSONArray ? v.a : v; return this; }
  has(k) { return Object.prototype.hasOwnProperty.call(this.o, k); } isNull(k) { return this.o[k] == null; }
  opt(k) { return this.wrap(this.o[k]); } get(k) { if (!this.has(k)) throw new rt.JSONException('No value for ' + k); return this.wrap(this.o[k]); }
  wrap(v) { return Array.isArray(v) ? new JSONArray(v) : v && typeof v === 'object' ? new JSONObject(v) : v === undefined ? null : v; }
  getInt(k) { return J.i(+this.get(k)); } optInt(k, d) { return this.has(k) ? J.i(+this.o[k]) : (d || 0); } getLong(k) { return +this.get(k); } getDouble(k) { return +this.get(k); } optDouble(k, d) { return this.has(k) ? +this.o[k] : (d === undefined ? NaN : d); }
  getBoolean(k) { return !!this.get(k); } optBoolean(k, d) { return this.has(k) ? !!this.o[k] : !!d; } getString(k) { return String(this.get(k)); } optString(k, d) { return this.has(k) ? String(this.o[k]) : (d === undefined ? '' : d); }
  getJSONObject(k) { return new JSONObject(this.get(k).o || this.o[k]); } getJSONArray(k) { const v = this.o[k]; if (!Array.isArray(v)) throw new rt.JSONException('Not an array: ' + k); return new JSONArray(v); } optJSONArray(k) { return Array.isArray(this.o[k]) ? new JSONArray(this.o[k]) : null; } optJSONObject(k) { const v = this.o[k]; return v && typeof v === 'object' && !Array.isArray(v) ? new JSONObject(v) : null; }
  keys() { const ks = Object.keys(this.o); let i = 0; return { hasNext: () => i < ks.length, next: () => ks[i++], [Symbol.iterator]: function* () { yield* ks; } }; }
  get length() { return Object.keys(this.o).length; } remove(k) { const v = this.o[k]; delete this.o[k]; return v; }
  toString() { return JSON.stringify(this.o); }
}
class JSONArray extends Obj {
  constructor(x) { super(); this.a = typeof x === 'string' ? JSON.parse(x) : Array.isArray(x) ? x : []; }
  put(...a) { if (a.length === 2) this.a[a[0]] = a[1] instanceof JSONObject ? a[1].o : a[1]; else this.a.push(a[0] instanceof JSONObject ? a[0].o : a[0] instanceof JSONArray ? a[0].a : a[0]); return this; }
  get length() { return this.a.length; } get(i) { const v = this.a[i]; return Array.isArray(v) ? new JSONArray(v) : v && typeof v === 'object' ? new JSONObject(v) : v; } opt(i) { return this.get(i); }
  getInt(i) { return J.i(+this.a[i]); } getLong(i) { return +this.a[i]; } getDouble(i) { return +this.a[i]; } optDouble(i) { return +this.a[i]; } getBoolean(i) { return !!this.a[i]; } optBoolean(i) { return !!this.a[i]; } getString(i) { return String(this.a[i]); } optString(i) { return this.a[i] == null ? '' : String(this.a[i]); }
  getJSONObject(i) { return new JSONObject(this.a[i]); } optJSONObject(i) { return this.a[i] && typeof this.a[i] === 'object' ? new JSONObject(this.a[i]) : null; }
  toString() { return JSON.stringify(this.a); }
}
rt.JSONObject = JSONObject; rt.JSONArray = JSONArray; rt.JSONTokener = class JSONTokener extends Obj { constructor(s) { super(); this.s = s; } nextValue() { const v = JSON.parse(this.s); return Array.isArray(v) ? new JSONArray(v) : new JSONObject(v); } };
})(typeof window !== 'undefined' ? window : globalThis);
