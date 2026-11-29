// JS Core Engine room: runs a snippet for real and records what the engine does, step by step, for the voxel stage
// (src/components/core/iso/). The code is instrumented (instrument.js); timers, microtasks and Promise
// are replaced by a deterministic event loop with virtual time, so every enqueue and dequeue is one visible step and
// a run is the same every time. Runs inside a Web Worker (worker.js) so an endless loop can be killed.
//
// traceCode(code) → { steps, output, error, truncated, note }
//   step: { kind, line, hoist, phase: 'creation'|'execution'|'loop', say, stack: [frame], heap: [frame],
//           objects: [{ id, label, props, proto }], apis, micro, tasks: [[key, label, remembers]], logN, ring }
//   frame: { id, name, tone: 'global'|'fn'|'cb'|'kept'|'paused', this, vars: [[name, value, kind, changed, home]] (home: a function's closure scope id), outer, outerId, note }
//   remembers / outerId: the frame id of the environment a callback or frame looks variables up in ('' if none)
import { instrument, Unsupported } from './instrument.js';

export const MAX_STEPS = 900;
const MAX_RECS = 200_000;
const MAX_TURNS = 4000;
const LOOP_MS = 1500; // a loop is stopped once the run has used this much real time (busy-waits shorter than this still work)

class StopRun extends Error {}
class AwaitMark { constructor(v) { this.v = v; } } // inside an async generator: this yield is an await, not a user yield
const noop = () => {};

export function traceCode(code) {
  let inst = null;
  let note = '';
  try {
    inst = instrument(code);
  } catch (e) {
    if (!(e instanceof Unsupported)) throw e;
    note = `Shown without call-stack detail: ${e.message}.`;
  }
  // a syntax error is reported in the engine's own words; code that only compiles with top-level await is a module
  const asModule = `"use strict";return (async function(){${code}\n}).call(undefined)`;
  let moduleOnly = false;
  try {
    new Function(code); // eslint-disable-line no-new-func
  } catch (e) {
    try {
      new Function(asModule); // eslint-disable-line no-new-func
    } catch {
      return { steps: [], output: [], error: `${e.name}: ${e.message}` };
    }
    moduleOnly = true;
  }
  const rt = makeRuntime(inst);
  let fn;
  if (inst && !note) {
    try {
      fn = new Function(...rt.params, inst.code); // eslint-disable-line no-new-func
    } catch (e) {
      note = `Shown without call-stack detail (the engine could not instrument this code: ${e.message}).`;
    }
  }
  if (!fn) {
    try {
      fn = new Function(...rt.params, moduleOnly ? asModule : code); // eslint-disable-line no-new-func
    } catch (e) {
      return { steps: [], output: [], error: `${e.name}: ${e.message}` };
    }
  }
  return { ...rt.run(fn, !note), note };
}

