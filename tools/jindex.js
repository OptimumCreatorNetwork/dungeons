// Index of the Java sources: classes, fields, methods, constructors (for the translator)
const Parser = require('web-tree-sitter'); const fs = require('fs'), path = require('path');
async function parser() { await Parser.init(); const J = await Parser.Language.load(require.resolve('tree-sitter-wasms/out/tree-sitter-java.wasm')); const p = new Parser(); p.setLanguage(J); return p; }
/* Java sources: the original's, with Optimum Dungeon's changes on top. A file in mods/ (same package path, e.g.
   mods/com/watabou/pixeldungeon/scenes/TitleScene.java) replaces the original file; a new file there adds a class. */
const MODS = path.join(__dirname, '..', 'mods');
function files(...roots) {
  const out = []; const seen = new Set();
  const walk = (d, root) => { for (const f of fs.readdirSync(d)) { const q = path.join(d, f); if (fs.statSync(q).isDirectory()) walk(q, root); else if (q.endsWith('.java')) {
    const rel = path.relative(root, q); seen.add(rel); const mod = path.join(MODS, rel); out.push(fs.existsSync(mod) ? mod : q); } } };
  roots.forEach((r) => walk(r, r));
  if (fs.existsSync(MODS)) { const add = (d) => { for (const f of fs.readdirSync(d)) { const q = path.join(d, f); if (fs.statSync(q).isDirectory()) add(q); else if (q.endsWith('.java') && !seen.has(path.relative(MODS, q))) out.push(q); } }; add(MODS); }
  return out;
}
/* Java keeps a class's private field apart from a parent's field of the same name; JavaScript would merge them.
   These few are renamed while reading (the original files stay unchanged). */
