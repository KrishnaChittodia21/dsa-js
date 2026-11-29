// More Engine room examples, appended to each module's presets (modules.js). Same rules as there: console.log of
// primitives only, no DOM/globals, small loops, timers ≤ 1000 ms. The engine test checks every one prints what Node
// prints and animates with full call-stack detail. notes: { [line]: text } shown when that line runs.

export const PRESETS_MORE = {
  'execution-context': [
    {
      title: 'Each call gets a fresh context',
      code: `function greet(name) {
  const msg = 'hi ' + name;
  return msg;
}
const a = greet('Ann');
const b = greet('Bo');
console.log(a);
console.log(b);`,
      notes: { 5: 'greet gets its own execution context, with its own name and msg.', 6: 'A second call builds a brand-new context; the first one is already gone.' },
    },
    {
      title: 'Factorial: the stack grows, then unwinds',
      code: `function fact(n) {
  if (n <= 1) return 1;
  return n * fact(n - 1);
}
console.log(fact(4));`,
      notes: { 5: 'fact(4) calls fact(3), fact(2), fact(1): four contexts stacked up.', 2: 'The base case returns 1 and its context pops; each waiting call then finishes its multiply.' },
    },
    {
      title: 'A function runs the function it was given',
      code: `function run(task) {
  console.log('run starts');
  task();
  console.log('run ends');
}
function hello() {
  console.log('hello runs on top of run');
}
run(hello);`,
      notes: { 3: 'task() pushes hello on top of run; run is paused until hello returns.' },
    },
  ],
  hoisting: [
    {
      title: 'A function declaration beats var',
      code: `console.log(typeof sayHi);
var sayHi = 'a string';
function sayHi() {}
console.log(typeof sayHi);`,
      notes: { 1: 'In the creation phase sayHi was stored as the whole function; var sayHi did not overwrite it.', 2: 'Now the assignment runs, and sayHi becomes a string.' },
    },
    {
      title: 'Hoisting inside a function',
      code: `function demo() {
  console.log(x);
  var x = 5;
  console.log(x);
}
demo();`,
      notes: { 2: "demo's own creation phase set x to undefined before its first line ran." },
    },
    {
      title: 'Classes are in the TDZ too',
      code: `try {
  new Pet();
} catch (e) {
  console.log(e.name);
}
class Pet {}
console.log(typeof Pet);`,
      notes: { 2: 'Pet is hoisted but uninitialized (like let), so using it early throws.' },
    },
  ],
  scope: [
    {
      title: 'Shadowing: the nearest name wins',
      code: `const color = 'red';
function paint() {
  const color = 'blue';
  function inner() {
    console.log(color);
  }
  inner();
}
paint();
console.log(color);`,
      notes: { 5: "inner has no color of its own; the chain finds paint's color first, so the global one is hidden." },
    },
    {
      title: 'Writing to an outer variable',
      code: `let count = 0;
function add() {
  count = count + 1;
}
add();
add();
console.log(count);`,
      notes: { 3: 'add has no count, so the assignment walks up the chain and changes the global one.' },
    },
    {
      title: 'let in a loop: one scope per pass',
      code: `for (let i = 0; i < 3; i++) {
  const sq = i * i;
  console.log(i + ' squared is ' + sq);
}`,
      notes: { 2: 'Each pass of the loop gets a fresh block scope with its own i and sq.' },
    },
  ],
  'strict-iife': [
    {
      title: 'An IIFE keeps its variable private',
      code: `const counter = (function () {
  let n = 0;
  return { next: () => ++n };
})();
console.log(counter.next());
console.log(counter.next());
console.log(typeof n);`,
      notes: { 1: 'The function runs immediately; n lives only in its scope.', 7: 'Outside, n does not exist: only next() can reach it.' },
    },
    {
      title: 'Arrow IIFE with arguments',
      code: `const total = ((a, b) => {
  const sum = a + b;
  return sum * 2;
})(3, 4);
console.log(total);`,
    },
  ],
  closures: [
    {
      title: 'Each counter keeps its own memory',
      code: `function makeCounter() {
  let n = 0;
  return function () {
    n++;
    return n;
  };
}
const a = makeCounter();
const b = makeCounter();
console.log(a(), a(), b());`,
      notes: { 9: 'A second call makes a second environment: a and b each close over a different n.' },
    },
    {
      title: 'once(): run a function only one time',
      code: `function once(fn) {
  let done = false;
  return function () {
    if (done) return 'skipped';
    done = true;
    return fn();
  };
}
const init = once(() => 'initialised');
console.log(init());
console.log(init());`,
      notes: { 5: 'done lives in the closure, so the next call still sees it set to true.' },
    },
    {
      title: 'Memoize with a closure',
      code: `function memo(fn) {
  const cache = {};
  return function (n) {
    if (n in cache) return 'cached ' + cache[n];
    cache[n] = fn(n);
    return 'computed ' + cache[n];
  };
}
const square = memo((x) => x * x);
console.log(square(4));
console.log(square(4));`,
      notes: { 4: "The cache object is kept alive by the closure; the second call finds 4 in it." },
    },
  ],
  this: [
    {
      title: 'this is the object left of the dot',
      code: `const user = {
  name: 'Ann',
  address: {
    city: 'Pune',
    show() {
      return this.city;
    },
  },
};
console.log(user.address.show());`,
      notes: { 6: 'Called as user.address.show(), so this is address (the nearest object), not user.' },
    },
    {
      title: 'this inside callbacks',
      code: `'use strict';
const timer = {
  label: 'T1',
  start() {
    [1].forEach(function () {
      console.log(this === undefined);
    });
    [1].forEach(() => {
      console.log(this.label);
    });
  },
};
timer.start();`,
      notes: { 6: 'A plain function callback is called with no object: in strict mode its this is undefined.', 9: 'An arrow has no this of its own; it uses start\'s this, the timer.' },
    },
    {
      title: 'A class method loses this',
      code: `class Car {
  constructor(brand) {
    this.brand = brand;
  }
  drive() {
    return this.brand + ' drives';
  }
}
const car = new Car('Volvo');
console.log(car.drive());
const drive = car.drive;
try {
  drive();
} catch (e) {
  console.log('lost this: ' + e.name);
}`,
      notes: { 13: 'Called without car. in front, and class code is strict: this is undefined, so this.brand throws.' },
    },
  ],
  'call-apply-bind': [
    {
      title: 'Partial application with bind',
      code: `function multiply(a, b) {
  return a * b;
}
const double = multiply.bind(null, 2);
const triple = multiply.bind(null, 3);
console.log(double(5));
console.log(triple(5));`,
      notes: { 4: 'bind fixes the first argument to 2 and returns a new function.' },
    },
    {
      title: 'call with a different this',
      code: `function introduce(greeting) {
  return greeting + ', I am ' + this.name;
}
const ann = { name: 'Ann' };
const bo = { name: 'Bo' };
console.log(introduce.call(ann, 'Hi'));
console.log(introduce.apply(bo, ['Hello']));`,
      notes: { 6: 'call sets this to ann for this one call; apply does the same with an array of arguments.' },
    },
  ],
  callbacks: [
    {
      title: 'A callback after a delay',
      code: `function fetchUser(id, done) {
  setTimeout(() => done('user ' + id), 100);
}
console.log('asking');
fetchUser(7, (user) => console.log('got ' + user));
console.log('not waiting');`,
      notes: { 2: 'The timer goes to the Web APIs; fetchUser returns right away.' },
    },
    {
      title: 'Callback pyramid: three steps in a row',
      code: `function step(name, next) {
  setTimeout(() => {
    console.log(name);
    next();
  }, 10);
}
step('one', () => {
  step('two', () => {
    step('three', () => console.log('done'));
  });
});`,
      notes: { 4: 'Each step only starts the next one when its own timer fires: the nesting is the order.' },
    },
  ],
  'curry-debounce': [
    {
      title: 'Curry by hand',
      code: `const add = (a) => (b) => (c) => a + b + c;
const add1 = add(1);
const add1and2 = add1(2);
console.log(add1and2(3));
console.log(add(10)(20)(30));`,
      notes: { 3: 'Each call returns a new function that remembers the arguments so far (a closure).' },
    },
    {
      title: 'Compose small functions',
      code: `const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);
const inc = (x) => x + 1;
const dbl = (x) => x * 2;
console.log(compose(inc, dbl)(5));
console.log(compose(dbl, inc)(5));`,
      notes: { 4: 'compose runs right to left: dbl first (10), then inc (11).' },
    },
  ],
  'values-references': [
    {
      title: 'Arrays are shared by reference',
      code: `const a = [1, 2];
const b = a;
b.push(3);
console.log(a.length);
const c = [...a];
c.push(4);
console.log(a.length, c.length);`,
      notes: { 2: 'b points at the same array as a; nothing was copied.', 5: 'Spread makes a new array, so pushing to c leaves a alone.' },
    },
    {
      title: 'const does not freeze an object',
      code: `const cfg = { debug: false };
cfg.debug = true;
console.log(cfg.debug);
Object.freeze(cfg);
cfg.debug = false;
console.log(cfg.debug);`,
      notes: { 2: 'const stops reassigning cfg, not changing what is inside it.', 5: 'After freeze the write is ignored (it would throw in strict mode).' },
    },
  ],
  prototypes: [
    {
      title: 'Object.create sets the prototype',
      code: `const animal = {
  speak() {
    return this.name + ' makes a sound';
  },
};
const dog = Object.create(animal);
dog.name = 'Rex';
console.log(dog.speak());
console.log(Object.getPrototypeOf(dog) === animal);`,
      notes: { 8: 'dog has no speak; the lookup walks to animal and finds it, with this = dog.' },
    },
    {
      title: 'in vs hasOwnProperty',
      code: `const base = { shared: 1 };
const obj = Object.create(base);
obj.own = 2;
console.log('shared' in obj, obj.hasOwnProperty('shared'));
console.log('own' in obj, obj.hasOwnProperty('own'));`,
      notes: { 4: 'in looks along the whole chain; hasOwnProperty only checks the object itself.' },
    },
  ],
  'new-classes': [
    {
      title: 'A getter and a static counter',
      code: `class Temp {
  static count = 0;
  constructor(c) {
    this.c = c;
    Temp.count++;
  }
  get f() {
    return (this.c * 9) / 5 + 32;
  }
}
const t = new Temp(100);
new Temp(0);
console.log(t.f);
console.log(Temp.count);`,
      notes: { 5: 'count lives on the class itself, shared by every instance.', 13: 'f looks like a property but runs the getter.' },
    },
    {
      title: 'Override a method, reuse the parent',
      code: `class Shape {
  area() {
    return 0;
  }
  describe() {
    return 'area ' + this.area();
  }
}
class Square extends Shape {
  constructor(s) {
    super();
    this.s = s;
  }
  area() {
    return this.s * this.s;
  }
}
console.log(new Square(3).describe());`,
      notes: { 6: "describe comes from Shape, but this is the Square, so this.area() finds Square's version." },
    },
  ],
  'descriptors-proxy': [
    {
      title: 'seal vs freeze',
      code: `'use strict';
const sealed = Object.seal({ a: 1 });
sealed.a = 2;
console.log(sealed.a);
try {
  sealed.b = 3;
} catch (e) {
  console.log('seal: ' + e.name);
}
const frozen = Object.freeze({ a: 1 });
try {
  frozen.a = 2;
} catch (e) {
  console.log('freeze: ' + e.name);
}`,
      notes: { 3: 'Sealed: existing properties can still change.', 6: 'But no new ones: in strict mode adding b throws.' },
    },
    {
      title: 'A Proxy that validates',
      code: `const person = new Proxy({}, {
  set(target, key, value) {
    if (key === 'age' && value < 0) {
      console.log('rejected ' + value);
      return true;
    }
    target[key] = value;
    return true;
  },
});
person.age = 30;
person.age = -5;
console.log(person.age);`,
      notes: { 11: 'Every write goes through the set trap first.' },
    },
  ],
  'types-typeof': [
    {
      title: 'Arrays and null say object',
      code: `const list = [1, 2];
console.log(typeof list);
console.log(Array.isArray(list));
console.log(typeof null, null === null);`,
      notes: { 3: 'typeof cannot tell arrays apart; Array.isArray can.' },
    },
    {
      title: 'A wrapper object is always truthy',
      code: `const f = new Boolean(false);
console.log(typeof f);
if (f) console.log('an object is always truthy');
console.log(f.valueOf());`,
    },
  ],
  coercion: [
    {
      title: 'Plus joins strings, minus makes numbers',
      code: `console.log('5' + 3);
console.log('5' - 3);
console.log('5' * '2');
console.log(true + 1);
console.log([] + {});`,
      notes: { 1: '+ with a string joins text.', 2: '- only works on numbers, so "5" becomes 5.' },
    },
    {
      title: 'Truthy or falsy?',
      code: `const values = [0, '', '0', null, [], {}, NaN];
for (const v of values) {
  console.log(String(v) + ' → ' + Boolean(v));
}`,
      notes: { 3: "Only false, 0, '', null, undefined and NaN are falsy; '0', [] and {} are truthy." },
    },
  ],
  equality: [
    {
      title: 'null and undefined only equal each other',
      code: `console.log(null == undefined);
console.log(null == 0);
console.log(undefined == false);
console.log(null === undefined);`,
    },
    {
      title: 'Comparing two arrays',
      code: `const a = [1, 2];
const b = [1, 2];
console.log(a == b);
console.log(a === a);
console.log(JSON.stringify(a) === JSON.stringify(b));`,
      notes: { 3: 'Two different arrays in memory: same contents, different references.' },
    },
  ],
  numbers: [
    {
      title: 'Rounding money safely',
      code: `const price = 0.1 + 0.2;
console.log(price);
console.log(price.toFixed(2));
console.log(Math.round(price * 100) / 100);
console.log(Math.abs(price - 0.3) < Number.EPSILON);`,
    },
    {
      title: 'parseInt surprises',
      code: `console.log(parseInt('42px'));
console.log(Number('42px'));
console.log(parseInt('0.0000005'));
console.log(parseInt(0.0000005));`,
      notes: { 4: 'The number is turned into the string "5e-7" first, and parseInt stops at the e.' },
    },
  ],
  'event-loop': [
    {
      title: 'A microtask inside a timer',
      code: `setTimeout(() => {
  console.log('timer 1');
  Promise.resolve().then(() => console.log('micro inside timer 1'));
}, 0);
setTimeout(() => console.log('timer 2'), 0);
console.log('sync');`,
      notes: { 3: 'After each task the loop empties the microtask queue, before the next timer runs.' },
    },
    {
      title: 'Sync code blocks the timer',
      code: `setTimeout(() => console.log('timer, finally'), 0);
let sum = 0;
for (let i = 0; i < 5; i++) {
  sum += i;
}
console.log('loop done, sum ' + sum);`,
      notes: { 1: 'A 0 ms timer still waits: the stack must be empty before the loop takes a task.' },
    },
    {
      title: 'Timers fire by delay, not by order written',
      code: `setTimeout(() => console.log('300 ms'), 300);
setTimeout(() => console.log('100 ms'), 100);
setTimeout(() => console.log('200 ms'), 200);
console.log('all scheduled');`,
    },
  ],
  promises: [
    {
      title: 'Values flow down a chain',
      code: `Promise.resolve(2)
  .then((x) => x * 3)
  .then((x) => {
    console.log('got ' + x);
    return x + 1;
  })
  .then((x) => console.log('then ' + x));
console.log('chain set up');`,
      notes: { 2: "Each then gets the previous one's return value, one microtask at a time." },
    },
    {
      title: 'Promises that wait for timers',
      code: `const wait = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
wait(200, 'slow').then((v) => console.log(v));
wait(100, 'fast').then((v) => console.log(v));
console.log('waiting');`,
      notes: { 1: 'The executor runs right away and starts a timer; the promise settles when it fires.' },
    },
    {
      title: 'catch, then finally',
      code: `Promise.reject(new Error('boom'))
  .catch((e) => {
    console.log('caught ' + e.message);
    return 'recovered';
  })
  .finally(() => console.log('cleanup'))
  .then((v) => console.log(v));`,
      notes: { 4: 'Returning from catch turns the chain back into a fulfilled one.' },
    },
  ],
  'async-await': [
    {
      title: 'Two awaits in a row',
      code: `async function load() {
  console.log('start');
  const a = await Promise.resolve(1);
  console.log('a = ' + a);
  const b = await Promise.resolve(2);
  console.log('b = ' + b);
  return a + b;
}
load().then((sum) => console.log('sum ' + sum));
console.log('sync code keeps going');`,
      notes: { 3: 'load pauses here and leaves the stack; the rest of the script runs first.' },
    },
    {
      title: 'await a timer',
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function run() {
  console.log('before sleep');
  await sleep(100);
  console.log('after 100 ms');
}
run();
console.log('run() returned a promise');`,
    },
    {
      title: 'Two async functions take turns',
      code: `async function a() {
  console.log('a1');
  await null;
  console.log('a2');
}
async function b() {
  console.log('b1');
  await null;
  console.log('b2');
}
a();
b();`,
      notes: { 3: 'a pauses and b gets to start; both resume later as microtasks, in order.' },
    },
  ],
  generators: [
    {
      title: 'An endless id generator',
      code: `function* ids() {
  let id = 1;
  while (true) {
    yield id++;
  }
}
const gen = ids();
console.log(gen.next().value);
console.log(gen.next().value);
console.log(gen.next().value);`,
      notes: { 4: 'The loop never ends, but each next() only runs it up to the next yield.' },
    },
    {
      title: 'Spread a generator',
      code: `function* range(start, end) {
  for (let i = start; i < end; i++) {
    yield i;
  }
}
console.log([...range(1, 4)].join(','));`,
    },
  ],
  memory: [
    {
      title: 'Drop a reference, the object stays if another holds it',
      code: `let user = { name: 'Ann' };
const admin = user;
user = null;
console.log(admin.name);`,
      notes: { 3: 'The object is still reachable through admin, so it is not collected.' },
    },
    {
      title: 'A cache that only grows',
      code: `const cache = [];
function remember(x) {
  cache.push(x);
  return cache.length;
}
remember('a');
remember('b');
console.log(cache.length);
cache.length = 0;
console.log('cleared ' + cache.length);`,
      notes: { 9: 'Emptying the array lets its old items be collected.' },
    },
  ],
};
