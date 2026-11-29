// JS Core Engine room: rewrites any snippet so a run reports what the engine is doing (src/core/engine/runtime.js).
//
//   function f(a) { body }  →  function f(a) { const __e1=__enter(sid,__e0,()=>this,new.target,G);__mk(g,__e1);try{ body }finally{__exit(__e1)} }
//   before every statement  →  __rec(line, [[__e1,[["a","p",()=>a],…]],[__e0,[…]]]);   (every visible name, by environment)
//   return x                →  return __ret(__e1,(x))
//   top-level await         →  the script runs as a module: return __main(function*(){"use strict"; …(yield x)… })
//   top-level var/function  →  __win([["x",()=>x,(__v)=>{x=__v}],…]) mirrors them onto window, as a browser script does
//   loop bodies             →  {__loop(line); body}
//   for (let …) making fns  →  {for (let …) {const __bN=__blk(line,parent,[getters]); body}__blkEnd(parent,line)}: an
//                              environment per iteration, which functions made in the body remember   (counts iterations, so even `while(true){}` can be stopped)
//   function expressions    →  __mk({"name":function(){…}}["name"],__e0)   (the key keeps the inferred .name)
//   async function / await  →  a plain function returning __async(…, function*(){ const __e1=__cur(G); …(yield x)… })
//   function*               →  a plain function returning __gen(…, function*(){…})
//   async function*         →  a plain function returning __agen(…, function*(){…}); inside it await x → (yield __aw(x)),
//                              yield v → yield (yield __aw(v)) (a yielded value is awaited first), return x awaits x,
//                              yield* x → yield* __ayd(x) (awaits each inner next(), values passed on as they are)
//   for await (d of x) body →  {const __ai=__aiter(x); … for(;;){ … d=(yield __aw(__ai.next())).value; body } … }
//
// `__eN` holds the id of the environment record of the function N levels deep, so a closure's [[Environment]] is
// simply the `__e` of the function it was written in. Nothing inserted contains a newline: error lines stay the user's.
// Parser: @lezer/javascript, already shipped with the code editor.
import { parser } from '@lezer/javascript';

const FN_NODES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunction', 'MethodDeclaration']);
const isFn = (n) => FN_NODES.has(n.name) || (n.name === 'Property' && !!n.getChild('ParamList'));
const LOOP_SCOPES = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement']);
const isScope = (n) => n.name === 'Block' || n.name === 'Script' || LOOP_SCOPES.has(n.name) || isFn(n);
const STATEMENT = /Statement$|^VariableDeclaration$|^ClassDeclaration$/;
const KIND = { var: 'v', let: 'l', const: 'c' };

export class Unsupported extends Error {}

