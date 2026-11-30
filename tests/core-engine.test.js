// JS Core Engine room (src/core/engine): the recorded run must print exactly what a real engine prints, for every
// snippet the app ships (weird parts, module presets, drills), and the trace must show the mechanisms it teaches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { format } from 'node:util';
import { execFileSync } from 'node:child_process';
import { traceCode } from '../src/core/engine/run.js';
import { CORE_MODULES } from '../src/content/core/modules.js';
import { WEIRD } from '../src/content/core/weird.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function native(code) {
  // nextTick order depends on where code runs: from inside a promise job (this test) Node drains promises first, so run
  // those snippets as a plain script, the way a learner would
  if (code.includes('process.nextTick')) return execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trimEnd().split('\n');
  const lines = [];
  const log = (...a) => lines.push(format(...a));
  try {
    new Function('console', code)({ log, info: log, warn: log, error: log });
  } catch (e) {
    lines.push(`Uncaught ${e.name}: ${e.message}`);
  }
  return lines;
}
const stepsWhere = (t, pred) => t.steps.filter(pred);
const frames = (s) => [...s.stack, ...s.heap];

test('the PDF closure: doThing returns, its environment stays in memory, callIt finds input1 through it', () => {
  const t = traceCode('function doThing() {\n  var input1 = "Hello";\n  return function (input2) {\n    console.log(input1 + " " + input2);\n  };\n}\nvar callIt = doThing();\ncallIt("World");');
  assert.deepEqual(t.output, ['Hello World']);
  const kept = stepsWhere(t, (s) => s.heap.some((f) => f.name === 'doThing()' && f.tone === 'kept'));
  assert.ok(kept.length > 0, 'doThing env is kept after it returns');
  const inner = t.steps.find((s) => s.stack.some((f) => f.outer.startsWith('doThing()')));
  assert.ok(inner, 'the inner frame’s outer environment is doThing’s');
});

test('the PDF hoisting: creation phase stores b whole and a as undefined before line 1 runs', () => {
  const t = traceCode("b();\nconsole.log(a);\nfunction b() {\n  console.log('b is called');\n}\nvar a = 'hello world';\nconsole.log(a);");
  assert.deepEqual(t.output, ['b is called', 'undefined', 'hello world']);
  const hoist = stepsWhere(t, (s) => s.kind === 'hoist');
  assert.equal(hoist.length, 2);
  const g = hoist.at(-1).stack[0].vars;
  assert.deepEqual(g.map((v) => v.slice(0, 3)), [['b', 'ƒ b()', 'fn'], ['a', 'undefined', 'undef']]);
});

test('let in the temporal dead zone shows as uninitialized', () => {
  const t = traceCode('console.log(typeof x === "undefined" ? 1 : 2);\nlet y = 1;\n{\n  try { console.log(z); } catch (e) { console.log(e.name); }\n  let z = 2;\n}');
  assert.deepEqual(t.output, ['1', 'ReferenceError']);
  assert.ok(t.steps.some((s) => frames(s).some((f) => f.vars.some(([n, , k]) => n === 'z' && k === 'tdz'))));
});

test('event loop: sync, then every microtask, then one task; queues are visible', () => {
  const t = traceCode("console.log('1');\nsetTimeout(() => console.log('2'), 0);\nPromise.resolve().then(() => console.log('3'));\nconsole.log('4');");
  assert.deepEqual(t.output, ['1', '4', '3', '2']);
  assert.ok(t.steps.some((s) => s.micro.length && s.apis.length), 'a microtask and a timer wait at the same time');
  assert.ok(t.steps.some((s) => s.kind === 'task' && s.ring));
});

test('async/await: the paused function waits in memory and resumes from the microtask queue', () => {
  const t = traceCode("async function a() { console.log('a1'); await null; console.log('a2'); }\nconsole.log('s');\na();\nPromise.resolve().then(() => console.log('p'));\nconsole.log('e');");
  assert.deepEqual(t.output, ['s', 'a1', 'e', 'a2', 'p']);
  assert.ok(t.steps.some((s) => s.heap.some((f) => f.tone === 'paused' && f.name === 'a()')));
  assert.ok(t.steps.some((s) => s.kind === 'resume'));
});

