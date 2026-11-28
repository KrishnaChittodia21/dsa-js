// Coercion lab: evaluates an expression by the spec's abstract operations (ToPrimitive, ToNumber, ToString,
// ToBoolean, IsLooselyEqual, the + operator, relational comparison) and logs every conversion it makes.
// explainCoercion("[] == ![]") → { value, shown, steps: [{ rule, spec }], ok }   ok: the real engine agrees.
// Supports literals, [ ], { }, ( ), unary ! + - typeof, * / % + -, < > <= >=, == != === !==.
const SPEC = 'https://tc39.es/ecma262/#sec-';
const BIN = [['==', '!=', '===', '!=='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];

function tokenize(text) {
  const re = /\s*(===|!==|==|!=|<=|>=|typeof\b|[-+*/%!<>()[\]{},]|\d*\.?\d+(?:e[-+]?\d+)?|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[A-Za-z_$][\w$]*)/y;
  const out = [];
  while (re.lastIndex < text.length && text.slice(re.lastIndex).trim()) {
    const at = re.lastIndex;
    const m = re.exec(text);
    if (!m) throw new Error(`Cannot read "${text.slice(at).trim()}"`);
    out.push(m[1]);
  }
  return out;
}
function parse(text) {
  const t = tokenize(text);
  let i = 0;
  const peek = () => t[i];
  const eat = (s) => {
    if (t[i] !== s) throw new Error(`Expected "${s}"`);
    i++;
  };
  const level = (n) => {
    if (n === BIN.length) return unary();
    let left = level(n + 1);
    while (BIN[n].includes(peek())) {
      const op = t[i++];
      left = { op, left, right: level(n + 1) };
    }
    return left;
  };
  function unary() {
    if (['!', '+', '-', 'typeof'].includes(peek())) {
      const op = t[i++];
      return { op, unary: true, arg: unary() };
    }
    return primary();
  }
  function primary() {
    const s = t[i++];
    if (s === undefined) throw new Error('Unexpected end');
    if (s === '(') {
      const e = level(0);
      eat(')');
      return { paren: e };
    }
    if (s === '[') {
      const items = [];
      while (peek() !== ']') {
        items.push(level(0));
        if (peek() === ',') i++;
        else break;
      }
      eat(']');
      return { array: items };
    }
    if (s === '{') {
      eat('}');
      return { object: true };
    }
    if (/^[\d.]/.test(s)) return { lit: Number(s) };
    if (/^["']/.test(s)) return { lit: s.slice(1, -1) };
    const words = { true: true, false: false, null: null, undefined, NaN, Infinity };
    if (s in words) return { lit: words[s] };
    throw new Error(`"${s}" is not supported here`);
  }
  const e = level(0);
  if (i < t.length) throw new Error(`Unexpected "${t[i]}"`);
  return e;
}

export function show(v) {
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(show).join(', ')}]`;
  if (v && typeof v === 'object') return '{}';
  if (Object.is(v, -0)) return '-0';
  return String(v);
}

export function explainCoercion(text) {
  const steps = [];
  const log = (rule, spec) => steps.push({ rule, spec: SPEC + spec });
  const isObj = (v) => v !== null && typeof v === 'object';
  const kind = (v) => (v === null ? 'null' : typeof v);

  function toPrimitive(v, hint) {
    if (!isObj(v)) return v;
    const order = hint === 'string' ? ['toString', 'valueOf'] : ['valueOf', 'toString'];
    const r1 = v[order[0]]();
    if (!isObj(r1)) {
      log(`ToPrimitive(${show(v)}, ${hint}): ${order[0]}() gives ${show(r1)}`, 'toprimitive');
      return r1;
    }
    const r2 = v[order[1]]();
    log(`ToPrimitive(${show(v)}, ${hint}): ${order[0]}() returns the object itself, so ${order[1]}() is used → ${show(r2)}`, 'toprimitive');
    return r2;
  }
  function toNumber(v) {
    if (typeof v === 'number') return v;
    if (isObj(v)) return toNumber(toPrimitive(v, 'number'));
    const n = Number(v);
    const why = typeof v === 'string' ? (v.trim() === '' ? 'an empty or blank string is 0' : Number.isNaN(n) ? 'not a numeric string' : 'numeric string')
      : v === true ? 'true is 1' : v === false ? 'false is 0' : v === null ? 'null is 0' : 'undefined is NaN';
    log(`ToNumber(${show(v)}) = ${show(n)}  (${why})`, 'tonumber');
    return n;
  }
  function toStr(v) {
    if (typeof v === 'string') return v;
    if (isObj(v)) return toStr(toPrimitive(v, 'string'));
    const s = String(v);
    log(`ToString(${show(v)}) = ${show(s)}`, 'tostring');
    return s;
  }
  function toBoolean(v) {
    const b = Boolean(v);
    const why = isObj(v) ? 'every object is truthy, even [] and {}' : b ? 'not one of the 8 falsy values' : 'falsy: false, 0, -0, 0n, "", null, undefined, NaN';
    log(`ToBoolean(${show(v)}) = ${b}  (${why})`, 'toboolean');
    return b;
  }
  function looseEq(x, y) {
    const tx = kind(x);
    const ty = kind(y);
    if (tx === ty) {
      const r = x === y;
      log(`${show(x)} == ${show(y)}: same type, so compared like === → ${r}${tx === 'object' ? ' (objects are equal only if they are the same object)' : Number.isNaN(x) ? ' (NaN equals nothing)' : ''}`, 'islooselyequal');
      return r;
    }
    if (x == null && y == null) {
      log(`${show(x)} == ${show(y)}: null and undefined only equal each other → true`, 'islooselyequal');
      return true;
    }
    if (x == null || y == null) {
      log(`${show(x)} == ${show(y)}: null/undefined never convert under == → false`, 'islooselyequal');
      return false;
    }
    if (tx === 'boolean') {
      log('a boolean in == is first turned into a number', 'islooselyequal');
      return looseEq(toNumber(x), y);
    }
    if (ty === 'boolean') {
      log('a boolean in == is first turned into a number', 'islooselyequal');
      return looseEq(x, toNumber(y));
    }
    if (tx === 'number' && ty === 'string') return looseEq(x, toNumber(y));
    if (tx === 'string' && ty === 'number') return looseEq(toNumber(x), y);
    if (tx === 'object') {
      log(`object vs ${ty}: the object becomes a primitive`, 'islooselyequal');
      return looseEq(toPrimitive(x, 'default'), y);
    }
    if (ty === 'object') {
      log(`${tx} vs object: the object becomes a primitive`, 'islooselyequal');
      return looseEq(x, toPrimitive(y, 'default'));
    }
    return false;
  }
  function ev(n) {
    if (n.paren) return ev(n.paren);
    if ('lit' in n) return n.lit;
    if (n.array) return n.array.map(ev);
    if (n.object) return {};
    if (n.unary) {
      const v = ev(n.arg);
      const r = n.op === '!' ? !toBoolean(v) : n.op === '+' ? toNumber(v) : n.op === '-' ? -toNumber(v) : kind(v) === 'null' ? 'object' : typeof v;
      log(`${n.op}${n.op === 'typeof' ? ' ' : ''}${show(v)} → ${show(r)}`, n.op === 'typeof' ? 'typeof-operator' : 'unary-operators');
      return r;
    }
    const a = ev(n.left);
    const b = ev(n.right);
    let r;
    if (n.op === '===' || n.op === '!==') {
      log(`${show(a)} === ${show(b)}: no conversion at all → ${a === b}`, 'isstrictlyequal');
      r = n.op === '===' ? a === b : a !== b;
    } else if (n.op === '==' || n.op === '!=') {
      const s = looseEq(a, b);
      r = n.op === '==' ? s : !s;
    } else if (n.op === '+') {
      const pa = toPrimitive(a, 'default');
      const pb = toPrimitive(b, 'default');
      if (typeof pa === 'string' || typeof pb === 'string') {
        log(`${show(pa)} + ${show(pb)}: one side is a string, so + joins text`, 'applystringornumericbinaryoperator');
        r = toStr(pa) + toStr(pb);
      } else r = toNumber(pa) + toNumber(pb);
    } else if ('-*/%'.includes(n.op)) {
      const x = toNumber(a);
      const y = toNumber(b);
      r = n.op === '-' ? x - y : n.op === '*' ? x * y : n.op === '/' ? x / y : x % y;
    } else {
      const pa = toPrimitive(a, 'number');
      const pb = toPrimitive(b, 'number');
      const cmp = (x, y) => (n.op === '<' ? x < y : n.op === '>' ? x > y : n.op === '<=' ? x <= y : x >= y);
      if (typeof pa === 'string' && typeof pb === 'string') {
        log(`${show(pa)} ${n.op} ${show(pb)}: two strings compare character by character, not as numbers`, 'islessthan');
        r = cmp(pa, pb);
      } else {
        const x = toNumber(pa);
        const y = toNumber(pb);
        if (Number.isNaN(x) || Number.isNaN(y)) log('any comparison with NaN is false', 'islessthan');
        r = cmp(x, y);
      }
    }
    log(`${show(a)} ${n.op} ${show(b)} → ${show(r)}`, ['<', '>', '<=', '>='].includes(n.op) ? 'relational-operators' : n.op.length > 1 ? 'equality-operators' : 'additive-operators');
    return r;
  }
  const value = ev(parse(text));
  const real = (0, eval)(`(${text})`); // the real engine is the referee (eslint-disable-line no-eval)
  return { value, shown: show(value), steps, ok: Object.is(value, real) };
}