export function instrument(code) {
  const tree = parser.parse(code);
  const lineStarts = [0];
  for (let i = 0; i < code.length; i++) if (code[i] === '\n') lineStarts.push(i + 1);
  const lineOf = (pos) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
  const text = (n) => code.slice(n.from, n.to);
  const kids = (n) => {
    const out = [];
    for (let c = n.firstChild; c; c = c.nextSibling) out.push(c);
    return out;
  };
  const all = [];
  tree.iterate({ enter: (ref) => void all.push(ref.node) });
  // a parse error the real engine accepts (lezer misses e.g. `[a[0], a[1]] = …`) is instrumented anyway; the caller
  // compiles the result and falls back if it breaks
  const tdepth = (n) => {
    let d = 0;
    for (let p = n.parent; p; p = p.parent) d++;
    return d;
  };

  const depthOf = (n) => {
    let d = 0;
    for (let p = n.parent; p; p = p.parent) if (isFn(p)) d++;
    return d;
  };
  const ownerFn = (n) => {
    for (let p = n.parent; p; p = p.parent) if (isFn(p) || p.name === 'Script') return p;
    return null;
  };
  const bodyOf = (fn) => fn.getChild('Block') || fn; // an expression-bodied arrow is its own scope
  const blockOf = (n) => {
    for (let p = n.parent; p; p = p.parent) if (p.name === 'Block' || p.name === 'Script') return p;
    return null;
  };
  const isAsync = (fn) => kids(fn).some((c) => c.name === 'async');
  const isGen = (fn) => kids(fn).some((c) => c.name === 'Star');
  const isAsyncGen = (fn) => !!fn && isFn(fn) && isAsync(fn) && isGen(fn);
  const keyOf = (scope) => scope.from + ':' + scope.to + ':' + scope.name;

  // ---------- declarations: which scope node owns each name ----------
  const decls = new Map(); // scope key → [{ name, kind, line }]   kind: p param, v var, l let, c const, f function, k class
  const add = (scope, name, kind, pos) => {
    if (!scope || name.startsWith('__')) return;
    const key = keyOf(scope);
    if (!decls.has(key)) decls.set(key, []);
    const list = decls.get(key);
    if (!list.some((d) => d.name === name)) list.push({ name, kind, line: lineOf(pos) });
  };
  for (const def of all) {
    if (def.name !== 'VariableDefinition') continue;
    const p = def.parent;
    const name = text(def);
    if (p.name === 'FunctionDeclaration') { add(blockOf(p), name, 'f', p.from); continue; }
    if (p.name === 'ClassDeclaration') { add(blockOf(p), name, 'k', p.from); continue; }
    if (p.name === 'FunctionExpression' || p.name === 'ClassExpression') continue; // own-name binding
    for (let a = def.parent; a; a = a.parent) {
      if (a.name === 'ParamList' && a.parent && isFn(a.parent)) { add(bodyOf(a.parent), name, 'p', def.from); break; }
      if (a.name === 'CatchClause') { add(a.getChild('Block'), name, 'l', def.from); break; }
      if (a.name === 'VariableDeclaration' || /Spec$/.test(a.name)) {
        const kw = kids(a).find((c) => c.name in KIND);
        if (!kw) continue;
        if (kw.name === 'var') { const f = ownerFn(a); add(f.name === 'Script' ? f : bodyOf(f), name, 'v', def.from); }
        else for (let s = a.parent; s; s = s.parent) if (s.name === 'Block' || s.name === 'Script' || LOOP_SCOPES.has(s.name)) { add(s, name, KIND[kw.name], def.from); break; }
        break;
      }
      if (isFn(a) || a.name === 'Block' || a.name === 'Script') break;
    }
  }

  // visible names at a node, grouped by environment (innermost first), shadowed names dropped
  // let/const for loops whose body makes functions get an environment per iteration (see the header)
  const iterLoops = new Map(); // loop key → { node, body, v }
  for (const n of all) {
    if (n.name !== 'ForStatement' || n.getChild('await')) continue;
    const spec = kids(n).find((c) => /Spec$/.test(c.name));
    const body = kids(n).at(-1);
    const lexical = (c) => c.name === 'let' || c.name === 'const' || (c.name === 'VariableDeclaration' && kids(c).some(lexical));
    if (!spec || !body || !kids(spec).some(lexical)) continue;
    if (!all.some((m) => isFn(m) && m.from >= body.from && m.to <= body.to)) continue;
    iterLoops.set(keyOf(n), { node: n, body, v: `__b${n.from}` });
  }
  const inBody = (L, pos) => L.body.from < pos && pos < L.body.to;
  // the environment that code at `pos` (in the same function as node) runs in: an iteration's, or the function's
  const envAt = (node, pos = node.from) => {
    const f = ownerFn(node);
    let best = null;
    for (const L of iterLoops.values()) if (ownerFn(L.node)?.from === f?.from && ownerFn(L.node)?.to === f?.to && inBody(L, pos) && (!best || L.body.from > best.body.from)) best = L;
    return best ? best.v : `__e${depthOf(node)}`;
  };

  // visible names at a node, grouped by environment (innermost first), shadowed names dropped
  function groupsAt(node) {
    const groups = [];
    const seen = new Set();
    let d = depthOf(node);
    let cur = [];
    for (let n = node.parent; n; n = n.parent) {
      if (isScope(n)) for (const dcl of decls.get(keyOf(n)) || []) if (!seen.has(dcl.name)) { seen.add(dcl.name); cur.push(dcl); }
      const L = iterLoops.get(keyOf(n));
      if (L && inBody(L, node.from)) { groups.push([L.v, cur]); cur = []; }
      if (isFn(n) || n.name === 'Script') { groups.push([`__e${d}`, cur]); cur = []; d--; }
    }
    return groups;
  }
  const getters = (list) => `[${list.map((x) => `[${JSON.stringify(x.name)},"${x.kind}",()=>${x.name}]`).join(',')}]`;
  const groupsText = (groups) => `[${groups.map(([e, list]) => `[${e},${getters(list)}]`).join(',')}]`;
  const ownGetters = (fn) => getters(decls.get(keyOf(bodyOf(fn))) || []);

  // ---------- edits ----------
  const edits = []; // { pos, rank, text, to? }  insertions, or replacements when `to` is set
  // wrappers rank by syntax-tree depth, so an outer construct opens first and closes last at a shared position
  const OPEN = (pos, t, depth) => edits.push({ pos, rank: depth, text: t });
  const CLOSE = (pos, t, depth) => edits.push({ pos, rank: -1000 - depth, text: t });
  const WRAP = (node, before, after, inset = 0.25) => {
    OPEN(node.from, before, tdepth(node) - inset);
    CLOSE(node.to, after, tdepth(node) - inset);
  };
  const REPLACE = (from, to, t) => edits.push({ pos: from, to, rank: 1e6, text: t });
  // same position, in output order: closings · function entry (-900) · hoisted __mk (-800) · __rec (-700) · expression wrappers (depth)
  const ENTER = (pos, t, depth) => edits.push({ pos, rank: -900 + depth, text: t });

  const isDirective = (s) => s.name === 'ExpressionStatement' && s.firstChild?.name === 'String' && (!s.firstChild.nextSibling || s.firstChild.nextSibling.name === ';');
  const directivesEnd = (list, start) => {
    let pos = start;
    for (const s of list) {
      if (isDirective(s)) pos = s.to;
      else break;
    }
    return pos;
  };
  const mkDecls = (block, envVar) =>
    kids(block).filter((s) => s.name === 'FunctionDeclaration').map((s) => `__mk(${text(s.getChild('VariableDefinition'))},${envVar},${siteOf.get(s.from + ':' + s.to).id});`).join('');

  // function sites
  const sites = [];
  const siteOf = new Map();
  const inferName = (fn) => {
    const own = fn.getChild('VariableDefinition') || fn.getChild('PropertyDefinition');
    if (own) return text(own);
    const p = fn.parent;
    if (!p) return '';
    if (p.name === 'VariableDeclaration' || p.name === 'PropertyDeclaration') {
      let last = null;
      for (const c of kids(p)) {
        if (c.from >= fn.from) break;
        if (c.name === 'VariableDefinition' || c.name === 'PropertyDefinition') last = c;
      }
      return last ? text(last) : '';
    }
    if (p.name === 'Property') { const k = p.getChild('PropertyDefinition'); return k ? text(k) : ''; }
    if (p.name === 'AssignmentExpression') { const l = p.firstChild; return l && l.name === 'VariableName' ? text(l) : ''; }
    return '';
  };
  for (const n of all) if (isFn(n)) {
    const site = {
      id: sites.length, name: inferName(n), line: lineOf(n.from), arrow: n.name === 'ArrowFunction', async: isAsync(n), gen: isGen(n),
      src: text(n).split('\n')[0].replace(/\s+/g, ' ').trim().slice(0, 40),
    };
    sites.push(site);
    siteOf.set(n.from + ':' + n.to, site);
  }

  // top-level await makes the snippet a module (the only place a browser allows it): strict, this undefined, no window vars
  const isTop = (n) => ownerFn(n)?.name === 'Script';
  const isModule = all.some((n) => (n.name === 'AwaitExpression' || (n.name === 'ForStatement' && n.getChild('await'))) && isTop(n));
  if (isModule) {
    edits.push({ pos: 0, rank: -1e9, text: 'return __main(function*(){"use strict";' });
    edits.push({ pos: code.length, rank: 2e6, text: '\n})' });
  }

  for (const fn of all) {
    if (!isFn(fn)) continue;
    const site = siteOf.get(fn.from + ':' + fn.to);
    const d = depthOf(fn) + 1; // this function's own environment variable
    const body = fn.getChild('Block');
    const own = ownGetters(fn);
    const thisG = site.arrow ? '0' : '()=>this';
    // keep the inferred name: wrap function/arrow expressions in a property access that infers the same name
    if (fn.name === 'FunctionExpression' || fn.name === 'ArrowFunction') {
      const nm = JSON.stringify(fn.getChild('VariableDefinition') ? '' : site.name);
      WRAP(fn, `__mk({${nm}:`, `}[${nm}],${envAt(fn)},${site.id})`);
    }
    if (site.async || site.gen) {
      for (const kw of kids(fn).filter((c) => (site.async && c.name === 'async') || (site.gen && c.name === 'Star'))) REPLACE(kw.from, kw.to, '');
      const runner = site.async && site.gen ? '__agen' : site.async ? '__async' : '__gen';
      // ()=>this even for an async arrow: written inside the arrow it yields the arrow's lexical this
      const head = `${runner}(${site.id},${envAt(fn)},()=>this,${site.arrow ? 'null' : 'arguments'},function*(){const __e${d}=__cur(${own});`;
      if (body && body.to - body.from === 2) ENTER(body.from + 1, `return ${head}})`, d); // empty body: one insertion keeps the order
      else if (body) {
        ENTER(body.from + 1, `return ${head}${mkDecls(body, `__e${d}`)}`, d);
        CLOSE(body.to - 1, '})', tdepth(body) + 0.5);
      } else WRAP(kids(fn).at(-1), `${head}return __ret(__e${d},(`, '));})', 0.5);
      continue;
    }
    const enter = `const __e${d}=__enter(${site.id},${envAt(fn)},${thisG},${site.arrow ? 'undefined' : 'new.target'},${own});`;
    if (body) {
      const at = directivesEnd(kids(body).slice(1), body.from + 1);
      // __mk after try{: in strict mode a function declared in the body is scoped to the try block
      const open = enter + 'try{' + mkDecls(body, `__e${d}`);
      const close = `}finally{__exit(__e${d})}`;
      if (at === body.to - 1) ENTER(at, open + close, d); // empty body: one insertion keeps the order
      else {
        ENTER(at, open, d);
        CLOSE(body.to - 1, close, tdepth(body) + 0.5);
      }
    } else WRAP(kids(fn).at(-1), `{${enter}try{return __ret(__e${d},(`, `));}finally{__exit(__e${d})}}`, 0.5);
  }

  for (const n of all) {
    const d = depthOf(n);
    if (n.name === 'AwaitExpression') {
      const f = ownerFn(n);
      WRAP(n, '(', isAsyncGen(f) ? '))' : ')');
      REPLACE(n.from, n.from + 5, isAsyncGen(f) ? 'yield __aw(' : 'yield');
    } else if (n.name === 'YieldExpression' && isAsyncGen(ownerFn(n))) {
      // lezer reads `yield x + 1` as `(yield x) + 1`; yield takes a whole assignment expression, so widen to it
      let end = n;
      for (let p = n.parent; p && p.from === n.from && /^(Binary|Conditional|Assignment)Expression$/.test(p.name); p = p.parent) end = p;
      const star = n.getChild('Star');
      OPEN(n.from, '(', tdepth(end) - 0.25);
      if (star) {
        // yield* in an async generator: delegate to __ayd, which awaits each next() and passes values on as they are
        CLOSE(end.to, '))', tdepth(end) - 0.25);
        REPLACE(n.from, star.to, 'yield* __ayd(');
      } else {
        CLOSE(end.to, ')))', tdepth(end) - 0.25);
        REPLACE(n.from, n.from + 5, 'yield (yield __aw(');
      }
    } else if (n.name === 'ForStatement' && n.getChild('await')) {
      const sk = kids(n.getChild('ForOfSpec'));
      const of = sk.findIndex((c) => c.name === 'of');
      const body = kids(n).at(-1);
      const decl = code.slice(sk[1].from, sk[of - 1].to);
      const [it, r, done] = [`__ai${n.from}`, `__ar${n.from}`, `__ad${n.from}`];
      REPLACE(n.from, sk[of + 1].from, `{const ${it}=__aiter(`);
      // done stays true while next() runs: an iterator whose next() throws is not closed; a body that exits early closes it
      REPLACE(sk.at(-2).to, body.from, `);let ${done}=false;try{for(;;){${done}=true;const ${r}=(yield __aw(${it}.next()));${done}=false;if(${r}.done){${done}=true;break}${decl}=${r}.value;`);
      CLOSE(body.to, `}}finally{if(!${done}&&typeof ${it}.return==='function')(yield __aw(${it}.return()))}}`, tdepth(n));
    } else if (n.name === 'WhileStatement' || n.name === 'ForStatement' || n.name === 'DoStatement') {
      const body = n.name === 'DoStatement' ? kids(n)[1] : kids(n).at(-1);
      const L = iterLoops.get(keyOf(n));
      const ln = lineOf(n.from);
      const iter = L ? `const ${L.v}=__blk(${ln},${envAt(n)},${getters(decls.get(keyOf(n)) || [])});` : '';
      const tick = `__loop(${ln});`;
      if (body?.name === 'Block') edits.push({ pos: body.from + 1, rank: -860, text: iter + tick });
      else if (body) WRAP(body, `{${iter}${tick}`, '}');
      if (L) {
        // ending the loop (normally or by break) ends its last iteration; a labelled loop keeps its label on the loop
        const t = n.parent?.name === 'LabeledStatement' ? n.parent : n;
        OPEN(t.from, '{', tdepth(t) - 0.3);
        CLOSE(t.to, `__blkEnd(${envAt(n)},${ln})}`, tdepth(t) - 0.3);
      }
    } else if (n.name === 'ReturnStatement') {
      const expr = kids(n).find((c) => c.name !== 'return' && c.name !== ';');
      if (expr && ownerFn(n)?.name !== 'Script') {
        // outside a __mk on the same node; an async generator awaits what it returns
        if (isAsyncGen(ownerFn(n))) WRAP(expr, `__ret(__e${d},(yield __aw(`, ')))', 0.5);
        else WRAP(expr, `__ret(__e${d},(`, '))', 0.5);
      }
    } else if (n.name === 'ObjectExpression' && kids(n).some((c) => c.name === 'Property' && isFn(c))) {
      WRAP(n, '__mko(', `,${envAt(n)})`);
    } else if (n.name === 'Script' || n.name === 'Block') {
      const list = kids(n).filter((s) => STATEMENT.test(s.name) || s.name === 'FunctionDeclaration');
      const fnBody = !!n.parent && isFn(n.parent) && n.parent.getChild('Block')?.from === n.from; // getChild returns a new object
      if (n.name === 'Script') {
        const mk = mkDecls(n, '__e0');
        if (mk) edits.push({ pos: directivesEnd(list, 0), rank: -800, text: mk });
        const onWindow = (decls.get(keyOf(n)) || []).filter((x) => x.kind === 'v' || x.kind === 'f');
        if (onWindow.length && !isModule) edits.push({ pos: directivesEnd(list, 0), rank: -850, text: `__win([${onWindow.map((x) => `[${JSON.stringify(x.name)},()=>${x.name},(__v)=>{${x.name}=__v}]`).join(',')}]);` });
      } else if (!fnBody) {
        const mk = mkDecls(n, envAt(n, n.from + 1));
        if (mk) edits.push({ pos: n.from + 1, rank: -800 + d, text: mk });
      }
      let prologue = n.name === 'Script' || fnBody;
      for (const s of list) {
        if (prologue && isDirective(s)) continue;
        prologue = false;
        if (s.name === 'FunctionDeclaration') continue;
        edits.push({ pos: s.from, rank: -700, text: `__rec(${lineOf(s.from)},${groupsText(groupsAt(s))});` });
      }
    }
  }

  edits.sort((a, b) => a.pos - b.pos || a.rank - b.rank);
  let out = '';
  let cursor = 0;
  for (const e of edits) {
    if (e.pos < cursor) continue; // inside a deleted range (cannot happen with the edits above)
    out += code.slice(cursor, e.pos) + e.text;
    cursor = e.to ?? e.pos;
  }
  out += code.slice(cursor);

  // creation phase of the global execution context: what is hoisted, in source order
  const hoisted = (decls.get(keyOf(tree.topNode)) || []).slice().sort((a, b) => a.line - b.line);
  return { code: out, sites, hoisted, module: isModule };
}