const RENAME = { 'effects/Lightning.java': ['length', 'nCells'], 'effects/MagicMissile.java': ['time', 'flight'], 'effects/Enchanting.java': ['phase', 'enchPhase'], 'effects/particles/WindParticle.java': ['size', 'windSize'], 'scenes/SurfaceScene.java': ['angle', 'swayAngle'] };
function readJava(f) {
  let src = fs.readFileSync(f, 'utf8'); const q = f.split(path.sep).join('/');
  for (const k in RENAME) if (q.endsWith('pixeldungeon/' + k)) src = src.replace(new RegExp('(?<!\\.)\\b' + RENAME[k][0] + '\\b(?!\\s*\\()', 'g'), RENAME[k][1]).replace(new RegExp('this\\.' + RENAME[k][0] + '\\b(?!\\s*\\()', 'g'), 'this.' + RENAME[k][1]);
  return src;
}
const kid = (n, t) => n.namedChildren.find(c => c.type === t);
const field = (n, f) => n.childForFieldName(f);
function typeText(t) { if (!t) return null; let s = t.text.replace(/\s+/g, ''); return s; }
function baseType(s) { return s ? s.replace(/<.*>/, '').replace(/\[\]/g, '') : s; }
function index(p, list) {
  const classes = new Map();
  for (const f of list) {
    const src = readJava(f), tree = p.parse(src), root = tree.rootNode;
    const pkg = (kid(root, 'package_declaration') || { namedChildren: [] }).namedChildren.map(x => x.text)[0] || '';
    const imports = root.namedChildren.filter(c => c.type === 'import_declaration').map(c => c.text.replace(/^import\s+(static\s+)?/, '').replace(/;$/, '').trim());
    const visit = (n, outer) => {
      for (const c of n.namedChildren) {
        if (!['class_declaration', 'interface_declaration', 'enum_declaration'].includes(c.type)) continue;
        const name = field(c, 'name').text, fqn = (outer ? outer.fqn + '.' : (pkg ? pkg + '.' : '')) + name;
        const mods = (kid(c, 'modifiers') || { text: '' }).text;
        const sup = field(c, 'superclass'), ifs = field(c, 'interfaces');
        const C = { fqn, name, kind: c.type.replace('_declaration', ''), file: f, pkg, imports, outer: outer ? outer.fqn : null, static: /\bstatic\b/.test(mods) || c.type !== 'class_declaration' || !outer, abstract: /\babstract\b/.test(mods),
          super: sup ? baseType(typeText(sup.namedChildren[0])) : null, interfaces: ifs ? ifs.namedChildren[0].namedChildren.map(x => baseType(typeText(x))) : [], fields: {}, methods: [], ctors: [], inner: [] };
        classes.set(fqn, C); if (outer) outer.inner.push(fqn);
        const body = field(c, 'body');
        for (const m of body.namedChildren) {
          if (m.type === 'field_declaration' || m.type === 'constant_declaration') { const mm = (kid(m, 'modifiers') || { text: '' }).text, ty = typeText(field(m, 'type'));
            for (const d of m.namedChildren.filter(x => x.type === 'variable_declarator')) C.fields[field(d, 'name').text] = { type: ty + (field(d, 'dimensions') ? field(d, 'dimensions').text : ''), static: /\bstatic\b/.test(mm) || C.kind === 'interface', final: /\bfinal\b/.test(mm) }; }
          if (m.type === 'method_declaration') { const mm = (kid(m, 'modifiers') || { text: '' }).text;
            const ps = field(m, 'parameters').namedChildren.filter(x => x.type === 'formal_parameter' || x.type === 'spread_parameter').map(x => ({ type: x.type === 'spread_parameter' ? typeText(x.namedChildren.find(y => y.type !== 'modifiers' && y.type !== 'variable_declarator')) + '...' : typeText(field(x, 'type')) + (field(x, 'dimensions') ? '[]' : ''), name: x.type === 'spread_parameter' ? x.namedChildren.find(y => y.type === 'variable_declarator').text : field(x, 'name').text }));
            C.methods.push({ name: field(m, 'name').text, params: ps, ret: typeText(field(m, 'type')) + (field(m, 'dimensions') ? field(m, 'dimensions').text : ''), static: /\bstatic\b/.test(mm), abstract: /\babstract\b/.test(mm) || (C.kind === 'interface' && !field(m, 'body')) }); }
          if (m.type === 'constructor_declaration') C.ctors.push({ params: field(m, 'parameters').namedChildren.filter(x => x.type === 'formal_parameter' || x.type === 'spread_parameter').map(x => ({ type: x.type === 'spread_parameter' ? 'spread' : typeText(field(x, 'type')) })) });
          if (m.type === 'enum_constant') C.fields[field(m, 'name').text] = { type: fqn, static: true, final: true, enumConst: true };
          if (m.type === 'enum_body_declarations') for (const fd of m.namedChildren.filter(x => x.type === 'field_declaration')) { const mm = (kid(fd, 'modifiers') || { text: '' }).text, ty = typeText(field(fd, 'type'));
            for (const d of fd.namedChildren.filter(x => x.type === 'variable_declarator')) C.fields[field(d, 'name').text] = { type: ty, static: /\bstatic\b/.test(mm), final: /\bfinal\b/.test(mm) }; }
          if (m.type === 'enum_body_declarations') for (const mmm of m.namedChildren) if (mmm.type === 'method_declaration') C.methods.push({ name: field(mmm, 'name').text, params: field(mmm, 'parameters').namedChildren.filter(x => x.type === 'formal_parameter').map(x => ({ type: typeText(field(x, 'type')), name: field(x, 'name').text })), ret: typeText(field(mmm, 'type')), static: /\bstatic\b/.test((kid(mmm, 'modifiers') || { text: '' }).text) });
        }
        visit(body, C); for (const m of body.namedChildren) if (m.type === 'enum_body_declarations') visit(m, C);
      }
    };
    visit(root, null);
  }
  return classes;
}
module.exports = { readJava, parser, files, index, typeText, baseType };
if (require.main === module) (async () => {
  const p = await parser(), list = files(require('path').join(__dirname, '..', 'original', 'pixel-dungeon', 'src'), require('path').join(__dirname, '..', 'original', 'PD-classes')); const cls = index(p, list);
  console.log(cls.size, 'classes');
  // overloads: same name, different parameter lists, within one class or across a hierarchy
  const byName = new Map();
  for (const C of cls.values()) for (const m of C.methods) { const k = m.name; if (!byName.has(k)) byName.set(k, new Set()); byName.get(k).add(m.params.length + (m.params.some(p => /\.\.\.$/.test(p.type)) ? 'v' : '')); }
  const multi = [...byName].filter(([k, s]) => s.size > 1);
  console.log('names with several arities:', multi.length, multi.slice(0, 60).map(([k, s]) => k + '(' + [...s].join(',') + ')').join(' '));
  const sameAr = [];
  for (const C of cls.values()) { const g = new Map(); for (const m of C.methods) { const k = m.name + '/' + m.params.length; g.set(k, (g.get(k) || []).concat([m.params.map(p => p.type).join(',')])); } for (const [k, v] of g) if (v.length > 1) sameAr.push(C.name + '.' + k + ' [' + v.join(' | ') + ']'); }
  console.log('same-arity overloads in one class:', sameAr.length); console.log(sameAr.join('\n'));
  const ctorMulti = [...cls.values()].filter(C => C.ctors.length > 1).map(C => C.name + ':' + C.ctors.map(c => c.params.map(p => p.type).join(',')).join(' | '));
  console.log('classes with several constructors:', ctorMulti.length); console.log(ctorMulti.slice(0, 40).join('\n'));
})();
