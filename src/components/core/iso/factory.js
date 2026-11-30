// The Engine room's "Event loop" view (design/event-loop, design 1 · Factory floor). A recorded run (run.js) becomes one
// world per step: the call stack is a glass tube standing on its own, the event loop a robot arm that only ever swings
// forward from station to station (stack → microtask chute → timer press → task conveyor → stack…), Web APIs a timer
// press with a dial, the microtask queue a short express chute, the task queue a long conveyor. A callback keeps one key
// from the queue it waits in to the tube it runs in, so IsoStage slides it across instead of swapping it.
import { P, esc, defs, block, callout, depth, ellipse, zUnit, camKey } from './iso.js';

const f1 = (n) => n.toFixed(1);
const pts = (a) => a.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' ');
const ring = (c, a, r) => [c[0] + r * Math.cos((a * Math.PI) / 180), c[1] + r * Math.sin((a * Math.PI) / 180)];
const poly = (list, attrs) => `<polygon points="${pts(list.map((q) => P(q[0], q[1], q[2] || 0)))}" ${attrs}/>`;
const seg = (a, b, attrs) => {
  const p = P(a[0], a[1], a[2] || 0);
  const q = P(b[0], b[1], b[2] || 0);
  return `<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" ${attrs}/>`;
};
const circ = (c, r, z, n = 48) => Array.from({ length: n }, (_, i) => [...ring(c, (i * 360) / n, r), z]);
const ell = (x, y, z, r) => {
  const c = P(x, y, z);
  return [c[0], c[1], ...ellipse(r)];
};
function cylSide(x, y, z, r, h, fill, stroke = 'var(--iso-edge)', sw = 1.2) {
  const [bx, by, rx, ry] = ell(x, y, z, r);
  const ty = by - h * zUnit();
  return `<path d="M${f1(bx - rx)} ${f1(ty)}L${f1(bx - rx)} ${f1(by)}A${f1(rx)} ${f1(ry)} 0 0 0 ${f1(bx + rx)} ${f1(by)}L${f1(bx + rx)} ${f1(ty)}A${f1(rx)} ${f1(ry)} 0 0 1 ${f1(bx - rx)} ${f1(ty)}Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}
function cyl(x, y, z, r, h, side, top, stroke = 'var(--iso-edge)', sw = 1.2) {
  const [bx, by, rx, ry] = ell(x, y, z + h, r);
  return `${cylSide(x, y, z, r, h, side, stroke, sw)}<ellipse cx="${f1(bx)}" cy="${f1(by)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${top}" stroke="${stroke}" stroke-width="${sw}"/>`;
}
// a clock dial on the press's +x face; frac 0..1 sweeps the hand
function dial(fx, cy, cz, r, frac, label) {
  const at = (u, v) => P(fx, cy - u, cz + v);
  const face = Array.from({ length: 40 }, (_, i) => at(Math.sin((i / 40) * Math.PI * 2) * r, Math.cos((i / 40) * Math.PI * 2) * r));
  let s = `<polygon points="${pts(face)}" fill="${frac > 0.99 ? 'color-mix(in srgb, var(--acid) 60%, var(--iso-top))' : 'var(--iso-top)'}" stroke="var(--iso-edge)" stroke-width="2"/>`;
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    const a = at(Math.sin(t) * r * 0.78, Math.cos(t) * r * 0.78);
    const b = at(Math.sin(t) * r * 0.92, Math.cos(t) * r * 0.92);
    s += `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="var(--iso-edge)" stroke-width="1.5"/>`;
  }
  const t = frac * Math.PI * 2;
  const c = at(0, 0);
  const h = at(Math.sin(t) * r * 0.75, Math.cos(t) * r * 0.75);
  s += `<line x1="${f1(c[0])}" y1="${f1(c[1])}" x2="${f1(h[0])}" y2="${f1(h[1])}" stroke="var(--plasma)" stroke-width="3.5" stroke-linecap="round"/><circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="3.5" fill="var(--iso-edge)"/>`;
  if (label) {
    const l = at(0, r + 0.42);
    s += `<text class="iso-dial" text-anchor="middle" dominant-baseline="central" x="${f1(l[0])}" y="${f1(l[1])}">${esc(label)}</text>`;
  }
  return s;
}
// a name plate: the concept in bold, the metaphor (or what the loop is doing) under it
// a name plate's screen rect [x0, y0, x1, y1]: drawn by tag(), framed by the phone camera (focus)
const tagRect = ({ at, t1, dx, dy }, t2) => {
  const p = P(...at);
  const w = Math.max(26 + t1.length * 10.2, 26 + t2.length * 8);
  return [p[0] + dx - w / 2, p[1] + dy - 24, p[0] + dx + w / 2, p[1] + dy + 24];
};
function tag(g, t2 = g.t2) {
  const [x0, y0, x1] = tagRect(g, t2);
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const cy = y0 + 24;
  const { t1, color } = g;
  return `<g class="iso-tag"><rect class="bg" x="${f1(cx - w / 2)}" y="${f1(cy - 24)}" width="${f1(w)}" height="48" rx="9"/><rect x="${f1(cx - w / 2)}" y="${f1(cy - 24)}" width="6" height="48" rx="3" fill="var(--${color})"/><text class="t1" x="${f1(cx + 3)}" y="${f1(cy - 8)}" text-anchor="middle" dominant-baseline="central">${esc(t1)}</text><text class="t2" x="${f1(cx + 3)}" y="${f1(cy + 11)}" text-anchor="middle" dominant-baseline="central">${esc(t2)}</text></g>`;
}

// ---------- the floor plan (world units) ----------
const C = [12, 12]; // the arm's pivot
const T = [6.2, 6.2]; // the tube's axis
const TR = 1.75;
const TH = 7.8;
const AR = 4.6;
const AZ = 1.6;
const CUBE = 1.9;
const IN = [T[0] - CUBE / 2, T[1] - CUBE / 2];
const TOP = [IN[0], IN[1], TH + 0.6]; // where a callback the loop took waits above the tube
const CH = [8.8, 15.6, 3.0, 5.2]; // the chute: x0, x1, y0, y1
const rampZ = (x) => 0.4 + ((x - CH[0]) / (CH[1] - CH[0])) * 1.2;
const SLOTS = { stack: 5, micro: 3, api: 3, task: 7 };
const slot = (zone, i) => {
  if (zone === 'stack') return [IN[0], IN[1], 0.3 + i * 1.32];
  if (zone === 'micro') return [9.0 + 2.25 * i, 3.15, rampZ(9.95 + 2.25 * i)];
  if (zone === 'api') return [17.65, 10.45 + 2.3 * i, i ? 0 : 0.3];
  return [5.2 + 2.3 * i, 18.75, 0.7];
};
// stations the arm looks at; forward = increasing angle
const ST = { stack: { a: 225, pt: T, r: 2.3 }, micro: { a: 271, pt: [12.2, 4.1], r: 2.4 }, api: { a: 337, pt: [18.7, 9.2], r: 2.6 }, task: { a: 485, pt: [6.6, 19.7], r: 2.0 } };
const STATION = { done: 'micro', drain: 'micro', micro: 'micro', due: 'api', task: 'task', end: 'stack' };
const TAGS = {
  stack: { at: [T[0], T[1], 0], t1: 'CALL STACK', t2: 'glass tube · newest on top', color: 'uv', dx: -150, dy: -60 },
  micro: { at: [CH[1], CH[2], 1.6], t1: 'MICROTASK QUEUE', t2: 'express chute · goes first', color: 'volt', dx: 70, dy: -50 },
  api: { at: [20.4, 6.8, 0], t1: 'WEB APIs', t2: 'timer press', color: 'acid', dx: 70, dy: 40 },
  task: { at: [13.4, 20.9, 0], t1: 'TASK QUEUE', t2: 'long conveyor · one at a time', color: 'ice', dx: 0, dy: 34 },
  loop: { at: [C[0], C[1], 0], t1: 'EVENT LOOP', t2: '', color: 'plasma', dx: 0, dy: 46 },
};
const SAYS = {
  stack: 'checks the stack → busy, waits',
  micro: 'takes ALL microtasks, one by one',
  api: 'checks the timers',
  task: 'takes ONE task',
  idle: 'everything empty → waits',
};

let statics = null; // the floor never changes; built once per stage id
function floor(id) {
  if (statics?.id === id && statics.cam === camKey()) return statics.s;
  let s = poly(circ(C, 6.4, 0), 'fill="color-mix(in srgb, var(--text) 5%, transparent)" stroke="var(--acid)" stroke-width="7" stroke-dasharray="14 10"');
  s += poly(circ(C, 6.4, 0), 'fill="none" stroke="var(--iso-edge)" stroke-width="7" stroke-dasharray="10 14" stroke-dashoffset="12"');
  // call stack: pedestal + glass tube (back half)
  s += cyl(T[0], T[1], 0, 2.1, 0.3, `url(#${id}-h-uv)`, 'color-mix(in srgb, var(--uv) 20%, var(--iso-top))');
  s += cyl(T[0], T[1], 0.3, TR, TH, 'color-mix(in srgb, var(--ice) 9%, transparent)', 'color-mix(in srgb, var(--ice) 14%, transparent)', 'color-mix(in srgb, var(--ice) 70%, var(--iso-edge))', 1.6);
  // web apis: the timer press and its output tray
  s += block({ x: 17, y: 6.8, z: 0, w: 3.4, d: 3.4, h: 3.0, hatch: 'acid', tint: 'acid', shadow: true, op: 1 }, id);
  s += block({ x: 17.4, y: 10.2, z: 0, w: 2.4, d: 2.4, h: 0.3, hatch: 'acid', op: 1 }, id);
  // microtask queue: the express chute sloping down to the tube
  const [x0, x1, y0, y1] = CH;
  s += poly([[x0, y1, 0], [x1, y1, 0], [x1, y1, 1.6], [x0, y1, 0.4]], 'fill="var(--iso-side)" stroke="var(--iso-edge)" stroke-width="1.2"');
  s += poly([[x1, y0, 0], [x1, y1, 0], [x1, y1, 1.6], [x1, y0, 1.6]], `fill="url(#${id}-h-volt)" stroke="var(--iso-edge)" stroke-width="1.2"`);
  s += poly([[x0, y0, 0.4], [x1, y0, 1.6], [x1, y1, 1.6], [x0, y1, 0.4]], 'fill="color-mix(in srgb, var(--volt) 28%, var(--iso-top))" stroke="var(--iso-edge)" stroke-width="1.2"');
  s += block({ x: x0 - 0.3, y: y0, z: 0, w: 0.3, d: y1 - y0, h: 1.0, hatch: 'volt', op: 1 }, id);
  // task queue: the long conveyor
  s += block({ x: 4.6, y: 18.6, z: 0, w: 17.6, d: 2.3, h: 0.7, hatch: 'ice', shadow: true, op: 1 }, id);
  for (let x = 5.2; x < 22; x += 0.9) s += seg([x, 18.7, 0.71], [x, 20.8, 0.71], 'stroke="var(--iso-edge)" stroke-width="1" opacity="0.35"');
  for (const x of [9.5, 13.5, 17.5]) s += `<polyline points="${pts([[x + 0.6, 18.9], [x, 19.75], [x + 0.6, 20.6]].map((q) => P(q[0], q[1], 0.72)))}" fill="none" stroke="var(--ice)" stroke-width="3" stroke-linecap="round"/>`;
  // event loop: the arm's base
  s += cyl(C[0], C[1], 0, 1.35, 1.0, `url(#${id}-h-plasma)`, 'color-mix(in srgb, var(--plasma) 25%, var(--iso-top))');
  statics = { id, cam: camKey(), s };
  return s;
}

// a callback's top: its function's name when that is short, else #n
const shortName = (label) => {
  const inner = /^\w+\((.*)\)$/.exec(label)?.[1] ?? label;
  return /^[\w$]{1,6}$/.test(inner) ? inner : null;
};
const TINT = { micro: 'volt', tick: 'plasma', task: 'ice' };
const isTick = (label) => /^process\.nextTick/.test(label);
const plain = (label) => String(label).replace(/ · \d+ ms$/, '');

// the whole floor, the same for every step so the camera never moves
const BOX = (() => {
  const ps = [[4.6, 2.6, 0], [22.6, 2.6, 0], [4.6, 21.4, 0], [22.6, 21.4, 0], [T[0] - 2.2, T[1] - 2.2, TH + 3.4], [T[0] + 2.2, T[1] + 2.2, TH + 3.4]].map((q) => P(...q));
  const xs = ps.map((p) => p[0]);
  const ys = ps.map((p) => p[1]);
  return [Math.min(...xs) - 40, Math.min(...ys) - 70, Math.max(...xs) + 120, Math.max(...ys) + 30]; // headroom: the step chip sits top-left
})();

// a phone's camera: frame only what this step is about (the tube, the arm, the station it works, every pill), so the
// words stay readable; the stage glides between frames. Wide screens keep BOX, the whole floor.
function focus(zone, loop, callouts, blocks) {
  let b = [1e9, 1e9, -1e9, -1e9];
  const add = (r) => (b = [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[2]), Math.max(b[3], r[3])]);
  const pt = (q) => add([...P(...q), ...P(...q)]);
  pt([C[0], C[1], AZ]);
  add(tagRect(TAGS.loop, SAYS[loop] || SAYS.stack));
  if (zone === 'stack') [[T[0] - 2.2, T[1] - 2.2, TH + 3.4], [T[0] + 2.2, T[1] + 2.2, 0], [T[0] - 2.2, T[1] + 2.2, 0], [T[0] + 2.2, T[1] - 2.2, 0]].forEach(pt);
  else {
    const st = ST[zone];
    [[st.pt[0] - st.r, st.pt[1] - st.r, 0], [st.pt[0] + st.r, st.pt[1] + st.r, 0], [st.pt[0] + st.r, st.pt[1] - st.r, 2], [st.pt[0] - st.r, st.pt[1] + st.r, 0]].forEach(pt);
    for (let i = 0; i < SLOTS[zone]; i++) {
      const [x, y, z] = slot(zone, i);
      [[x, y, z + 1.25], [x + CUBE, y + CUBE, z]].forEach(pt);
    }
  }
  add(tagRect(TAGS[zone], TAGS[zone].t2));
  for (const c of callouts) {
    const a = blocks.find((o) => o.key === c.at);
    if (a.zone !== zone) continue;
    const p = P(a.x + a.w / 2, a.y + a.d / 2, a.z + a.h);
    const w = 20 + Math.min(34, c.text.length) * 8.2;
    add([p[0] + c.dx - w / 2, p[1] + c.dy - 14, p[0] + c.dx + w / 2, p[1]]);
  }
  const w = b[2] - b[0] + 20;
  return [b[0] - 10, b[1] - 0.45 * w, b[2] + 10, b[3] + 0.32 * w]; // room for the step chip and the nav buttons, which keep their css px at any zoom
}