test('this: method call, extracted call in strict mode, arrow, new', () => {
  const t = traceCode("'use strict';\nconst o = { n: 'o', who() { return this?.n; } };\nconst f = o.who;\nconsole.log(o.who(), f());\nfunction P() { this.v = 1; }\nconsole.log(new P().v);");
  assert.deepEqual(t.output, ['o undefined', '1']);
  const thisOf = (name) => t.steps.filter((s) => s.kind === 'enter').map((s) => s.stack.at(-1)).filter((f) => f.name === name).map((f) => f.this);
  assert.match(thisOf('who()')[0], /#\d+ \{n:/);
  assert.equal(thisOf('who()')[1], 'undefined');
  assert.match(thisOf('P()')[0], /^new object/);
});

test('generators pause at yield and keep their variables', () => {
  const t = traceCode('function* g() { let i = 0; while (true) { const x = yield i++; if (x) i = x; } }\nconst it = g();\nconsole.log(it.next().value, it.next().value, it.next(10).value);');
  assert.deepEqual(t.output, ['0 1 10']);
  assert.ok(t.steps.some((s) => s.heap.some((f) => f.tone === 'paused' && f.note === 'paused at yield')));
});

test('memory: an environment kept by a closure is freed once nothing can reach it', () => {
  const t = traceCode('function make() { let big = [1, 2, 3]; return () => big.length; }\nlet f = make();\nconsole.log(f());\nf = null;\nconsole.log("done");');
  assert.deepEqual(t.output, ['3', 'done']);
  assert.ok(t.steps.some((s) => s.kind === 'gc'));
});

test('two anonymous closures: each variable names the scope its own function closes over', () => {
  const t = traceCode('function make() { let n = 0; return function () { return ++n; }; }\nconst a = make();\nconst b = make();\nconsole.log(a(), b());');
  const s = t.steps.findLast((x) => x.heap.filter((e) => e.tone === 'kept').length === 2);
  const g = s.heap.find((e) => e.tone === 'global');
  const home = (name) => g.vars.find((v) => v[0] === name)[4];
  assert.deepEqual([home('a'), home('b')], s.heap.filter((e) => e.tone === 'kept').map((e) => e.id));
});

test('3D camera: the default view is the old isometric formula; any turn draws finite faces and labels', async () => {
  const { P, setCamera, block, C30, U } = await import('../src/components/core/iso/iso.js');
  for (const [x, y, z] of [[1, 2, 3], [-4, 0.5, 0], [7, 7, 1.2]]) {
    const [a, b] = P(x, y, z);
    assert.ok(Math.abs(a - (x - y) * C30 * U) < 1e-9 && Math.abs(b - ((x + y) * 0.5 * U - z * U)) < 1e-9, `P(${x},${y},${z})`);
  }
  for (const yaw of [0, 90, 135, 200, 315]) {
    setCamera(yaw, 60);
    const svg = block({ x: 0, y: 0, z: 0, w: 2, d: 1, h: 1, op: 1, face: 'call', top: 'f', shadow: true }, 't');
    setCamera();
    assert.ok(!/NaN|Infinity/.test(svg), `yaw ${yaw}`);
  }
  assert.ok(Math.abs(P(1, 0, 0)[0] - C30 * U) < 1e-9, 'the default camera is back');
});

test('prototype chain is shown on the objects panel', () => {
  const t = traceCode('class Animal { speak() { return "..."; } }\nclass Dog extends Animal {}\nconst d = new Dog();\nconsole.log(d.speak());');
  const obj = t.steps.at(-1).objects.find((o) => o.label === 'Dog');
  assert.deepEqual(obj.proto, ['Dog.prototype', 'Animal.prototype', 'Object.prototype', 'null']);
});

test('syntax errors come back as the engine’s own message', () => {
  const t = traceCode('let = ;');
  assert.match(t.error, /SyntaxError/);
});

test('every shipped snippet prints exactly what Node prints (weird parts, presets, drills)', async () => {
  const corpus = [
    ...WEIRD.map((w) => [`weird:${w.id}`, w.code]),
    ...CORE_MODULES.flatMap((m) => [
      ...m.presets.map((p, i) => [`${m.id}:preset${i}`, p.code, p.browser && p.out]),
      ...m.drills.map((d, i) => [`${m.id}:drill${i}`, d.code, d.browser && d.out]),
    ]),
  ];
  // browser-only snippets (window, top-level var on the global object) are checked against their shipped output
  // the nextTick snippets run in a child process (blocking); do them before any in-process timer exists, or timers from
  // different snippets expire together and fire out of order
  const ticks = new Map(corpus.filter(([, code]) => code.includes('process.nextTick')).map(([, code]) => [code, native(code)]));
  const nativeOut = corpus.map(([, code, browserOut]) => browserOut || ticks.get(code) || native(code));
  await sleep(1600); // every snippet's timers are ≤ 1000 ms
  const bad = [];
  corpus.forEach(([id, code], i) => {
    const t = traceCode(code);
    const want = nativeOut[i];
    if (JSON.stringify(t.output) !== JSON.stringify(want)) bad.push(`${id}\n   engine ${JSON.stringify(t.output)}\n   node   ${JSON.stringify(want)}${t.note ? `\n   note ${t.note}` : ''}`);
    else if (t.note) bad.push(`${id}: animated without call-stack detail (${t.note})`);
  });
  assert.equal(bad.length, 0, `${bad.length}/${corpus.length} differ:\n${bad.join('\n')}`);
});

test('every module has animated presets and drills whose recorded answer is the shipped one', () => {
  assert.equal(CORE_MODULES.length, 22);
  for (const m of CORE_MODULES) {
    assert.ok(m.presets.length >= 2, m.id);
    for (const d of m.drills) assert.deepEqual(traceCode(d.code).output, d.out, `${m.id}: ${d.code.slice(0, 40)}`);
  }
});

test('coercion lab: every derivation lands on the real engine’s answer', async () => {
  const { explainCoercion } = await import('../src/core/coercion.js');
  const cases = ['[] == ![]', '[] + {}', '[] + []', '1 < 2 < 3', '3 > 2 > 1', '-2 < -1 < 0', 'null >= 0', 'null == 0', 'null > 0', '"3" == 3', 'false == 1', 'NaN == NaN', 'null == undefined', '[1,2] == "1,2"', '"b" + "a" + + "a" + "a"', 'true + true + true', '"5" - 3', '"5" + 3', '[] == []', '"10" < "9"', 'typeof null', '!!"0"', '"" == 0', '[0] == false', '[[]] == 0', 'undefined == 0', '+[]', '[] * 2', '"1" - - "1"', '0 === -0', '[1] + [2] - [3]'];
  for (const c of cases) assert.ok(explainCoercion(c).ok, c);
  assert.deepEqual(explainCoercion('[] == ![]').steps.map((s) => s.rule.split(':')[0].split('(')[0]).slice(0, 2), ['ToBoolean', '![] → false']);
  assert.throws(() => explainCoercion('foo()'), /not supported/);
});

test('an endless loop is stopped with a message, even with an empty body or a user catch, and the stage keeps the stuck frame', () => {
  for (const code of ['function spin() {\n  while (true) {}\n}\nspin();', 'function spin() {\n  try { for (;;); } catch (e) { console.log("caught", e); }\n}\nspin();']) {
    const t = traceCode(code);
    assert.equal(t.output.length, 1, code);
    assert.match(t.output[0], /stopped: line 2 was still running/);
    const last = t.steps.at(-1);
    assert.equal(last.kind, 'error');
    assert.deepEqual(last.stack.map((f) => f.name), ['Global', 'spin()']);
  }
  const busy = traceCode("const t0 = Date.now();\nwhile (Date.now() - t0 < 30) {}\nconsole.log('done');");
  assert.deepEqual(busy.output, ['done'], 'a short busy-wait is not an endless loop');
});

test('async generators and for await: the same output and timing as Node, fully animated', async () => {
  const cases = [
    `async function* g() {\n  console.log('g start');\n  yield 'a';\n  console.log('g mid');\n  yield 'b';\n}\nconst it = g();\nit.next().then((r) => console.log('1', r));\nit.next().then((r) => console.log('2', r));\nit.next().then((r) => console.log('3', r));\nPromise.resolve().then(() => console.log('p1')).then(() => console.log('p2')).then(() => console.log('p3'));\nconsole.log('sync');`,
    `async function* g() {\n  const x = await Promise.resolve(1);\n  yield x + 1;\n  await null;\n  return 'end';\n}\nconst it = g();\nit.next().then((r) => console.log(r));\nit.next().then((r) => console.log(r));\nit.next().then((r) => console.log(r));\nPromise.resolve().then(() => console.log('t1')).then(() => console.log('t2')).then(() => console.log('t3')).then(() => console.log('t4'));`,
    `async function* g() {\n  try { yield 1; yield 2; } finally { console.log('fin'); }\n}\nconst it = g();\nit.next().then(console.log);\nit.return('r').then(console.log);\nit.next().then(console.log);`,
    `async function* g() { console.log('never'); yield 1; }\nconst it = g();\nit.return(5).then(console.log);\nit.next().then(console.log);\nit.throw(new Error('x')).catch((e) => console.log('rej', e.message));`,
    `const src = {\n  [Symbol.asyncIterator]() {\n    let i = 0;\n    return { next: () => Promise.resolve({ value: i, done: i++ >= 2 }) };\n  },\n};\n(async () => {\n  for await (const v of src) console.log('v', v);\n})();\nconsole.log('sync');`,
    `async function* pairs() {\n  yield [1, 'a'];\n  yield Promise.resolve([2, 'b']);\n}\n(async () => {\n  for await (const [n, s] of pairs()) console.log(n, s);\n  let last;\n  for await (last of pairs());\n  console.log(last);\n})();`,
    `async function* g() {\n  yield 1;\n  throw new Error('boom');\n}\n(async () => {\n  try {\n    for await (const v of g()) console.log(v);\n  } catch (e) {\n    console.log('caught', e.message);\n  }\n})();`,
    `async function* g() {}\nconsole.log(g());\nasync function f() {}\nf().then(() => console.log('empty async ok'));`,
  ];
  const want = cases.map(native);
  await sleep(100);
  cases.forEach((code, i) => {
    const t = traceCode(code);
    assert.equal(t.note, '', code);
    assert.deepEqual(t.output, want[i], code);
  });
  const t = traceCode(cases[0]);
  assert.ok(t.steps.some((s) => s.heap.some((f) => f.name === 'g()' && f.tone === 'paused')), 'the paused generator rests in memory');
});

test('a browser script: top-level var and functions live on window, let/const do not, and nothing leaks between runs', () => {
  const t = traceCode("var a = 1;\nlet b = 2;\nfunction show() { return this.a; }\nconsole.log(window.a, window.b, this === window, show(), typeof window.show);\nwindow.a = 5;\nimplicit = 1;\nconsole.log(a);");
  assert.deepEqual(t.output, ['1 undefined true 1 function', '5']);
  assert.equal(t.note, '');
  for (const k of ['a', 'show', 'implicit']) assert.ok(!Object.prototype.hasOwnProperty.call(globalThis, k), `${k} leaked onto the global object`);
  assert.deepEqual(traceCode("'use strict';\nfunction f() { return this; }\nconsole.log(f());").output, ['undefined']);
});

test('top-level await runs the snippet as a module: the global context leaves the stack at each await', () => {
  const t = traceCode("setTimeout(() => console.log('timeout'), 0);\nPromise.resolve().then(() => console.log('micro'));\nconsole.log('sync', this);\nawait null;\nconsole.log('after await');\nawait new Promise((r) => setTimeout(r, 10));\ntry { undeclared = 1; } catch (e) { console.log(e.name); }");
  assert.equal(t.note, '');
  assert.deepEqual(t.output, ['sync undefined', 'micro', 'after await', 'timeout', 'ReferenceError']);
  const paused = t.steps.find((s) => s.kind === 'pause');
  assert.deepEqual(paused.stack, [], 'the global context is off the stack while the module waits');
  assert.ok(paused.heap.some((f) => f.name === 'Global'));
  assert.deepEqual(traceCode("console.log('start');\nawait null;\nthrow new Error('boom');").output, ['start', 'Uncaught Error: boom']);
  assert.deepEqual(traceCode('async function* g() {\n  yield 1;\n}\nfor await (const x of g()) console.log(x);').output, ['1']);
});

test('a let loop gives each iteration its own environment, which its callbacks remember (the stage draws the lines)', () => {
  const t = traceCode('for (var i = 0; i < 2; i++) setTimeout(() => console.log(i), 10);\nfor (let j = 0; j < 2; j++) {\n  setTimeout(() => console.log(j), 10);\n}');
  assert.deepEqual(t.output, ['2', '2', '0', '1']);
  assert.equal(t.note, '');
  const s = t.steps.find((x) => x.apis.length === 4);
  const remembers = s.apis.map((a) => a[2]);
  assert.deepEqual(remembers.slice(0, 2), ['e0', 'e0'], 'var: both callbacks remember the global environment');
  const [a, b] = remembers.slice(2);
  assert.notEqual(a, b, 'let: each callback remembers its own iteration');
  const iter = (id) => s.heap.find((f) => f.id === id);
  assert.deepEqual([iter(a).name, iter(a).vars[0].slice(0, 2)], ['iteration 0', ['j', '0']]);
  assert.deepEqual([iter(b).name, iter(b).vars[0].slice(0, 2)], ['iteration 1', ['j', '1']]);
  assert.ok(t.steps.some((x) => x.kind === 'gc' && /iteration 0/.test(x.say)), 'freed once its callback has run');
});

test('yield* inside an async generator: same output and microtask timing as Node, fully animated', async () => {
  const cases = [
    "async function* inner() { yield 1; yield 2; return 'r'; }\nasync function* outer() { const v = yield* inner(); console.log('inner returned', v); yield 3; }\n(async () => { for await (const x of outer()) console.log(x); })();",
    "async function* inner() { yield 1; yield 2; }\nasync function* outer() { yield* inner(); }\nconst it = outer();\nit.next().then((r) => console.log('n1', r));\nit.next().then((r) => console.log('n2', r));\nit.next().then((r) => console.log('n3', r));\nPromise.resolve().then(() => console.log('p1')).then(() => console.log('p2')).then(() => console.log('p3')).then(() => console.log('p4')).then(() => console.log('p5'));",
    "async function* inner() { try { yield 1; } catch (e) { console.log('inner caught', e); yield 2; } }\nasync function* outer() { yield* inner(); }\nconst it = outer();\nit.next().then(() => it.throw('boom')).then((r) => console.log(r));",
    "async function* inner() { try { yield 1; yield 2; } finally { console.log('inner finally'); } }\nasync function* outer() { try { yield* inner(); } finally { console.log('outer finally'); } }\n(async () => { for await (const x of outer()) { console.log(x); break; } console.log('after'); })();",
    "async function* g() { yield* [Promise.resolve('a'), 'b']; }\n(async () => { for await (const x of g()) console.log(x); })();",
  ];
  const want = cases.map(native);
  await sleep(100);
  cases.forEach((code, i) => {
    const t = traceCode(code);
    assert.equal(t.note, '', code);
    assert.deepEqual(t.output, want[i], code);
  });
});

test('the Event loop view (factory): every snippet makes sound worlds, callbacks keep one key, the arm only turns forward', async () => {
  const { factoryWorlds } = await import('../src/components/core/iso/factory.js');
  const codes = [...WEIRD.map((w) => w.code), ...CORE_MODULES.flatMap((m) => [...m.presets, ...m.drills].map((p) => p.code))];
  const bad = [];
  for (const code of codes) {
    const t = traceCode(code);
    let last = -Infinity;
    factoryWorlds(t.steps, t.output).forEach((w, i) => {
      const keys = new Set();
      for (const o of [...w.blocks, ...w.callouts]) {
        if (keys.has(o.key)) bad.push(`${code.slice(0, 30)} step ${i}: duplicate ${o.key}`);
        keys.add(o.key);
      }
      for (const b of w.blocks) if (b.key !== 'arm') for (const k of ['x', 'y', 'z', 'w', 'd', 'h']) if (!Number.isFinite(b[k])) bad.push(`${b.key}.${k}`);
      for (const c of w.callouts) if (!w.blocks.some((b) => b.key === c.at && b.w != null)) bad.push(`${code.slice(0, 30)} step ${i}: ${c.key} → ${c.at}`);
      const arm = w.blocks.find((b) => b.key === 'arm');
      if (!(arm.ang >= last)) bad.push(`${code.slice(0, 30)} step ${i}: arm turned back`);
      last = arm.ang;
    });
    // a phone: every step gets its own frame, narrow enough to read (≥ ~0.45 on a 330px stage), on a capped stage shape
    factoryWorlds(t.steps, t.output, true).forEach((w, i) => {
      if (!w.box.every(Number.isFinite) || w.box[2] - w.box[0] > 700) bad.push(`narrow ${code.slice(0, 30)} step ${i}: box ${Math.round(w.box[2] - w.box[0])} wide`);
      if (!(w.frame[1] > 0 && w.frame[1] <= 1.6)) bad.push(`narrow ${code.slice(0, 30)}: stage shape ${w.frame}`);
    });
  }
  assert.deepEqual(bad.slice(0, 10), []);
  // the event-loop classic: C and D slide from the chute into the tube under the key they waited with
  const t = traceCode("console.log('A');\nsetTimeout(() => console.log('B'), 0);\nPromise.resolve().then(() => console.log('C'));\nqueueMicrotask(() => console.log('D'));\nconsole.log('E');");
  const w = factoryWorlds(t.steps, t.output);
  const logC = t.steps.findIndex((s) => s.kind === 'log' && t.output[s.logN - 1] === 'C');
  const top = w[logC].blocks.filter((b) => b.hot);
  assert.equal(top.length, 1);
  assert.ok(w[logC - 3].blocks.some((b) => b.key === top[0].key && b.y < 5.2), 'C waited on the chute under the same key');
});

test('the Execution contexts view (office): every snippet makes sound worlds with readable, capped, anchored parts', async () => {
  const { officeWorlds, officePlates } = await import('../src/components/core/iso/office.js');
  // the stage sits beside the code (~720×580 css px): the box must fit 740×600 so words keep their px size, and no two
  // upright plates may overlap on screen
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  // narrow (a phone): the stage takes the box's shape, so only the width is capped (~0.6 scale on a 330px stage)
  const sound = (w, at, bad, narrow = false) => {
    if (narrow ? w.box[2] - w.box[0] > 560 : w.box[2] - w.box[0] > 740 || w.box[3] - w.box[1] > 600) bad.push(`${at}: box ${Math.round(w.box[2] - w.box[0])}×${Math.round(w.box[3] - w.box[1])}`);
    const rects = officePlates(w.blocks);
    for (let a = 0; a < rects.length; a++) for (let b = a + 1; b < rects.length; b++) if (overlap(rects[a], rects[b])) bad.push(`${at}: ${rects[a].key} overlaps ${rects[b].key}`);
  };
  const codes = [...WEIRD.map((w) => w.code), ...CORE_MODULES.flatMap((m) => [...m.presets, ...m.drills].map((p) => p.code))];
  const bad = [];
  for (const code of codes) {
    const t = traceCode(code);
    const worlds = officeWorlds(t.steps, t.output);
    if (worlds.length !== t.steps.length) bad.push(`${code.slice(0, 30)}: ${worlds.length} worlds for ${t.steps.length} steps`);
    worlds.forEach((w, i) => {
      const at = `${code.slice(0, 30)} step ${i}`;
      const keys = new Set();
      for (const o of [...w.blocks, ...w.callouts]) {
        if (keys.has(o.key)) bad.push(`${at}: duplicate ${o.key}`);
        keys.add(o.key);
      }
      for (const b of w.blocks) if (b.w != null) for (const k of ['x', 'y', 'z', 'w', 'd', 'h']) if (!Number.isFinite(b[k])) bad.push(`${at}: ${b.key}.${k}`);
      for (const c of w.callouts) if (!w.blocks.some((b) => b.key === c.at && b.w != null)) bad.push(`${at}: ${c.key} → ${c.at}`);
      if (!w.box.every(Number.isFinite) || w.box !== worlds[0].box) bad.push(`${at}: box`);
      if (w.blocks.filter((b) => b.k === 'card').length > 4 || w.blocks.filter((b) => b.k === 'env').length > 3) bad.push(`${at}: caps`);
      for (const e of w.blocks.filter((b) => b.k === 'env')) if (w.blocks.filter((b) => b.env === e.key).length > 4) bad.push(`${at}: ${e.key} rows`);
      sound(w, at, bad);
    });
    officeWorlds(t.steps, t.output, true).forEach((w, i) => sound(w, `narrow ${code.slice(0, 30)} step ${i}`, bad, true));
  }
  assert.deepEqual(bad.slice(0, 10), []);
  // the closure demo: after outer returns, its environment is a kept cabinet and inner's lit chain runs through it
  const t = traceCode('var a = 1;\nlet b = 2;\nfunction outer() {\n  var c = 3;\n  function inner() { console.log(a + b + c); }\n  return inner;\n}\nconst fn = outer();\nfn();');
  assert.deepEqual(t.output, ['6']);
  const w = officeWorlds(t.steps, t.output);
  const demo = [];
  w.forEach((x, k) => sound(x, `demo step ${k}`, demo));
  assert.deepEqual(demo, []);
  const i = t.steps.findIndex((s) => s.kind === 'log');
  const envs = w[i].blocks.filter((b) => b.k === 'env');
  const kept = envs.find((e) => e.tone === 'kept');
  assert.ok(kept && kept.lit, 'outer’s kept environment is on the running chain');
  assert.ok(envs.some((e) => e.run && e.outerId === kept.eid), 'inner’s environment looks up through it');
  assert.equal(w[i].callouts[0]?.text, 'prints 6');
});
