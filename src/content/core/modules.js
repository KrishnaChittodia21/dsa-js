// JS Core lessons: 22 modules in 5 tracks. Plain data; more examples per module live in presets-more.js.
import { PRESETS_MORE } from './presets-more.js';
// Every preset and drill is run by the Engine room, so code follows the engine's rules:
// console.log of primitives only, no DOM/globals, small loops, timers ≤ 1000 ms.
// ★ modules (pdf: true) use the examples from "Weird Parts of JavaScript You don't know About".

export const CORE_TRACKS = [
  { id: 'runs', title: 'How code runs' },
  { id: 'functions', title: 'Functions' },
  { id: 'objects', title: 'Objects' },
  { id: 'types', title: 'Types' },
  { id: 'async', title: 'Async' },
];

export const CORE_MODULES = [
  // ───────────────────────── How code runs ─────────────────────────
  {
    id: 'execution-context',
    track: 'runs',
    title: 'Execution context & the call stack',
    blurb: 'Every call gets its own context; the stack tracks who is running.',
    pdf: true,
    mdn: [
      ['Call stack', 'https://developer.mozilla.org/en-US/docs/Glossary/Call_stack'],
      ['Execution model', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model'],
    ],
    lesson: [
      { h: 'The short version', md: "The engine never runs code \"loose\": it always runs it inside an **execution context**. The global execution context is created first. Every function call creates a new one and puts it on top. Each context holds a **memory space** (its environment: variables and functions), a link to its **outer environment**, and its own `this` value." },
      { h: 'The global object', md: "In a browser script the global execution context also sets up the **global object**, `window` (`globalThis` works everywhere), and top-level `this` is `window`. Top-level `var` and function declarations become **properties of window**. `let`, `const` and `class` are global too, but they are **not** on `window`. That is why a top-level `var name` overwrites the built-in `window.name`, and one more reason to prefer `let` and `const`. (In an ES module or in Node, top-level code has its own scope, so none of this happens.)" },
      { h: 'Two phases', md: "Each context is built in two phases. In the **creation phase** the engine scans the code and sets up memory: function declarations are stored whole, `var` names get `undefined`, `let`/`const`/`class` names are created but left uninitialised. In the **execution phase** it runs the code line by line, assigning values and making calls. Most \"weird\" behaviour (hoisting, closures) is just the result of these two phases." },
      { h: 'The call stack', md: "Contexts are kept on the **call stack**, last in, first out. A call pushes a context; `return` (or the end of the function) pops it and the context below resumes where it stopped. Only the top context is running.\n```js\nfunction a() { b(); }   // a waits while b runs\nfunction b() { }        // b on top, then popped\na();                    // global → a → b → a → global\n```" },
      { h: 'One thread, one stack', md: "JavaScript has one call stack per agent, so it does one thing at a time. If a function calls itself forever the stack runs out of room and the engine throws `RangeError: Maximum call stack size exceeded`. Timers and promise callbacks never interrupt running code: they wait until the stack is empty (see *The event loop*)." },
    ],
    presets: [
      {
        title: 'Nested calls',
        code: `function third() {
  console.log('third: top of the stack');
}
function second() {
  third();
  console.log('second resumes');
}
function first() {
  second();
  console.log('first resumes');
}
first();
console.log('global again');`,
        notes: { 12: 'first() pushes a context, which pushes second, which pushes third.', 2: 'third is on top of the stack; first and second are paused below it.', 13: 'All function contexts were popped; only the global context is left.' },
      },
      {
        title: 'Recursion pushes and pops',
        code: `function countDown(n) {
  if (n === 0) {
    console.log('base case');
    return 0;
  }
  console.log('push ' + n);
  const total = countDown(n - 1);
  console.log('pop ' + n);
  return total + n;
}
console.log(countDown(3));`,
        notes: { 7: 'Each call has its own n in its own context, so three n values sit on the stack at once.', 3: 'The deepest context; from here the stack unwinds.' },
      },
      {
        title: 'The global object',
        browser: true, // window: compared with this output, not with Node
        out: ['var undefined', 'function', 'true'],
        code: `var a = 'var';
let b = 'let';
function greet() {}
console.log(window.a, window.b);
console.log(typeof window.greet);
console.log(this === window);`,
        notes: { 4: 'var a became window.a; let b is global but not on window.', 5: 'A top-level function declaration is a property of window too.', 6: 'At the top level of a script, this is the global object.' },
      },
    ],
    drills: [
      { browser: true, code: `var x = 1;
let y = 2;
window.x = 10;
window.y = 20;
console.log(x, y);`, out: ['10 2'], why: "The top-level var x IS the property window.x, so writing window.x changes x. let y is not on window: window.y = 20 creates a separate property, and y is still 2." },
      { code: `function a() {
  console.log('a');
  b();
  console.log('a end');
}
function b() {
  console.log('b');
}
console.log('start');
a();
console.log('end');`, out: ['start', 'a', 'b', 'a end', 'end'], why: 'Calling b pushes its context on top of a; a only continues after b is popped.' },
      { code: `function f() {
  var n = 0;
  n++;
  return n;
}
console.log(f(), f(), f());`, out: ['1 1 1'], why: 'Every call creates a fresh execution context with its own memory, so n starts at 0 each time.' },
      { code: `var x = 'global';
function show() {
  var x = 'local';
  console.log(x);
}
show();
console.log(x);`, out: ['local', 'global'], why: "show's context has its own x; it is thrown away when the context is popped, leaving the global x untouched." },
      { code: `function log(v) {
  console.log('log ' + v);
  return v;
}
function add(a, b) {
  console.log('add');
  return a + b;
}
console.log(add(log(1), log(2)));`, out: ['log 1', 'log 2', 'add', '3'], why: 'Arguments are evaluated left to right before add is pushed, so both log calls run and pop first.' },
      { code: `function forever() {
  return forever();
}
try {
  forever();
} catch (e) {
  console.log(e.name);
}`, out: ['RangeError'], why: 'Each call pushes another context and none pops; when the stack has no room left the engine throws a RangeError.' },
    ],
  },
  {
    id: 'hoisting',
    track: 'runs',
    title: 'Hoisting & the TDZ',
    blurb: 'Memory is set up before the first line runs.',
    pdf: true,
    mdn: [
      ['Hoisting', 'https://developer.mozilla.org/en-US/docs/Glossary/Hoisting'],
      ['let / TDZ', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let'],
    ],
    lesson: [
      { h: 'Nothing is moved', md: "You often read \"hoisting moves declarations to the top\". That is not what happens. Before the execution phase, in the **creation phase**, the engine allocates **memory space** for every declaration in the scope. Functions are stored whole; `var` variables get the default value `undefined`. Then the code runs top to bottom, unchanged." },
      { h: 'The b() / a example', md: "```js\nb();               // b is called\nconsole.log(a);    // undefined\nfunction b() { console.log('b is called'); }\nvar a = 'hello world';\nconsole.log(a);    // hello world\n```\n`b` already holds its whole function, so the call works. `a` exists but still holds `undefined` until the assignment line runs. Without `var a` at all, line 2 throws `ReferenceError: a is not defined`." },
      { h: 'Function expressions are not hoisted', md: "In `var funExp = function () {}` only the **variable** `funExp` is set up (as `undefined`). The function is created when the assignment line runs. So `console.log(funExp)` before it prints `undefined`, and `funExp()` before it throws `TypeError: funExp is not a function`." },
      { h: 'let, const, class and the TDZ', md: "`let`, `const` and `class` are also registered in the creation phase, but they stay **uninitialised**. From the start of the scope until the declaration line runs, the name is in the **temporal dead zone**: any read or write throws `ReferenceError`. Even `typeof` throws there, unlike for a name that was never declared." },
    ],
    presets: [
      {
        title: 'b() and a (from the notes)',
        code: `b();
console.log(a);

function b() {
  console.log('b is called');
}

var a = 'hello world';
console.log(a);`,
        notes: { 1: 'Creation phase already stored b as a whole function and a as undefined.', 2: 'a exists in memory but still holds its default value: undefined.', 8: 'Execution phase reaches the assignment; now a holds the string.' },
      },
      {
        title: 'funExp: expression vs declaration',
        code: `console.log(funExp);
try {
  funExp();
} catch (e) {
  console.log(e.name);
}
var funExp = function () {
  console.log('Hello World');
};
funExp();`,
        notes: { 1: 'Only the variable was hoisted, with undefined. The function does not exist yet.', 3: 'Calling undefined throws a TypeError.', 7: 'Now the function object is created and stored in funExp.' },
      },
      {
        title: 'The temporal dead zone',
        code: `function demo() {
  try {
    console.log(count);
  } catch (e) {
    console.log(e.name + ' in the TDZ');
  }
  let count = 1;
  console.log(count);
}
demo();`,
        notes: { 3: 'count was created in the creation phase but is uninitialised: reading it throws.', 7: 'The declaration runs and count leaves the TDZ.' },
      },
    ],
    drills: [
      { code: `b();
try {
  console.log(a);
} catch (e) {
  console.log(e.name);
}
function b() {
  console.log('b is called');
}`, out: ['b is called', 'ReferenceError'], why: 'b is stored whole in the creation phase. a was never declared anywhere, so there is no memory slot for it and reading it throws.' },
      { code: `var name = 'outer';
function greet() {
  if (false) {
    var name = 'inner';
  }
  console.log(name);
}
greet();`, out: ['undefined'], why: "var is function-scoped and set up in greet's creation phase even inside a branch that never runs, so the local name shadows the outer one with undefined." },
      { code: `try {
  console.log(typeof t);
} catch (e) {
  console.log(e.name);
}
let t = 1;
console.log(typeof u);`, out: ['ReferenceError', 'undefined'], why: 't exists but is in the TDZ, so even typeof throws. u was never declared, and typeof on an unknown name returns "undefined".' },
      { code: `console.log(typeof foo);
var foo = 'text';
function foo() {}
console.log(typeof foo);`, out: ['function', 'string'], why: 'In the creation phase the function declaration wins over the bare var. In the execution phase the assignment then replaces it with a string.' },
      { code: `try {
  new Animal();
} catch (e) {
  console.log(e.name);
}
class Animal {}
console.log(typeof Animal);`, out: ['ReferenceError', 'function'], why: 'Class declarations are hoisted like let: the name exists but is uninitialised until the class line runs.' },
      { code: `function f(a = b, b = 2) {
  return a + b;
}
try {
  f();
} catch (e) {
  console.log(e.name);
}
console.log(f(1));`, out: ['ReferenceError', '3'], why: 'Parameters are initialised left to right, so b is still in its TDZ when the default for a reads it. Passing a skips that default.' },
    ],
  },
  {
    id: 'scope',
    track: 'runs',
    title: 'Scope & the scope chain',
    blurb: 'Where a function is written decides what it can see.',
    pdf: false,
    mdn: [['Scope', 'https://developer.mozilla.org/en-US/docs/Glossary/Scope']],
    lesson: [
      { h: 'The short version', md: "Scope is the set of names code can reach. JavaScript uses **lexical scope**: what a function can see is decided by where it is *written*, not where it is *called*. When a function is created, the engine stores a link to the environment it was created in." },
      { h: 'The scope chain', md: "To look up a name the engine checks the current environment, then follows the outer link, then that one's outer link, up to the global environment. That path is the **scope chain**. The first match wins (that is **shadowing**). If nothing matches, reading throws `ReferenceError`." },
      { h: 'Function scope vs block scope', md: "`var` belongs to the nearest function (or the global scope). `let`, `const` and `class` belong to the nearest block `{ }`, including loop bodies and `if` blocks. A `catch (e)` parameter is scoped to its catch block.\n```js\nif (true) { var v = 1; let l = 2; }\nconsole.log(v);   // 1\nconsole.log(l);   // ReferenceError\n```" },
      { h: 'Accidental globals', md: "In sloppy mode, assigning to a name that is declared nowhere creates a property on the global object. In strict mode the same assignment throws `ReferenceError`. This is one of the main reasons to use strict mode (or modules, which are strict by default)." },
    ],
    presets: [
      {
        title: 'Walking the chain',
        code: `const level = 'global';
function outer() {
  const a = 'outer';
  function inner() {
    const b = 'inner';
    console.log(b, a, level);
  }
  inner();
}
outer();`,
        notes: { 6: 'b is found in inner, a one link up in outer, level two links up in the global environment.' },
      },
      {
        title: 'Lexical, not dynamic',
        code: `const who = 'global';
function show() {
  console.log(who);
}
function caller() {
  const who = 'caller';
  show();
}
caller();`,
        notes: { 3: "show was written at the top level, so its outer link is the global environment, not caller's." },
      },
      {
        title: 'Block scope',
        code: `function blocks() {
  var v = 'function scoped';
  let l = 'block outer';
  {
    var v2 = 'var leaks out of the block';
    let l = 'block inner';
    console.log(l);
  }
  console.log(l);
  console.log(v, '|', v2);
}
blocks();`,
        notes: { 6: 'A new block environment holds its own l, shadowing the outer one.', 9: 'The block environment is gone; the outer l is visible again.' },
      },
    ],
    drills: [
      { code: `let n = 1;
{
  let n = 2;
  console.log(n);
}
console.log(n);`, out: ['2', '1'], why: 'The block gets its own environment with its own n; after the block the outer n is the one found.' },
      { code: `let x = 1;
function a() {
  console.log(x);
}
function b() {
  let x = 2;
  a();
}
b();`, out: ['1'], why: "a's outer link was fixed when it was written at the top level. Calling it from b does not add b's variables to the chain." },
      { code: `for (var i = 0; i < 3; i++) {}
console.log(i);
try {
  for (let j = 0; j < 3; j++) {}
  console.log(j);
} catch (e) {
  console.log(e.name);
}`, out: ['3', 'ReferenceError'], why: 'var i lives in the enclosing function scope and survives the loop; let j lives only in the loop.' },
      { code: `'use strict';
function f() {
  total = 5;
}
try {
  f();
} catch (e) {
  console.log(e.name);
}`, out: ['ReferenceError'], why: 'No environment on the chain declares total. Strict mode refuses to create an accidental global and throws instead.' },
      { code: `var e = 'outer';
try {
  throw 'inner';
} catch (e) {
  console.log(e);
}
console.log(e);`, out: ['inner', 'outer'], why: 'The catch parameter lives in the catch block environment and shadows the outer e only there.' },
      { code: `function make() {
  const tag = 'made';
  return function () {
    return tag;
  };
}
const tag = 'top';
console.log(make()());`, out: ['made'], why: 'The returned function looks up tag through the environment it was created in, which is the make call, not the global one.' },
    ],
  },
  {
    id: 'strict-iife',
    track: 'runs',
    title: 'Strict mode, IIFE & modules',
    blurb: 'Three ways JavaScript fences off code and fixes old mistakes.',
    pdf: false,
    mdn: [
      ['Strict mode', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode'],
      ['IIFE', 'https://developer.mozilla.org/en-US/docs/Glossary/IIFE'],
      ['Modules', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules'],
    ],
    lesson: [
      { h: 'Strict mode', md: "Put `'use strict';` as the first statement of a script or function. The main changes: assigning to an undeclared name throws; `this` in a plain function call is `undefined` instead of the global object, and primitives passed as `this` are not boxed; writes that used to fail silently (to a read-only or frozen property) throw `TypeError`; duplicate parameter names and `with` are syntax errors. Class bodies and modules are always strict." },
      { h: 'IIFE', md: "An **immediately invoked function expression** runs once and gives its variables a private scope:\n```js\nconst api = (function () {\n  let secret = 0;               // not reachable from outside\n  return { next: () => ++secret };\n})();\n```\nThe wrapping parentheses make it an expression. Before modules this was how libraries avoided polluting the global scope (the *module pattern*)." },
      { h: 'ES modules', md: "Each module file has its own top-level scope, so top-level `var` does not create a global. Modules are strict, top-level `this` is `undefined`, and a module is evaluated once no matter how many files import it. `import` bindings are **live**: they read the exporting module's variable, not a copy. Imports are hoisted and resolved before any module code runs. (Modules cannot run in the Engine room, so the presets use IIFEs.)" },
    ],
    presets: [
      {
        title: 'Module pattern with an IIFE',
        code: `const counter = (function () {
  let count = 0;
  function change(by) {
    count += by;
    return count;
  }
  return {
    inc: () => change(1),
    dec: () => change(-1),
  };
})();
console.log(counter.inc());
console.log(counter.inc());
console.log(counter.dec());
console.log(typeof count);`,
        notes: { 11: 'The IIFE context is popped, but its environment stays alive through the returned functions.', 15: 'count was never in the outer scope, so it is unreachable from here.' },
      },
      {
        title: 'Sloppy vs strict this',
        code: `function sloppy() {
  return typeof this;
}
function strict() {
  'use strict';
  return typeof this;
}
console.log(sloppy());
console.log(strict());`,
        notes: { 8: 'Sloppy mode replaces a missing this with the global object.', 9: 'Strict mode leaves this as undefined.' },
      },
      {
        title: 'Silent failures become errors',
        code: `'use strict';
const config = Object.freeze({ mode: 'prod' });
try {
  config.mode = 'dev';
} catch (e) {
  console.log(e.name);
}
console.log(config.mode);`,
        notes: { 4: 'Writing to a frozen property throws in strict mode; in sloppy mode it is silently ignored.' },
      },
    ],
    drills: [
      { code: `const id = (function () {
  let next = 1;
  return () => next++;
})();
id();
id();
console.log(id());`, out: ['3'], why: 'The IIFE runs once; every call to id shares the same next in the environment it left behind.' },
      { code: `'use strict';
function f() {
  return this;
}
console.log(f());
console.log(f.call(5));`, out: ['undefined', '5'], why: 'In strict mode this is exactly what the call provides: nothing for a plain call, and the primitive 5 unboxed for call.' },
      { code: `function f() {
  return typeof this;
}
console.log(f.call(5), f.call('s'));`, out: ['object object'], why: 'Sloppy-mode functions box a primitive this into a Number or String wrapper object.' },
      { code: `const o = Object.freeze({ a: 1 });
o.a = 2;
console.log(o.a);`, out: ['1'], why: 'Without strict mode the write to a frozen property fails silently; nothing is thrown.' },
      { code: `var fns = [];
for (var i = 0; i < 3; i++) {
  (function (j) {
    fns.push(() => j);
  })(i);
}
console.log(fns.map((f) => f()).join(','));`, out: ['0,1,2'], why: 'Each IIFE call creates a new environment with its own j holding the current value of the single shared i.' },
      { code: `'use strict';
try {
  delete Object.prototype;
} catch (e) {
  console.log(e.name);
}`, out: ['TypeError'], why: 'Object.prototype is non-configurable. Sloppy mode would just return false; strict mode throws.' },
    ],
  },
  // ───────────────────────── Functions ─────────────────────────
  {
    id: 'closures',
    track: 'functions',
    title: 'Closures',
    blurb: 'Functions remember where they were born.',
    pdf: true,
    mdn: [['Closures', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures']],
    lesson: [
      { h: 'More than "access to the outer scope"', md: "\"A closure gives an inner function access to the outer function's scope\" is true, but it hides the interesting part: the outer function has usually **already returned**. Its execution context is gone from the call stack, yet the inner function still reads its variables." },
      { h: 'doThing and callIt', md: "```js\nfunction doThing() {\n  var input1 = 'Hello';\n  return function (input2) {\n    console.log(input1 + ' ' + input2);\n  };\n}\nvar callIt = doThing();\ncallIt('World');   // Hello World\n```\nWhen `doThing()` returns, its execution context is popped. But `input1` is still in **memory space**: the returned function holds a reference to the environment it was created in. When `callIt('World')` runs, the engine looks up `input1` through that outer reference (the scope chain) and finds `\"Hello\"`." },
      { h: 'Variables, not values', md: "A closure keeps the **variable** (the environment), not a snapshot of its value. If the variable changes later, the closure sees the new value. Functions created in the same call share one environment. Each new call of the outer function creates a new, separate environment." },
      { h: 'The loop classic', md: "`for (var i …)` has one `i` for the whole loop, so every callback created in the loop sees its final value. `for (let i …)` creates a new binding for each iteration (copying the current value in), so each callback keeps its own. Closures are behind private state, factories, `once`, memoisation, debounce and every callback that uses outer data." },
    ],
    presets: [
      {
        title: 'doThing / callIt (from the notes)',
        code: `function doThing() {
  var input1 = 'Hello';
  return function (input2) {
    console.log(input1 + ' ' + input2);
  };
}

var callIt = doThing();
callIt('World');`,
        notes: { 8: "doThing's context is pushed, then popped. Its environment with input1 stays in memory because the returned function references it.", 4: 'input2 is found in the callIt context; input1 is found one link up, in the kept environment.' },
      },
      {
        title: 'Counter factory',
        code: `function makeCounter() {
  let count = 0;
  return {
    inc() {
      count++;
      return count;
    },
    get() {
      return count;
    },
  };
}
const a = makeCounter();
const b = makeCounter();
a.inc();
a.inc();
b.inc();
console.log(a.get(), b.get());`,
        notes: { 14: 'A second call creates a second, independent environment with its own count.', 18: "inc and get share one environment per counter; a's and b's never mix." },
      },
      {
        title: 'var vs let in a loop',
        code: `for (var i = 1; i <= 3; i++) {
  setTimeout(() => console.log('var', i), 10);
}
for (let j = 1; j <= 3; j++) {
  setTimeout(() => console.log('let', j), 20);
}`,
        notes: { 2: 'All three callbacks close over the same i. By the time they run it is 4.', 5: 'Each iteration has its own j binding, so each callback keeps 1, 2 or 3.' },
      },
    ],
    drills: [
      { code: `let msg = 'first';
const say = () => console.log(msg);
msg = 'second';
say();`, out: ['second'], why: 'The closure holds the variable msg, not the value it had when say was created.' },
      { code: `function pair() {
  let v = 0;
  return [() => ++v, () => v];
}
const [inc, read] = pair();
inc();
inc();
console.log(read());`, out: ['2'], why: 'Both functions were created in the same call, so they share one environment and one v.' },
      { code: `var fs = [];
for (var i = 0; i < 3; i++) {
  fs.push(() => i);
}
console.log(fs[0](), fs[2]());`, out: ['3 3'], why: 'There is only one i for the whole loop. Every function reads it after the loop has ended, when it is 3.' },
      { code: `function once(fn) {
  let done = false;
  let result;
  return (x) => {
    if (!done) { done = true; result = fn(x); }
    return result;
  };
}
const init = once((x) => { console.log('init ' + x); return x * 2; });
console.log(init(5), init(9));`, out: ['init 5', '10 10'], why: 'done and result live in the closure, so the second call sees done is true and returns the stored result.' },
      { code: `function memo(fn) {
  const cache = {};
  return (n) => {
    if (n in cache) return 'cached ' + cache[n];
    return (cache[n] = fn(n));
  };
}
const sq = memo((n) => n * n);
console.log(sq(4), sq(4));`, out: ['16 cached 16'], why: 'The cache object stays alive in the environment of memo; the second call finds 4 in it.' },
      { code: `for (let i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
  i++;
}`, out: ['1', '3'], why: 'Each iteration gets a new i copied from the previous one before the update runs. The body changes its own binding (0→1, then 2→3), and each callback reads its own binding later.' },
    ],
  },
  {
    id: 'this',
    track: 'functions',
    title: 'this: 4 rules + arrows',
    blurb: 'this is decided by how a function is called, not where it lives.',
    pdf: false,
    mdn: [['this', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this']],
    lesson: [
      { h: 'Decided at call time', md: "For a normal function, `this` is set when the execution context is created, from **how the function was called**. The same function can get a different `this` on every call." },
      { h: 'The four rules, strongest first', md: "1. **new**: `new F()` makes `this` the newly created object.\n2. **Explicit**: `f.call(o)`, `f.apply(o)`, `f.bind(o)` set `this` to `o`.\n3. **Implicit**: `o.f()` sets `this` to the object before the dot.\n4. **Default**: a plain call `f()` gets `undefined` in strict mode, the global object in sloppy mode." },
      { h: 'Arrow functions', md: "Arrow functions have **no own `this`**. They read `this` from the environment they were written in, like any other outer variable. `call`, `apply` and `bind` cannot change it, and arrows cannot be used with `new`. That is why an arrow inside a method keeps the method's `this`, while an arrow written directly in an object literal does not get the object." },
      { h: 'How this gets lost', md: "`const f = obj.method; f();` is a plain call: rule 4. The same happens when you pass `obj.method` as a callback (`setTimeout(obj.method)`, `arr.map(obj.method)`). Fix it with `obj.method.bind(obj)`, a wrapper arrow `() => obj.method()`, or a class field arrow." },
    ],
    presets: [
      {
        title: 'The four rules',
        code: `'use strict';
function who() {
  return this ? this.name : 'undefined';
}
const obj = { name: 'obj', who };
const other = { name: 'other' };
console.log(who());
console.log(obj.who());
console.log(who.call(other));
function Maker() {
  this.name = 'new object';
  console.log(who.call(this));
}
new Maker();`,
        notes: { 7: 'Default rule: plain call in strict mode, so this is undefined.', 8: 'Implicit rule: the object before the dot.', 9: 'Explicit rule: call sets this.', 14: 'new rule: Maker runs with this = a fresh object.' },
      },
      {
        title: 'Arrow keeps the method this',
        code: `const timer = {
  label: 'timer',
  startRegular() {
    setTimeout(function () {
      console.log('regular sees timer:', this === timer);
    }, 0);
  },
  startArrow() {
    setTimeout(() => {
      console.log('arrow sees:', this.label);
    }, 0);
  },
};
timer.startRegular();
timer.startArrow();`,
        notes: { 5: 'The regular callback is called by the timer, not by timer.x(), so it does not get timer.', 10: "The arrow has no own this; it reads startArrow's this, which is timer." },
      },
      {
        title: 'Lost this, fixed with bind',
        code: `'use strict';
class Button {
  constructor(label) {
    this.label = label;
    this.onClickBound = this.onClick.bind(this);
  }
  onClick() {
    return this ? 'clicked ' + this.label : 'this is undefined';
  }
}
const b = new Button('Save');
const handler = b.onClick;
console.log(handler());
console.log(b.onClickBound());`,
        notes: { 13: 'handler() is a plain call. Class bodies are strict, so this is undefined.', 14: 'The bound copy always calls onClick with this = b.' },
      },
    ],
    drills: [
      { browser: true, code: `var name = 'global';
const user = {
  name: 'Ann',
  greet() {
    setTimeout(function () {
      console.log(this.name);
    }, 0);
  },
};
user.greet();`, out: ['global'], why: "setTimeout calls the callback as a plain function, so rule 4 applies and this is window. The top-level var name is window.name, so it prints 'global'. An arrow function there would print 'Ann'." },
      { code: `'use strict';
const user = {
  name: 'Ana',
  hi() {
    return this === undefined ? 'lost' : this.name;
  },
};
const hi = user.hi;
console.log(user.hi(), hi());`, out: ['Ana lost'], why: 'user.hi() uses the implicit rule. hi() is a plain call with nothing before the dot, so strict mode gives undefined.' },
      { code: `const o = {
  v: 1,
  f() {
    const g = () => this.v;
    return g();
  },
};
const p = { v: 2, f: o.f };
console.log(o.f(), p.f());`, out: ['1 2'], why: "The arrow reads f's this, and f's this depends on its own call: o.f() gives o, p.f() gives p." },
      { code: `'use strict';
const cart = {
  items: ['a', 'b'],
  prefix: '#',
  list() {
    return this.items.map(function (x) {
      return this ? this.prefix + x : 'no this';
    });
  },
};
console.log(cart.list().join(','));`, out: ['no this,no this'], why: 'map calls the regular callback as a plain function (no thisArg given), so its this is undefined. An arrow callback would have used cart.' },
      { code: `function outer() {
  const inner = () => this.id;
  return inner.call({ id: 'call' });
}
console.log(outer.call({ id: 'outer' }));`, out: ['outer'], why: "call cannot change an arrow's this; the arrow reads this from outer, which call set to { id: 'outer' }." },
      { code: `'use strict';
const o = {
  n: 'o',
  m() {
    function helper() {
      return this;
    }
    return helper();
  },
};
console.log(o.m());`, out: ['undefined'], why: "A nested regular function does not inherit this. helper() is a plain call, so in strict mode its this is undefined." },
      { code: `'use strict';
const o = {
  n: 'o',
  m() {
    return this ? this.n : 'undefined';
  },
};
console.log((o.m)());
console.log((0, o.m)());`, out: ['o', 'undefined'], why: 'Parentheses alone keep the reference to o, so it is still a method call. The comma operator returns the bare function value, making it a plain call.' },
    ],
  },
  {
    id: 'call-apply-bind',
    track: 'functions',
    title: 'call, apply & bind',
    blurb: 'Choose this yourself, now or later.',
    pdf: false,
    mdn: [
      ['bind', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind'],
      ['call', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/call'],
      ['apply', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/apply'],
    ],
    lesson: [
      { h: 'The short version', md: "`f.call(thisArg, a, b)` calls `f` now with that `this` and arguments one by one. `f.apply(thisArg, [a, b])` does the same with an array of arguments. `f.bind(thisArg, a)` does **not** call: it returns a new *bound function* that will always use that `this` and those leading arguments." },
      { h: 'Borrowing methods', md: "Because `this` is chosen at call time, any function can run against any object. `Array.prototype.join.call(arrayLike, '-')` and `Math.max.apply(null, nums)` are classic uses. Today `Math.max(...nums)` and `Array.from(arrayLike)` usually read better." },
      { h: 'bind rules worth knowing', md: "A bound function's `this` is fixed for good: binding it again cannot change `this` (extra arguments still get added). `new` on a bound function ignores the bound `this` but keeps the bound arguments. Arrow functions ignore the `this` given to `call`, `apply` and `bind`. A bound function is named `bound name` and its `length` drops by the number of preset arguments." },
      { h: 'Write your own bind', md: "```js\nfunction myBind(fn, ctx, ...preset) {\n  return function (...args) {\n    return fn.apply(ctx, [...preset, ...args]);\n  };\n}\n```\nIt is a closure over `fn`, `ctx` and `preset`. Interviews usually ask for it as `Function.prototype.myBind`, where `fn` is `this`. A complete version also handles `new` (check `new.target`)." },
    ],
    presets: [
      {
        title: 'call, apply, bind side by side',
        code: `function intro(greeting, punct) {
  return greeting + ', ' + this.name + punct;
}
const ana = { name: 'Ana' };
console.log(intro.call(ana, 'Hi', '!'));
console.log(intro.apply(ana, ['Hello', '?']));
const later = intro.bind(ana, 'Hey');
console.log(later('.'));`,
        notes: { 7: 'bind runs nothing. It returns a new function with this and the first argument fixed.' },
      },
      {
        title: 'Write your own bind',
        code: `function myBind(fn, ctx, ...preset) {
  return function (...args) {
    return fn.apply(ctx, [...preset, ...args]);
  };
}
function add(a, b) {
  return this.base + a + b;
}
const add10 = myBind(add, { base: 10 }, 1);
console.log(add10(2));
console.log(add10(5));`,
        notes: { 9: 'myBind returns; its environment (fn, ctx, preset) stays alive inside the returned function.', 3: 'The preset arguments go first, then the ones passed now.' },
      },
      {
        title: 'Borrowing methods',
        code: `function sumAll() {
  return Array.prototype.reduce.call(arguments, (s, n) => s + n, 0);
}
console.log(sumAll(1, 2, 3));
console.log(Math.max.apply(null, [4, 9, 2]));
const arrayLike = { 0: 'a', 1: 'b', length: 2 };
console.log(Array.prototype.join.call(arrayLike, '-'));`,
        notes: { 2: 'arguments is array-like but not an array; reduce only needs length and indexes.' },
      },
    ],
    drills: [
      { code: `function f(a, b) {
  return this.x + ':' + a + ':' + b;
}
const g = f.bind({ x: 1 }, 'A').bind({ x: 2 }, 'B');
console.log(g());`, out: ['1:A:B'], why: "The second bind wraps an already-bound function; its this is ignored, but its argument 'B' is still appended." },
      { code: `function Point(x, y) {
  this.x = x;
  this.y = y;
}
const P = Point.bind({ ignored: true }, 7);
const p = new P(8);
console.log(p.x, p.y, p.ignored, p instanceof Point);`, out: ['7 8 undefined true'], why: 'new beats bind: a fresh object becomes this, but the bound argument 7 is kept and the prototype is still Point.prototype.' },
      { code: `'use strict';
function t() {
  return this;
}
console.log(t.call(null), t.apply(undefined));`, out: ['null undefined'], why: 'In strict mode this is exactly the value passed. Sloppy mode would replace null and undefined with the global object.' },
      { code: `function greet(a, b, c) {}
const g = greet.bind(null, 1);
console.log(g.name, g.length);`, out: ['bound greet 2'], why: 'A bound function is named "bound " + the original name, and its length is the original length minus the preset arguments.' },
      { code: `const counter = {
  n: 0,
  inc() {
    this.n++;
    return this.n;
  },
};
const inc = counter.inc.bind(counter);
inc();
inc();
const other = { n: 100, inc };
console.log(other.inc(), counter.n);`, out: ['3 3'], why: 'other.inc() calls the bound function, whose this is fixed to counter, so other.n is never touched.' },
      { code: `const greeter = {
  name: 'G',
  hi() {
    console.log(this && this.name === 'G' ? 'bound' : 'lost');
  },
};
setTimeout(greeter.hi, 0);
setTimeout(greeter.hi.bind(greeter), 0);`, out: ['lost', 'bound'], why: 'Passing greeter.hi hands over only the function; the timer calls it without greeter. bind keeps the object attached.' },
    ],
  },
  {
    id: 'callbacks',
    track: 'functions',
    title: 'Callbacks & higher-order functions',
    blurb: 'Functions are values: pass them in, return them out.',
    pdf: false,
    mdn: [['Callback function', 'https://developer.mozilla.org/en-US/docs/Glossary/Callback_function']],
    lesson: [
      { h: 'Functions are values', md: "In JavaScript a function is an object: you can store it, pass it and return it. A **higher-order function** takes a function as an argument or returns one (`map`, `filter`, `reduce`, `bind`, `debounce`). The function you pass in is a **callback**." },
      { h: 'Sync and async callbacks', md: "Some callbacks run right away, inside the call that received them, on the same stack: `forEach`, `map`, `sort`. Others are stored and run later from the task queue: `setTimeout`, event handlers, Node's I/O. Knowing which kind you have tells you the order of the output." },
      { h: 'Inversion of control', md: "When you pass a callback you trust the other code to call it once, at the right time, with the right arguments. Node's convention is the **error-first callback** `(err, value) => {}`. An API that is sometimes sync and sometimes async (\"releasing Zalgo\") makes ordering unpredictable; promises fix this by always calling back asynchronously." },
      { h: 'Write your own', md: "`map`, `filter` and `reduce` are short loops that call a function you pass in.\n```js\nfunction map(arr, fn) {\n  const out = [];\n  for (let i = 0; i < arr.length; i++) out.push(fn(arr[i], i, arr));\n  return out;\n}\n```" },
    ],
    presets: [
      {
        title: 'Sync vs async callbacks',
        code: `console.log('start');
[1, 2].forEach((n) => console.log('forEach ' + n));
setTimeout(() => console.log('timeout callback'), 0);
console.log('end');`,
        notes: { 2: 'forEach calls the callback right now, on top of the current stack.', 3: 'setTimeout only stores the callback; the timer queues it as a task later.' },
      },
      {
        title: 'Write map and reduce',
        code: `function map(arr, fn) {
  const out = [];
  for (let i = 0; i < arr.length; i++) out.push(fn(arr[i], i));
  return out;
}
function reduce(arr, fn, acc) {
  for (const x of arr) acc = fn(acc, x);
  return acc;
}
const doubled = map([1, 2, 3], (x) => x * 2);
console.log(doubled.join(','));
console.log(reduce(doubled, (s, x) => s + x, 0));`,
      },
      {
        title: 'Error-first callbacks',
        code: `function divide(a, b, cb) {
  setTimeout(() => {
    if (b === 0) cb(new Error('divide by zero'));
    else cb(null, a / b);
  }, 50);
}
divide(6, 3, (err, val) => console.log(err ? err.message : 'ok ' + val));
divide(1, 0, (err, val) => console.log(err ? err.message : 'ok ' + val));`,
        notes: { 3: 'Errors are passed as the first argument instead of thrown, because the caller has already returned.' },
      },
    ],
    drills: [
      { code: `function run(cb) {
  console.log('before');
  cb();
  console.log('after');
}
run(() => console.log('callback'));`, out: ['before', 'callback', 'after'], why: "A synchronous callback runs inside run's context, on top of the stack, before run continues." },
      { code: `const r = [1, 2, 3].forEach((x) => x * 2);
console.log(r);
console.log([1, 2, 3].map((x) => { x * 2; }).join(','));`, out: ['undefined', ',,'], why: 'forEach always returns undefined. The map callback has braces but no return, so every element becomes undefined, which join prints as empty.' },
      { code: `const compose = (...fns) => (x) => fns.reduceRight((v, f) => f(v), x);
const inc = (x) => x + 1;
const dbl = (x) => x * 2;
console.log(compose(inc, dbl)(5), compose(dbl, inc)(5));`, out: ['11 12'], why: 'compose applies functions right to left: inc(dbl(5)) is 11, dbl(inc(5)) is 12.' },
      { code: `const a = [3, 1, 2];
const b = a.sort((x, y) => y - x);
console.log(a === b, a.join(''));`, out: ['true 321'], why: 'sort calls the comparator synchronously and sorts the array in place; it returns the same array.' },
      { code: `const uniq = [1, 2, 1, 3, 2].filter((x, i, arr) => arr.indexOf(x) === i);
console.log(uniq.join(','));`, out: ['1,2,3'], why: 'filter passes (value, index, array). A value is kept only at the index of its first occurrence.' },
      { code: `function maybeAsync(cached, cb) {
  if (cached) cb('sync');
  else setTimeout(() => cb('async'), 0);
}
maybeAsync(false, console.log);
maybeAsync(true, console.log);
console.log('done');`, out: ['sync', 'done', 'async'], why: 'The cached path calls back during the call; the other path waits for a timer task. Mixed APIs like this make the order depend on state.' },
    ],
  },
  {
    id: 'curry-debounce',
    track: 'functions',
    title: 'Currying, debounce & throttle',
    blurb: 'Closures that collect arguments or control time.',
    pdf: false,
    mdn: [['Debounce', 'https://developer.mozilla.org/en-US/docs/Glossary/Debounce']],
    lesson: [
      { h: 'Currying', md: "Currying turns `f(a, b, c)` into `f(a)(b)(c)`: each call returns a function that remembers the arguments so far in its closure. A generic `curry` compares the collected arguments with `fn.length` and calls `fn` once it has enough. Note that `fn.length` stops counting at the first default or rest parameter." },
      { h: 'Partial application', md: "Fixing some arguments now and the rest later is **partial application**. `fn.bind(null, a)` and `(b) => fn(a, b)` both do it. Currying is one way to get partial application for free at every step." },
      { h: 'Debounce', md: "A debounced function waits until calls **stop** for `ms` milliseconds, then runs once with the last arguments. Each call clears the pending timer and sets a new one. Typical use: search-as-you-type.\n```js\nfunction debounce(fn, ms) {\n  let t;\n  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };\n}\n```" },
      { h: 'Throttle', md: "A throttled function runs **at most once** per `ms`: the first call runs, later calls are dropped until the window ends. Typical use: scroll or resize handlers. Both are closures over a timer id or a timestamp; that private state is what makes them work." },
    ],
    presets: [
      {
        title: 'Generic curry',
        code: `function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn(...args);
    return (...more) => curried(...args, ...more);
  };
}
const volume = curry((l, w, h) => l * w * h);
console.log(volume(2)(3)(4));
console.log(volume(2, 3)(4));
console.log(volume(2)(3, 4));`,
        notes: { 4: 'Not enough arguments yet: return a function whose closure holds the ones collected so far.' },
      },
      {
        title: 'Debounce a search box',
        code: `function debounce(fn, ms) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
const search = debounce((q) => console.log('search: ' + q), 100);
search('j');
setTimeout(() => search('ja'), 30);
setTimeout(() => search('jav'), 60);
setTimeout(() => search('java'), 300);`,
        notes: { 4: 'Each keystroke cancels the pending search and starts the wait again.', 8: 'Only one search runs for j, ja, jav: 100 ms after the last of them.' },
      },
      {
        title: 'Throttle a fast event',
        code: `function throttle(fn, ms) {
  let ready = true;
  return (...args) => {
    if (!ready) return;
    ready = false;
    fn(...args);
    setTimeout(() => { ready = true; }, ms);
  };
}
const log = throttle((n) => console.log('run ' + n), 100);
let n = 0;
const id = setInterval(() => {
  n++;
  log(n);
  if (n === 5) clearInterval(id);
}, 40);`,
        notes: { 4: 'Calls inside the 100 ms window are dropped.', 15: 'The interval is cleared after five events.' },
      },
    ],
    drills: [
      { code: `const add = (a) => (b) => (c) => a + b + c;
const add1 = add(1);
console.log(add1(2)(3), add1(10)(10));`, out: ['6 21'], why: 'add1 is a closure holding a = 1; each later call builds new closures from it.' },
      { code: `function sum(a) {
  return (b) => (b === undefined ? a : sum(a + b));
}
console.log(sum(1)(2)(3)());`, out: ['6'], why: 'Each call returns a new function holding the running total; the empty call ends the chain and returns it.' },
      { code: `function debounce(fn, ms) {
  let t;
  return (x) => {
    clearTimeout(t);
    t = setTimeout(() => fn(x), ms);
  };
}
const d = debounce((x) => console.log('fired ' + x), 50);
d(1);
d(2);
d(3);
console.log('sync done');`, out: ['sync done', 'fired 3'], why: 'Each call clears the previous timer, so only the last one survives, and it fires after the synchronous code.' },
      { code: `function throttle(fn, ms) {
  let last = -Infinity;
  return (x) => {
    const now = Date.now();
    if (now - last >= ms) { last = now; fn(x); }
  };
}
const t = throttle((x) => console.log('ran ' + x), 1000);
t(1);
t(2);
t(3);`, out: ['ran 1'], why: 'The first call sets last; the next two happen within 1000 ms of it and are dropped.' },
      { code: `const mul = (a, b) => a * b;
const double = mul.bind(null, 2);
console.log(double(21), double.length);`, out: ['42 1'], why: 'bind is partial application: a is fixed to 2, so the bound function expects one more argument.' },
      { code: `function curry(fn) {
  return function c(...a) {
    return a.length >= fn.length ? fn(...a) : (...b) => c(...a, ...b);
  };
}
const f = curry((a, b = 2, c) => a + b + c);
console.log(f(1));`, out: ['NaN'], why: 'fn.length stops at the first default parameter, so it is 1. f(1) calls fn at once: 1 + 2 + undefined is NaN.' },
    ],
  },
  // ───────────────────────── Objects ─────────────────────────
  {
    id: 'values-references',
    track: 'objects',
    title: 'Values vs references',
    blurb: 'Primitives are copied; objects are shared through references.',
    pdf: false,
    mdn: [['Data types & structures', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Data_structures']],
    lesson: [
      { h: 'The short version', md: "Primitives (`string`, `number`, `boolean`, `null`, `undefined`, `bigint`, `symbol`) are immutable values: assigning copies the value. An object lives in memory once; a variable holds a **reference** to it, and assigning copies the reference. Two variables can then point at the same object." },
      { h: 'Passing to functions', md: "JavaScript always passes arguments by value. For an object, that value is the reference (\"call by sharing\"). So a function can **mutate** the caller's object through it, but **reassigning** the parameter only changes the local variable and the caller never sees it." },
      { h: 'Equality and const', md: "`===` on objects compares references: `{} === {}` is `false`. `const` stops the variable from being reassigned; it does not freeze the object it points to. Use `Object.freeze` for that (shallow)." },
      { h: 'Copies', md: "`{ ...obj }`, `Object.assign({}, obj)` and `arr.slice()` make **shallow** copies: nested objects are still shared. `structuredClone(obj)` makes a deep copy (Maps, Dates and cycles included). `JSON.parse(JSON.stringify(obj))` also deep-copies plain data, but drops functions and `undefined` and turns Dates into strings." },
    ],
    presets: [
      {
        title: 'Copy a value, copy a reference',
        code: `let a = 10;
let b = a;
b++;
const o1 = { n: 10 };
const o2 = o1;
o2.n++;
console.log(a, b);
console.log(o1.n, o2.n, o1 === o2);`,
        notes: { 2: 'b gets its own copy of 10.', 5: 'o2 gets a copy of the reference: both names point at one object.' },
      },
      {
        title: 'Mutate vs reassign a parameter',
        code: `function mutate(obj) {
  obj.tag = 'changed';
}
function reassign(obj) {
  obj = { tag: 'new object' };
  return obj.tag;
}
const item = { tag: 'original' };
mutate(item);
console.log(item.tag);
console.log(reassign(item));
console.log(item.tag);`,
        notes: { 2: "obj points at the caller's object, so this writes into it.", 5: 'Only the local obj now points somewhere else; item is unaffected.' },
      },
      {
        title: 'Shallow vs deep copy',
        code: `const original = { name: 'Ana', tags: ['a'] };
const shallow = { ...original };
const deep = JSON.parse(JSON.stringify(original));
shallow.name = 'Bo';
shallow.tags.push('b');
console.log(original.name, original.tags.join(','));
console.log(deep.tags.join(','));`,
        notes: { 2: 'Spread copies the top level only. tags is the same array in both.', 3: 'A full copy: deep.tags is a different array.' },
      },
    ],
    drills: [
      { code: `let s = 'cat';
s.toUpperCase();
s[0] = 'b';
console.log(s);`, out: ['cat'], why: 'Strings are immutable: toUpperCase returns a new string (thrown away here) and index writes are ignored in sloppy mode.' },
      { code: `console.log({} === {}, [1] === [1]);
const x = [1];
const y = x;
console.log(x === y);`, out: ['false false', 'true'], why: 'Each literal creates a new object, so the references differ. y copies the reference of x.' },
      { code: `const arr = [1, 2];
arr.push(3);
try {
  arr = [];
} catch (e) {
  console.log(e.name);
}
console.log(arr.length);`, out: ['TypeError', '3'], why: 'const forbids reassigning the variable, not changing the array it points to.' },
      { code: `function add(item, list = []) {
  list.push(item);
  return list.length;
}
console.log(add('a'), add('b'));`, out: ['1 1'], why: 'Default parameter expressions run on every call that needs them, so each call gets a fresh array.' },
      { code: `const a = { inner: { v: 1 } };
const b = Object.assign({}, a);
b.inner.v = 2;
b.inner = { v: 3 };
console.log(a.inner.v, b.inner.v);`, out: ['2 3'], why: 'The shallow copy shares inner, so the first write reaches a. The second line points b.inner at a new object only.' },
      { code: `function swap(x, y) {
  const t = x;
  x = y;
  y = t;
}
let p = 1;
let q = 2;
swap(p, q);
const pair = [1, 2];
(function (arr) { [arr[0], arr[1]] = [arr[1], arr[0]]; })(pair);
console.log(p, q, pair.join(','));`, out: ['1 2 2,1'], why: 'swap only reassigns its own parameters. The IIFE writes into the shared array through the reference.' },
    ],
  },
  {
    id: 'prototypes',
    track: 'objects',
    title: 'Prototypes & the prototype chain',
    blurb: 'Objects delegate missing properties to their prototype.',
    pdf: false,
    mdn: [['Inheritance & the prototype chain', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain']],
    lesson: [
      { h: 'The hidden link', md: "Every object has an internal `[[Prototype]]` link to another object or to `null`. Read it with `Object.getPrototypeOf(o)` (the old `__proto__` accessor does the same). `Object.create(p)` makes a new object whose prototype is `p`." },
      { h: 'Lookup walks the chain', md: "Reading `o.x` checks `o`'s own properties first. If `x` is missing, the engine follows the prototype link and checks again, until it finds `x` or reaches `null` (then the result is `undefined`). Methods like `toString` work on plain objects because the chain ends at `Object.prototype`." },
      { h: 'Writes do not walk the chain', md: "Assigning `o.x = 1` creates or updates an **own** property on `o`, which then **shadows** the inherited one. Two exceptions: if the inherited `x` is a setter, the setter runs; if it is read-only, the write fails. But mutating an inherited object (`o.list.push(1)`) changes the shared object on the prototype." },
      { h: 'Functions and .prototype', md: "Every regular function has a `.prototype` object. `new F()` creates an object whose `[[Prototype]]` is `F.prototype`, so methods placed there are shared by all instances. `instanceof` checks whether `F.prototype` appears anywhere on the object's chain. `Object.hasOwn(o, k)` checks own properties only; `k in o` checks the whole chain." },
    ],
    presets: [
      {
        title: 'Lookup walks the chain',
        code: `const animal = {
  eats: true,
  describe() {
    return 'eats: ' + this.eats;
  },
};
const rabbit = Object.create(animal);
rabbit.jumps = true;
const pet = Object.create(rabbit);
pet.name = 'Bun';
console.log(pet.name, pet.jumps, pet.eats);
console.log(pet.describe());
console.log(Object.getPrototypeOf(pet) === rabbit);
console.log(Object.getPrototypeOf(Object.prototype));`,
        notes: { 11: 'name is own, jumps is one link up (rabbit), eats two links up (animal).', 12: 'describe is found on animal, but this is still pet.', 14: 'The chain ends at null.' },
      },
      {
        title: 'Shadowing vs shared state',
        code: `const proto = { greet: 'hello', list: [] };
const a = Object.create(proto);
const b = Object.create(proto);
a.greet = 'hi';
a.list.push('shared!');
console.log(a.greet, b.greet);
console.log(b.list.join(','));
console.log(Object.hasOwn(a, 'greet'), Object.hasOwn(b, 'greet'));`,
        notes: { 4: 'Assignment creates an own property on a; proto.greet is untouched.', 5: 'This is a read of list (found on proto) followed by a mutation of that shared array.' },
      },
      {
        title: 'Constructor prototypes',
        code: `function Dog(name) {
  this.name = name;
}
Dog.prototype.speak = function () {
  return this.name + ' barks';
};
const d1 = new Dog('Rex');
const d2 = new Dog('Fido');
console.log(d1.speak(), '|', d2.speak());
console.log(d1.speak === d2.speak);
console.log(Object.getPrototypeOf(d1) === Dog.prototype);
console.log(Dog.prototype.constructor === Dog);`,
        notes: { 10: 'One function on Dog.prototype, shared by every instance.' },
      },
    ],
    drills: [
      { code: `const base = { a: 1 };
const o = Object.create(base);
o.b = 2;
console.log('a' in o, Object.hasOwn(o, 'a'), Object.keys(o).join(','));`, out: ['true false b'], why: '"in" searches the whole chain; hasOwn and Object.keys look only at own properties.' },
      { code: `const p = { v: 'proto' };
const o = Object.create(p);
o.v = 'own';
console.log(o.v);
delete o.v;
console.log(o.v);`, out: ['own', 'proto'], why: 'The own property shadows the inherited one. delete removes only the own property, so lookup reaches the prototype again.' },
      { code: `function A() {}
const a = new A();
A.prototype.hi = () => 'hi';
console.log(a.hi());
A.prototype = { hi: () => 'replaced' };
console.log(a.hi(), new A().hi());`, out: ['hi', 'hi replaced'], why: "a links to the original prototype object, so later additions to it show up. Replacing A.prototype only affects objects created afterwards." },
      { code: `const bare = Object.create(null);
bare.x = 1;
console.log(typeof bare.toString, 'x' in bare);`, out: ['undefined true'], why: 'An object created with a null prototype has no chain, so it does not inherit toString from Object.prototype.' },
      { code: `function A() {}
function B() {}
B.prototype = Object.create(A.prototype);
const b = new B();
console.log(b instanceof B, b instanceof A, b.constructor === A);`, out: ['true true true'], why: "Both prototypes are on b's chain. The new B.prototype has no own constructor, so the lookup finds A.prototype.constructor." },
      { code: `const proto = Object.defineProperty({}, 'id', { value: 1, writable: false });
const o = Object.create(proto);
o.id = 2;
console.log(o.id, Object.hasOwn(o, 'id'));`, out: ['1 false'], why: 'An inherited read-only property blocks creating an own property by assignment. In sloppy mode the write fails silently.' },
    ],
  },
  {
    id: 'new-classes',
    track: 'objects',
    title: 'new, constructors & classes',
    blurb: 'What new does in four steps, and what class adds on top.',
    pdf: false,
    mdn: [
      ['new', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/new'],
      ['Classes', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes'],
    ],
    lesson: [
      { h: 'What new does', md: "`new F(args)`:\n1. creates an empty object whose prototype is `F.prototype`;\n2. calls `F` with `this` set to that object;\n3. if `F` returns an **object**, that object is the result;\n4. otherwise (no return, or a primitive) the new object is the result.\nInside `F`, `new.target` is `F`; in a plain call it is `undefined`." },
      { h: 'class is (mostly) that', md: "A `class` creates a constructor function plus methods on its `.prototype`. Differences from a plain function: it must be called with `new`, its body is strict, its methods are non-enumerable, and the class name is in the TDZ until the declaration runs." },
      { h: 'extends and super', md: "`class B extends A` links two chains: `B.prototype → A.prototype` (for instance methods) and `B → A` (for static methods). In a derived constructor, `this` does not exist until `super()` returns, because the parent creates the object. `super.method()` calls the parent's version." },
      { h: 'Fields, static and #private', md: "Instance fields (`x = 1`, `fn = () => this.x`) are created on every instance right after `super()` returns (or at the start of a base constructor). `static` members live on the class itself. `#private` names are only reachable inside the class body; they do not appear in `Object.keys` or on the prototype." },
    ],
    presets: [
      {
        title: 'Write your own new',
        code: `function myNew(Ctor, ...args) {
  const obj = Object.create(Ctor.prototype);
  const result = Ctor.apply(obj, args);
  return result !== null && typeof result === 'object' ? result : obj;
}
function User(name) {
  this.name = name;
}
User.prototype.hello = function () {
  return 'hi ' + this.name;
};
const u = myNew(User, 'Ana');
console.log(u.hello());
console.log(u instanceof User);`,
        notes: { 2: 'Step 1: a new object linked to Ctor.prototype.', 3: 'Step 2: run the constructor with this = obj.', 4: 'Steps 3–4: an object return wins, otherwise obj.' },
      },
      {
        title: 'extends and super',
        code: `class Animal {
  constructor(name) {
    this.name = name;
  }
  speak() {
    return this.name + ' makes a sound';
  }
}
class Dog extends Animal {
  speak() {
    return super.speak() + ' (woof)';
  }
}
const d = new Dog('Rex');
console.log(d.speak());
console.log(Object.getPrototypeOf(Dog.prototype) === Animal.prototype);
console.log(Object.getPrototypeOf(Dog) === Animal);`,
        notes: { 14: "Dog has no constructor, so the default one calls super(name) for it.", 11: "super.speak looks up speak on Animal.prototype but keeps this = d." },
      },
      {
        title: 'Fields, static and #private',
        code: `class Counter {
  static created = 0;
  #count = 0;
  constructor() {
    Counter.created++;
  }
  inc() {
    this.#count++;
    return this.#count;
  }
}
const a = new Counter();
const b = new Counter();
a.inc();
console.log(a.inc(), b.inc());
console.log(Counter.created, Object.keys(a).length);`,
        notes: { 3: 'Each instance gets its own #count, invisible to Object.keys.', 2: 'created lives on the class, shared by all instances.' },
      },
    ],
    drills: [
      { code: `function F() {
  this.a = 1;
  return { b: 2 };
}
function G() {
  this.a = 1;
  return 5;
}
console.log(new F().a, new G().a);`, out: ['undefined 1'], why: 'Returning an object replaces the new instance. A primitive return is ignored and the instance is used.' },
      { code: `class K {}
try {
  K();
} catch (e) {
  console.log(e.name);
}`, out: ['TypeError'], why: 'Class constructors refuse to run without new.' },
      { code: `class A {}
class B extends A {
  constructor() {
    this.x = 1;
    super();
  }
}
try {
  new B();
} catch (e) {
  console.log(e.name);
}`, out: ['ReferenceError'], why: 'In a derived class this stays uninitialised until super() returns, so touching it first throws like a TDZ read.' },
      { code: `class T {
  name = 'T';
  arrow = () => this.name;
  method() {
    return this ? this.name : 'lost';
  }
}
const { arrow, method } = new T();
console.log(arrow(), method());`, out: ['T lost'], why: 'The arrow field captured this of the instance when it was created. method is a plain call in a strict class body, so this is undefined.' },
      { code: `function F() {
  return new.target === F ? 'with new' : 'plain call';
}
console.log(new F() instanceof F, F());`, out: ['true plain call'], why: 'new ignores the returned string and gives the instance. In the plain call new.target is undefined.' },
      { code: `class A {
  constructor() {
    console.log(this.describe());
  }
  describe() { return 'A'; }
}
class B extends A {
  name = 'B';
  describe() { return 'B sees ' + this.name; }
}
new B();`, out: ['B sees undefined'], why: "The parent constructor runs first and already calls B's override, but B's fields are only added after super() returns." },
    ],
  },
  {
    id: 'descriptors-proxy',
    track: 'objects',
    title: 'Descriptors, getters & Proxy',
    blurb: 'Control how each property behaves, or intercept the object entirely.',
    pdf: false,
    mdn: [
      ['defineProperty', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/defineProperty'],
      ['Meta programming', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Meta_programming'],
    ],
    lesson: [
      { h: 'Property descriptors', md: "Every property has a descriptor. A **data** property has `value` and `writable`; an **accessor** property has `get` and/or `set`. Both have `enumerable` (shows up in `for…in`, `Object.keys`, JSON) and `configurable` (can be deleted or redefined). Properties made by assignment get `true` for all flags; `Object.defineProperty` defaults every missing flag to `false`." },
      { h: 'Getters and setters', md: "An accessor runs a function on read or write, so a property can be computed (`get fullName()`) or validated (`set age(v)`). A getter without a setter makes the property read-only: writes are ignored in sloppy mode and throw in strict mode." },
      { h: 'Locking objects', md: "`Object.preventExtensions` stops new properties. `Object.seal` also makes every property non-configurable (no delete). `Object.freeze` also makes them read-only. All three are **shallow**: nested objects stay mutable." },
      { h: 'Proxy and Reflect', md: "`new Proxy(target, handler)` wraps an object; the handler's **traps** (`get`, `set`, `has`, `deleteProperty`, …) intercept those operations. `Reflect.get/set/has…` perform the default behaviour, so a trap can add logging or validation and then forward with `Reflect`. Vue 3 reactivity and many validation libraries are built on this." },
    ],
    presets: [
      {
        title: 'defineProperty defaults',
        code: `const user = { name: 'Ana' };
Object.defineProperty(user, 'id', { value: 7 });
const d = Object.getOwnPropertyDescriptor(user, 'id');
console.log(d.writable, d.enumerable, d.configurable);
user.id = 8;
console.log(user.id, Object.keys(user).join(','));
console.log(JSON.stringify(Object.getOwnPropertyDescriptor(user, 'name')));`,
        notes: { 2: 'Every flag not given defaults to false.', 5: 'Not writable: the write is silently ignored in sloppy mode.' },
      },
      {
        title: 'Getter and setter',
        code: `const temp = {
  celsius: 20,
  get fahrenheit() {
    return (this.celsius * 9) / 5 + 32;
  },
  set fahrenheit(f) {
    this.celsius = ((f - 32) * 5) / 9;
  },
};
console.log(temp.fahrenheit);
temp.fahrenheit = 212;
console.log(temp.celsius);`,
        notes: { 10: 'Reading the property calls the getter.', 11: 'Assigning calls the setter, which updates celsius.' },
      },
      {
        title: 'Proxy with Reflect',
        code: `const target = { age: 30 };
const person = new Proxy(target, {
  get(obj, key, receiver) {
    console.log('get ' + String(key));
    return Reflect.get(obj, key, receiver);
  },
  set(obj, key, value) {
    if (typeof value !== 'number') throw new TypeError('age must be a number');
    return Reflect.set(obj, key, value);
  },
});
person.age = 31;
console.log(person.age);
try {
  person.age = 'old';
} catch (e) {
  console.log(e.message);
}
console.log(target.age);`,
        notes: { 12: 'The set trap validates, then Reflect.set does the normal write on target.', 13: 'The get trap logs before the value is returned.' },
      },
    ],
    drills: [
      { code: `const cfg = Object.freeze({ db: { host: 'a' } });
cfg.db.host = 'b';
cfg.db = null;
console.log(cfg.db.host, Object.isFrozen(cfg.db));`, out: ['b false'], why: 'freeze is shallow: cfg.db cannot be replaced, but the nested object is not frozen.' },
      { code: `const s = Object.seal({ a: 1 });
s.a = 2;
s.b = 3;
delete s.a;
console.log(JSON.stringify(s));`, out: ['{"a":2}'], why: 'A sealed object keeps its properties writable but rejects new ones and deletes (silently in sloppy mode).' },
      { code: `'use strict';
const o = {
  get v() {
    return 1;
  },
};
try {
  o.v = 2;
} catch (e) {
  console.log(e.name);
}
console.log(o.v);`, out: ['TypeError', '1'], why: 'An accessor with no setter cannot be assigned; strict mode turns the silent failure into a TypeError.' },
      { code: `const o = {};
Object.defineProperty(o, 'secret', { value: 's', enumerable: false });
o.open = 'o';
console.log(JSON.stringify(o), o.secret, 'secret' in o);`, out: ['{"open":"o"} s true'], why: 'Non-enumerable properties are skipped by JSON.stringify and Object.keys, but they still exist and can be read.' },
      { code: `const withDefault = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : 0),
});
withDefault.a = 5;
console.log(withDefault.a, withDefault.missing);`, out: ['5 0'], why: 'There is no set trap, so the write goes to the target. The get trap returns 0 for keys the target lacks.' },
      { code: `const range = new Proxy({}, {
  has: (t, k) => Number(k) >= 1 && Number(k) <= 10,
});
console.log(5 in range, 11 in range);`, out: ['true false'], why: 'The in operator calls the has trap with the key converted to a string; the trap decides the answer.' },
    ],
  },
  // ───────────────────────── Types ─────────────────────────
  {
    id: 'types-typeof',
    track: 'types',
    title: 'Types & typeof',
    blurb: 'Seven primitives, one object type, and a few typeof surprises.',
    pdf: false,
    mdn: [['typeof', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof']],
    lesson: [
      { h: 'The short version', md: "Values have types; variables do not. There are seven primitive types (`undefined`, `null`, `boolean`, `number`, `bigint`, `string`, `symbol`) and one non-primitive type, **object** (arrays, functions, dates, maps… are all objects)." },
      { h: 'What typeof returns', md: "`typeof` returns one of eight strings: `\"undefined\"`, `\"boolean\"`, `\"number\"`, `\"bigint\"`, `\"string\"`, `\"symbol\"`, `\"object\"`, `\"function\"`. Two surprises: `typeof null` is `\"object\"` (a bug from the first version, kept for compatibility), and callable objects report `\"function\"`. `typeof` on an undeclared name returns `\"undefined\"` instead of throwing (but a name in the TDZ still throws)." },
      { h: 'Better checks', md: "Use `v === null` for null, `Array.isArray(v)` for arrays, `Number.isNaN(v)` for NaN, and `Object.prototype.toString.call(v)` (gives `[object Date]`, `[object Map]`…) when you need the built-in kind. `instanceof` checks the prototype chain and fails across realms (iframes)." },
      { h: 'Wrapper objects', md: "Primitives have no properties, yet `'abc'.length` works: the engine temporarily wraps the primitive in a `String` object (**autoboxing**), reads the property, and throws the wrapper away. That is why assigning `s.x = 1` on a string is lost. `new String('a')` creates a real object, which is truthy and not `===` to the primitive. Avoid it." },
    ],
    presets: [
      {
        title: 'typeof on every type',
        code: `console.log(typeof 42, typeof 'hi', typeof true);
console.log(typeof undefined, typeof 10n, typeof Symbol('s'));
console.log(typeof null, typeof {}, typeof []);
console.log(typeof function () {}, typeof class {});`,
        notes: { 3: 'null and arrays both say "object".', 4: 'Functions and classes are callable objects, reported as "function".' },
      },
      {
        title: 'Precise type checks',
        code: `const tag = (v) => Object.prototype.toString.call(v).slice(8, -1);
console.log(tag(null), tag([]), tag(new Date(0)));
console.log(tag(/x/), tag(new Map()), tag(1n));
console.log(Array.isArray([]), Array.isArray({ length: 0 }));`,
      },
      {
        title: 'Autoboxing',
        code: `const s = 'hello';
console.log(s.length, s.toUpperCase());
s.custom = 1;
console.log(s.custom);
const boxed = new String('hello');
console.log(typeof s, typeof boxed);
console.log(s == boxed, s === boxed);`,
        notes: { 3: 'A temporary String wrapper gets the property and is thrown away at once.', 7: '== unwraps the object to its primitive; === sees two different types.' },
      },
    ],
    drills: [
      { code: `console.log(typeof typeof 1);`, out: ['string'], why: 'typeof always returns a string, so the outer typeof sees "number", a string.' },
      { code: `console.log(typeof Infinity, typeof new Number(1), typeof Number('1'));`, out: ['number object number'], why: 'Infinity is a number value. new Number creates a wrapper object; Number() without new converts and returns a primitive.' },
      { code: `const b = new Boolean(false);
console.log(typeof b, b ? 'truthy' : 'falsy');`, out: ['object truthy'], why: 'Every object is truthy, including a Boolean wrapper holding false.' },
      { code: `const a = Symbol('id');
const b = Symbol('id');
console.log(a === b, a.description, Symbol.for('k') === Symbol.for('k'));`, out: ['false id true'], why: 'Every Symbol() call makes a new unique value; the description is only a label. Symbol.for reads a global registry, so the same key gives the same symbol.' },
      { code: `try {
  console.log(1n + 1);
} catch (e) {
  console.log(e.name);
}
console.log(typeof (2n ** 64n), 5n / 2n === 2n);`, out: ['TypeError', 'bigint true'], why: 'BigInt and Number cannot be mixed in arithmetic. BigInt division truncates toward zero.' },
      { code: `function isObject(v) {
  return typeof v === 'object';
}
console.log(isObject(null), isObject([]), isObject(() => {}));`, out: ['true true false'], why: 'typeof null is "object" and functions report "function", so this check is wrong in both directions. Use v !== null && (typeof v === "object" || typeof v === "function").' },
    ],
  },
  {
    id: 'coercion',
    track: 'types',
    title: 'Coercion',
    blurb: 'How the engine changes one type into another, and when.',
    pdf: true,
    mdn: [
      ['Type coercion', 'https://developer.mozilla.org/en-US/docs/Glossary/Type_coercion'],
      ['Truthy', 'https://developer.mozilla.org/en-US/docs/Glossary/Truthy'],
      ['Falsy', 'https://developer.mozilla.org/en-US/docs/Glossary/Falsy'],
    ],
    lesson: [
      { h: 'Changing one type to another', md: "Coercion is the engine converting a value from one type to another because an operator or statement needs it. You use it all the time, knowingly or not:\n```js\nvar a;\nconsole.log(a);   // undefined\nif (!a) {\n  console.log('a is not initialized so it holds default value: ', a);\n}\n```\nFrom hoisting we know `a` holds `undefined`. `if` needs a boolean, so `undefined` is coerced to `false`, and `!false` is `true`." },
      { h: 'Three conversions', md: "- **ToBoolean**: falsy values are `false`, `0`, `-0`, `0n`, `\"\"`, `null`, `undefined`, `NaN`. Everything else (including `\"0\"`, `[]`, `{}`) is truthy.\n- **ToNumber**: `true`→1, `false`→0, `null`→0, `undefined`→NaN, `\"\"`→0, `\" 12 \"`→12, `\"12px\"`→NaN.\n- **ToString**: `null`→`\"null\"`, `[1,2]`→`\"1,2\"`, `{}`→`\"[object Object]\"`." },
      { h: 'Objects first become primitives', md: "Before an object can become a number or string, the engine calls **ToPrimitive** with a hint. It uses `Symbol.toPrimitive` if present; otherwise for hint \"number\" or \"default\" it tries `valueOf()` then `toString()`, and for hint \"string\" the other way round. Plain objects and arrays return themselves from `valueOf`, so `toString` decides. Dates use hint \"string\" for `+`." },
      { h: 'Operators and associativity', md: "Binary `+` concatenates if either side (after ToPrimitive) is a string; `-`, `*`, `/` and unary `+` always convert to numbers. `<` and `>` convert to numbers unless both sides are strings. Comparisons are evaluated **left to right**, so `3 < 2 < 1` is `(3 < 2) < 1` → `false < 1` → `0 < 1` → `true`. In the same way `false == 1` is `0 == 1`, and `\"3\" == 3` is `3 == 3`." },
    ],
    presets: [
      {
        title: 'if (!a) (from the notes)',
        code: `var a;
console.log(a);
if (!a) {
  console.log('a is not initialized so it holds default value: ', a);
}`,
        notes: { 2: 'Creation phase gave a its default value, undefined.', 3: 'if needs a boolean: undefined is coerced to false, and !false is true.' },
      },
      {
        title: 'The notes, examples 1–5 and 8',
        code: `console.log(false == 1);
console.log(1 < 2 < 3);
console.log(3 < 2 < 1);
console.log('3' == 3);
console.log(false == 0);
console.log(-2 < -1 < 0);`,
        notes: { 1: 'false is coerced to 0: 0 == 1 is false.', 2: '1 < 2 is true; true is coerced to 1; 1 < 3 is true.', 3: '3 < 2 is false; false becomes 0; 0 < 1 is true.', 4: '"3" is coerced to 3.', 6: '-2 < -1 is true; true becomes 1; 1 < 0 is false.' },
      },
      {
        title: 'ToPrimitive: valueOf vs toString',
        code: `const price = {
  amount: 5,
  valueOf() {
    console.log('valueOf called');
    return this.amount;
  },
  toString() {
    console.log('toString called');
    return '$' + this.amount;
  },
};
console.log(price + 1);
console.log(String(price));
console.log(price * 2);`,
        notes: { 12: 'Hint "default": valueOf first, it returns a primitive, so toString is never called.', 13: 'Hint "string": toString first.', 14: 'Hint "number": valueOf first.' },
      },
    ],
    drills: [
      { code: `const vals = [0, '', '0', [], null, NaN];
console.log(vals.map((v) => (v ? 'T' : 'F')).join(''));`, out: ['FFTTFF'], why: 'Only the eight falsy values are false. "0" is a non-empty string and [] is an object, so both are truthy.' },
      { code: `console.log(3 < 2 < 1);
console.log(3 > 2 > 1);`, out: ['true', 'false'], why: 'Left to right: (3 < 2) is false → 0 < 1 is true; (3 > 2) is true → 1 > 1 is false.' },
      { code: `console.log('4' + 2 + 1, 4 + 2 + '1', '4' - 2 + 1);`, out: ['421 61 3'], why: '+ works left to right and switches to concatenation once a string appears. - always converts to numbers.' },
      { code: `console.log(Number(''), Number(' 12 '), Number('12px'), Number(null), Number(undefined), Number([5]));`, out: ['0 12 NaN 0 NaN 5'], why: 'ToNumber trims whitespace, treats the empty string as 0, null as 0, undefined as NaN; [5] becomes "5" through toString first.' },
      { code: `const d = new Date(0);
console.log(typeof (d + 1), typeof (d - 1));`, out: ['string number'], why: 'Dates treat the "default" hint as "string", so + concatenates. - asks for a number and gets the time value.' },
      { code: `console.log(0 || 'fallback', 0 ?? 'nullish', null ?? 'nullish', 1 && 'last');`, out: ['fallback 0 nullish last'], why: '|| and && coerce to boolean only to decide, then return one of the original operands. ?? only skips null and undefined, so 0 is kept.' },
    ],
  },
  {
    id: 'equality',
    track: 'types',
    title: '==, === and Object.is',
    blurb: 'Three ways to compare, and the table that explains them.',
    pdf: true,
    mdn: [['Equality comparisons and sameness', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Equality_comparisons_and_sameness']],
    lesson: [
      { h: 'Three algorithms', md: "- `===` (**strict equality**): different types → `false`; no coercion. `NaN === NaN` is `false`, `+0 === -0` is `true`.\n- `==` (**loose equality**): coerces first, following a fixed set of rules.\n- `Object.is` (**SameValue**): like `===` except `NaN` equals `NaN` and `+0` differs from `-0`.\nA fourth, **SameValueZero**, is used by `includes`, `Map` and `Set`: like `Object.is` but `+0` equals `-0`." },
      { h: 'The == rules', md: "1. Same type: compare like `===`.\n2. `null == undefined` is `true`, and neither equals anything else. (No conversion happens here: it is a special rule. So `null == 0` and `null == false` are `false`.)\n3. Number vs string: the string becomes a number.\n4. A boolean is converted to a number **first**: `true == '1'` → `1 == '1'` → `1 == 1`.\n5. Object vs primitive: the object goes through ToPrimitive.\n6. Two objects: equal only if they are the same object." },
      { h: 'NaN', md: "`NaN == NaN` and `NaN === NaN` are both `false`. NaN means \"not a valid number\" and IEEE 754 defines it as unequal to every value, itself included. To test for it use `Number.isNaN(x)` or `Object.is(x, NaN)`." },
      { h: 'Reading the table', md: "| x | y | `==` | `===` | `Object.is` |\n|---|---|---|---|---|\n| `+0` | `-0` | true | true | **false** |\n| `0` | `false` | true | false | false |\n| `\"\"` | `0` | true | false | false |\n| `\"17\"` | `17` | true | false | false |\n| `[1,2]` | `\"1,2\"` | true | false | false |\n| `null` | `undefined` | true | false | false |\n| `null` | `false` | false | false | false |\n| `NaN` | `NaN` | false | false | **true** |\n\nRule of thumb: use `===`; use `== null` only when you mean \"null or undefined\"." },
    ],
    presets: [
      {
        title: 'Rows from the equality table',
        code: `const show = (v) => (typeof v === 'string' ? '"' + v + '"' : String(v));
const rows = [
  [0, false],
  ['', 0],
  ['17', 17],
  [null, undefined],
  [NaN, NaN],
];
for (const [x, y] of rows) {
  console.log(show(x), show(y), x == y, x === y, Object.is(x, y));
}`,
        notes: { 10: 'Columns: x, y, ==, ===, Object.is — the same as the table in the notes.' },
      },
      {
        title: 'NaN and -0',
        code: `console.log(+0 == -0, +0 === -0, Object.is(+0, -0));
console.log(NaN == NaN, NaN === NaN, Object.is(NaN, NaN));
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));`,
        notes: { 3: 'includes uses SameValueZero (finds NaN); indexOf uses === (never finds it).' },
      },
      {
        title: 'Objects compare by reference',
        code: `const x = { foo: 'bar' };
const y = { foo: 'bar' };
console.log(x == x, x === x, Object.is(x, x));
console.log(x == y, x === y);
console.log(new String('foo') == 'foo', new String('foo') == new String('foo'));
console.log([1, 2] == '1,2');`,
        notes: { 5: 'Object vs primitive: ToPrimitive unwraps it. Two objects: compared by reference only.', 6: '[1, 2] becomes "1,2" through toString.' },
      },
    ],
    drills: [
      { code: `console.log(null == undefined, null === undefined);`, out: ['true false'], why: '== has a special rule that makes null and undefined equal to each other; === sees two different types.' },
      { code: `console.log(null == false, undefined == false, null == 0);`, out: ['false false false'], why: 'null and undefined are only == to each other. They are never converted to a number for ==.' },
      { code: `console.log('1' == true, '2' == true, 'true' == true);`, out: ['true false false'], why: 'The boolean is converted to a number first: true → 1. Then "2" → 2 and "true" → NaN, neither equal to 1.' },
      { code: `const o = { valueOf: () => 42 };
console.log(o == 42, o === 42, o == '42');`, out: ['true false true'], why: '== converts the object with ToPrimitive (valueOf gives 42), then compares 42 with 42 or "42". === never converts.' },
      { code: `console.log(' \\t\\n' == 0, '0' == false, '' == '0');`, out: ['true true false'], why: 'A whitespace-only string becomes 0. false becomes 0 and "0" becomes 0. Two strings are compared as strings, and "" is not "0".' },
      { code: `const m = new Map([[NaN, 'nan'], [0, 'zero']]);
console.log(m.get(NaN), m.get(-0), Object.is(-0, 0));`, out: ['nan zero false'], why: 'Map keys use SameValueZero: NaN matches NaN and -0 matches 0. Object.is still tells -0 and 0 apart.' },
    ],
  },
  {
    id: 'numbers',
    track: 'types',
    title: 'Numbers: IEEE 754',
    blurb: 'One number type, 64-bit floats, and the rounding that comes with it.',
    pdf: false,
    mdn: [['Number.EPSILON', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/EPSILON']],
    lesson: [
      { h: 'One type for all numbers', md: "Every `number` is a 64-bit IEEE 754 double: 1 sign bit, 11 exponent bits, 52 fraction bits. Integers and fractions are the same type. Integers are exact only up to `Number.MAX_SAFE_INTEGER` (2^53 − 1); above that, neighbouring integers can share one representation. For larger integers use `BigInt` (`123n`)." },
      { h: 'Why 0.1 + 0.2 is not 0.3', md: "0.1 and 0.2 have no exact binary form, just as 1/3 has no exact decimal form. Each is stored as the nearest double, and the rounding errors add up: `0.1 + 0.2` is `0.30000000000000004`. Compare with a tolerance: `Math.abs(a - b) < Number.EPSILON` (for values near 1), or work in integer cents." },
      { h: 'Special values', md: "`NaN` (result of invalid maths, unequal to itself), `Infinity` and `-Infinity` (overflow, `1/0`), and `-0` (`-0 === 0` but `1/-0` is `-Infinity`). `Number.isNaN` checks for NaN without coercing; the global `isNaN` converts first, so `isNaN('abc')` is `true`." },
      { h: 'Parsing and bitwise', md: "`Number(s)` converts the whole string or gives NaN; `parseInt`/`parseFloat` read a prefix and stop at the first bad character. Bitwise operators (`|`, `&`, `~`, `<<`) first convert to a 32-bit signed integer, so `x | 0` truncates and wraps large values." },
    ],
    presets: [
      {
        title: '0.1 + 0.2',
        code: `const sum = 0.1 + 0.2;
console.log(sum);
console.log(sum === 0.3);
console.log(Math.abs(sum - 0.3) < Number.EPSILON);
console.log(Number.EPSILON);`,
        notes: { 4: 'Compare within a tolerance instead of exactly.' },
      },
      {
        title: 'The safe integer limit',
        code: `const max = Number.MAX_SAFE_INTEGER;
console.log(max);
console.log(max + 1 === max + 2);
console.log(Number.isSafeInteger(max + 1));
console.log(String(BigInt(max) + 2n));`,
        notes: { 3: '2^53 + 1 cannot be stored, so it rounds to 2^53.', 5: 'BigInt has no size limit.' },
      },
      {
        title: 'Special values',
        code: `console.log(1 / 0, -1 / 0, 0 / 0);
console.log(Number.isNaN('abc'), isNaN('abc'));
console.log(Object.is(-0 * 1, -0), (-0).toString());
console.log((0.1 * 3).toFixed(2), 2 ** 53 + 1);`,
      },
    ],
    drills: [
      { code: `console.log(0.1 * 3, 0.5 + 0.25);`, out: ['0.30000000000000004 0.75'], why: '0.5 and 0.25 are powers of two and stored exactly; 0.1 is not, so multiplying it carries the error.' },
      { code: `console.log(parseInt('08'), parseInt('0x1F'), Number('0x1F'), parseFloat('3.14abc'), Number('3.14abc'));`, out: ['8 31 31 3.14 NaN'], why: 'parseInt and parseFloat read a valid prefix (parseInt understands 0x); Number needs the whole string to be valid.' },
      { code: `console.log(2 ** 32 | 0, 2 ** 31 | 0, ~~3.7, ~~-3.7);`, out: ['0 -2147483648 3 -3'], why: 'Bitwise operators convert to a 32-bit signed integer: 2^32 wraps to 0, 2^31 overflows to the minimum, and fractions are truncated toward zero.' },
      { code: `console.log(Math.round(-2.5), Math.round(2.5), Math.round(-2.6));`, out: ['-2 3 -3'], why: 'Math.round rounds .5 up toward +Infinity, so -2.5 goes to -2, not -3.' },
      { code: `console.log(0.1 + 0.7, (0.1 + 0.7) * 10, Math.floor((0.1 + 0.7) * 10));`, out: ['0.7999999999999999 7.999999999999999 7'], why: 'The sum is slightly below 0.8, the error is scaled by 10, and floor drops it to 7.' },
      { code: `console.log(Number.MIN_VALUE > 0, Number.MAX_VALUE * 2, -Number.MAX_VALUE * 2);`, out: ['true Infinity -Infinity'], why: 'MIN_VALUE is the smallest positive double, not the most negative number. Going past MAX_VALUE overflows to Infinity.' },
    ],
  },
  // ───────────────────────── Async ─────────────────────────
  {
    id: 'event-loop',
    track: 'async',
    title: 'The event loop',
    blurb: 'One stack, two queues, and a strict order between them.',
    pdf: false,
    mdn: [
      ['Execution model', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model'],
      ['Microtask guide', 'https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide'],
    ],
    lesson: [
      { h: 'The short version', md: "The engine has one call stack and runs one piece of code to completion. Waiting is done by the **host** (browser or Node): timers, network and I/O run outside the engine. When they finish, the host puts a callback in a queue. The **event loop** moves callbacks from the queues onto the stack, but only when the stack is empty." },
      { h: 'Tasks and microtasks', md: "There are two kinds of queue:\n- **Task queue** (macrotasks): `setTimeout`, `setInterval`, I/O, UI events.\n- **Microtask queue**: promise reactions (`then`/`catch`/`finally`), `await` continuations, `queueMicrotask`.\nOne loop turn: run **one task** to completion → run **all** microtasks, including ones added meanwhile → (browser may render) → next task. The whole script is the first task." },
      { h: 'What setTimeout(fn, 0) means', md: "The delay is a **minimum**, not a promise. `fn` becomes a task once the time has passed, and runs only after the current code and every queued microtask have finished. A long synchronous loop delays every timer, and a microtask that keeps queueing microtasks can starve the task queue forever." },
      { h: 'Node has one more queue', md: "Node adds `process.nextTick`. Its queue is emptied **before** the promise microtask queue, every time the stack empties. A nextTick queued from inside a promise callback waits until the promise queue is empty. Browsers have no `process`, so this applies only to Node." },
      { h: 'Predicting output', md: "1. Run all synchronous code (including promise executors and code before the first `await`).\n2. Drain microtasks in the order they were queued.\n3. Take the next due timer task, run it, then drain microtasks again.\nRepeat. Timers with shorter delays come first; equal delays run in the order they were set." },
    ],
    presets: [
      {
        title: 'Sync, microtasks, then tasks',
        code: `console.log('sync start');
setTimeout(() => console.log('timeout'), 0);
Promise.resolve()
  .then(() => console.log('promise then'))
  .then(() => console.log('second then'));
queueMicrotask(() => console.log('queueMicrotask'));
console.log('sync end');`,
        notes: { 2: 'The callback goes to the host timer, then to the task queue.', 4: 'Queued as a microtask: runs as soon as the stack is empty.', 5: 'Queued only when the first then finishes, so it runs after queueMicrotask.' },
      },
      {
        title: 'Microtasks between timers',
        code: `setTimeout(() => console.log('timeout 100'), 100);
setTimeout(() => console.log('timeout 0'), 0);
setTimeout(() => {
  console.log('timeout 50');
  Promise.resolve().then(() => console.log('microtask inside timeout 50'));
}, 50);
console.log('sync');`,
        notes: { 5: 'After each task the microtask queue is drained before the next task.' },
      },
      {
        title: 'setInterval ticks',
        code: `let ticks = 0;
const id = setInterval(() => {
  ticks++;
  console.log('tick ' + ticks);
  Promise.resolve().then(() => console.log('microtask after tick ' + ticks));
  if (ticks === 3) clearInterval(id);
}, 100);
console.log('interval scheduled');`,
        notes: { 6: 'Clearing the interval stops further tasks being queued.' },
      },
      {
        title: 'Priority ladder: sync, await, then, timer',
        code: `console.log('1 sync');
setTimeout(() => console.log('6 timeout 0'), 0);
(async () => {
  console.log('2 async function starts (still sync)');
  await null;
  console.log('4 after await (microtask)');
})();
Promise.resolve().then(() => console.log('5 then (microtask)'));
console.log('3 sync end');`,
        notes: {
          4: 'An async function runs synchronously until its first await.',
          5: 'await queues the rest of the function as a microtask, before the then below was queued.',
          8: 'Queued second, so it runs right after the await continuation.',
        },
      },
      {
        title: 'A timer set inside then waits for the whole chain',
        code: `setTimeout(() => console.log('timeout A'), 0);
Promise.resolve()
  .then(() => {
    console.log('then 1');
    setTimeout(() => console.log('timeout B (set inside then)'), 0);
  })
  .then(() => console.log('then 2'));
console.log('sync');`,
        notes: { 5: 'A new task goes to the back of the task queue, behind timeout A.', 7: 'Still a microtask: it runs before either timer.' },
      },
      {
        title: 'Node: process.nextTick jumps the microtask queue',
        code: `console.log('sync');
setTimeout(() => console.log('timeout'), 0);
Promise.resolve().then(() => {
  console.log('promise 1');
  process.nextTick(() => console.log('tick queued inside a promise'));
});
process.nextTick(() => console.log('nextTick 1'));
queueMicrotask(() => console.log('queueMicrotask'));
process.nextTick(() => console.log('nextTick 2'));
console.log('sync end');`,
        notes: {
          5: 'Queued while promise microtasks are running: it waits until that queue is empty.',
          7: 'Node only. The nextTick queue is emptied before any promise microtask.',
          8: 'A promise-queue microtask, like then.',
        },
      },
    ],
    drills: [
      { code: `Promise.resolve().then(() => console.log('promise'));
process.nextTick(() => console.log('nextTick'));
setTimeout(() => console.log('timeout'), 0);
console.log('sync');`, out: ['sync', 'nextTick', 'promise', 'timeout'], why: 'In Node the nextTick queue is emptied before promise microtasks, even though the then was queued first. Timers come last.' },
      { code: `setTimeout(() => console.log('timeout'), 0);
(async () => {
  await null;
  console.log('after await');
})();
console.log('sync');`, out: ['sync', 'after await', 'timeout'], why: 'The code after await is a microtask, so it runs before any timer task.' },
      { code: `setTimeout(() => console.log('A'), 0);
console.log('B');
queueMicrotask(() => console.log('C'));`, out: ['B', 'C', 'A'], why: 'Synchronous code first, then the microtask queue, then the timer task.' },
      { code: `setTimeout(() => console.log('timeout'), 0);
queueMicrotask(() => {
  console.log('micro 1');
  queueMicrotask(() => console.log('micro 2'));
});`, out: ['micro 1', 'micro 2', 'timeout'], why: 'The microtask queue is drained completely, including microtasks added while draining, before any task runs.' },
      { code: `setTimeout(() => {
  console.log('t1');
  queueMicrotask(() => console.log('m1'));
}, 0);
setTimeout(() => console.log('t2'), 0);`, out: ['t1', 'm1', 't2'], why: 'After the first timer task, its microtask runs before the event loop takes the second task.' },
      { code: `console.log('a');
new Promise((resolve) => {
  console.log('b');
  setTimeout(resolve, 0);
}).then(() => console.log('c'));
Promise.resolve().then(() => console.log('d'));
console.log('e');`, out: ['a', 'b', 'e', 'd', 'c'], why: 'The executor runs synchronously. d is queued at once; c can only be queued after the timer task resolves the first promise.' },
      { code: `setTimeout(() => console.log('20'), 20);
setTimeout(() => console.log('0'), 0);
setTimeout(() => console.log('10'), 10);`, out: ['0', '10', '20'], why: 'Timers become tasks when their delay has passed, so shorter delays run first regardless of the order they were set.' },
      { code: `Promise.resolve()
  .then(() => console.log('a1'))
  .then(() => console.log('a2'));
Promise.resolve()
  .then(() => console.log('b1'))
  .then(() => console.log('b2'));`, out: ['a1', 'b1', 'a2', 'b2'], why: 'a2 is only queued when a1 finishes, and by then b1 is already waiting in the queue, so the chains interleave.' },
    ],
  },
  {
    id: 'promises',
    track: 'async',
    title: 'Promises',
    blurb: 'A value that will exist later, and how chains pass it along.',
    pdf: false,
    mdn: [['Using promises', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises']],
    lesson: [
      { h: 'The short version', md: "A promise is an object for a result that is not ready yet. It starts **pending** and settles once, to **fulfilled** (with a value) or **rejected** (with a reason). After that it never changes; later `resolve`/`reject` calls are ignored. The executor passed to `new Promise` runs synchronously." },
      { h: 'Chaining', md: "`then(onOk, onFail)` returns a **new** promise. Whatever the handler returns fulfils it; whatever it throws rejects it; if it returns a promise, the new one follows that promise. Handlers always run as microtasks, never during the `then` call. `catch(f)` is `then(undefined, f)`, and after it the chain continues as fulfilled. `finally(f)` runs `f` with no argument and passes the original value or error through." },
      { h: 'Combinators', md: "- `Promise.all`: all values in order; rejects as soon as **one** rejects (fail-fast; the others keep running).\n- `Promise.allSettled`: waits for all, never rejects, gives `{ status, value | reason }`.\n- `Promise.race`: settles like the **first** to settle.\n- `Promise.any`: first to **fulfil**; rejects with `AggregateError` only if all reject." },
      { h: 'Write Promise.all', md: "Keep a results array and a counter. Wrap every input in `Promise.resolve` (inputs may be plain values), store each value at its own index, resolve when the counter reaches zero, and pass `reject` straight through so the first failure wins. Remember the empty-array case: it resolves immediately with `[]`." },
    ],
    presets: [
      {
        title: 'A chain with an error',
        code: `new Promise((resolve) => {
  console.log('executor runs now');
  setTimeout(() => resolve(1), 100);
})
  .then((v) => {
    console.log('got ' + v);
    return v + 1;
  })
  .then((v) => {
    console.log('got ' + v);
    throw new Error('boom');
  })
  .then(() => console.log('skipped'))
  .catch((e) => {
    console.log('caught ' + e.message);
    return 'recovered';
  })
  .finally(() => console.log('finally'))
  .then((v) => console.log(v));`,
        notes: { 2: 'The executor is synchronous.', 11: 'Throwing rejects the promise returned by this then.', 13: 'A rejected promise skips fulfilment handlers.', 18: 'finally passes "recovered" through unchanged.' },
      },
      {
        title: 'Write Promise.all',
        code: `function all(promises) {
  return new Promise((resolve, reject) => {
    const results = [];
    let left = promises.length;
    if (left === 0) resolve(results);
    promises.forEach((p, i) => {
      Promise.resolve(p).then((value) => {
        results[i] = value;
        left--;
        if (left === 0) resolve(results);
      }, reject);
    });
  });
}
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
all([wait(200, 'slow'), wait(50, 'fast'), 42]).then((r) => console.log(r.join(',')));
all([wait(50, 'ok'), Promise.reject(new Error('fail'))]).catch((e) => console.log(e.message));`,
        notes: { 8: 'Store by index, not by finishing order, so results keep the input order.', 11: 'The first rejection rejects the whole thing; later results are ignored.' },
      },
      {
        title: 'race, any, allSettled',
        code: `const wait = (ms, v, fail) =>
  new Promise((res, rej) => setTimeout(() => (fail ? rej(new Error(v)) : res(v)), ms));
Promise.race([wait(100, 'slow'), wait(50, 'fast')]).then((v) => console.log('race: ' + v));
Promise.any([wait(30, 'x', true), wait(60, 'y')]).then((v) => console.log('any: ' + v));
Promise.allSettled([wait(10, 'a'), wait(20, 'b', true)]).then((r) =>
  console.log('allSettled: ' + r.map((x) => x.status).join(','))
);`,
      },
    ],
    drills: [
      { code: `Promise.resolve(1)
  .then((x) => x + 1)
  .then((x) => {
    throw x * 10;
  })
  .catch((x) => x + 1)
  .then((x) => console.log(x));`, out: ['21'], why: 'Return values flow down the chain; the thrown 20 becomes the rejection reason; catch returns 21, which fulfils the next promise.' },
      { code: `Promise.reject(new Error('a'))
  .catch(() => 'b')
  .then((v) => console.log(v))
  .catch(() => console.log('never'));`, out: ['b'], why: 'catch handles the rejection and returns a value, so the chain continues as fulfilled.' },
      { code: `Promise.resolve('value')
  .finally(() => 'ignored')
  .then((v) => console.log(v));
Promise.reject(new Error('err'))
  .finally(() => console.log('cleanup'))
  .catch((e) => console.log(e.message));`, out: ['cleanup', 'value', 'err'], why: "finally's return value is ignored and the original value or error passes through. Both finally handlers run in the first microtask round; the pass-through takes extra ticks." },
      { code: `const wait = (ms, v) => new Promise((r) => setTimeout(() => { console.log('done ' + v); r(v); }, ms));
Promise.all([wait(50, 'a'), Promise.reject(new Error('fast fail')), wait(10, 'b')])
  .then(() => console.log('all ok'))
  .catch((e) => console.log(e.message));`, out: ['fast fail', 'done b', 'done a'], why: 'Promise.all rejects as soon as one input rejects, but it cannot cancel the others: their timers still fire.' },
      { code: `const p1 = new Promise((r) => r(Promise.resolve('inner')));
const p2 = Promise.resolve('outer');
p1.then(console.log);
p2.then(console.log);`, out: ['outer', 'inner'], why: 'Resolving with a promise does not settle p1 at once: the engine needs two extra microtasks to adopt the inner promise, so p2 wins.' },
      { code: `Promise.any([Promise.reject(new Error('x')), Promise.reject(new Error('y'))])
  .catch((e) => console.log(e.name, e.errors.length));`, out: ['AggregateError 2'], why: 'any rejects only when every input rejects, collecting all the reasons in an AggregateError.' },
    ],
  },
  {
    id: 'async-await',
    track: 'async',
    title: 'async / await',
    blurb: 'Promise code that reads top to bottom.',
    pdf: false,
    mdn: [['async function', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function']],
    lesson: [
      { h: 'The short version', md: "An `async` function always returns a promise: `return x` fulfils it with `x`, `throw e` rejects it. Inside, `await p` pauses **this function** until `p` settles, then continues with the value (or throws the rejection). The thread is not blocked: while the function is paused, other code runs." },
      { h: 'What happens at await', md: "Code before the first `await` runs synchronously, as part of the call. At `await`, the function's execution context is taken off the stack and saved. When the awaited promise settles, the rest of the function is queued as a **microtask** and its context is put back on the stack. Even `await 1` waits at least one microtask." },
      { h: 'Errors', md: "A rejected `await` throws at that line, so `try/catch/finally` work as in synchronous code. Watch for `return promise` inside `try`: the function returns before the promise settles, so the `catch` never sees the error. Use `return await promise` there." },
      { h: 'Sequential vs parallel', md: "`await a(); await b();` runs one after the other. To run them at the same time, start both first: `await Promise.all([a(), b()])`. `forEach` ignores the promises its callback returns, so `arr.forEach(async …)` does not wait; use `for…of` with `await` (sequential) or `Promise.all(arr.map(…))` (parallel)." },
      { h: 'Top-level await', md: "Outside a function, `await` only works in an **ES module** (`<script type=\"module\">`, `.mjs`, or the browser console). There it pauses the **whole module**: the global execution context leaves the call stack, callbacks that are already queued run, and the rest of the file continues when the promise settles. Module code is also strict, top-level `this` is `undefined`, and top-level `var` does not become a property of `window`. The Engine room treats any snippet with top-level `await` as a module." },
    ],
    presets: [
      {
        title: 'Where the function pauses',
        code: `async function task() {
  console.log('task: before await');
  const v = await 'value';
  console.log('task: after await, got ' + v);
  return 'done';
}
console.log('script start');
task().then((r) => console.log('task result: ' + r));
console.log('script end');`,
        notes: { 2: 'Runs synchronously inside the call.', 3: 'The context of task is saved and popped; the caller continues.', 4: 'Resumed from the microtask queue after the script finished.' },
      },
      {
        title: 'Sequential vs parallel',
        code: `const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
async function sequential() {
  const a = await wait(100, 'a');
  const b = await wait(100, 'b');
  return a + b;
}
async function parallel() {
  const [c, d] = await Promise.all([wait(100, 'c'), wait(100, 'd')]);
  return c + d;
}
sequential().then((r) => console.log('sequential: ' + r));
parallel().then((r) => console.log('parallel: ' + r));`,
        notes: { 4: 'The second timer starts only after the first one finished: about 200 ms in total.', 8: 'Both timers start together: about 100 ms.' },
      },
      {
        title: 'try / catch / finally',
        code: `async function load(ok) {
  await null;
  if (!ok) throw new Error('load failed');
  return 'data';
}
async function main() {
  try {
    console.log(await load(true));
    console.log(await load(false));
  } catch (e) {
    console.log('caught: ' + e.message);
  } finally {
    console.log('cleanup');
  }
}
main();`,
        notes: { 9: 'The rejected promise makes await throw on this line.' },
      },
      {
        title: 'Top-level await (module)',
        browser: true, // a module: compared with this output (Node running it as an ES module agrees), not with a plain script
        out: ['sync', 'micro', 'after await', 'timeout'],
        code: `setTimeout(() => console.log('timeout'), 0);
Promise.resolve().then(() => console.log('micro'));
console.log('sync');
await null;
console.log('after await');`,
        notes: { 4: 'The whole module pauses: the global context leaves the stack and the queued microtask runs first.', 5: 'The module resumes as a microtask, still before the timer task.' },
      },
    ],
    drills: [
      { browser: true, code: `console.log('A');
const v = await new Promise((r) => setTimeout(() => r('B'), 0));
console.log(v);
queueMicrotask(() => console.log('C'));
console.log('D');`, out: ['A', 'B', 'D', 'C'], why: "A top-level await pauses the whole module until the timer resolves the promise, so 'B' prints next. After that the module runs on synchronously: 'D' prints before the microtask 'C'." },
      { code: `async function f() {
  return 1;
}
const p = f();
console.log(p instanceof Promise);
p.then((v) => console.log(v));`, out: ['true', '1'], why: 'An async function always returns a promise; the returned 1 becomes its value, delivered in a microtask.' },
      { code: `async function f() {
  console.log('f1');
  await undefined;
  console.log('f2');
}
setTimeout(() => console.log('timeout'), 0);
f();
Promise.resolve().then(() => console.log('then'));
console.log('sync');`, out: ['f1', 'sync', 'f2', 'then', 'timeout'], why: 'f1 runs during the call. The continuation after await is queued before the then callback, and both microtasks run before the timer task.' },
      { code: `const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function run() {
  [30, 10].forEach(async (ms) => {
    await wait(ms);
    console.log('waited ' + ms);
  });
  console.log('forEach returned');
}
run();`, out: ['forEach returned', 'waited 10', 'waited 30'], why: 'forEach starts both async callbacks and ignores the promises they return, so it finishes at once and the timers finish in delay order.' },
      { code: `const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function run() {
  for (const ms of [30, 10]) {
    await wait(ms);
    console.log('waited ' + ms);
  }
  console.log('loop done');
}
run();`, out: ['waited 30', 'waited 10', 'loop done'], why: 'await inside for…of pauses the whole function, so the second wait only starts after the first finished.' },
      { code: `async function fail() {
  throw new Error('nope');
}
async function main() {
  try {
    return fail();
  } catch (e) {
    return 'caught';
  }
}
main().then((v) => console.log(v), (e) => console.log('rejected: ' + e.message));`, out: ['rejected: nope'], why: 'return fail() hands back the promise without awaiting it, so the try block is already left when it rejects. return await fail() would be caught.' },
      { code: `async function a() {
  return 'a';
}
async function b() {
  return Promise.resolve('b');
}
b().then(console.log);
a().then(console.log);`, out: ['a', 'b'], why: "Returning a promise from an async function makes its own promise adopt it, which costs extra microtasks, so a's plain value arrives first." },
    ],
  },
  {
    id: 'generators',
    track: 'async',
    title: 'Generators & iterators',
    blurb: 'Functions that pause at yield and resume on next().',
    pdf: false,
    mdn: [['Iterators and generators', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Iterators_and_generators']],
    lesson: [
      { h: 'The iterator protocol', md: "An **iterator** is an object with `next()` that returns `{ value, done }`. An **iterable** has a `[Symbol.iterator]()` method that returns an iterator. `for…of`, spread `[...x]`, destructuring, `Array.from` and `Promise.all` all use this protocol, which is why they work on arrays, strings, Maps, Sets and your own objects." },
      { h: 'Generators pause', md: "Calling a `function*` runs **nothing**; it returns a generator object (an iterator). Each `next()` runs the body until the next `yield`, then the generator's execution context is taken off the call stack **with its variables kept**. The next `next()` puts it back and continues from that point. `return` gives `{ value, done: true }`; `for…of` and spread ignore that final value." },
      { h: 'Two-way communication', md: "`gen.next(x)` resumes the generator and makes the paused `yield` expression evaluate to `x`. The first `next()` only starts the body, so the value passed to it is lost. `gen.return(v)` finishes the generator (running `finally` blocks), and `gen.throw(e)` throws `e` at the paused `yield`." },
      { h: 'Why they matter', md: "Generators make lazy and infinite sequences cheap (values are computed only when asked), and `yield*` delegates to another iterable. Pausing a function and resuming it later from a promise callback is also how `async/await` works under the hood; before ES2017 libraries like `co` built it from generators." },
      { h: 'Async generators and for await', md: "`async function*` is both at once: `next()` returns a **promise** of `{ value, done }`, and inside the body you can `await`. A `yield`ed value is awaited first, so yielding a promise hands out its result. `for await…of` calls `[Symbol.asyncIterator]()` (or wraps a plain iterable, awaiting each value) and awaits every `next()`, so each item can arrive later: pages of an API, lines of a stream. Leaving the loop early with `break`, `return` or an error calls the iterator's `return()`, which runs the generator's `finally` blocks." },
    ],
    presets: [
      {
        title: 'Pause and resume',
        code: `function* steps() {
  console.log('start');
  yield 1;
  console.log('after first yield');
  yield 2;
  console.log('ending');
  return 3;
}
const gen = steps();
console.log('created, nothing ran yet');
console.log(JSON.stringify(gen.next()));
console.log(JSON.stringify(gen.next()));
console.log(JSON.stringify(gen.next()));
console.log(JSON.stringify(gen.next()));`,
        notes: { 9: 'Calling the generator function only creates the generator object.', 3: 'The context is saved and popped here; the caller receives { value: 1, done: false }.', 14: 'After return the generator stays finished.' },
      },
      {
        title: 'Two-way: next(value)',
        code: `function* conversation() {
  const name = yield 'What is your name?';
  const hobby = yield 'Hi ' + name + ', hobby?';
  return name + ' likes ' + hobby;
}
const talk = conversation();
console.log(talk.next().value);
console.log(talk.next('Ana').value);
console.log(talk.next('chess').value);`,
        notes: { 8: "'Ana' becomes the result of the first yield expression.", 9: "'chess' becomes the result of the second yield." },
      },
      {
        title: 'A custom iterable',
        code: `const range = {
  from: 1,
  to: 4,
  [Symbol.iterator]() {
    let current = this.from;
    const last = this.to;
    return {
      next: () =>
        current <= last ? { value: current++, done: false } : { value: undefined, done: true },
    };
  },
};
for (const n of range) console.log(n);
console.log([...range].join(','));`,
        notes: { 13: 'for…of calls [Symbol.iterator]() once, then next() until done is true.' },
      },
      {
        title: 'Async generator + for await',
        code: `async function* pages() {
  for (let page = 1; page <= 2; page++) {
    await new Promise((r) => setTimeout(r, 100)); // pretend this is fetch()
    yield \`page \${page}\`;
  }
}
(async () => {
  for await (const p of pages()) console.log(p);
  console.log('all pages read');
})();
console.log('sync code runs first');`,
        notes: {
          3: 'await pauses pages(): its frame leaves the stack while the timer waits in Web APIs.',
          4: 'yield settles the promise that next() returned; for await receives the value.',
          8: 'for await calls next() and awaits the promise it returns, once per item.',
        },
      },
    ],
    drills: [
      { code: `function* g() {
  yield 1;
  yield 2;
  return 3;
}
console.log([...g()].join(','));`, out: ['1,2'], why: 'Spread stops when done is true and ignores the value that comes with it, so the returned 3 is dropped.' },
      { code: `function* g() {
  const x = yield 1;
  console.log('x = ' + x);
}
const it = g();
it.next('lost');
it.next('kept');`, out: ['x = kept'], why: 'The first next() only runs up to the first yield, so its argument has no yield to go to. The second next() supplies the value of that yield.' },
      { code: `function* naturals() {
  let n = 1;
  while (true) yield n++;
}
const out = [];
for (const n of naturals()) {
  if (n > 3) break;
  out.push(n);
}
console.log(out.join(','));`, out: ['1,2,3'], why: 'The infinite generator is lazy: it computes a value only when for…of asks, and break stops asking.' },
      { code: `function* g() {
  try {
    yield 1;
    yield 2;
  } finally {
    console.log('cleanup');
  }
}
const it = g();
it.next();
console.log(JSON.stringify(it.return('stop')));`, out: ['cleanup', '{"value":"stop","done":true}'], why: 'return() resumes the paused generator as if a return statement were at the yield, so the finally block runs first.' },
      { code: `function* g() {
  while (true) {
    try {
      yield 'ok';
    } catch (e) {
      console.log('caught ' + e);
    }
  }
}
const it = g();
it.next();
console.log(it.throw('bad').value);`, out: ['caught bad', 'ok'], why: 'throw() raises the error at the paused yield; the generator catches it, loops and yields again, and that value is returned.' },
      { code: `function* inner() {
  yield 'a';
  yield 'b';
  return 'r';
}
function* outer() {
  const r = yield* inner();
  yield r;
}
console.log([...outer()].join(','));`, out: ['a,b,r'], why: "yield* passes inner's yields through, and evaluates to inner's return value, which outer then yields itself." },
      { code: `async function* g() {
  console.log('start');
  yield 1;
}
g().next().then((r) => console.log(r.value));
console.log('sync');`, out: ['start', 'sync', '1'], why: "next() runs the body right away, up to the first yield, so 'start' prints first. But an async generator's next() returns a promise, and its then callback is a microtask: it runs after the synchronous 'sync'." },
      { code: `async function* g() {
  try {
    yield 'a';
    yield 'b';
  } finally {
    console.log('closed');
  }
}
(async () => {
  for await (const x of g()) {
    console.log(x);
    break;
  }
  console.log('after loop');
})();`, out: ['a', 'closed', 'after loop'], why: "break leaves the loop early, so for await calls the generator's return() and waits for it: the paused generator finishes through its finally block before the code after the loop runs." },
      { code: `(async () => {
  for await (const v of [Promise.resolve('x'), 'y']) console.log(v);
})();
console.log('z');`, out: ['z', 'x', 'y'], why: "for await also takes a plain array: it awaits each value in turn, so the promise gives its result 'x'. Every item waits at least one microtask, which is why the synchronous 'z' prints first." },
    ],
  },
  {
    id: 'memory',
    track: 'async',
    title: 'Memory & garbage collection',
    blurb: 'What stays alive is whatever is still reachable.',
    pdf: false,
    mdn: [['Memory management', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management']],
    lesson: [
      { h: 'The short version', md: "The engine allocates memory when you create values and frees it automatically. The garbage collector keeps everything **reachable** from the roots (the global object, every context on the call stack, queued callbacks) and frees the rest. You never free memory yourself; you only stop referring to things." },
      { h: 'Mark and sweep', md: "Modern engines mark every value reachable from the roots, following references, then sweep the unmarked ones. So reference cycles are not a problem: two objects pointing at each other are freed together once nothing reachable points at them. When the collector runs is up to the engine, so it cannot be observed deterministically." },
      { h: 'Closures keep environments alive', md: "A popped execution context normally leaves nothing behind. But if a function created inside it is still reachable, that function's environment (and everything in it) stays alive. Setting the last reference to the function to `null` makes the whole environment unreachable." },
      { h: 'Common leaks', md: "Leaks are values that are still reachable but no longer needed: accidental globals, timers and intervals never cleared (their callbacks and everything they close over stay alive), event listeners never removed, caches and `Map`s that only grow, detached DOM nodes held in variables. `WeakMap`/`WeakSet` hold their keys weakly, so an entry does not keep its key object alive." },
    ],
    presets: [
      {
        title: 'Closure keeps, null releases',
        code: `function makeHolder() {
  const big = { data: 'large payload' };
  return function read() {
    return big.data;
  };
}
let reader = makeHolder();
console.log(reader());
reader = null;
console.log('reader is ' + reader + ': the environment holding big is unreachable');`,
        notes: { 7: "makeHolder's context is popped, but its environment with big is kept alive by read.", 9: 'The last reference to read is gone, so read and the environment it kept can be collected.' },
      },
      {
        title: 'WeakMap entries',
        code: `const meta = new WeakMap();
function tag(obj, label) {
  meta.set(obj, label);
}
let user = { name: 'Ana' };
tag(user, 'admin');
console.log(meta.get(user), meta.has(user));
user = null;
console.log('only the WeakMap refers to the object, so the GC may drop the entry');`,
        notes: { 8: 'A WeakMap does not keep its keys alive; a Map would.' },
      },
      {
        title: 'Clear your intervals',
        code: `let cache = { items: [1, 2, 3] };
let runs = 0;
const id = setInterval(() => {
  runs++;
  console.log('interval still holds cache: ' + cache.items.length);
  if (runs === 2) {
    clearInterval(id);
    cache = null;
    console.log('cleared: callback and cache can be collected');
  }
}, 100);`,
        notes: { 3: 'While the interval is active, the host holds its callback, and the callback reaches cache.', 7: 'Once cleared, nothing refers to the callback anymore.' },
      },
    ],
    drills: [
      { code: `let a = { v: 1 };
const b = a;
a = null;
console.log(b.v);`, out: ['1'], why: 'Setting a to null removes one reference; the object is still reachable through b, so it stays alive.' },
      { code: `const m = new Map();
let key = { id: 1 };
m.set(key, 'data');
key = null;
console.log(m.size, [...m.keys()][0].id);`, out: ['1 1'], why: 'A Map holds its keys strongly, so the object is still reachable through the map. This is how caches leak.' },
      { code: `const wm = new WeakMap();
try {
  wm.set('str', 1);
} catch (e) {
  console.log(e.name);
}
const k = {};
wm.set(k, 1);
console.log(wm.has(k), typeof wm.size);`, out: ['TypeError', 'true undefined'], why: 'WeakMap keys must be objects (or non-registered symbols). It has no size and cannot be iterated, because entries may vanish at any time.' },
      { code: `const list = [{ a: 1 }, { a: 2 }, { a: 3 }];
const keep = list[2];
list.length = 0;
console.log(list.length, keep.a);`, out: ['0 3'], why: 'Truncating the array drops its references; the first two objects become unreachable, but the third is still referenced by keep.' },
      { code: `function make() {
  let count = 0;
  return () => ++count;
}
const f = make();
f();
f();
console.log(f());`, out: ['3'], why: "make's context is long gone, but its environment stays reachable through f, so count survives between calls." },
      { code: `let n = 0;
const id = setInterval(() => {
  n++;
  if (n === 3) {
    clearInterval(id);
    console.log('stopped at ' + n);
  }
}, 10);
setTimeout(() => console.log('n is still ' + n), 100);`, out: ['stopped at 3', 'n is still 3'], why: 'After clearInterval no more ticks are queued, so the callback never runs again and can be collected.' },
    ],
  },
];

for (const m of CORE_MODULES) m.presets.push(...(PRESETS_MORE[m.id] || []));