function makeRuntime(inst) {
  const sites = inst?.sites || [];
  const steps = [];
  const output = [];
  let truncated = false;
  let line = 0;
  let recs = 0;
  let muted = 0; // > 0 while the recorder itself reads values: proxy traps must not print into the program's output
  let firstError = null;
  let globalPopped = false;
  let started = 0;
  let loops = 0;
  let stopped = false;
  const loopNow = new Map(); // `${parent}:${line}` → the current iteration environment of a let loop
  let mainPaused = false; // a module paused at a top-level await (its global context is off the stack)
  const winSaved = []; // [name, previous descriptor] for every global __win defined // the step budget ran out: freeze the story at that moment (a user catch may swallow StopRun)

  // ---------- environments & frames ----------
  const envs = new Map();
  let nextEnv = 1;
  const global = { id: 0, name: 'Global', parent: null, get: new Map(), live: true, tone: 'global', this: 'globalThis (window)', shown: new Map() };
  envs.set(0, global);
  const stack = [];
  const fnEnv = new WeakMap(); // function → id of the environment it was created in ([[Environment]])
  const fnSite = new WeakMap(); // function → site (for labels)
  const iterEnv = new WeakMap(); // generator object → environment
  const asyncIters = new WeakSet(); // the ones made by an async generator
  const resolverOf = new WeakMap(); // resolve/reject function → its promise
  let pendingEnv = null;

  const newEnv = (site, parent) => {
    const env = { id: nextEnv++, name: site.name || 'anonymous', site, parent, get: new Map(), live: false, kept: false, paused: null, tone: 'fn', shown: new Map() };
    envs.set(env.id, env);
    return env;
  };
  const pop = (env) => {
    const i = stack.lastIndexOf(env.id);
    if (i >= 0) stack.splice(i, 1);
    env.live = false;
  };
  const push = (env) => {
    env.tone = stack.length === 0 ? 'cb' : 'fn';
    stack.push(env.id);
    env.live = true;
    env.paused = null;
  };

  // ---------- value display ----------
  const objIds = new WeakMap();
  let nextObj = 1;
  const oid = (o) => {
    if (!objIds.has(o)) objIds.set(o, nextObj++);
    return objIds.get(o);
  };
  const hoistLabel = new WeakMap(); // creation-phase placeholders → their label (never a property read on user objects)
  const isClass = (f) => {
    try {
      return /^class[\s{]/.test(Function.prototype.toString.call(f));
    } catch {
      return false;
    }
  };
  const desc = (o, k) => {
    try {
      return Object.getOwnPropertyDescriptor(o, k);
    } catch {
      return undefined;
    }
  };
  const protoName = (p) => {
    if (p === null) return 'null';
    if (p === Object.prototype) return 'Object.prototype';
    if (p === Array.prototype) return 'Array.prototype';
    if (p === Function.prototype) return 'Function.prototype';
    if (p === VPromise.prototype) return 'Promise.prototype';
    const c = desc(p, 'constructor');
    if (c && typeof c.value === 'function' && c.value.prototype === p) return `${c.value.name || 'anonymous'}.prototype`;
    return `#${oid(p)}`;
  };
  const ctorOf = (o) => {
    let p;
    try {
      p = Object.getPrototypeOf(o);
    } catch {
      return '';
    }
    if (p === Object.prototype || p === Array.prototype) return '';
    if (p === null) return '[null proto] ';
    const n = protoName(p);
    return n.endsWith('.prototype') ? `${n.slice(0, -10)} ` : '';
  };
  const clip = (s, n = 28) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  function short(v, inner = false) {
    if (hoistLabel.has(v)) return hoistLabel.get(v);
    if (v === globalThis) return 'window';
    if (typeof v === 'string') return clip(JSON.stringify(v), inner ? 14 : 28);
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (typeof v === 'bigint') return `${v}n`;
    if (typeof v === 'symbol') return v.toString();
    if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return String(v);
    if (typeof v === 'function') return isClass(v) ? `class ${v.name}` : `ƒ ${v.name || 'anonymous'}()`;
    const id = `#${oid(v)}`;
    if (inner) return id;
    if (v instanceof VPromise) return `${id} Promise <${v.state}>`;
    if (iterEnv.has(v)) return `${id} ${asyncIters.has(v) ? 'AsyncGenerator' : 'Generator'}`;
    if (Array.isArray(v)) return clip(`${id} [${v.slice(0, 4).map((x) => short(x, true)).join(', ')}${v.length > 4 ? ', …' : ''}]`, 30);
    if (v instanceof Map || v instanceof Set) return `${id} ${v instanceof Map ? 'Map' : 'Set'}(${v.size})`;
    let keys = [];
    try {
      keys = Object.keys(v);
    } catch {
      return `${id} Proxy`;
    }
    const body = keys.slice(0, 3).map((k) => {
      const d = desc(v, k);
      return `${k}: ${d && 'value' in d ? short(d.value, true) : 'get'}`;
    });
    return clip(`${id} ${ctorOf(v)}{${body.join(', ')}${keys.length > 3 ? ', …' : ''}}`, 34);
  }
  const kindOf = (v, threw) => (threw ? 'tdz' : v === undefined ? 'undef' : typeof v === 'function' || hoistLabel.get(v)?.startsWith('ƒ') ? 'fn' : '');
  const read = (g) => {
    try {
      return { v: g() };
    } catch {
      return { threw: true };
    }
  };

  // ---------- console.log formatting (close to Node / browser devtools) ----------
  const keyFmt = (k) => (typeof k === 'symbol' ? `[${k.toString()}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`);
  function inspect(v, d = 0, seen = new Set()) {
    if (v === globalThis) return 'Window {…}'; // the real global object stands in for window
    if (typeof v === 'string') return d ? (v.includes("'") && !v.includes('"') ? `"${v}"` : `'${v.replace(/'/g, "\\'")}'`) : v;
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (typeof v === 'bigint') return `${v}n`;
    if (typeof v === 'symbol') return v.toString();
    if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return String(v);
    if (typeof v === 'function') return isClass(v) ? `[class ${v.name || '(anonymous)'}]` : v.name ? `[Function: ${v.name}]` : '[Function (anonymous)]';
    if (seen.has(v)) return '[Circular *1]';
    if (v instanceof VPromise) return `Promise { ${v.state === 'pending' ? '<pending>' : v.state === 'rejected' ? `<rejected> ${inspect(v.value, d + 1, seen)}` : inspect(v.value, d + 1, seen)} }`;
    if (v instanceof Error) return `${v.name}: ${v.message}`;
    if (v instanceof Date) return Number.isNaN(+v) ? 'Invalid Date' : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (iterEnv.has(v)) return `Object [${asyncIters.has(v) ? 'AsyncGenerator' : 'Generator'}] {}`;
    if (d > 2) return Array.isArray(v) ? '[Array]' : '[Object]';
    seen = new Set(seen).add(v);
    if (Array.isArray(v)) {
      const parts = [];
      let holes = 0;
      const flush = () => {
        if (holes) parts.push(`<${holes} empty item${holes > 1 ? 's' : ''}>`);
        holes = 0;
      };
      for (let i = 0; i < v.length; i++) {
        if (!(i in v)) {
          holes++;
          continue;
        }
        flush();
        parts.push(inspect(v[i], d + 1, seen));
      }
      flush();
      return parts.length ? `[ ${parts.join(', ')} ]` : '[]';
    }
    if (v instanceof Map) return `Map(${v.size}) ${v.size ? `{ ${[...v].map(([k, x]) => `${inspect(k, d + 1, seen)} => ${inspect(x, d + 1, seen)}`).join(', ')} }` : '{}'}`;
    if (v instanceof Set) return `Set(${v.size}) ${v.size ? `{ ${[...v].map((x) => inspect(x, d + 1, seen)).join(', ')} }` : '{}'}`;
    let p;
    try {
      p = Object.getPrototypeOf(v);
    } catch {
      p = Object.prototype;
    }
    const prefix = p === null ? '[Object: null prototype] ' : p === Object.prototype ? '' : `${ctorOf(v).trim() || 'Object'} `;
    const keys = Reflect.ownKeys(v).filter((k) => desc(v, k)?.enumerable);
    const parts = keys.map((k) => {
      const dd = desc(v, k);
      const val = 'value' in dd ? inspect(dd.value, d + 1, seen) : dd.get && dd.set ? '[Getter/Setter]' : dd.get ? '[Getter]' : '[Setter]';
      return `${keyFmt(k)}: ${val}`;
    });
    return parts.length ? `${prefix}{ ${parts.join(', ')} }` : `${prefix}{}`;
  }
  // Safari adds "(In '<expression>', …)" to some errors; the expression would be instrumented code, so drop it (and the
  // line break it leaves inside the name), which also matches what Chrome and Node print
  const message = (m) => String(m).replace(/\.? \(In '[\s\S]*\)$/, '').replace(/\s+(?= is not )/, '');
  const errText = (e) => (e instanceof Error ? `${e.name}: ${message(e.message)}` : inspect(e, 1));
  const labelOf = (f) => (typeof f !== 'function' ? String(f) : fnSite.get(f)?.src || (f.name ? `${f.name}()` : 'callback'));

  // ---------- snapshots ----------
  // the environment a queued callback remembers (its [[Environment]]), as a frame id, for the stage's closure lines
  const remembers = (refs) => {
    const f = refs.find((r) => typeof r === 'function' && fnEnv.has(r));
    return f ? `e${fnEnv.get(f)}` : '';
  };
  const nameOf = (e) => (e.id === 0 ? 'Global' : e.block ? e.name : `${e.name}()`);
  const outerOf = (env) => {
    const names = [];
    for (let e = envs.get(env.parent); e; e = envs.get(e.parent)) names.push(nameOf(e));
    return names.join(' → ');
  };
  const homeOf = (v) => (typeof v === 'function' && fnEnv.has(v) ? `e${fnEnv.get(v)}` : ''); // the scope a function closes over
  function varsOf(env) {
    const out = [];
    for (const [name, { kind, get }] of env.get) {
      const r = read(get);
      const shown = r.threw ? (kind === 'l' || kind === 'c' || kind === 'k' ? '<uninitialized>' : '?') : short(r.v);
      const changed = env.shown.has(name) && env.shown.get(name) !== shown;
      env.shown.set(name, shown);
      out.push([name, shown, kindOf(r.v, r.threw), changed, homeOf(r.v)]);
    }
    if (env.hasRet && !env.live && env.id) out.push(['↩ return', short(env.ret), '', false, homeOf(env.ret)]);
    return out;
  }
  const frameView = (env, tone = env.tone) => ({
    id: `e${env.id}`,
    name: nameOf(env),
    tone,
    this: env.this,
    vars: varsOf(env),
    outer: env.id === 0 ? '' : outerOf(env),
    outerId: env.id === 0 || env.parent == null ? '' : `e${env.parent}`,
    note: env.paused ? `paused at ${env.paused}` : env.block && env.current ? 'this iteration (a let loop)' : tone === 'kept' ? 'kept alive by a closure' : tone === 'global' && !env.live ? 'global environment' : '',
  });
  function objectsOf(groups) {
    const list = [];
    const seen = new Set();
    const visit = (v) => {
      if (list.length >= 8 || v === null || typeof v !== 'object' || v === globalThis || seen.has(v) || hoistLabel.has(v)) return;
      seen.add(v);
      const entry = { id: oid(v), label: '', props: [], proto: [] };
      list.push(entry);
      const next = [];
      if (v instanceof VPromise) {
        entry.label = 'Promise';
        entry.props = [['[[State]]', v.state], ['[[Result]]', short(v.value, true)]];
        if (v.value && typeof v.value === 'object') next.push(v.value);
      } else {
        entry.label = Array.isArray(v) ? `Array(${v.length})` : iterEnv.has(v) ? (asyncIters.has(v) ? 'AsyncGenerator' : 'Generator') : v instanceof Map ? `Map(${v.size})` : v instanceof Set ? `Set(${v.size})` : ctorOf(v).trim() || 'Object';
        let keys = [];
        try {
          keys = Reflect.ownKeys(v).filter((k) => !(Array.isArray(v) && k === 'length'));
        } catch {
          keys = [];
        }
        for (const k of keys.slice(0, 6)) {
          const d = desc(v, k);
          if (!d) continue;
          if ('value' in d) {
            entry.props.push([typeof k === 'symbol' ? k.toString() : k, short(d.value, true)]);
            if (d.value && typeof d.value === 'object') next.push(d.value);
          } else entry.props.push([String(k), d.get && d.set ? 'get/set' : d.get ? 'getter' : 'setter']);
        }
        if (keys.length > 6) entry.props.push(['…', `${keys.length - 6} more`]);
        if (v instanceof Map) for (const [k, x] of [...v].slice(0, 4)) entry.props.push([short(k, true), short(x, true)]);
        if (v instanceof Set) for (const x of [...v].slice(0, 4)) entry.props.push(['·', short(x, true)]);
        try {
          for (let p = Object.getPrototypeOf(v), n = 0; p && n < 4; p = Object.getPrototypeOf(p), n++) {
            const name = protoName(p);
            entry.proto.push(name);
            if (name.startsWith('#')) next.push(p);
          }
          entry.proto.push('null');
        } catch {
          entry.proto = [];
        }
      }
      next.forEach(visit);
    };
    for (const list2 of groups) for (const env of list2) for (const { get } of env.get.values()) {
      const r = read(get);
      if (!r.threw) visit(r.v);
    }
    return list;
  }
  function snap(kind, say, extra = {}) {
    if (muted || (stopped && !extra.force)) return; // user code run by the recorder's own reads (a getter, a proxy trap) is not part of the story
    if (steps.length >= MAX_STEPS && !extra.force) {
      truncated = true;
      return;
    }
    muted++;
    try {
      const live = stack.map((id) => envs.get(id));
      const resting = [...envs.values()].filter((e) => !e.live && (e.kept || e.paused || (e.block && e.current) || (e.id === 0 && globalPopped)));
      steps.push({
        kind,
        line: extra.line ?? line,
        hoist: extra.hoist,
        phase: extra.phase || 'execution',
        say,
        stack: live.map((e) => frameView(e)),
        heap: resting.map((e) => frameView(e, e.id === 0 ? 'global' : e.paused ? 'paused' : e.block && e.current ? 'block' : 'kept')),
        objects: objectsOf([live, resting]),
        apis: timers.map((t) => [t.key, `${t.label} · ${Math.max(0, t.due - now)} ms`, remembers([t.fn])]),
        micro: [...ticks, ...micro].map((m) => [m.key, m.label, remembers(m.refs)]), // Node's nextTick queue runs first, so it is drawn at the front
        tasks: tasks.map((t) => [t.key, t.label, remembers(t.refs)]),
        logN: output.length,
        ring: !!extra.ring,
      });
    } finally {
      muted--;
    }
  }

  // ---------- reachability: which finished environments are still kept alive by closures ----------
  function reachable(extra) {
    const seen = new Set();
    const envSeen = new Set();
    let budget = 5000;
    const visitEnv = (env) => {
      if (!env || envSeen.has(env.id)) return;
      envSeen.add(env.id);
      for (const { get } of env.get.values()) {
        const r = read(get);
        if (!r.threw) visit(r.v, 0);
      }
      visitEnv(envs.get(env.parent));
    };
    const visit = (v, depth) => {
      if (v === null || (typeof v !== 'object' && typeof v !== 'function') || v === globalThis || seen.has(v) || --budget < 0 || depth > 6) return;
      seen.add(v);
      if (fnEnv.has(v)) visitEnv(envs.get(fnEnv.get(v)));
      if (iterEnv.has(v)) visitEnv(envs.get(iterEnv.get(v)));
      if (resolverOf.has(v)) visit(resolverOf.get(v), depth + 1);
      if (v instanceof VPromise) {
        visit(v.value, depth + 1);
        for (const r of v.reactions) [r.onF, r.onR, r.derived].forEach((x) => visit(x, depth + 1));
        return;
      }
      if (typeof v === 'function') return;
      try {
        if (v instanceof Map) for (const [k, x] of v) { visit(k, depth + 1); visit(x, depth + 1); }
        if (v instanceof Set) for (const x of v) visit(x, depth + 1);
        for (const k of Reflect.ownKeys(v)) {
          const d = desc(v, k);
          if (d && 'value' in d) visit(d.value, depth + 1);
          else if (d) { visit(d.get, depth + 1); visit(d.set, depth + 1); }
        }
        visit(Object.getPrototypeOf(v), depth + 1);
      } catch {
        /* a revoked proxy */
      }
    };
    muted++;
    try {
      visitEnv(global);
      stack.forEach((id) => visitEnv(envs.get(id)));
      for (const e of loopNow.values()) visitEnv(e); // the iteration that is running
      timers.forEach((t) => { visit(t.fn, 0); t.args.forEach((a) => visit(a, 0)); });
      [...ticks, ...micro, ...tasks].forEach((j) => j.refs.forEach((x) => visit(x, 0)));
      extra.forEach((x) => visit(x, 0));
    } finally {
      muted--;
    }
    return envSeen;
  }
  // after a frame pops or a job ends: decide which finished environments stay; report the ones that can be freed.
  // A just-popped frame's return value counts as reachable (the caller is about to store it).
  function collect(justPopped) {
    const reach = reachable(justPopped?.hasRet ? [justPopped.ret] : []);
    const freed = [];
    for (const env of envs.values()) {
      if (env.id === 0 || env.live || env.paused || env.current) continue;
      const keep = reach.has(env.id) && (env === justPopped || env.kept);
      if (env.kept && !keep) freed.push(env);
      env.kept = keep;
    }
    for (const env of freed) snap('gc', `Nothing can reach ${env.block ? `${env.name}’s` : `${env.name}()'s`} environment any more, so the garbage collector frees it.`);
  }

  // ---------- virtual event loop ----------
  let now = 0;
  let seq = 0;
  let timerIds = 0;
  const timers = [];
  const micro = [];
  const ticks = []; // process.nextTick (Node): emptied before every promise microtask
  const tasks = [];
  const unhandled = new Set();
  const activeIntervals = new Set();
  const enqueue = (job, say) => {
    job.key = `m${++seq}`;
    micro.push(job);
    snap('queue', say);
  };

  class VPromise {
    constructor(executor) {
      if (typeof executor !== 'function') throw new TypeError(`Promise resolver ${inspect(executor, 1)} is not a function`);
      this.state = 'pending';
      this.value = undefined;
      this.reactions = [];
      this.handled = false;
      const [res, rej] = this._fns();
      try {
        executor(res, rej);
      } catch (e) {
        rej(e);
      }
    }
    _fns() {
      let done = false;
      const res = (x) => {
        if (done) return;
        done = true;
        resolvePromise(this, x);
      };
      const rej = (e) => {
        if (done) return;
        done = true;
        settle(this, 'rejected', e);
      };
      resolverOf.set(res, this);
      resolverOf.set(rej, this);
      return [res, rej];
    }
    then(onF, onR) {
      return this._then(onF, onR);
    }
    _then(onF, onR, label) {
      const derived = new VPromise(noop);
      const r = { onF: typeof onF === 'function' ? onF : null, onR: typeof onR === 'function' ? onR : null, derived, fns: derived._fns(), label };
      unhandled.delete(this);
      this.handled = true;
      if (this.state === 'pending') this.reactions.push(r);
      else react(this, r);
      return derived;
    }
    catch(onR) {
      return this.then(undefined, onR);
    }
    finally(f) {
      if (typeof f !== 'function') return this.then(f, f);
      return this.then(
        (v) => VPromise.resolve(f()).then(() => v),
        (e) => VPromise.resolve(f()).then(() => {
          throw e;
        }),
      );
    }
    static resolve(v) {
      return v instanceof VPromise && v.constructor === VPromise ? v : new VPromise((r) => r(v));
    }
    static reject(e) {
      return new VPromise((_, r) => r(e));
    }
    static all(items) {
      return new VPromise((res, rej) => {
        const list = [...items];
        const out = new Array(list.length);
        let left = list.length;
        if (!left) return res(out);
        list.forEach((x, i) => VPromise.resolve(x).then((v) => {
          out[i] = v;
          if (--left === 0) res(out);
        }, rej));
      });
    }
    static allSettled(items) {
      return VPromise.all([...items].map((x) => VPromise.resolve(x).then((value) => ({ status: 'fulfilled', value }), (reason) => ({ status: 'rejected', reason }))));
    }
    static race(items) {
      return new VPromise((res, rej) => [...items].forEach((x) => VPromise.resolve(x).then(res, rej)));
    }
    static any(items) {
      return new VPromise((res, rej) => {
        const list = [...items];
        const errs = new Array(list.length);
        let left = list.length;
        if (!left) return rej(new AggregateError([], 'All promises were rejected'));
        list.forEach((x, i) => VPromise.resolve(x).then(res, (e) => {
          errs[i] = e;
          if (--left === 0) rej(new AggregateError(errs, 'All promises were rejected'));
        }));
      });
    }
  }
  Object.defineProperty(VPromise, 'name', { value: 'Promise' });
  Object.defineProperty(VPromise.prototype, Symbol.toStringTag, { value: 'Promise' });

  function resolvePromise(p, x) {
    if (x === p) return settle(p, 'rejected', new TypeError('Chaining cycle detected for promise #<Promise>'));
    if (x !== null && (typeof x === 'object' || typeof x === 'function')) {
      let then;
      try {
        then = x.then;
      } catch (e) {
        return settle(p, 'rejected', e);
      }
      if (typeof then === 'function') {
        // NewPromiseResolveThenableJob: adopting a promise costs a microtask of its own
        const [res, rej] = p._fns();
        enqueue({
          label: 'adopt the returned promise',
          refs: [x, p],
          run: () => {
            try {
              then.call(x, res, rej);
            } catch (e) {
              rej(e);
            }
          },
        }, 'The value is itself a promise (a thenable), so adopting its result is queued as a microtask: one extra tick.');
        return;
      }
    }
    settle(p, 'fulfilled', x);
  }
  function settle(p, state, value) {
    if (p.state !== 'pending') return;
    p.state = state;
    p.value = value;
    const rs = p.reactions;
    p.reactions = [];
    rs.forEach((r) => react(p, r));
    if (state === 'rejected' && !p.handled) unhandled.add(p);
  }
  function react(p, r) {
    const h = p.state === 'fulfilled' ? r.onF : r.onR;
    const label = r.label || (h ? `then(${labelOf(h)})` : `${p.state === 'fulfilled' ? 'then' : 'catch'} pass-through`);
    enqueue({
      label,
      refs: [r.onF, r.onR, p, r.derived],
      run: () => {
        const [res, rej] = r.fns;
        if (!h) return p.state === 'fulfilled' ? res(p.value) : rej(p.value);
        let out;
        try {
          out = h(p.value);
        } catch (e) {
          return rej(e);
        }
        res(out);
      },
    }, r.label?.startsWith('resume')
      ? `The awaited value is ready, so "${label}" joins the microtask queue.`
      : `The promise is ${p.state}, so its ${p.state === 'fulfilled' ? '.then' : 'rejection'} callback joins the microtask queue.`);
  }

  const addTimer = (fn, delay, args, interval) => {
    const ms = Math.max(0, Number(delay) || 0);
    const t = { id: ++timerIds, key: `t${timerIds}`, due: now + ms, ms, seq: ++seq, fn, args, interval, label: `${interval ? 'setInterval' : 'setTimeout'}(${labelOf(fn)})` };
    timers.push(t);
    snap('timer', `${interval ? 'setInterval' : 'setTimeout'} hands the callback to the browser's timer (${ms} ms) and returns at once. The callback can only run once the call stack is empty.`);
    return t.id;
  };
  const clearTimer = (id) => {
    for (const list of [timers, tasks]) {
      const i = list.findIndex((t) => t.id === id);
      if (i >= 0) list.splice(i, 1);
    }
    activeIntervals.delete(id);
  };
  const vSetTimeout = (fn, delay, ...args) => addTimer(fn, delay, args, false);
  const vSetInterval = (fn, delay, ...args) => {
    const id = addTimer(fn, delay, args, true);
    activeIntervals.add(id);
    return id;
  };
  const vQueueMicrotask = (fn) => {
    if (typeof fn !== 'function') throw new TypeError("Failed to execute 'queueMicrotask': parameter 1 is not of type 'Function'.");
    enqueue({ label: `queueMicrotask(${labelOf(fn)})`, refs: [fn], run: () => fn() }, 'queueMicrotask puts the callback straight into the microtask queue.');
  };

  const vProcess = {
    nextTick(fn, ...args) {
      if (typeof fn !== 'function') throw new TypeError('The "callback" argument must be of type function.');
      ticks.push({ key: `n${++seq}`, label: `process.nextTick(${labelOf(fn)})`, refs: [fn, ...args], run: () => fn(...args) });
      snap('queue', 'process.nextTick (Node only) puts the callback in the nextTick queue, which Node empties before any promise microtask.');
    },
    env: {},
  };

  const uncaught = (e) => {
    if (e instanceof StopRun) throw e;
    const text = `Uncaught ${errText(e)}`;
    output.push(text);
    firstError ??= text;
    snap('error', `${text}: the error escapes to the event loop, which reports it and carries on with the next task.`);
  };
  const runJob = (job) => {
    try {
      job.run();
    } catch (e) {
      uncaught(e);
    }
  };
  function drain() {
    if (!micro.length && !ticks.length) return;
    snap('drain', 'The call stack is empty, so the event loop now runs EVERY microtask, including ones added along the way, before any task.', { phase: 'loop', ring: true });
    // Node: the whole nextTick queue, then the whole promise queue (nextTicks queued meanwhile wait for it), again until both are empty
    while (ticks.length || micro.length) {
      while (ticks.length) {
        const t = ticks.shift();
        snap('micro', `nextTick: ${t.label} runs. Node empties the nextTick queue before any promise microtask.`, { phase: 'loop' });
        runJob(t);
        collect();
      }
      while (micro.length) {
        const m = micro.shift();
        snap('micro', `Microtask: ${m.label} runs.`, { phase: 'loop' });
        runJob(m);
        collect();
      }
    }
    for (const p of unhandled) {
      unhandled.delete(p);
      if (!p.handled) {
        output.push(`Uncaught (in promise) ${errText(p.value)}`);
        snap('error', 'A promise was rejected and nothing handled it: the engine reports an unhandled rejection.', { phase: 'loop' });
      }
    }
  }
  function loop() {
    for (let turns = 0; ; turns++) {
      if (turns > MAX_TURNS) {
        output.push('… stopped: the event loop kept going (an interval that is never cleared?)');
        break;
      }
      drain();
      if (!tasks.length) {
        if (!timers.length) break;
        timers.sort((a, b) => a.due - b.due || a.seq - b.seq);
        now = Math.max(now, timers[0].due);
        for (const t of timers.filter((x) => x.due <= now)) {
          timers.splice(timers.indexOf(t), 1);
          tasks.push({ key: `k${t.id}.${++seq}`, id: t.id, timer: t, label: labelOf(t.fn), refs: [t.fn, ...t.args] });
        }
        snap('due', `${now} ms on the clock: the timer is done, so its callback moves to the task queue.`, { phase: 'loop' });
      }
      const task = tasks.shift();
      const t = task.timer;
      if (t.interval && activeIntervals.has(t.id)) timers.push({ ...t, due: now + Math.max(1, t.ms), seq: ++seq });
      snap('task', `The microtask queue is empty, so the event loop takes ONE task: ${task.label}.`, { phase: 'loop', ring: true });
      runJob({ run: () => (typeof t.fn === 'function' ? t.fn.apply(globalThis, t.args) : undefined) });
      collect();
    }
  }

  // ---------- console ----------
  const print = (...args) => {
    if (muted || stopped) return;
    let text;
    muted++;
    try {
      text = args.map((a) => (typeof a === 'string' ? a : inspect(a))).join(' ');
    } finally {
      muted--;
    }
    output.push(text);
    snap('log', `console.log prints ${JSON.stringify(text.length > 60 ? `${text.slice(0, 59)}…` : text)}.`);
  };
  const vConsole = { log: print, info: print, warn: print, error: print, debug: print, table: print, dir: print };

  // ---------- hooks the instrumented code calls ----------
  const thisLabel = (site, thisG, newTarget) => {
    if (site.arrow) return 'lexical (arrow: no own this)';
    let v;
    try {
      v = thisG();
    } catch {
      return 'not created yet (call super first)';
    }
    if (newTarget) return `new object ${short(v)}`;
    if (v === undefined) return 'undefined';
    if (v === globalThis) return 'globalThis (window)';
    return short(v);
  };
  const creationSay = (env) => {
    const vars = [...env.get].slice(0, 4).map(([n, { kind, get }]) => {
      const r = read(get);
      return `${kind === 'p' ? 'param ' : ''}${n} = ${r.threw ? '<uninitialized>' : short(r.v)}`;
    });
    return `${env.name}() is called: a new execution context goes on top of the call stack, with this = ${env.this}.${vars.length ? ` Creation phase: ${vars.join(', ')}.` : ''}`;
  };
  const setOwn = (env, own) => own.forEach(([n, k, g]) => env.get.set(n, { kind: k, get: g }));
  const thisValue = (thisG) => {
    try {
      return thisG();
    } catch {
      return undefined;
    }
  };
  function endIteration(e) {
    e.current = false;
    for (const [key, x] of loopNow) if (x === e) loopNow.delete(key);
    collect(e);
  }
  const endIterationsUnder = (eid) => {
    for (const e of [...loopNow.values()]) {
      let p = e;
      while (p && p.block) p = envs.get(p.parent);
      if (p && p.id === eid) endIteration(e);
    }
  };
  const halt = (ln, after = `${MAX_RECS.toLocaleString('en-US')} steps`) => {
    if (!stopped) {
      line = ln;
      output.push(`… stopped: line ${ln} was still running after ${after}. Is there an endless loop?`);
      snap('error', `The engine stopped the run: line ${ln} was still going after ${after}, so this looks like an endless loop (a condition that never turns false). The stage shows where it was stuck.`, { force: true });
      stopped = true;
    }
    throw new StopRun();
  };
  const hooks = {
    __loop(ln) {
      if (stopped || ((++loops & 4095) === 0 && Date.now() - started > LOOP_MS)) halt(ln, `${LOOP_MS / 1000} s`);
    },
    __rec(ln, groups) {
      if (++recs > MAX_RECS || stopped) halt(ln);
      for (const [eid, list] of groups) {
        const env = envs.get(eid);
        if (env) list.forEach(([n, k, g]) => env.get.set(n, { kind: k, get: g }));
      }
      line = ln;
      snap('line', `Line ${ln} runs.`);
    },
    __enter(sid, parent, thisG, newTarget, own) {
      if (recs > MAX_RECS || stopped) halt(line);
      const site = sites[sid];
      const env = newEnv(site, parent);
      env.this = thisLabel(site, thisG, newTarget);
      setOwn(env, own);
      const p = envs.get(parent);
      if (p && p.id && !p.live && !p.kept && !p.paused) p.kept = true; // it was reachable after all
      push(env);
      snap('enter', creationSay(env), { phase: 'creation', hoist: site.line });
      return env.id;
    },
    __exit(eid) {
      const env = envs.get(eid);
      if (!env) return;
      pop(env);
      if (!muted) endIterationsUnder(eid); // a return or throw out of a let loop
      if (muted) return;
      env.kept = false;
      collect(env);
      const ret = env.hasRet ? short(env.ret) : 'undefined';
      snap('exit', `${env.name}() returns ${ret} and its execution context is popped off the stack.${env.kept ? ` Its environment stays in memory: a function created inside it can still reach ${[...env.get.keys()].slice(0, 3).join(', ') || 'it'} (a closure).` : ''}`);
    },
    __ret(eid, value) {
      const env = envs.get(eid);
      if (env) {
        env.ret = value;
        env.hasRet = true;
      }
      return value;
    },
    __mk(fn, eid, sid) {
      if (typeof fn === 'function') {
        fnEnv.set(fn, eid);
        if (sites[sid]) fnSite.set(fn, sites[sid]);
      }
      return fn;
    },
    __mko(obj, eid) {
      for (const k of Reflect.ownKeys(obj)) {
        const d = desc(obj, k);
        for (const f of [d?.value, d?.get, d?.set]) if (typeof f === 'function' && !fnEnv.has(f)) fnEnv.set(f, eid);
      }
      return obj;
    },
    __cur(own) {
      const env = pendingEnv;
      setOwn(env, own);
      snap('enter', creationSay(env), { phase: 'creation', hoist: env.site.line });
      return env.id;
    },
    __async(sid, parent, thisG, args, genFn) {
      const site = sites[sid];
      const env = newEnv(site, parent);
      env.this = thisLabel(site, thisG);
      const p = new VPromise(noop);
      const [res, rej] = p._fns();
      const gen = genFn.apply(thisValue(thisG), args || []);
      let first = true;
      const step = (mode, v) => {
        push(env);
        pendingEnv = env;
        if (!first) snap('resume', `${env.name}() resumes right after its await, with all its variables intact.`);
        first = false;
        let r;
        try {
          r = gen[mode](v);
        } catch (e) {
          pop(env);
          snap('exit', `${env.name}() throws ${errText(e)}: the promise it returned is rejected.`);
          rej(e);
          collect();
          return;
        }
        pop(env);
        if (r.done) {
          env.hasRet = true;
          env.ret = r.value;
          snap('exit', `${env.name}() finishes: the promise it returned is resolved with ${short(r.value)}.`);
          res(r.value);
          collect();
          return;
        }
        env.paused = 'await';
        const onF = (x) => step('next', x);
        const onR = (e) => step('throw', e);
        fnEnv.set(onF, env.id);
        fnEnv.set(onR, env.id);
        snap('pause', `await pauses ${env.name}(): its frame leaves the call stack, its environment waits in memory, and the caller carries on.`);
        VPromise.resolve(r.value instanceof AwaitMark ? r.value.v : r.value)._then(onF, onR, `resume ${env.name}()`);
      };
      step('next');
      return p;
    },
    __gen(sid, parent, thisG, args, genFn) {
      const site = sites[sid];
      const env = newEnv(site, parent);
      env.this = thisLabel(site, thisG);
      const gen = genFn.apply(thisValue(thisG), args || []);
      let started = false;
      let done = false;
      const run = (mode, v) => {
        if (done) return gen[mode](v);
        push(env);
        pendingEnv = env;
        if (started) snap('resume', `${mode === 'next' ? `next(${v === undefined ? '' : short(v)})` : `${mode}()`} resumes ${env.name}() right after its yield.`);
        started = true;
        let r;
        try {
          r = gen[mode](v);
        } catch (e) {
          pop(env);
          done = true;
          snap('exit', `${env.name}() throws ${errText(e)}.`);
          throw e;
        }
        pop(env);
        if (r.done) {
          done = true;
          env.hasRet = true;
          env.ret = r.value;
          snap('exit', `${env.name}() is done: next() returns { value: ${short(r.value)}, done: true }.`);
        } else {
          env.paused = 'yield';
          snap('pause', `yield hands ${short(r.value)} to the caller and pauses ${env.name}(): its frame leaves the stack, its variables stay in memory.`);
        }
        collect();
        return r;
      };
      const it = { next: (v) => run('next', v), return: (v) => run('return', v), throw: (e) => run('throw', e), [Symbol.iterator]() { return this; } };
      iterEnv.set(it, env.id);
      return it;
    },
    // a let/const loop whose body makes functions: every iteration gets its own environment (spec
    // CreatePerIterationEnvironment), so closures made in it remember that iteration's values
    __blk(ln, parent, own) {
      const key = `${parent}:${ln}`;
      const prev = loopNow.get(key);
      const k = prev ? prev.k + 1 : 0;
      const env = { id: nextEnv++, name: `iteration ${k}`, block: true, current: true, k, site: { line: ln, name: '' }, parent, get: new Map(), live: false, kept: false, paused: null, tone: 'block', this: '', shown: new Map() };
      envs.set(env.id, env);
      setOwn(env, own);
      loopNow.set(key, env);
      if (prev) endIteration(prev);
      const vars = [...env.get].slice(0, 3).map(([n, { get }]) => `${n} = ${short(read(get).v)}`).join(', ');
      snap('block', k === 0 ? `A let loop gives each iteration its own environment. Iteration 0 starts with ${vars}; functions made now remember this one.` : `Iteration ${k} gets a fresh environment: a copy of the last one, then updated, so ${vars}. The previous iteration's environment stays only if a function remembers it.`, { hoist: ln });
      return env.id;
    },
    __blkEnd(parent, ln) {
      const key = `${parent}:${ln}`;
      const e = loopNow.get(key);
      if (!e) return;
      loopNow.delete(key);
      endIteration(e);
    },
    __aw: (v) => new AwaitMark(v),
    // a module with top-level await: the script body is a generator; each await takes the global execution context off
    // the stack until the promise settles, then puts it back
    __main(genFn) {
      const gen = genFn.call(undefined);
      const step = (mode, v, first) => {
        if (!first) {
          mainPaused = false;
          stack.push(0);
          global.live = true;
          globalPopped = false;
          snap('resume', 'The module resumes right after its top-level await: the global execution context goes back on the call stack, with its variables intact.');
        }
        let r;
        try {
          r = gen[mode](v);
        } catch (e) {
          if (first) throw e; // before the first await the error escapes the script as usual
          endGlobal('The module stopped with an error, so the global execution context leaves the call stack.');
          uncaught(e); // a module's error is reported as uncaught, not as a rejected promise
          return;
        }
        if (r.done) {
          if (!first) endGlobal('The module has finished, so the global execution context leaves the call stack. Its variables live on in the global environment.');
          return;
        }
        const i = stack.lastIndexOf(0);
        if (i >= 0) stack.splice(i, 1);
        global.live = false;
        globalPopped = true;
        mainPaused = true;
        snap('pause', 'A top-level await pauses the whole module: the global execution context leaves the call stack and the rest of the script waits. Callbacks that are already queued can run meanwhile.');
        VPromise.resolve(r.value instanceof AwaitMark ? r.value.v : r.value)._then((x) => step('next', x), (e) => step('throw', e), 'resume the module');
      };
      step('next', undefined, true);
    },
    // a browser script's top-level var and function declarations are properties of window: mirror the engine's
    // bindings onto the global object (undone when the run ends, so runs sharing a global don't leak into each other)
    __win(list) {
      for (const [name, get, set] of list) {
        const prev = Object.getOwnPropertyDescriptor(globalThis, name);
        try {
          Object.defineProperty(globalThis, name, { get, set, configurable: true, enumerable: true });
          winSaved.push([name, prev]);
        } catch {
          /* a non-configurable global (undefined, NaN, Infinity) stays the engine's own */
        }
      }
    },
    // async generator (spec AsyncGenerator states): next/return/throw queue a request and return a promise; the body
    // runs until a yield settles the front request, pausing at every await on the way
    __agen(sid, parent, thisG, args, genFn) {
      const site = sites[sid];
      const env = newEnv(site, parent);
      env.this = thisLabel(site, thisG);
      const gen = genFn.apply(thisValue(thisG), args || []);
      const queue = []; // { mode, value, res, rej }
      let state = 'start'; // start · yield (paused at a yield) · running · done
      let started = false;
      const settle = (ok, v) => {
        const q = queue.shift();
        (ok ? q.res : q.rej)(v);
      };
      const step = (mode, v) => {
        const was = env.paused;
        state = 'running';
        push(env);
        pendingEnv = env;
        if (started) snap('resume', `${mode === 'next' ? '' : `${mode}() `}resumes ${env.name}() right after its ${was === 'yield' ? 'yield' : 'await'}.`);
        started = true;
        let r;
        try {
          r = gen[mode](v);
        } catch (e) {
          pop(env);
          state = 'done';
          snap('exit', `${env.name}() throws ${errText(e)}: the promise from next() is rejected.`);
          settle(false, e);
          collect();
          return serve();
        }
        pop(env);
        if (r.done) {
          state = 'done';
          env.hasRet = true;
          env.ret = r.value;
          snap('exit', `${env.name}() is done: the promise from next() resolves to { value: ${short(r.value)}, done: true }.`);
          settle(true, { value: r.value, done: true });
          collect();
          return serve();
        }
        if (r.value instanceof AwaitMark) {
          env.paused = 'await';
          const onF = (x) => step('next', x);
          const onR = (e) => step('throw', e);
          fnEnv.set(onF, env.id);
          fnEnv.set(onR, env.id);
          snap('pause', `await pauses ${env.name}(): its frame leaves the call stack and its environment waits in memory.`);
          VPromise.resolve(r.value.v)._then(onF, onR, `resume ${env.name}()`);
          return undefined;
        }
        env.paused = 'yield';
        state = 'yield';
        snap('pause', `yield settles the waiting next() with { value: ${short(r.value)}, done: false } and pauses ${env.name}() until the next call.`);
        settle(true, { value: r.value, done: false });
        collect();
        return serve();
      };
      const serve = () => {
        while (queue.length && state !== 'running') {
          const q = queue[0];
          if (state === 'start' && q.mode !== 'next') state = 'done'; // return()/throw() before the first next() just finishes it
          if (state === 'done') {
            if (q.mode === 'next') settle(true, { value: undefined, done: true });
            else if (q.mode === 'throw') settle(false, q.value);
            else {
              state = 'running'; // return(v) on a finished generator awaits v first
              VPromise.resolve(q.value)._then((x) => { state = 'done'; settle(true, { value: x, done: true }); serve(); }, (e) => { state = 'done'; settle(false, e); serve(); });
              return undefined;
            }
            continue;
          }
          if (q.mode === 'return') { // paused at a yield: await the value, then return there (finally blocks run)
            state = 'running';
            VPromise.resolve(q.value)._then((x) => step('return', x), (e) => step('throw', e));
            return undefined;
          }
          return step(q.mode, q.value);
        }
        return undefined;
      };
      const call = (mode) => (v) => new VPromise((res, rej) => {
        queue.push({ mode, value: v, res, rej });
        if (state !== 'running') serve();
      });
      const it = { next: call('next'), return: call('return'), throw: call('throw'), [Symbol.asyncIterator]() { return this; } };
      iterEnv.set(it, env.id);
      asyncIters.add(it);
      return it;
    },
    // yield* inside an async generator (spec: Await(next()), then pass the value on without awaiting it again);
    // throw() and return() reach the inner iterator, and leaving early closes it
    *__ayd(x) {
      const it = hooks.__aiter(x);
      let mode = 'next';
      let received;
      let open = true;
      try {
        for (;;) {
          let r;
          if (mode === 'throw') {
            if (typeof it.throw !== 'function') {
              open = false;
              if (typeof it.return === 'function') yield new AwaitMark(it.return());
              throw new TypeError('The iterator does not provide a throw method');
            }
            r = yield new AwaitMark(it.throw(received));
          } else r = yield new AwaitMark(it.next(received));
          if (r === null || typeof r !== 'object') throw new TypeError(`Iterator result ${short(r)} is not an object`);
          if (r.done) {
            open = false;
            return r.value;
          }
          try {
            received = yield r.value;
            mode = 'next';
          } catch (e) {
            received = e;
            mode = 'throw';
          }
        }
      } finally {
        if (open && typeof it.return === 'function') yield new AwaitMark(it.return());
      }
    },
    // for await: an async iterator, or a sync one whose values are awaited (spec CreateAsyncFromSyncIterator)
    __aiter(x) {
      const am = x == null ? undefined : x[Symbol.asyncIterator];
      if (am != null) return am.call(x);
      const sm = x == null ? undefined : x[Symbol.iterator];
      if (typeof sm !== 'function') throw new TypeError(`${short(x)} is not async iterable`);
      const it = sm.call(x);
      const lift = (r) => VPromise.resolve(r.value).then((value) => ({ value, done: r.done }));
      return { next: (v) => lift(it.next(v)), return: typeof it.return === 'function' ? (v) => lift(it.return(v)) : undefined };
    },
  };

  const params = ['window', 'console', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask', 'Promise', 'process', ...Object.keys(hooks), '__e0'];

  function run(fn, detailed) {
    const before = new Set(Reflect.ownKeys(globalThis));
    try {
      return runInner(fn, detailed);
    } finally {
      for (const [name, prev] of winSaved.reverse()) {
        if (prev) Object.defineProperty(globalThis, name, prev);
        else delete globalThis[name];
      }
      for (const k of Reflect.ownKeys(globalThis)) if (!before.has(k)) delete globalThis[k]; // window.y = 5, implicit globals
    }
  }
  function endGlobal(say) {
    for (const e of [...loopNow.values()]) endIteration(e);
    stack.length = 0;
    global.live = false;
    globalPopped = true;
    collect();
    snap('done', say, { phase: 'loop' });
  }
  function runInner(fn, detailed) {
    started = Date.now();
    if (inst?.module) global.this = 'undefined (module code)';
    // creation phase of the global execution context
    stack.push(0);
    snap('create', 'Creation phase: before line 1 runs, the engine creates the Global Execution Context and sets up memory for every declaration.', { phase: 'creation', line: 0 });
    if (detailed) for (const d of (inst.hoisted || []).slice(0, 10)) {
      const label = d.kind === 'f' ? `ƒ ${d.name}()` : d.kind === 'v' ? undefined : null;
      global.get.set(d.name, {
        kind: d.kind,
        get: () => {
          if (label === null) throw new ReferenceError('TDZ');
          if (label === undefined) return undefined;
          const mark = {};
          hoistLabel.set(mark, label);
          return mark;
        },
      });
      const say = d.kind === 'f' ? `function ${d.name} is stored whole, so it can be called even before line ${d.line}.`
        : d.kind === 'v' ? `var ${d.name} gets memory and the value undefined. The assignment on line ${d.line} waits for the execution phase.`
        : `${d.kind === 'k' ? 'class' : d.kind === 'l' ? 'let' : 'const'} ${d.name} is hoisted too, but stays uninitialised (the temporal dead zone) until line ${d.line} runs.`;
      snap('hoist', say, { phase: 'creation', hoist: d.line, line: 0 });
    }
    try {
      fn.call(globalThis, globalThis, vConsole, vSetTimeout, vSetInterval, clearTimer, clearTimer, vQueueMicrotask, VPromise, vProcess, ...Object.values(hooks), 0);
    } catch (e) {
      if (!(e instanceof StopRun)) uncaught(e);
    }
    if (stopped) return { steps, output, error: firstError, truncated };
    if (!mainPaused) endGlobal('The script has finished, so the global execution context leaves the call stack. Its variables live on in the global environment.');
    try {
      loop();
    } catch (e) {
      if (!(e instanceof StopRun)) throw e;
    }
    if (stopped) return { steps, output, error: firstError, truncated };
    snap('end', 'Nothing is left to run: the call stack, the microtask queue and the task queue are all empty.', { phase: 'loop' });
    return { steps, output, error: firstError, truncated };
  }

  return { params, run };
}