/** one world per step: { blocks, links: [], callouts, box }. The arm rides along as block 'arm' (no size: not drawn as a box).
 *  narrow (a phone): each world's box frames only that step (focus), and `frame` is the largest box, the stage's shape */
export function factoryWorlds(steps, output = [], narrow = false) {
  const ident = new Map(); // queue key → callback identity (a timer and the task it becomes share one)
  const tops = new Map();
  const frameOf = new Map(); // frame id → the callback it runs
  const idOf = (key) => {
    if (!ident.has(key)) ident.set(key, /^k(\d+)\./.test(key) ? `t${/^k(\d+)\./.exec(key)[1]}` : key);
    return ident.get(key);
  };
  const topOf = (key, label) => {
    const id = idOf(key);
    if (!tops.has(id)) tops.set(id, shortName(label) || `#${tops.size + 1}`);
    return tops.get(id);
  };
  let ang = ST.stack.a;
  let station = 'stack';
  let carried = null; // the callback the loop took, before its frame is on the stack
  let dial = 0;
  let prev = null;
  const worlds = [];

  for (const s of steps) {
    // the arm turns only forward, to the station this step is about (callbacks running keep it where it took them)
    const want = STATION[s.kind] || station;
    if (want !== station) {
      ang += (ST[want].a % 360 - (ang % 360) + 360) % 360;
      station = want;
    }
    if (s.kind === 'due' || s.kind === 'end' || s.kind === 'done') carried = null;
    if ((s.kind === 'micro' || s.kind === 'task') && prev) {
      const now = new Set((s.kind === 'micro' ? s.micro : s.tasks).map((q) => q[0]));
      const gone = (s.kind === 'micro' ? prev.micro : prev.tasks).find((q) => !now.has(q[0]));
      carried = gone ? { id: idOf(gone[0]), face: s.kind === 'micro' && isTick(gone[1]) ? 'tick' : s.kind, top: topOf(gone[0], gone[1]), label: plain(gone[1]) } : null;
    }
    if (carried && s.stack.length && prev && !prev.stack.length) {
      frameOf.set(s.stack[0].id, carried);
      carried = null;
    }
    if (s.kind === 'due') dial = 1;
    else if (s.apis.some((a) => !prev?.apis.some((b) => b[0] === a[0]))) dial = 0; // a new timer starts

    const blocks = [];
    const callouts = [];
    const used = new Set();
    const keyOf = (k) => {
      let u = k;
      while (used.has(u)) u += '+'; // an interval's next timer while its last task still runs
      used.add(u);
      return u;
    };
    const item = (k, [x, y, z], o) => {
      const b = { key: keyOf(k), x, y, z, w: CUBE, d: CUBE, h: 1.25, shadow: true, fch: 3.3, ...o };
      blocks.push(b);
      return b;
    };

    // the call stack, newest on top
    const frames = s.stack.slice(-SLOTS.stack);
    frames.forEach((f, i) => {
      const cb = frameOf.get(f.id);
      const name = String(f.name).replace(/\(\)$/, '');
      const global = f.tone === 'global';
      item(cb ? `cb-${cb.id}` : `st-${f.id}`, slot('stack', i), {
        zone: 'stack',
        hatch: cb ? TINT[cb.face] : global ? 'uv' : 'plasma',
        face: cb ? cb.face : global ? 'script' : 'call',
        top: i === 0 && s.stack.length > SLOTS.stack ? `+${s.stack.length - SLOTS.stack + 1}` : global ? 'main' : cb && name === 'anonymous' ? cb.top : name,
        hot: i === frames.length - 1,
      });
    });
    if (carried) item(`cb-${carried.id}`, TOP, { zone: 'stack', shadow: false, hatch: TINT[carried.face], face: carried.face, top: carried.top, hot: true });
    const lane = (zone, list, face, hatch) => {
      const shown = list.slice(0, SLOTS[zone]);
      shown.forEach(([k, label], i) => item(`cb-${idOf(k)}`, slot(zone, i), { zone, face: isTick(label) ? 'tick' : face, hatch: isTick(label) ? TINT.tick : hatch, top: topOf(k, label) }));
      if (list.length > shown.length) callouts.push({ key: `more-${zone}`, at: blocks[blocks.length - 1].key, dx: 0, dy: -58, up: true, text: `+${list.length - shown.length} more waiting` });
    };
    lane('micro', s.micro, 'micro', 'volt');
    lane('api', s.apis, 'timer', 'acid');
    lane('task', s.tasks, 'task', 'ice');

    // what this step is about, in one pill straight above it
    const at = (k) => blocks.find((b) => b.key === `cb-${idOf(k)}`)?.key;
    const hot = blocks.find((b) => b.hot)?.key;
    const last = (list) => list[list.length - 1];
    let say = null;
    if (s.kind === 'log' && output[s.logN - 1] !== undefined) say = { at: hot, text: `prints ${output[s.logN - 1]}`, hot: true };
    else if (s.kind === 'error') say = { at: hot, text: 'error', bad: true };
    else if (s.kind === 'timer' && s.apis.length) say = { at: at(last(s.apis)[0]), text: plain(last(s.apis)[1]) };
    else if (s.kind === 'queue' && s.micro.length) say = { at: at(last(s.micro)[0]), text: `${last(s.micro)[1]} → microtasks` };
    else if (s.kind === 'due' && s.tasks.length) say = { at: at(last(s.tasks)[0]), text: 'timer done → task queue' };
    else if ((s.kind === 'micro' || s.kind === 'task') && carried) say = { at: `cb-${carried.id}`, text: `runs ${carried.label}`, hot: true };
    else if (s.kind === 'enter' && hot && s.stack.length > 1) say = { at: hot, text: `calls ${last(s.stack).name}` };
    if (say?.at) callouts.push({ key: 'say', dx: 0, dy: -64, up: true, ...say });

    const idle = !s.stack.length && !s.micro.length && !s.tasks.length && !s.apis.length && !carried;
    const loop = idle ? 'idle' : station;
    blocks.push({ key: 'arm', ang, dial, timer: s.apis[0] ? /(\d+) ms$/.exec(s.apis[0][1])?.[1] ?? null : null, loop });
    // a phone frames the zone this step's pill is about (else where the arm looks): the tube or one station
    const zone = blocks.find((o) => o.key === say?.at)?.zone || (station === 'stack' || loop === 'idle' ? 'stack' : station);
    worlds.push({ blocks, links: [], callouts, box: narrow ? focus(zone, loop, callouts, blocks) : BOX });
    prev = s;
  }
  if (narrow) {
    // the stage's shape: tall enough for the tallest frame, so the width always sets the zoom
    const frame = [1, Math.min(1.6, Math.max(...worlds.map((w) => (w.box[3] - w.box[1]) / (w.box[2] - w.box[0]))))]; // capped: a taller frame zooms out instead
    for (const w of worlds) w.frame = frame;
  }
  return worlds;
}

