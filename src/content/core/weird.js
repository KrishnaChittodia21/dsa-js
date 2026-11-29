// Weird parts of JavaScript: snippets only the language itself can explain (JS Core → Weird parts tab).
// out: the console lines in order, exactly as Node prints them (tests/core-engine.test.js re-runs every one natively).
import { SCOPING } from './weird-scoping.js';
import { WEIRD_MORE } from './weird-more.js';

const BASE = [
  // ---------- coercion ----------
  { id: 'arr-plus-arr', cat: 'Coercion', code: 'console.log([] + [])', out: [''], why: 'Both arrays go through ToPrimitive → toString() → "". "" + "" is "".' },
  { id: 'arr-plus-obj', cat: 'Coercion', code: 'console.log([] + {})', out: ['[object Object]'], why: '[] → "" and {} → "[object Object]"; + with a string concatenates.' },
  { id: 'obj-block', cat: 'Coercion', code: 'console.log(eval("{} + []"))', out: ['0'], why: 'At the start of a statement {} is an empty BLOCK, so this is the unary +[] → +"" → 0.' },
  { id: 'banana', cat: 'Coercion', code: "console.log(('b' + 'a' + + 'a' + 'a').toLowerCase())", out: ['banana'], why: "+ 'a' is unary plus: Number('a') is NaN, which becomes the text \"NaN\"." },
  { id: 'str-minus', cat: 'Coercion', code: "console.log('5' - 3, '5' + 3, '5' * '2')", out: ['2 53 10'], why: '+ prefers strings when either side is a string; -, * and / always convert to numbers.' },
  { id: 'true-plus', cat: 'Coercion', code: 'console.log(true + true + true, true - true)', out: ['3 0'], why: 'ToNumber(true) is 1.' },
  { id: 'arr-eq-not-arr', cat: 'Coercion', code: 'console.log([] == ![])', out: ['true'], why: '![] is false (objects are truthy). [] == false → "" == 0 → 0 == 0.' },
  { id: 'arr-eq-arr', cat: 'Coercion', code: 'console.log([] == [], [1] == 1, [1,2] == "1,2")', out: ['false true true'], why: 'Two objects compare by reference. An object against a primitive is ToPrimitive-d first.' },
  { id: 'null-zero', cat: 'Coercion', code: 'console.log(null > 0, null == 0, null >= 0)', out: ['false false true'], why: '> and >= convert null to 0; == never converts null (it only equals undefined). >= is defined as !(null < 0).' },
  { id: 'undef-num', cat: 'Coercion', code: 'console.log(undefined == 0, undefined + 1, null + 1)', out: ['false NaN 1'], why: 'ToNumber(undefined) is NaN, ToNumber(null) is 0.' },
  { id: 'valueof', cat: 'Coercion', code: "const o = { valueOf: () => 42, toString: () => 'str' };\nconsole.log(o + 1, `${o}`, o > 41)", out: ['43 str true'], why: 'Hint "default"/"number" calls valueOf first; a template literal uses hint "string", so toString first.' },
  { id: 'toprim', cat: 'Coercion', code: "const t = { [Symbol.toPrimitive](hint) { return hint } };\nconsole.log(+t, `${t}`, t + '')", out: ['NaN string default'], why: 'Symbol.toPrimitive sees the hint: unary + asks "number" (and gets back the text "number", which is NaN), templates ask "string", binary + asks "default".' },
  { id: 'chain-lt', cat: 'Coercion', code: 'console.log(1 < 2 < 3, 3 > 2 > 1)', out: ['true false'], why: 'Left to right: (3 > 2) is true, then true > 1 → 1 > 1 → false. (From your PDF.)' },
  { id: 'neg-chain', cat: 'Coercion', code: 'console.log(-2 < -1 < 0)', out: ['false'], why: '(-2 < -1) is true → 1 < 0 → false. (From your PDF.)' },
  { id: 'parseint-map', cat: 'Coercion', code: "console.log(['1', '7', '11'].map(parseInt))", out: ['[ 1, NaN, 3 ]'], why: 'map passes (value, index): parseInt("7", 1) — radix 1 is invalid → NaN; parseInt("11", 2) is 3.' },
  { id: 'parseint-small', cat: 'Coercion', code: 'console.log(parseInt(0.0000005))', out: ['5'], why: 'String(0.0000005) is "5e-7"; parseInt reads digits until "e".' },
  { id: 'max-min', cat: 'Coercion', code: 'console.log(Math.max() < Math.min())', out: ['true'], why: 'Math.max() with no arguments is -Infinity, Math.min() is Infinity.' },
  // ---------- equality & numbers ----------
  { id: 'nan', cat: 'Numbers', code: 'console.log(NaN === NaN, Object.is(NaN, NaN), [NaN].includes(NaN), [NaN].indexOf(NaN))', out: ['false true true -1'], why: 'NaN is unequal to everything under ===. includes uses SameValueZero, indexOf uses ===.' },
  { id: 'neg-zero', cat: 'Numbers', code: 'console.log(0 === -0, Object.is(0, -0), 1 / -0)', out: ['true false -Infinity'], why: '-0 exists in IEEE 754; === hides it, Object.is and division reveal it.' },
  { id: 'point-three', cat: 'Numbers', code: 'console.log(0.1 + 0.2, 0.1 + 0.2 === 0.3)', out: ['0.30000000000000004 false'], why: '0.1 and 0.2 have no exact binary form. Compare with Math.abs(a - b) < Number.EPSILON.' },
  { id: 'big-int-edge', cat: 'Numbers', code: 'console.log(9007199254740992 === 9007199254740993)', out: ['true'], why: 'Above 2^53 doubles cannot hold every integer; both literals round to the same number.' },
  { id: 'typeof-nan', cat: 'Numbers', code: 'console.log(typeof NaN, typeof null, typeof function(){}, typeof class {})', out: ['number object function function'], why: 'NaN is a number value; typeof null is a bug kept since 1995 for compatibility; classes are functions.' },
  { id: 'sort-nums', cat: 'Numbers', code: 'console.log([10, 1, 3].sort(), [10, 1, 3].sort((a, b) => a - b))', out: ['[ 1, 10, 3 ] [ 1, 3, 10 ]'], why: 'Without a comparator sort compares the values as strings: "10" < "3".' },
  { id: 'tofixed', cat: 'Numbers', code: 'console.log((1.005).toFixed(2), (0.5).toFixed(0), (1.5).toFixed(0))', out: ['1.00 1 2'], why: '1.005 is really 1.00499999…; toFixed rounds that stored value.' },
  { id: 'number-dot', cat: 'Numbers', code: 'console.log(1..toString(), 1 .toString())', out: ['1 1'], why: '1.toString() is a syntax error: the first dot belongs to the number literal.' },
  // ---------- hoisting & scope ----------
  { id: 'hoist-var', cat: 'Hoisting', code: "b();\nconsole.log(a);\nfunction b() { console.log('b is called') }\nvar a = 'hello world';\nconsole.log(a)", out: ['b is called', 'undefined', 'hello world'], why: 'Creation phase: b gets its whole function, a gets undefined. (From your PDF.)' },
  { id: 'hoist-fnexpr', cat: 'Hoisting', code: "console.log(typeof funExp);\ntry { funExp() } catch (e) { console.log(e.constructor.name) }\nvar funExp = function () {}", out: ['undefined', 'TypeError'], why: 'Only the var is hoisted, as undefined; calling undefined is a TypeError. (From your PDF.)' },
  { id: 'tdz', cat: 'Hoisting', code: 'let x = 1;\n{\n  try { console.log(x) } catch (e) { console.log(e.constructor.name) }\n  let x = 2;\n}', out: ['ReferenceError'], why: 'The inner let x is hoisted to the top of the block but uninitialised (temporal dead zone), so it shadows the outer x and throws.' },
  { id: 'fn-vs-var', cat: 'Hoisting', code: 'var f = 1;\nfunction f() {}\nconsole.log(typeof f)', out: ['number'], why: 'In the creation phase the function wins; then the execution phase runs f = 1.' },
  { id: 'fn-in-fn-hoist', cat: 'Hoisting', code: 'var v = 1;\nfunction g() { console.log(v); var v = 2 }\ng()', out: ['undefined'], why: 'g has its own v, hoisted as undefined, which shadows the global one.' },
  { id: 'loop-var', cat: 'Closures', async: true, code: 'for (var i = 0; i < 3; i++) setTimeout(() => console.log(i));\nfor (let j = 0; j < 3; j++) setTimeout(() => console.log(j));', out: ['3', '3', '3', '0', '1', '2'], why: 'var: one i shared by all callbacks, which run after the loop ends. let: a fresh j per iteration.' },
  { id: 'typeof-undeclared', cat: 'Hoisting', code: 'console.log(typeof notDeclaredAnywhere)', out: ['undefined'], why: 'typeof is the one place an undeclared name does not throw a ReferenceError (unless it is in a TDZ).' },
  // ---------- this ----------
  { id: 'this-lost', cat: 'this', code: "'use strict';\nconst o = { n: 'o', who() { return this?.n } };\nconst f = o.who;\nconsole.log(o.who(), f())", out: ['o undefined'], why: 'this is decided by HOW a function is called: o.who() sets this = o, a bare f() sets undefined in strict mode.' },
  { id: 'this-arrow', cat: 'this', code: "const o = { n: 'o', a: () => this, r() { return [1].map(() => this.n)[0] } };\nconsole.log(o.a() === o, o.r())", out: ['false o'], why: 'Arrows have no own this; they use the surrounding one (module/script top level here, the method in r).' },
  { id: 'bind-twice', cat: 'this', code: "function f() { return this.x }\nconst g = f.bind({ x: 1 }).bind({ x: 2 });\nconsole.log(g())", out: ['1'], why: 'A bound function ignores later bind/call/apply this values; only the first bind counts.' },
  { id: 'new-beats-bind', cat: 'this', code: "function P() { this.v = 'new' }\nconst B = P.bind({ v: 'bound' });\nconsole.log(new B().v)", out: ['new'], why: 'new outranks bind: the bound this is ignored when the function is called as a constructor.' },
  // ---------- event loop ----------
  { id: 'order-1', cat: 'Event loop', async: true, code: "console.log('1');\nsetTimeout(() => console.log('2'), 0);\nPromise.resolve().then(() => console.log('3'));\nconsole.log('4');", out: ['1', '4', '3', '2'], why: 'Sync code first, then ALL microtasks (promise callbacks), then one task (the timer).' },
  { id: 'order-2', cat: 'Event loop', async: true, code: "setTimeout(() => console.log('t1'));\nPromise.resolve().then(() => { console.log('p1'); setTimeout(() => console.log('t2')) ; Promise.resolve().then(() => console.log('p2')) });\nqueueMicrotask(() => console.log('m1'));", out: ['p1', 'm1', 'p2', 't1', 't2'], why: 'A microtask added while the queue drains still runs before the next task.' },
  { id: 'async-order', cat: 'Event loop', async: true, code: "async function a() { console.log('a1'); await null; console.log('a2') }\nconsole.log('s');\na();\nPromise.resolve().then(() => console.log('p'));\nconsole.log('e');", out: ['s', 'a1', 'e', 'a2', 'p'], why: 'An async function runs synchronously up to its first await; the rest is queued as a microtask.' },
  { id: 'promise-ctor-sync', cat: 'Event loop', async: true, code: "new Promise((res) => { console.log('executor'); res() }).then(() => console.log('then'));\nconsole.log('after')", out: ['executor', 'after', 'then'], why: 'The executor function runs immediately; only then callbacks are deferred.' },
  { id: 'resolve-twice', cat: 'Promises', async: true, code: "new Promise((res, rej) => { res(1); rej(new Error('x')); res(2) }).then(console.log)", out: ['1'], why: 'A promise settles once; later resolve/reject calls are silently ignored.' },
  { id: 'then-nonfn', cat: 'Promises', async: true, code: 'Promise.resolve(1).then(2).then(Promise.resolve(3)).then(console.log)', out: ['1'], why: 'then() ignores arguments that are not functions, so the value 1 passes straight through.' },
  { id: 'settimeout-zero', cat: 'Event loop', async: true, code: "const t0 = Date.now();\nsetTimeout(() => console.log('late by ' + (Date.now() - t0 >= 50 ? '≥50ms' : '<50ms')), 0);\nwhile (Date.now() - t0 < 50) {}", out: ['late by ≥50ms'], why: 'setTimeout(fn, 0) is a minimum delay; the callback waits until the call stack is empty.' },
  // ---------- objects, arrays ----------
  { id: 'obj-keys-order', cat: 'Objects', code: "console.log(Object.keys({ b: 1, 2: 1, a: 1, 1: 1 }))", out: ["[ '1', '2', 'b', 'a' ]"], why: 'Integer-like keys come first in ascending order, then string keys in insertion order.' },
  { id: 'obj-key-obj', cat: 'Objects', code: "const k1 = { a: 1 }, k2 = { b: 2 }, o = {};\no[k1] = 'one'; o[k2] = 'two';\nconsole.log(o[k1])", out: ['two'], why: 'Object keys become strings: both objects turn into "[object Object]". Use a Map.' },
  { id: 'arr-length', cat: 'Arrays', code: 'const a = [1, 2, 3];\na.length = 1;\na[4] = 5;\nconsole.log(a, a.length)', out: ['[ 1, <3 empty items>, 5 ] 5'], why: 'length is writable: shrinking it deletes items, writing past the end leaves holes.' },
  { id: 'arr-holes', cat: 'Arrays', code: 'console.log([,,].length, [, 1].map(() => 0), Array(3).join("-"))', out: ['2 [ <1 empty item>, 0 ] --'], why: 'A trailing comma is ignored; holes are skipped by map but join treats them as "".' },
  { id: 'arr-typeof', cat: 'Arrays', code: 'console.log(typeof [], Array.isArray([]), [] instanceof Object)', out: ['object true true'], why: 'Arrays are objects; use Array.isArray to tell them apart.' },
  { id: 'fill-shared', cat: 'Arrays', code: 'const g = Array(2).fill([]);\ng[0].push(1);\nconsole.log(g)', out: ['[ [ 1 ], [ 1 ] ]'], why: 'fill puts the SAME array object in every slot. Use Array.from({ length: 2 }, () => []).' },
  { id: 'const-mut', cat: 'Objects', code: 'const o = { n: 1 };\no.n = 2;\nconsole.log(o.n)', out: ['2'], why: 'const freezes the binding, not the object. Object.freeze freezes (one level of) the object.' },
  { id: 'pass-sharing', cat: 'Objects', code: 'function f(o) { o.x = 1; o = { x: 2 } }\nconst a = {};\nf(a);\nconsole.log(a.x)', out: ['1'], why: 'The parameter gets a copy of the reference: mutating through it is visible, reassigning it is not.' },
  // ---------- syntax ----------
  { id: 'asi-return', cat: 'Syntax', code: 'function f() {\n  return\n  { ok: true }\n}\nconsole.log(f())', out: ['undefined'], why: 'Automatic semicolon insertion puts a ; right after return.' },
  { id: 'comma', cat: 'Syntax', code: 'console.log((1, 2, 3))', out: ['3'], why: 'The comma operator evaluates each operand and returns the last one.' },
  { id: 'label', cat: 'Syntax', code: 'outer: for (const i of [1, 2]) { for (const j of [1, 2]) { if (j === 2) continue outer; console.log(i, j) } }', out: ['1 1', '2 1'], why: 'Labels let break / continue target an outer loop.' },
  { id: 'fn-length', cat: 'Syntax', code: 'console.log(((a, b = 1, ...c) => 0).length, (function (a, b) {}).length)', out: ['1 2'], why: 'length counts parameters before the first default or rest parameter.' },
  { id: 'try-finally', cat: 'Syntax', code: "function f() { try { return 'try' } finally { return 'finally' } }\nconsole.log(f())", out: ['finally'], why: 'A return in finally overrides the one in try.' },
  { id: 'str-immut', cat: 'Syntax', code: "'use strict';\nconst s = 'abc';\ntry { s[0] = 'z' } catch (e) { console.log(e.constructor.name) }\nconsole.log(s)", out: ['TypeError', 'abc'], why: 'Strings are immutable. Sloppy mode ignores the write; strict mode throws.' },
];

// Scoping first (the new category), then the original set, then the larger second set (weird-more.js)
export const WEIRD = [...SCOPING, ...BASE, ...WEIRD_MORE];
