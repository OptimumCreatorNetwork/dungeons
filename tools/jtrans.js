// Optimum Dungeon: translates the Java sources of Pixel Dungeon (GPL-3, by Watabou) to JavaScript.
// The output keeps Java's behaviour where it matters for the game: whole-number maths, constructor order,
// overloaded methods (several methods with one name), inner classes and saving by class name.
const fs = require('fs'), path = require('path');
const { parser, files, index, baseType } = require('./jindex');

const INT_T = new Set(['int', 'long', 'short', 'byte', 'char', 'Integer', 'Long', 'Short', 'Byte', 'Character']);
const NUM_T = new Set([...INT_T, 'float', 'double', 'Float', 'Double']);
const JS_RESERVED = new Set(['in', 'function', 'arguments', 'eval', 'var', 'let', 'yield', 'delete', 'typeof', 'export', 'with', 'await', 'debugger', 'arguments', 'undefined', 'NaN', 'Infinity', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Map', 'Set', 'Symbol', 'Math', 'JSON', 'Date', 'Error', 'Promise', 'Image', 'Audio', 'Element', 'Node', 'Text', 'Window', 'document', 'window', 'name', 'length', 'prototype', 'caller', 'top', 'self', 'parent', 'event']);
const RT = new Set(['Object', 'String', 'Math', 'Integer', 'Float', 'Double', 'Long', 'Boolean', 'Character', 'Short', 'Byte', 'System', 'StringBuilder', 'Exception', 'RuntimeException', 'IllegalArgumentException', 'IllegalStateException', 'IOException', 'FileNotFoundException', 'NullPointerException', 'InstantiationException', 'IllegalAccessException', 'ClassNotFoundException', 'Throwable', 'Error', 'Class', 'Enum', 'Iterable', 'Comparable', 'Runnable', 'Cloneable', 'Thread',
  'ArrayList', 'List', 'LinkedList', 'HashSet', 'Set', 'HashMap', 'Map', 'Collection', 'Collections', 'Arrays', 'Iterator', 'Comparator', 'Locale', 'Date', 'Pattern', 'SparseArray', 'FloatMath', 'JSONObject', 'JSONArray', 'JSONTokener', 'JSONException', 'Log', 'GLES20', 'Build', 'RectF', 'Bitmap', 'Paint', 'Canvas', 'Typeface', 'Entry', 'ByteBuffer', 'FloatBuffer', 'ShortBuffer', 'IntBuffer', 'ByteOrder', 'GLUtils', 'GL10', 'BitmapFactory', 'MotionEvent', 'KeyEvent', 'DisplayMetrics', 'View', 'ActivityInfo', 'Intent', 'Uri', 'Context', 'InputStream', 'OutputStream', 'Vibrator', 'SharedPreferences', 'Activity', 'BufferedReader', 'InputStreamReader', 'BufferedWriter', 'OutputStreamWriter', 'StringBuffer', 'NameNotFoundException', 'Matrix', 'LinearGradient', 'TileMode', 'Shader']);

class Trans {
  constructor(classes) {
    this.cls = classes; this.simple = new Map();
    for (const C of classes.values()) this.simple.set(C.name, (this.simple.get(C.name) || []).concat(C.fqn));
    // a short, unique key for every class (Fire and Fire, Seed ×9 …)
    this.keys = new Map(); const used = new Set();
    for (const C of classes.values()) { let k = C.outer ? classes.get(C.outer).name + '_' + C.name : C.name; if (used.has(k)) k = C.fqn.split('.').slice(-3).join('_'); while (used.has(k)) k += '_'; used.add(k); this.keys.set(C.fqn, k); }
    // names used for both a field and a method somewhere: the field gets a $ in front
    const methods = new Set(); for (const C of classes.values()) for (const m of C.methods) methods.add(m.name);
    ['size', 'clear', 'add', 'remove', 'get', 'set', 'put', 'contains', 'keys', 'values', 'iterator', 'next', 'hasNext', 'isEmpty', 'equals', 'toString', 'hashCode', 'getClass', 'name', 'ordinal', 'compareTo', 'clone'].forEach(n => methods.add(n));
    this.fieldClash = new Set(); for (const C of classes.values()) for (const f of Object.keys(C.fields)) if (methods.has(f) && f !== 'length') this.fieldClash.add(f);
    this.warnings = []; this.anonN = 0;
  }
  key(fqn) { return this.keys.get(fqn); }
  selfRefName(C, anon) { return anon || !C ? '$Anon' : C.name; }
  /** how code refers to a class: its own name inside itself, $K.key elsewhere */
  ref(fqn) { return this.selfFqn && this.selfFqn === fqn ? this.selfName : '$K.' + this.key(fqn); }
  fname(n) { return this.fieldClash.has(n) ? '$' + n : (JS_RESERVED.has(n) && !['name', 'length'].includes(n) ? n + '$' : n); }
  local(n) { return JS_RESERVED.has(n) || n === 'name' || n === 'length' || n === 'top' || n === 'parent' || n === 'event' ? n + '$' : n; }

  /* ---------- types ---------- */
  resolveType(C, n) {
    if (!n) return null; n = baseType(n);
    if (this.cls.has(n)) return this.cls.get(n);
    if (n.includes('.')) {   // Outer.Inner or pkg.Class
      const [h, ...rest] = n.split('.'); const H = this.resolveType(C, h);
      if (H) { let cur = H; for (const r of rest) { cur = this.cls.get(cur.fqn + '.' + r); if (!cur) break; } if (cur) return cur; }
      return null;
    }
    for (let o = C; o; o = o._outerObj || (o.outer && this.cls.get(o.outer))) {   // nested in this class or an enclosing one, or inherited nested classes
      for (let s = o; s; s = this.superOf(s)) { const x = this.cls.get(s.fqn + '.' + n); if (x) return x; }
    }
    for (const im of C.imports) { if (im.endsWith('.' + n) && this.cls.has(im)) return this.cls.get(im); if (im.endsWith('.*') && this.cls.has(im.slice(0, -1) + n)) return this.cls.get(im.slice(0, -1) + n); }
    if (this.cls.has(C.pkg + '.' + n)) return this.cls.get(C.pkg + '.' + n);
    return null;
  }
  superOf(C) {
    if (!C || !C.super) return null; if (C._sup !== undefined) return C._sup;
    C._sup = null;   // guard: resolving the parent can look at this class's parents again
    const o = C.outer && this.cls.get(C.outer);
    C._sup = (o && this.resolveType(o, C.super)) || this.resolveTypeNoInherit(C, C.super) || null; return C._sup;
  }
  resolveTypeNoInherit(C, n) { n = baseType(n); if (this.cls.has(n)) return this.cls.get(n); if (n.includes('.')) { const [h, ...rest] = n.split('.'); let cur = this.resolveTypeNoInherit(C, h); for (const r of rest) cur = cur && this.cls.get(cur.fqn + '.' + r); return cur || null; }
    for (let o = C; o; o = o.outer && this.cls.get(o.outer)) { const x = this.cls.get(o.fqn + '.' + n); if (x) return x; }
    for (const im of C.imports) { if (im.endsWith('.' + n) && this.cls.has(im)) return this.cls.get(im); if (im.endsWith('.*') && this.cls.has(im.slice(0, -1) + n)) return this.cls.get(im.slice(0, -1) + n); }
    return this.cls.get(C.pkg + '.' + n) || null; }
  ifacesOf(C) { return (C.interfaces || []).map(i => this.resolveType(C, i)).filter(Boolean); }
  chain(C) { const out = []; for (let c = C; c; c = this.superOf(c)) out.push(c); return out; }
  isSub(C, P) { for (let c = C; c; c = this.superOf(c)) { if (c === P) return true; if (this.ifacesOf(c).some(i => this.isSub(i, P))) return true; } return false; }
  findField(C, name) {
    for (const c of this.chain(C)) { if (c.fields[name]) return { owner: c, f: c.fields[name] };
      for (const i of this.allIfaces(c)) if (i.fields[name]) return { owner: i, f: i.fields[name] }; }
    return null;
  }
  allIfaces(C) { const out = []; const add = (c) => { for (const i of this.ifacesOf(c)) { if (!out.includes(i)) { out.push(i); add(i); } } }; add(C); return out; }
  findMethods(C, name) { const out = []; for (const c of [...this.chain(C), ...this.allIfaces(C)]) for (const m of c.methods) if (m.name === name) out.push({ owner: c, m }); return out; }
  /** overload groups: for class C, the different parameter lists a method name has in C and its ancestors */
  group(C, name) {
    const sigs = new Map();
    for (const c of this.chain(C).reverse()) for (const m of c.methods) if (m.name === name && !m.static) sigs.set(this.sig(c, m.params), { owner: c, m });
    return sigs;
  }
  groupStatic(C, name) { const sigs = new Map(); for (const m of C.methods) if (m.name === name && m.static) sigs.set(this.sig(C, m.params), { owner: C, m }); return sigs; }
  sig(C, params) { return params.map(p => this.sigType(C, p.type)).join('_') || 'v'; }
  sigType(C, t) { t = String(t).replace(/<.*>/g, ''); const arr = (t.match(/\[\]|\.\.\./g) || []).length; let b = t.replace(/\[\]|\.\.\./g, '');
    if (['float', 'Float'].includes(b)) b = 'F'; else if (['double', 'Double'].includes(b)) b = 'D'; else if (b === 'byte' || b === 'Byte') b = 'B'; else if (b === 'short' || b === 'Short') b = 'Sh'; else if (b === 'char' || b === 'Character') b = 'C'; else if (b === 'long' || b === 'Long') b = 'J'; else if (INT_T.has(b)) b = 'I'; else if (b === 'boolean' || b === 'Boolean') b = 'Z'; else if (b === 'String') b = 'S'; else { const R = this.resolveType(C, b); b = R ? this.key(R.fqn) : b; }
    return b + 'A'.repeat(arr); }
  /** runtime check of one argument against a parameter type, for overload dispatch */
  check(C, t, a) {
    t = String(t).replace(/<.*>/g, '');
    const TA = { 'int[]': 'Int32Array', 'byte[]': 'Int8Array', 'short[]': 'Int16Array', 'float[]': 'Float32Array', 'double[]': 'Float64Array', 'long[]': 'Float64Array', 'char[]': 'Uint16Array' };
    if (TA[t]) return `(${a} == null || ${a} instanceof ${TA[t]}${t === 'int[]' || t === 'float[]' ? ` || Array.isArray(${a})` : ''})`;
    if (/\[\]|\.\.\./.test(t)) return `(${a} == null || J.isArr(${a}))`;
    if (NUM_T.has(t)) return /^[A-Z]/.test(t) ? `(${a} == null || typeof ${a} === 'number')` : `typeof ${a} === 'number'`; if (t === 'boolean' || t === 'Boolean') return `typeof ${a} === 'boolean'`; if (t === 'String') return `(${a} == null || typeof ${a} === 'string')`;
    if (t === 'Class') return `(${a} == null || typeof ${a} === 'function')`; if (t === 'Object' || t.length === 1) return 'true';
    const R = this.resolveType(C, t); if (R) return `(${a} == null || J.is(${a}, ${this.ref(R.fqn)}))`;
    if (RT.has(t)) return `(${a} == null || J.isRt(${a}, '${t}'))`;
    return 'true';
  }

  /* ---------- whole file ---------- */
  file(src, f) {
    const tree = this.p.parse(src); const root = tree.rootNode; const out = [];
    for (const c of root.namedChildren) if (['class_declaration', 'interface_declaration', 'enum_declaration'].includes(c.type)) out.push(this.topClass(c));
    return out.join('\n');
  }
  topClass(node, outerFqn) {
    const name = node.childForFieldName('name').text, fqn = outerFqn ? outerFqn + '.' + name : this.cur.pkg + '.' + name, C = this.cls.get(fqn);
    if (!C) throw new Error('not indexed: ' + fqn);
    // a nested class sees its enclosing classes' members: through this.$outer (inner classes) or statically
    const lex = [{ cls: C, ref: 'this' }]; let ref = 'this', o = C;
    while (o.outer) { const O = this.cls.get(o.outer); ref = o.static || ref === null ? null : ref + '.$outer'; lex.push({ cls: O, ref: ref || '$noOuter' }); o = O; }
    const saveSelf = [this.selfFqn, this.selfName]; this.selfFqn = fqn; this.selfName = C.name;
    const body = this.classBody(node, C, lex, false);
    [this.selfFqn, this.selfName] = saveSelf;
    let s = `J.def('${this.key(fqn)}', '${fqn}', () => ${body});\n`;
    const kids = node.childForFieldName('body').namedChildren.flatMap(m => m.type === 'enum_body_declarations' ? m.namedChildren : [m]);
    for (const m of kids) if (['class_declaration', 'interface_declaration', 'enum_declaration'].includes(m.type)) s += this.topClass(m, fqn);
    return s;
  }
  /** the JavaScript class for a Java class body (named, nested, anonymous or local) */
  classBody(node, C, lex, anon, superExpr, ifaceKeys) {
    const kind = node.type, bodyNode = anon ? node : node.childForFieldName('body');
    const save = { C: this.C, lex: this.lex, scopes: this.scopes };
    this.C = C; this.lex = lex; this.scopes = [];
    const parts = [], statics = [], staticDecl = [], inst = [], ctors = [], methods = [], protoDefaults = [];
    let ext = superExpr || (C && C.super ? this.typeRef(C, C.super) : (kind === 'enum_declaration' ? 'J.Enum' : 'J.Obj'));
    const ifs = ifaceKeys || (C ? this.ifacesOf(C).map(i => `'${this.key(i.fqn)}'`) : []);
    const members = bodyNode.namedChildren;
    let enumConsts = [];
    if (kind === 'enum_declaration') {
      for (const m of members) { if (m.type === 'enum_constant') enumConsts.push(m); if (m.type === 'enum_body_declarations') members.push(...m.namedChildren); }
    }
    // inner (non-static) classes keep a link to the instance that made them
    // (the outer object is needed even while the parent constructor runs: a getter falls back to the one being made)
    if (C && !C.static && C.outer && !anon) { inst.push(`$_outer = J.takeOuter();`); parts.push(`get $outer() { return this.$_outer !== undefined ? this.$_outer : J.takeOuter(); }`); }
    for (const m of members) {
      if (m.type === 'field_declaration' || m.type === 'constant_declaration') {
        const mods = (m.namedChildren.find(x => x.type === 'modifiers') || { text: '' }).text, st = /\bstatic\b/.test(mods) || (C && C.kind === 'interface'), ty = m.childForFieldName('type').text;
        for (const d of m.namedChildren.filter(x => x.type === 'variable_declarator')) {
          const n = d.childForFieldName('name').text, v = d.childForFieldName('value'), dims = d.childForFieldName('dimensions');
          const fty = ty + (dims ? dims.text : '');
          this.isStatic = st; const val = v ? this.expr(v.type === 'array_initializer' ? v : v, fty) : this.zero(fty);
          if (st) { staticDecl.push(`static ${this.fname(n)} = ${this.zero(fty)};`); if (v) statics.push(`${this.selfRefName(C, anon)}.${this.fname(n)} = ${val};`); }
          // Java gives a field without a starting value its default once, before any constructor runs; a JavaScript class field
          // would wipe what a parent constructor already set, so the default goes on the prototype instead
          // (fields with a starting value also get Java's default on the prototype: a parent constructor may read them first)
          else if (v) { inst.push(`${this.fname(n)} = ${val};`); protoDefaults.push(`${JSON.stringify(this.fname(n))}: ${this.zero(fty)}`); } else protoDefaults.push(`${JSON.stringify(this.fname(n))}: ${val}`);
        }
      } else if (m.type === 'block') { this.isStatic = false; inst.push(`$ib${inst.length} = (() => ${this.block(m, true)})();`); }
      else if (m.type === 'static_initializer') { this.isStatic = true; statics.push(this.block(m.namedChildren[0], true)); }
      else if (m.type === 'constructor_declaration') ctors.push(m);
      else if (m.type === 'method_declaration') methods.push(m);
    }
    for (const m of methods) { const s = this.method(m, C); if (s) parts.push(s); }
    // overload dispatchers: one name, several parameter lists
    if (C) parts.push(...this.dispatchers(C));
    const ctor = this.constructors(ctors, C, anon);
    // enums: the constants, values(), valueOf()
    let enumPart = '';
    if (kind === 'enum_declaration') {
      enumPart = enumConsts.map((ec, i) => {
        const n = ec.childForFieldName('name').text, args = ec.childForFieldName('arguments'), b = ec.childForFieldName('body');
        this.isStatic = true;
        const a = args ? this.args(args) : '';
        const make = b ? `new (${this.classBody(b, null, [{ cls: C, ref: 'this' }, ...lex.slice(1)], true, C.name, [])})(${a})` : `new ${C.name}(${a})`;
        staticDecl.push(`static ${n} = null;`);
        return `${C.name}.${n} = J.enumConst(${make}, '${n}', ${i});`;
      }).join(' ') + ` ${C.name}.$values = [${enumConsts.map(ec => C.name + '.' + ec.childForFieldName('name').text).join(', ')}];`;
    }
    this.isStatic = false;
    const nm = C && !anon ? C.name : '';
    const meta = (C && !anon ? `\n  static $fqn = '${C.fqn}'; static $ifaces = [${ifs.join(', ')}];` : (ifs.length ? `\n  static $ifaces = [${ifs.join(', ')}];` : '')) + (kind === 'interface_declaration' ? ' static $isIface = true;' : '');
    const clinit = enumPart || statics.length ? `static $clinit() { ${enumPart} ${statics.join(' ')} }` : '';
    const protoPart = protoDefaults.length ? `static { Object.assign(this.prototype, { ${protoDefaults.join(', ')} }); }` : '';
    // anonymous classes have no J.def: their statics are set straight away
    const res = `${anon && clinit ? '(() => { const $A = ' : ''}class ${nm || (anon && clinit ? '$Anon' : '')} extends ${ext} {${meta}\n  ${[...staticDecl, clinit, protoPart, ...inst, ctor, ...parts].filter(Boolean).join('\n  ')}\n}${anon && clinit ? '; $A.$clinit(); return $A; })()' : ''}`;
    Object.assign(this, save);
    return res;
  }
  qualify(C, t) { if (!t || !C) return t; const b = baseType(t); if (NUM_T.has(b) || b === 'boolean' || b === 'String' || b === 'void' || RT.has(b)) return t; const R = this.resolveType(C, b); return R ? t.replace(b, R.fqn) : t; }
  splitTypeArgs(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '<') d++; if (ch === '>') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } if (cur) out.push(cur); return out; }
  zero(t) { t = String(t).replace(/<.*>/g, ''); if (/\[\]/.test(t)) return 'null'; if (NUM_T.has(t) && !/^[A-Z]/.test(t)) return '0'; if (t === 'boolean') return 'false'; return 'null'; }
  typeRef(C, t) {
    const b = baseType(t); const R = this.resolveType(C, b);
    if (R) return `${this.ref(R.fqn)}`;
    if (b.includes('.') && RT.has(b.split('.')[0])) return `J.rt.${b}`;
    if (RT.has(b) || RT.has(b.split('.').pop())) return `J.rt.${b.split('.').pop()}`;
    this.warn(`unknown type ${t} in ${C && C.fqn}`); return `J.rt.${b.split('.').pop()}`;
  }
  warn(m) { if (!this.warnings.includes(m)) this.warnings.push(m); }

  /* ---------- constructors (Java's order: super constructor, field values, then the body) ---------- */
  constructors(list, C, anon) {
    if (!list.length) return '';
    const name = C ? C.name : 'X';
    const sigs = list.map(c => c.childForFieldName('parameters').namedChildren.filter(x => x.type === 'formal_parameter' || x.type === 'spread_parameter'));
    const pre = [], cts = [];
    list.forEach((c, i) => {
      const ps = sigs[i], pn = ps.map(p => this.paramName(p)), spread = ps.some(p => p.type === 'spread_parameter');
      const body = c.childForFieldName('body'); const stmts = body.namedChildren;
      const first = stmts[0] && stmts[0].type === 'explicit_constructor_invocation' ? stmts[0] : null;
      this.scopes = [new Map(ps.map((p, k) => [this.paramName(p, true), this.paramType(p)]))]; this.isStatic = true;
      // arguments for the parent constructor are worked out before the object exists: an inner class reaches its outer object directly
      const saveLexPre = this.lex; this.lex = this.lex.map((L, li) => li > 0 && typeof L.ref === 'string' && L.ref.startsWith('this.$outer') ? { ...L, ref: L.ref.replace(/^this\.\$outer/, 'J.takeOuter()') } : L);
      let preBody;
      const plist = pn.map((n, k) => (spread && k === pn.length - 1 ? '...' : '') + n).join(', ');
      if (first && first.childForFieldName('constructor').type === 'this') {
        const a = this.args(first.childForFieldName('arguments')), j = this.pickCtor(sigs, first.childForFieldName('arguments'));
        preBody = `{ const r = ${name}.$pre${j}(${a}); r.chain.push([${i}, [${pn.join(', ')}]]); return r; }`;
      } else {
        const a = first ? this.args(first.childForFieldName('arguments')) : '';
        preBody = `{ return { sup: [${a}], chain: [[${i}, [${pn.join(', ')}]]] }; }`;
      }
      pre.push(`static $pre${i}(${plist}) ${preBody}`); this.lex = saveLexPre;
      this.isStatic = false; this.scopes = [new Map(ps.map(p => [this.paramName(p, true), this.paramType(p)]))];
      const rest = stmts.filter(s => s !== first);
      cts.push(`$ct${i}(${plist}) {${this.anyAnon(body) ? ' const $this = this;' : ''} ${rest.map(s => this.stmt(s)).join(' ')} }`);
    });
    const disp = list.length === 1 ? `const r = ${name}.$pre0(...a);` : `const r = ${name}['$pre' + J.ov(a, [${sigs.map(ps => '[' + ps.map(p => `'${p.type === 'spread_parameter' ? '...' : this.paramType(p)}'`).join(',') + ']').join(', ')}], (a) => [${sigs.map(ps => '(a) => ' + (ps.map((p, k) => this.check(C || this.C, p.type === 'spread_parameter' ? 'x...' : this.paramType(p), 'a[' + k + ']')).join(' && ') || 'true')).join(', ')}])](...a);`;
    return `constructor(...a) { ${disp} super(...r.sup); for (const [k, p] of r.chain) ${name}.prototype['$ct' + k].call(this, ...p); }\n  ${pre.join('\n  ')}\n  ${cts.join('\n  ')}`;
  }
  pickCtor(sigs, argsNode) { const n = argsNode.namedChildren.length; const c = sigs.map((s, i) => [s, i]).filter(([s]) => s.length === n); if (c.length === 1) return c[0][1];
    const ts = argsNode.namedChildren.map(a => this.typeOf(a)); for (const [s, i] of c) if (s.every((p, k) => !ts[k] || this.compat(this.paramType(p), ts[k]))) return i; return c.length ? c[0][1] : 0; }
  compat(pt, at) { pt = baseType(pt); at = baseType(at); if (pt === at) return true; if (NUM_T.has(pt) && NUM_T.has(at)) return !(INT_T.has(pt) && !INT_T.has(at)); if (pt === 'Object') return true; const P = this.resolveType(this.C, pt), A = this.resolveType(this.C, at); return P && A ? this.isSub(A, P) : false; }
  paramName(p, raw) { const n = p.type === 'spread_parameter' ? p.namedChildren.find(x => x.type === 'variable_declarator').childForFieldName('name').text : p.childForFieldName('name').text; return raw ? n : this.local(n); }
  paramType(p) { if (p.type === 'spread_parameter') return p.namedChildren.find(x => x.type !== 'modifiers' && x.type !== 'variable_declarator').text + '[]'; return p.childForFieldName('type').text + (p.childForFieldName('dimensions') ? '[]' : ''); }
  anyAnon(n) { let found = false; const v = (x) => { if (found) return; if (x.type === 'class_body' || x.type === 'class_declaration') { found = true; return; } for (const c of x.namedChildren) v(c); }; for (const c of n.namedChildren) v(c); return found; }

  /* ---------- methods ---------- */
  method(m, C) {
    const mods = (m.namedChildren.find(x => x.type === 'modifiers') || { text: '' }).text, st = /\bstatic\b/.test(mods);
    const name = m.childForFieldName('name').text, body = m.childForFieldName('body');
    if (!body) return '';   // abstract / interface method
    const ps = m.childForFieldName('parameters').namedChildren.filter(x => x.type === 'formal_parameter' || x.type === 'spread_parameter');
    const spread = ps.some(p => p.type === 'spread_parameter');
    this.isStatic = st; this.scopes = [new Map(ps.map(p => [this.paramName(p, true), this.paramType(p)]))];
    this.retType = m.childForFieldName('type').text;
    const jsName = this.methodName(C, name, ps.map(p => ({ type: this.paramType(p) })), st);
    const plist = ps.map((p, k) => (spread && k === ps.length - 1 ? '...' : '') + this.paramName(p)).join(', ');
    // varargs called with an array: Java passes the array itself
    const spreadFix = spread ? ` if (${this.paramName(ps[ps.length - 1])}.length === 1 && J.isArr(${this.paramName(ps[ps.length - 1])}[0]) && !J.isArr(${this.paramName(ps[ps.length - 1])}[0][0] ?? 0)) ${this.paramName(ps[ps.length - 1])} = ${this.paramName(ps[ps.length - 1])}[0];` : '';
    const res = `${st ? 'static ' : ''}${jsName}(${plist}) {${spreadFix}${this.anyAnon(body) ? ' const $this = this;' : ''} ${body.namedChildren.map(s => this.stmt(s)).join(' ')} }`;
    this.retType = null;
    return res;
  }
  /** the JavaScript name of a method: its own name, or name$signature when the name is overloaded in the class or its ancestors */
  methodName(C, name, params, st) {
    if (!C) return this.jsMethod(name);
    const g = st ? this.groupStatic(C, name) : this.group(C, name);
    if (g.size <= 1) return this.jsMethod(name);
    return this.jsMethod(name) + '$' + this.sig(C, params);
  }
  jsMethod(n) { return n === 'constructor' ? 'constructor$' : n; }
  /** for overloaded names: a method with the plain name that picks the right one by the arguments */
  dispatchers(C) {
    const out = [], names = new Set(C.methods.map(m => m.name));
    // names overloaded in an ancestor but only overridden here keep working through the ancestor's dispatcher
    for (const name of names) {
      for (const st of [false, true]) {
        const g = st ? this.groupStatic(C, name) : this.group(C, name);
        if (g.size <= 1) continue;
        const parentG = st ? new Map() : (this.superOf(C) ? this.group(this.superOf(C), name) : new Map());
        // variants inherited with the plain name (the ancestor had only one): alias them
        for (const [sg, v] of g) if (v.owner !== C && (st || this.group(v.owner, name).size <= 1) && !(parentG.size > 1 && parentG.has(sg))) out.push(`${st ? 'static ' : ''}${this.jsMethod(name)}$${sg}(...a) { return super.${this.jsMethod(name)}(...a); }`);
        if (!st && parentG.size === g.size) continue;   // same set as the parent: its dispatcher still works
        const vs = [...g].map(([sg, v]) => ({ sg, ps: v.m.params, owner: v.owner, spread: v.m.params.some(p => /\.\.\.$/.test(p.type)) }));
        // more parameters first; then the more specific type first, as Java picks (a Tab before any Gizmo)
        const cl = (v, p) => this.resolveType(v.owner || C, p.type);
        const tighter = (x, y) => x.ps.length === y.ps.length && x.ps.some((p, k) => { const X = cl(x, p), Y = cl(y, y.ps[k]); return X && Y && X !== Y && this.isSub(X, Y); });
        const loose = (v) => v.ps.filter(p => { const t = this.check(v.owner || C, p.type, 'x'); return !t || t === 'true'; }).length;
        vs.sort((a, b) => b.ps.length - a.ps.length || (tighter(a, b) ? -1 : tighter(b, a) ? 1 : 0) || loose(a) - loose(b));
        const conds = vs.map(v => {
          const n = v.ps.length;
          const lenTest = v.spread ? `a.length >= ${n - 1}` : `a.length === ${n}`;
          const ts = v.ps.map((p, k) => v.spread && k === n - 1 ? null : this.check(v.owner || C, p.type, 'a[' + k + ']')).filter(x => x && x !== 'true');
          return `if (${[lenTest, ...ts].join(' && ')}) return ${st ? C.name : 'this'}.${this.jsMethod(name)}$${v.sg}(...a);`;
        });
        out.push(`${st ? 'static ' : ''}${this.jsMethod(name)}(...a) { ${conds.join(' ')} return ${st ? C.name : 'this'}.${this.jsMethod(name)}$${vs[vs.length - 1].sg}(...a); }`);
      }
    }
    return out;
  }

  /* ---------- statements ---------- */
  block(b, wrap) { this.scopes.push(new Map()); const s = b.namedChildren.map(x => this.stmt(x)).join(' '); this.scopes.pop(); return `{ ${s} }`; }
  stmt(n) {
    switch (n.type) {
      case 'block': return this.block(n);
      case 'line_comment': case 'block_comment': return '';
      case 'local_variable_declaration': {
        const ty = n.childForFieldName('type').text;
        return 'let ' + n.namedChildren.filter(x => x.type === 'variable_declarator').map(d => {
          const nm = d.childForFieldName('name').text, v = d.childForFieldName('value'), t = ty + (d.childForFieldName('dimensions') ? '[]' : '');
          const val = v ? this.expr(v, t) : null; this.scopes[this.scopes.length - 1].set(nm, t);
          return this.local(nm) + (val != null ? ' = ' + this.coerce(val, t, v) : '');
        }).join(', ') + ';';
      }
      case 'expression_statement': return this.expr(n.namedChildren[0]) + ';';
      case 'if_statement': { const c = this.expr(n.childForFieldName('condition')), a = this.sub(n.childForFieldName('consequence')), e = n.childForFieldName('alternative'); return `if ${c} ${a}${e ? ' else ' + this.sub(e) : ''}`; }
      case 'while_statement': return `while ${this.expr(n.childForFieldName('condition'))} ${this.sub(n.childForFieldName('body'))}`;
      case 'do_statement': return `do ${this.sub(n.childForFieldName('body'))} while ${this.expr(n.childForFieldName('condition'))};`;
      case 'for_statement': {
        this.scopes.push(new Map());
        const inits = n.childrenForFieldName('init').map(x => x.type === 'local_variable_declaration' ? this.stmt(x).replace(/;$/, '') : this.expr(x));
        const cond = n.childForFieldName('condition'), upd = n.childrenForFieldName('update').map(x => this.expr(x));
        const r = `for (${inits.join(', ')}; ${cond ? this.expr(cond) : ''}; ${upd.join(', ')}) ${this.sub(n.childForFieldName('body'))}`;
        this.scopes.pop(); return r;
      }
      case 'enhanced_for_statement': {
        this.scopes.push(new Map()); const nm = n.childForFieldName('name').text, ty = n.childForFieldName('type').text; this.scopes[this.scopes.length - 1].set(nm, ty);
        const r = `for (const ${this.local(nm)} of J.it(${this.expr(n.childForFieldName('value'))})) ${this.sub(n.childForFieldName('body'))}`;
        this.scopes.pop(); return r;
      }
      case 'return_statement': return n.namedChildren.length ? `return ${this.coerce(this.expr(n.namedChildren[0], this.retType), this.retType, n.namedChildren[0])};` : 'return;';
      case 'break_statement': return n.namedChildren.length ? `break ${n.namedChildren[0].text};` : 'break;';
      case 'continue_statement': return n.namedChildren.length ? `continue ${n.namedChildren[0].text};` : 'continue;';
      case 'throw_statement': return `throw ${this.expr(n.namedChildren[0])};`;
      case 'labeled_statement': return `${n.namedChildren[0].text}: ${this.stmt(n.namedChildren[1])}`;
      case 'synchronized_statement': return this.block(n.childForFieldName('body'));
      case 'switch_expression': {
        const subj = n.childForFieldName('condition'), st = this.typeOf(subj.namedChildren[0] || subj), E = st && this.resolveType(this.C, st); const saveSt = this.st; this.st = st;
        const groups = n.childForFieldName('body').namedChildren.filter(x => x.type === 'switch_block_statement_group');
        this.scopes.push(new Map());
        const body = groups.map(g => {
          const labels = g.namedChildren.filter(x => x.type === 'switch_label'), stmts = g.namedChildren.filter(x => x.type !== 'switch_label');
          return labels.map(l => l.namedChildren.length ? `case ${this.caseLabel(l.namedChildren[0], E)}:` : 'default:').join(' ') + ' ' + stmts.map(s => this.stmt(s)).join(' ');
        }).join(' ');
        this.scopes.pop(); this.st = saveSt;
        return `switch ${this.expr(subj)} { ${body} }`;
      }
      case 'try_statement': case 'try_with_resources_statement': {
        const b = this.block(n.childForFieldName('body')), cs = n.namedChildren.filter(x => x.type === 'catch_clause'), fin = n.namedChildren.find(x => x.type === 'finally_clause');
        let s = `try ${b}`;
        if (cs.length) {
          const v = '$e'; const branches = cs.map(c => { const p = c.namedChildren.find(x => x.type === 'catch_formal_parameter'); const nm = p.childForFieldName('name').text; const types = p.namedChildren.find(x => x.type === 'catch_type').namedChildren.map(t => t.text);
            this.scopes.push(new Map([[nm, types[0]]])); const body = this.block(c.childForFieldName('body')); this.scopes.pop();
            const test = types.map(t => `J.isEx(${v}, '${t}')`).join(' || ');
            return `if (${test}) { let ${this.local(nm)} = ${v}; ${body} }`; });
          s += ` catch (${v}) { J.caught(${v}); ${branches.join(' else ')} else throw ${v}; }`;
        }
        if (fin) s += ` finally ${this.block(fin.namedChildren[0])}`;
        return s;
      }
      case 'local_class_declaration': case 'class_declaration': { const nm = n.childForFieldName('name').text; const lc = this.localClass(n); this.scopes[this.scopes.length - 1].set(nm, '$local:' + nm); return `const ${nm} = ${lc};`; }
      case 'assert_statement': return '';
      case ';': case 'empty_statement': return ';';
      default: this.warn('statement ' + n.type); return `/* ${n.type} */`;
    }
  }
  sub(n) { return n.type === 'block' ? this.block(n) : `{ ${this.stmt(n)} }`; }
  caseLabel(l, E) {
    if (l.type === 'identifier' && E && E.kind === 'enum') return `${this.ref(E.fqn)}.${l.text}`;
    // a plain number switch (or a name this class can already see) keeps its own constant
    const known = () => { for (const L of this.lex) if (L.cls && this.findField(L.cls, l.text)) return true; return false; };
    if (l.type === 'identifier' && !this.lookupLocal(l.text) && !(this.st && INT_T.has(this.st)) && !known()) { // an enum constant in another enum
      for (const C of this.cls.values()) if (C.kind === 'enum' && this.enumHas(C, l.text)) return `${this.ref(C.fqn)}.${l.text}`;
    }
    return this.expr(l);
  }
  enumHas(C, n) { if (!C._consts) { const src = fs.readFileSync(C.file, 'utf8'); C._consts = new Set((src.match(/\b[A-Z][A-Z0-9_]*\b/g) || [])); } return C._consts.has(n); }
  localClass(n) { this.warn('local class ' + n.childForFieldName('name').text); const fake = { fqn: this.C.fqn + '$' + n.childForFieldName('name').text }; return this.anonClass(n.childForFieldName('body'), n.childForFieldName('superclass') ? n.childForFieldName('superclass').namedChildren[0].text : 'Object', '', true); }

  /* ---------- names ---------- */
  lookupLocal(n) { for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].has(n)) return this.scopes[i].get(n); for (const L of this.lex) if (L.locals) for (let i = L.locals.length - 1; i >= 0; i--) if (L.locals[i].has(n)) return L.locals[i].get(n); return null; }
  /** an unqualified name: a local, a field of this class (or an enclosing one), or a class */
  name(n) {
    // locals of this method
    for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].has(n)) return { code: this.local(n), type: this.scopes[i].get(n) };
    // members of each enclosing class, then that class's surrounding locals
    for (const L of this.lex) {
      if (L.locals) for (let i = L.locals.length - 1; i >= 0; i--) if (L.locals[i].has(n)) return { code: this.local(n), type: L.locals[i].get(n) };
      const cls = L.cls; if (cls) { const f = this.findField(cls, n); if (f) { const ty = this.qualify(f.owner, f.f.type); return f.f.static ? { code: `${this.ref(f.owner.fqn)}.${this.fname(n)}`, type: ty } : { code: `${L.ref}.${this.fname(n)}`, type: ty }; } }
    }
    const T = this.resolveType(this.C || this.lex[this.lex.length - 1].cls, n);
    if (T) return { code: `${this.ref(T.fqn)}`, type: '$class:' + T.fqn, cls: T };
    if (RT.has(n)) return { code: `J.rt.${n}`, type: '$rt:' + n };
    this.warn(`unknown name ${n} in ${this.C && this.C.fqn}`); return { code: n, type: null };
  }

  /* ---------- expressions ---------- */
  args(a) { return a.namedChildren.filter(x => x.type !== 'line_comment' && x.type !== 'block_comment').map(x => this.expr(x)).join(', '); }
  coerce(code, t, node) { // a float value going into an int variable (Java needs a cast there; compound assignments do it silently)
    return code;
  }
  expr(n, want) {
    switch (n.type) {
      case 'parenthesized_expression': case 'condition': return `(${this.expr(n.namedChildren.filter(x => !/comment/.test(x.type))[0])})`;
      case 'decimal_integer_literal': case 'hex_integer_literal': case 'octal_integer_literal': case 'binary_integer_literal': return n.text.replace(/[lL]$/, '').replace(/_/g, '');
      case 'decimal_floating_point_literal': return n.text.replace(/[fFdD]$/, '').replace(/^\./, '0.').replace(/\.$/, '.0');
      case 'string_literal': return JSON.stringify(JSON.parse('"' + n.text.slice(1, -1).replace(/\\'/g, "'").replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '"'));
      case 'character_literal': { const ch = n.text.slice(1, -1); const v = ch.startsWith('\\') ? JSON.parse('"' + ch + '"') : ch; return String(v.charCodeAt(0)); }
      case 'true': return 'true'; case 'false': return 'false'; case 'null_literal': return 'null';
      case 'this': return this.lex[0].ref;
      case 'identifier': return this.name(n.text).code;
      case 'class_literal': return this.typeRef(this.C || this.lex[0].cls, n.namedChildren[0].text);
      case 'field_access': return this.fieldAccess(n);
      case 'array_access': return `${this.expr(n.childForFieldName('array'))}[${this.expr(n.childForFieldName('index'))}]`;
      case 'method_invocation': return this.call(n);
      case 'object_creation_expression': return this.newObj(n);
      case 'array_creation_expression': {
        const ty = n.childForFieldName('type').text, dims = n.namedChildren.filter(x => x.type === 'dimensions_expr').map(d => this.expr(d.namedChildren[0])), init = n.childForFieldName('value');
        if (init) return this.expr(init);
        const extra = (n.namedChildren.filter(x => x.type === 'dimensions').map(d => d.text).join('').match(/\[\]/g) || []).length;
        return `J.newArr([${dims.join(', ')}], ${extra ? 'null' : this.zero(ty)}${!extra && ['int', 'float', 'byte', 'short', 'long', 'double', 'char'].includes(ty) ? `, '${ty}'` : ''})`;
      }
      case 'array_initializer': return `[${n.namedChildren.filter(x => !/comment/.test(x.type)).map(x => this.expr(x)).join(', ')}]`;
      case 'assignment_expression': return this.assign(n);
      case 'binary_expression': return this.binary(n);
      case 'unary_expression': { const op = n.childForFieldName('operator').text, a = this.expr(n.childForFieldName('operand')); return op === '~' ? `(~${a})` : `${op}${a}`; }
      case 'update_expression': { const t = n.text; const operand = n.namedChildren[0]; const a = this.expr(operand); return t.startsWith('++') || t.startsWith('--') ? t.slice(0, 2) + a : a + t.slice(-2); }
      case 'ternary_expression': return `(${this.expr(n.childForFieldName('condition'))} ? ${this.expr(n.childForFieldName('consequence'))} : ${this.expr(n.childForFieldName('alternative'))})`;
      case 'cast_expression': {
        const t = n.childForFieldName('type').text, v = n.childForFieldName('value'), code = this.expr(v), vt = this.typeOf(v);
        if (INT_T.has(t) && t !== 'char' && !(vt && INT_T.has(vt))) return t === 'long' ? `J.l(${code})` : `J.i(${code})`;
        if (t === 'char' && vt === 'String') return code;
        return code;
      }
      case 'instanceof_expression': { const t = n.childForFieldName('right').text; return `J.is(${this.expr(n.childForFieldName('left'))}, ${this.typeRef(this.C || this.lex[0].cls, t)})`; }
      case 'lambda_expression': this.warn('lambda'); return '/*lambda*/null';
      case 'switch_expression': return this.stmt(n);
      default: this.warn('expression ' + n.type); return `/*${n.type}*/`;
    }
  }
  /** a.b: a field of an object, a static field of a class, Outer.this, or array.length */
  fieldAccess(n) {
    const fq = this.qualified(n); if (fq) return fq;
    const obj = n.childForFieldName('object'), f = n.childForFieldName('field').text;
    if (n.childForFieldName('field').type === 'this') { // Outer.this
      const T = this.resolveType(this.C || this.lex[0].cls, obj.text); const L = this.lex.find(l => l.cls && T && (l.cls === T || this.isSub(l.cls, T))); return L ? L.ref : 'this';
    }
    if (obj.type === 'super') return `this.${this.fname(f)}`;   // fields live on the object itself, not on the parent class
    const t = this.staticTarget(obj);
    if (t) { if (t.rt) return `J.rt.${t.rt}.${f}`; const fl = this.findField(t.cls, f); if (fl) return `${this.ref(fl.owner.fqn)}.${this.fname(f)}`; const inner = this.cls.get(t.cls.fqn + '.' + f); if (inner) return `${this.ref(inner.fqn)}`; return `${this.ref(t.cls.fqn)}.${this.fname(f)}`; }
    if (f === 'length') return `${this.expr(obj)}.length`;
    return `${this.expr(obj)}.${this.fname(f)}`;
  }
  /** android.os.Build.VERSION.SDK_INT → J.rt.Build.VERSION.SDK_INT; com.watabou….Poison → $K.Poison */
  qualified(n) {
    const t = n.text.replace(/\s+/g, '');
    if (/^(android|java|javax|org)\./.test(t)) { const parts = t.split('.'), i = parts.findIndex(p => /^[A-Z]/.test(p)); if (i >= 0) return 'J.rt.' + parts.slice(i).join('.'); }
    if (/^com\.watabou\./.test(t)) { const parts = t.split('.'); for (let i = parts.length; i > 2; i--) { const C = this.cls.get(parts.slice(0, i).join('.')); if (C) return this.ref(C.fqn) + (i < parts.length ? '.' + parts.slice(i).map(x => this.fname(x)).join('.') : ''); } }
    return null;
  }
  /** is this expression a class name (for static access)? */
  staticTarget(obj) {
    if (obj.type === 'identifier') { const nm = obj.text; if (this.lookupLocal(nm)) return null;
      for (const L of this.lex) if (L.cls && this.findField(L.cls, nm)) return null;
      const T = this.resolveType(this.C || this.lex[0].cls, nm); if (T) return { cls: T }; if (RT.has(nm)) return { rt: nm }; return null; }
    if (obj.type === 'field_access' || obj.type === 'scoped_identifier' || obj.type === 'scoped_type_identifier') {
      const T = this.resolveType(this.C || this.lex[0].cls, obj.text); if (T) return { cls: T };
    }
    return null;
  }
  call(n) {
    const obj = n.childForFieldName('object'), name = n.childForFieldName('name').text, argsN = n.childForFieldName('arguments'), args = this.args(argsN);
    const argc = argsN.namedChildren.filter(x => !/comment/.test(x.type)).length;
    // list.remove(boxedValue) removes that value in Java, not the item at that position
    if (obj && name === 'remove' && argc === 1) { const at = this.typeOf(argsN.namedChildren.filter(x => !/comment/.test(x.type))[0]); const ot = (this.typeOf(obj) || '').replace(/\s/g, '');
      if (['Integer', 'Short', 'Byte', 'Long', 'Character', 'Float', 'Double'].includes(at) && /^(ArrayList|List|LinkedList|Collection|Vector)(<|$)/.test(ot)) return `${this.expr(obj)}.remove$o(${args})`; }
    if (!obj) {   // unqualified: a method of this class or an enclosing one
      for (const L of this.lex) {
        if (!L.cls) continue;
        const ms = this.findMethods(L.cls, name);
        if (ms.length) {   // static or not is decided by the overloads that take this many arguments (Java allows both under one name)
          const fit = ms.filter(x => x.m.params.length === argc || x.m.params.some(p => /\.\.\.$/.test(p.type))), use = fit.length ? fit : ms;
          const st = use.every(x => x.m.static); if (st) return `${this.ref(use[0].owner.fqn)}.${this.jsMethod(name)}(${args})`;
          if (this.isStatic && L === this.lex[0]) this.warn(`instance method ${name}() called from static code in ${this.C && this.C.fqn}`);
          return `${L.ref}.${this.jsMethod(name)}(${args})`; }
      }
      // a method of a Java library class the anonymous class extends (Thread.start(), …)
      const A = this.lex.find(L => L.anonSuper && L.anonSuper.rt); if (A) return `${A.ref}.${this.jsMethod(name)}(${args})`;
      this.warn(`unknown method ${name}() in ${this.C && this.C.fqn}`); return `this.${name}(${args})`;
    }
    const qs = /^\s*(\w+)\s*\.\s*super\s*\.\s*\w+\s*\(/.exec(n.text);   // Outer.super.m(…): the parent class's method, on the outer object
    if (qs) {
      const L = this.lex.find(l => l.cls && l.cls.name === qs[1]), P = L && this.superOf(L.cls);
      if (P) return `${this.ref(P.fqn)}.prototype.${this.jsMethod(name)}.call(${L.ref}${args ? ', ' + args : ''})`;
      this.warn('Outer.super not resolved: ' + n.text.slice(0, 60));
    }
    if (obj.type === 'super') {   // super.m(…): the exact overload, not the dispatcher (which would come back here)
      const C = this.lex[0].cls, P = C && this.superOf(C);
      if (P) { const g = this.group(P, name); if (g.size > 1) { const want = [...g].filter(([sg, v]) => v.m.params.length === argc); const pick = want.length === 1 ? want[0] : want.find(([sg, v]) => v.m.params.every((p, k) => { const t = this.typeOf(argsN.namedChildren[k]); return !t || this.compat(p.type, t); })) || want[0];
        if (pick) return `super.${this.jsMethod(name)}$${pick[0]}(${args})`; } }
      return `super.${this.jsMethod(name)}(${args})`;
    }
    const fq = (obj.type === 'field_access' || obj.type === 'scoped_identifier') && /^(android|java|javax|org|com\.watabou)\./.test(obj.text) ? this.qualified(obj) : null;
    if (fq) return `${fq}.${this.jsMethod(name)}(${args})`;
    const t = this.staticTarget(obj);
    if (t) { if (t.rt) return `J.rt.${t.rt}.${name}(${args})`; const ms = this.findMethods(t.cls, name); const owner = ms.length ? ms[0].owner : t.cls; return `${this.ref(owner.fqn)}.${this.jsMethod(name)}(${args})`; }
    const o = this.expr(obj), ot = this.typeOf(obj);
    // Java library calls that JavaScript spells differently
    if (name === 'length' && argc === 0) {   // text and arrays have .length; the game's own classes (PointF) have a length() method
      const OT = ot && this.resolveType(this.C || this.lex[0].cls, ot.replace(/^\$class:/, ''));
      return OT && this.findMethods(OT, 'length').length ? `${o}.length()` : `${o}.length`;
    }
    if (name === 'getClass' && argc === 0) return `J.cls(${o})`;
    if (name === 'equals' && argc === 1) return `J.eq(${o}, ${args})`;
    if (name === 'hashCode' && argc === 0) return `J.hash(${o})`;
    if (name === 'toString' && argc === 0) return `J.str(${o})`;
    if (name === 'compareTo' && argc === 1) return `J.cmp(${o}, ${args})`;
    if (ot === 'String' || (ot && /^String$/.test(ot))) return `J.S.${name}(${o}${args ? ', ' + args : ''})`;
    if (ot && /\[\]$/.test(ot) && name === 'clone') return `${o}.slice()`;
    if (ot && ot.startsWith('$class:') ) return `${o}.${name}(${args})`;
    return `${o}.${this.jsMethod(name)}(${args})`;
  }
  newObj(n) {
    const outerE = n.namedChildren[0] && n.namedChildren[0] !== n.childForFieldName('type') && !['type_identifier', 'scoped_type_identifier', 'generic_type', 'argument_list', 'class_body', 'type_arguments'].includes(n.namedChildren[0].type) ? n.namedChildren[0] : null;
    if (outerE) {   // outer.new Inner(…): an inner class made by a given object
      const ot = this.typeOf(outerE), O = ot && this.resolveType(this.C || this.lex[0].cls, ot.replace(/^\$class:/, '')); const I = O && this.cls.get(O.fqn + '.' + n.childForFieldName('type').text);
      if (I) return `J.inner(${this.expr(outerE)}, () => new ${this.ref(I.fqn)}(${this.args(n.childForFieldName('arguments'))}))`;
    }
    const tyN = n.childForFieldName('type'), ty = tyN.text, argsN = n.childForFieldName('arguments'), args = this.args(argsN), body = n.namedChildren.find(x => x.type === 'class_body');
    const C = this.C || this.lex[0].cls;
    if (body) return this.anonClass(body, ty, args);
    const T = this.resolveType(C, ty);
    if (T && !T.static && T.outer) {   // an inner class made by an instance of its outer class
      const O = this.cls.get(T.outer); const L = this.lex.find(l => l.cls && (l.cls === O || this.isSub(l.cls, O)));
      return `J.inner(${L ? L.ref : 'this'}, () => new ${this.typeRef(C, ty)}(${args}))`;
    }
    const local = this.lookupLocal(baseType(ty)); if (local && String(local).startsWith('$local:')) return `new ${baseType(ty)}(${args})`;
    return `new ${this.typeRef(C, ty)}(${args})`;
  }
  /** an anonymous class: closes over the method's locals; reaches the outer object through $oN */
  anonClass(body, superName, args, asLocal) {
    const C = this.C || this.lex[0].cls, T = this.resolveType(C, superName), d = ++this.anonN;
    const oref = '$o' + d;
    const isIface = T && T.kind === 'interface';
    const sup = T ? (isIface ? 'J.Obj' : `${this.ref(T.fqn)}`) : (RT.has(baseType(superName)) ? `J.rt.${baseType(superName)}` : 'J.Obj');
    const ifs = T && isIface ? [`'${this.key(T.fqn)}'`] : [];
    // the anonymous class's own members (and its parent's), then the surrounding code
    const fake = { _outerObj: C, fqn: C.fqn + '$' + d, name: '', kind: 'class', super: T ? T.fqn : null, interfaces: T && isIface ? [T.fqn] : [], fields: {}, methods: [], ctors: [], imports: C.imports, pkg: C.pkg, outer: C.fqn, static: true, _sup: T && !isIface ? T : null };
    for (const m of body.namedChildren) {
      if (m.type === 'field_declaration') for (const dd of m.namedChildren.filter(x => x.type === 'variable_declarator')) fake.fields[dd.childForFieldName('name').text] = { type: m.childForFieldName('type').text, static: false };
      if (m.type === 'method_declaration') fake.methods.push({ name: m.childForFieldName('name').text, params: m.childForFieldName('parameters').namedChildren.filter(x => x.type === 'formal_parameter').map(x => ({ type: x.childForFieldName('type').text })), static: false });
    }
    if (isIface) fake.interfaces = [T.fqn];
    const saveLex = this.lex, saveScopes = this.scopes;
    const newLex = [{ cls: fake, ref: 'this', anonSuper: !T && RT.has(baseType(superName)) ? { rt: baseType(superName) } : null }, ...saveLex.map((l, i) => i === 0 ? { ...l, ref: this.isStatic ? l.ref : oref, locals: saveScopes.map(s => new Map(s)) }
      : !this.isStatic && typeof l.ref === 'string' && /^this\b/.test(l.ref) ? { ...l, ref: l.ref.replace(/^this\b/, oref) } : l)]   // the classes around it are reached through the object that made it;
    const saveStatic = this.isStatic;
    const cls = this.classBody(body, fake, newLex, true, sup, ifs);
    this.lex = saveLex; this.scopes = saveScopes; this.isStatic = saveStatic;
    if (asLocal) return `((${oref}) => ${cls})(this)`;
    // new Tab(…) { … }: when the parent is an inner class it still needs the object it belongs to
    const O = T && !isIface && !T.static && T.outer && this.cls.get(T.outer), OL = O && saveLex.find(l => l.cls && (l.cls === O || this.isSub(l.cls, O)));
    if (OL) return `((${oref}) => J.inner(${OL.ref}, () => new (${cls})(${args})))(${this.isStatic ? 'null' : saveLex[0].ref})`;
    return `((${oref}) => new (${cls})(${args}))(${this.isStatic ? 'null' : saveLex[0].ref})`;
  }
  assign(n) {
    const l = n.childForFieldName('left'), r = n.childForFieldName('right'), op = n.childForFieldName('operator').text;
    const lc = this.expr(l), lt = this.typeOf(l), rc = this.expr(r, lt), rt = this.typeOf(r);
    const lInt = lt && INT_T.has(lt);
    if (op === '=') return `${lc} = ${rc}`;
    if (op === '/=' && lInt) return `${lc} = J.i(${lc} / (${rc}))`;
    if (lInt && rt && !INT_T.has(rt) && NUM_T.has(rt) && ['+=', '-=', '*='].includes(op)) return `${lc} = J.i(${lc} ${op[0]} (${rc}))`;
    if (lt === 'String' && op === '+=') return `${lc} += J.cat(${rc})`;
    if (op === '>>>=') return `${lc} = ${lc} >>> ${rc}`;
    return `${lc} ${op} ${rc}`;
  }
  binary(n) {
    const op = n.childForFieldName('operator').text, l = n.childForFieldName('left'), r = n.childForFieldName('right');
    const lc = this.expr(l), rc = this.expr(r), lt = this.typeOf(l), rt = this.typeOf(r);
    if (op === '/' && lt && rt && INT_T.has(lt) && INT_T.has(rt)) return `J.i(${lc} / ${rc})`;
    if (op === '/' && (!lt || !rt) && !(lt && !INT_T.has(lt)) && !(rt && !INT_T.has(rt))) { this.unknownDiv = (this.unknownDiv || 0) + 1; this.warn(`division with unknown types: ${n.text.slice(0, 80)} in ${this.C && this.C.fqn} (${lt}/${rt})`); return `J.div(${lc}, ${rc})`; }
    if (op === '+' && (lt === 'String' || rt === 'String')) return `(${lt === 'String' ? lc : `J.cat(${lc}, '${lt}')`} + ${rt === 'String' ? rc : `J.cat(${rc}, '${rt}')`})`;
    if ((op === '==' || op === '!=') && (l.type === 'null_literal' || r.type === 'null_literal')) return `${lc} ${op} ${rc}`;   // null or undefined
    if (op === '==' || op === '!=') return `${lc} ${op}= ${rc}`;
    if (op === '*' && lt && rt && INT_T.has(lt) && INT_T.has(rt) && (lt === 'int' && rt === 'int')) return `Math.imul(${lc}, ${rc})`;
    return `${lc} ${op} ${rc}`;
  }

  /* ---------- the type of an expression (enough for whole-number maths and overloads) ---------- */
  typeOf(n) {
    if (!n) return null;
    switch (n.type) {
      case 'decimal_integer_literal': case 'hex_integer_literal': case 'octal_integer_literal': return /[lL]$/.test(n.text) ? 'long' : 'int';
      case 'decimal_floating_point_literal': return /[dD]$/.test(n.text) ? 'double' : 'float';
      case 'character_literal': return 'char';
      case 'string_literal': return 'String';
      case 'true': case 'false': return 'boolean';
      case 'parenthesized_expression': case 'condition': return this.typeOf(n.namedChildren.filter(x => !/comment/.test(x.type))[0]);
      case 'cast_expression': return n.childForFieldName('type').text;
      case 'identifier': { const r = this.name(n.text); return r.type; }
      case 'this': return this.lex[0].cls ? this.lex[0].cls.fqn : null;
      case 'field_access': {
        const obj = n.childForFieldName('object'), f = n.childForFieldName('field').text;
        if (f === 'length') return 'int';
        if (obj.type === 'super') { const P = this.lex[0].cls && this.superOf(this.lex[0].cls); const fl = P && this.findField(P, f); return fl ? this.qualify(fl.owner, fl.f.type) : null; }
        const t = this.staticTarget(obj); if (t && t.cls) { const fl = this.findField(t.cls, f); return fl ? this.qualify(fl.owner, fl.f.type) : null; }
        if (t && t.rt) return ['Integer', 'Short', 'Byte', 'Long', 'Character'].includes(t.rt) ? 'int' : ['Float', 'Double', 'Math'].includes(t.rt) ? 'double' : null;
        const ot = this.typeOf(obj); const OT = ot && this.resolveType(this.C || this.lex[0].cls, ot.replace(/^\$class:/, '')); if (OT) { const fl = this.findField(OT, f); return fl ? this.qualify(fl.owner, fl.f.type) : null; } return null;
      }
      case 'array_access': { const t = this.typeOf(n.childForFieldName('array')); return t ? t.replace(/\[\]$/, '') : null; }
      case 'method_invocation': {
        const obj = n.childForFieldName('object'), name = n.childForFieldName('name').text;
        if (['size', 'length', 'indexOf', 'ordinal', 'nextInt', 'compareTo', 'hashCode', 'Int', 'IntRange', 'NormalIntRange', 'round', 'getInt', 'getWidth', 'getHeight', 'getPixel'].includes(name) && !(obj && obj.text === 'Math' && name !== 'round')) return name === 'round' ? 'int' : 'int';
        if (obj && obj.text === 'Math') return ['abs', 'max', 'min'].includes(name) ? (n.childForFieldName('arguments').namedChildren.every(a => INT_T.has(this.typeOf(a) || '')) ? 'int' : 'float') : 'double';
        if (obj && obj.text === 'Character' && ['toUpperCase', 'toLowerCase', 'forDigit'].includes(name)) return 'char';
        if (name === 'charAt') return 'char';
        if (name === 'toString' || name === 'format' || name === 'substring' || name === 'name' || name === 'toUpperCase' || name === 'toLowerCase') return 'String';
        let C = null;
        if (!obj) { for (const L of this.lex) if (L.cls) { const ms = this.findMethods(L.cls, name); if (ms.length) return this.qualify(ms[0].owner, ms[0].m.ret); } return null; }
        const t = this.staticTarget(obj); if (t && t.cls) C = t.cls; else { const ot = this.typeOf(obj); C = ot && this.resolveType(this.C || this.lex[0].cls, ot.replace(/^\$class:/, '')); }
        { const ot = obj && this.typeOf(obj); const g = ot && /^(\w+)<(.+)>$/.exec(ot.replace(/\s/g, ''));
          if (g && RT.has(g[1])) { const ta = this.splitTypeArgs(g[2]);
            if (/Map$/.test(g[1]) && ['get', 'put', 'remove'].includes(name)) return ta[1] || null;
            if (['get', 'remove', 'getFirst', 'getLast', 'removeFirst', 'removeLast', 'poll', 'peek', 'pop', 'next', 'valueAt'].includes(name) && !/Map$/.test(g[1])) return ta[0] || null; }
          if (ot === 'String' && ['length', 'indexOf', 'charAt', 'compareTo'].includes(name)) return name === 'charAt' ? 'char' : 'int'; }
        if (C) { const ms = this.findMethods(C, name); const argc = n.childForFieldName('arguments').namedChildren.length; const m = ms.find(x => x.m.params.length === argc) || ms[0]; return m ? this.qualify(m.owner, m.m.ret) : null; }
        return null;
      }
      case 'binary_expression': {
        const op = n.childForFieldName('operator').text; if (['==', '!=', '<', '>', '<=', '>=', '&&', '||', 'instanceof'].includes(op)) return 'boolean';
        const a = this.typeOf(n.childForFieldName('left')), b = this.typeOf(n.childForFieldName('right'));
        if (op === '+' && (a === 'String' || b === 'String')) return 'String';
        if (!a || !b) return null; if (!NUM_T.has(a) || !NUM_T.has(b)) return null;
        if (INT_T.has(a) && INT_T.has(b)) return a === 'long' || b === 'long' ? 'long' : 'int';
        return a === 'double' || b === 'double' ? 'double' : 'float';
      }
      case 'unary_expression': { const op = n.childForFieldName('operator').text; return op === '!' ? 'boolean' : this.typeOf(n.childForFieldName('operand')); }
      case 'update_expression': return this.typeOf(n.namedChildren[0]);
      case 'ternary_expression': { const a = this.typeOf(n.childForFieldName('consequence')), b = this.typeOf(n.childForFieldName('alternative')); if (a === b) return a; if (a && b && NUM_T.has(a) && NUM_T.has(b)) return INT_T.has(a) && INT_T.has(b) ? 'int' : 'float'; return a || b; }
      case 'assignment_expression': return this.typeOf(n.childForFieldName('left'));
      case 'object_creation_expression': return n.childForFieldName('type').text;
      case 'array_creation_expression': return n.childForFieldName('type').text + '[]'.repeat(Math.max(1, (n.text.match(/\[/g) || []).length));
      default: return null;
    }
  }
}

async function main() {
  const out = process.argv[2] || path.join(__dirname, '..', 'build', 'game.js');
  const roots = [path.join(__dirname, '..', 'original', 'pixel-dungeon', 'src'), path.join(__dirname, '..', 'original', 'PD-classes')];
  // written by hand for the browser (src/game.js, src/audio.js); everything else is translated
  const skip = (f) => /noosa\/(Game\.java|audio\/)|optimum\/dungeon\/(Lighting|CrispFont|GiftActions)\.java/.test(f);
  const p = await parser(); const all = files(...roots); const cls = index(p, all);
  const T = new Trans(cls); T.p = p;
  const parts = [`/* Optimum Dungeon: game code translated from Pixel Dungeon by Watabou (GPL-3). Generated by tools/jtrans.js: do not edit by hand. */\n'use strict';\n`];
  let n = 0;
  for (const f of all) { if (skip(f)) continue; const src = require('./jindex.js').readJava(f);
    T.cur = { pkg: (src.match(/package\s+([\w.]+)\s*;/) || [])[1] || '' };
    try { parts.push(T.file(src, f)); n++; } catch (e) { console.error('FAILED', f, e.stack.split('\n').slice(0, 3).join(' | ')); } }
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, parts.join('\n'));
  fs.writeFileSync(out.replace(/\.js$/, '.warnings.txt'), T.warnings.join('\n'));
  console.log(`${n} files translated → ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB); ${T.warnings.length} warnings; ${T.unknownDiv || 0} divisions with unknown types`);
}
if (require.main === module) main();
module.exports = { Trans };