const near = (ang, a) => Math.abs(((((ang - a) % 360) + 540) % 360) - 180);

/** SVG markup for an (interpolated) factory world: same signature as iso.js draw */
export function drawFactory(id, map, links, view) {
  const arm = map.get('arm') || { ang: ST.stack.a, dial: 0, loop: 'stack' };
  let s = `${defs(id)}<rect x="${f1(view[0] - 3000)}" y="${f1(view[1] - 3000)}" width="${f1(view[2] + 6000)}" height="${f1(view[3] + 6000)}" fill="url(#${id}-floor)"/>`;
  s += floor(id);
  // the station the arm is looking at glows
  for (const st of Object.values(ST)) {
    const d = near(arm.ang, st.a);
    if (d >= 20) continue;
    const [cx, cy, rx, ry] = ell(st.pt[0], st.pt[1], 0.02, st.r);
    s += `<ellipse class="iso-look" cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="color-mix(in srgb, var(--plasma) 18%, transparent)" stroke="var(--plasma)" stroke-width="3" opacity="${(1 - d / 20).toFixed(3)}"/>`;
  }
  // callbacks, back to front
  const items = [...map.values()].filter((o) => o.w != null && o.op > 0.01);
  items.sort((a, b) => depth(a.x, a.y, a.z) - depth(b.x, b.y, b.z));
  for (const o of items) s += block(o, id);
  // the tube's front glass
  const [bx, by, rx] = ell(T[0], T[1], 0.3, TR);
  const ty = by - TH * zUnit();
  s += `<g stroke="color-mix(in srgb, var(--ice) 75%, var(--iso-edge))" stroke-width="1.6" fill="none"><line x1="${f1(bx - rx)}" y1="${f1(ty)}" x2="${f1(bx - rx)}" y2="${f1(by)}"/><line x1="${f1(bx + rx)}" y1="${f1(ty)}" x2="${f1(bx + rx)}" y2="${f1(by)}"/><path d="M${f1(bx - rx)} ${f1(by)}A${f1(rx)} ${f1(ell(0, 0, 0, TR)[3])} 0 0 0 ${f1(bx + rx)} ${f1(by)}"/></g>`;
  s += `<line x1="${f1(bx - rx * 0.55)}" y1="${f1(ty + 14)}" x2="${f1(bx - rx * 0.55)}" y2="${f1(by - 4)}" stroke="#fff" stroke-width="3" opacity="0.25"/>`;
  if (depth(1, 0) > depth(0, 0)) s += dial(20.4, 8.5, 1.75, 1.0, Math.max(0, Math.min(1, arm.dial)), arm.timer != null ? `${arm.timer} ms` : ''); // only while the press's +x face is toward the camera
  // the robot arm
  const r = (arm.ang * Math.PI) / 180;
  const tip = ring(C, arm.ang, AR);
  const n = [-Math.sin(r) * 0.4, Math.cos(r) * 0.4];
  s += seg([tip[0], tip[1], AZ - 0.3], [tip[0], tip[1], 0.05], 'class="iso-scan" stroke="var(--acid)" stroke-width="2.5"');
  s += seg([C[0], C[1], 1.0], [C[0], C[1], AZ], 'stroke="var(--iso-edge)" stroke-width="12" stroke-linecap="round"');
  s += seg([C[0], C[1], 1.0], [C[0], C[1], AZ], 'stroke="var(--plasma)" stroke-width="7" stroke-linecap="round"');
  s += seg([C[0], C[1], AZ], [tip[0], tip[1], AZ], 'stroke="var(--iso-edge)" stroke-width="13" stroke-linecap="round"');
  s += seg([C[0], C[1], AZ], [tip[0], tip[1], AZ], 'stroke="var(--plasma)" stroke-width="8" stroke-linecap="round"');
  for (const k of [1, -1]) s += seg([tip[0], tip[1], AZ], [tip[0] + k * n[0], tip[1] + k * n[1], AZ - 0.6], 'stroke="var(--iso-edge)" stroke-width="4" stroke-linecap="round"');
  const j = P(C[0], C[1], AZ);
  const tp = P(tip[0], tip[1], AZ);
  s += `<circle cx="${f1(j[0])}" cy="${f1(j[1])}" r="8" fill="var(--iso-top)" stroke="var(--iso-edge)" stroke-width="2"/><circle cx="${f1(tp[0])}" cy="${f1(tp[1])}" r="6" fill="var(--acid)" stroke="var(--iso-edge)" stroke-width="2"/>`;
  // name plates
  for (const [k, g] of Object.entries(TAGS)) s += tag(g, k === 'loop' ? SAYS[arm.loop] || SAYS.stack : g.t2);
  for (const o of map.values()) {
    if (!o.at || o.op <= 0.01) continue;
    const a = map.get(o.at);
    if (a?.w != null) s += callout({ ...o, x: a.x + a.w / 2, y: a.y + a.d / 2, z: a.z + a.h });
  }
  return s;
}
