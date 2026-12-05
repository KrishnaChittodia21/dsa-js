// The Engine room's isometric 3D stage (design/js-core-v2). Pure functions: a recorded step (src/core/engine/run.js)
// becomes world objects (blocks, links, callouts), and those become SVG markup. Two layouts share the data:
//   board — the whole engine on one board, same place for everything, for any code (S1)
//   scene — floating platforms, the camera moves to where the step happens and the rest fades back; the running
//           frame's line to the environment it looks variables up in is drawn (S2)
// World axes: x runs down-right, y down-left, z up (30° isometric). Colours are CSS variables (core.css .cx-iso).

export const C30 = Math.cos(Math.PI / 6);
export const U = 26; // px per world unit

// The camera: yaw turns the world round its z axis (45° is the classic isometric view, any angle works), pitch tilts
// it (35.26° squashes the ground 2:1). IsoStage sets it just before drawing and puts the default back right after,
// so world builders (boxes, plates) always measure in the default view. At the default P is exactly the old formula.
const K = Math.SQRT2 * C30 * U; // px per world unit along the ground
export const DEFAULT_CAM = [45, (Math.asin(0.5 / C30) * 180) / Math.PI];
let cam;
export function setCamera(yaw = DEFAULT_CAM[0], pitch = DEFAULT_CAM[1]) {
  const a = (yaw * Math.PI) / 180;
  const e = (pitch * Math.PI) / 180;
  cam = { s: Math.sin(a), c: Math.cos(a), se: Math.sin(e), ce: Math.cos(e) };
}
setCamera();
export const P = (x, y, z) => [K * (x * cam.c - y * cam.s), K * cam.se * (x * cam.s + y * cam.c) - z * K * cam.ce];
/** painter's order: larger is nearer the camera (draw later) */
export const depth = (x, y, z = 0) => x * cam.s + y * cam.c + z * 0.354;
/** a ground circle of radius r on screen: [rx, ry]; zUnit(): screen px per unit of height */
export const ellipse = (r) => [r * K, r * K * cam.se];
export const zUnit = () => K * cam.ce;
/** changes whenever the camera does: for caches of drawn statics */
export const camKey = () => `${cam.s.toFixed(4)},${cam.c.toFixed(4)},${cam.se.toFixed(4)}`;
// the ground's two unit directions on screen
const axes = () => {
  const o = P(0, 0, 0);
  const a = P(1, 0, 0);
  const b = P(0, 1, 0);
  return [[a[0] - o[0], a[1] - o[1]], [b[0] - o[0], b[1] - o[1]]];
};
const f1 = (n) => n.toFixed(1);
const pts = (a) => a.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' ');
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clip = (s, n) => {
  const t = String(s ?? '');
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

const HATCH = ['plasma', 'uv', 'ice', 'acid', 'volt', 'bad'];
const TONE = { global: 'uv', fn: 'plasma', cb: 'ice', kept: 'volt', paused: 'acid', block: 'acid' };

export function defs(id) {
  const hatch = (n) =>
    `<pattern id="${id}-h-${n}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="7" height="7" fill="color-mix(in srgb, var(--${n}) 24%, var(--iso-top))"/><rect width="3.2" height="7" fill="var(--${n})"/></pattern>`;
  // the floor grid: one world unit per cell, turned and squashed with the camera
  const [a, b] = axes();
  const grid = `<pattern id="${id}-floor" width="1" height="1" patternUnits="userSpaceOnUse" patternTransform="matrix(${[...a, ...b].map((n) => n.toFixed(3)).join(',')},0,0)"><path d="M0 0H1M0 0V1" fill="none" stroke="var(--iso-grid)" stroke-width="${(1 / U).toFixed(3)}"/></pattern>`;
  return `<defs><filter id="${id}-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>${grid}${HATCH.map(hatch).join('')}</defs>`;
}

// one block: a lit top, a dark side carrying the label, a hatched side in its zone colour, a soft shadow
/**
 * A live effect on a block (o.fx), drawn at the middle of its top face and scaled by o.fxs (1 = about one block).
 * fire: flickering flames, a glow and rising embers · glow: a pulsing ring · sparkle: twinkling stars (a win) ·
 * ripple: rings spreading on water. The SVG is rebuilt every tween frame, so each animation starts at a negative delay
 * taken from one clock (--ph): it keeps its phase across rebuilds and reads as one unbroken motion.
 */
function fx(o, id) {
  const p = P(o.x + o.w / 2, o.y + o.d / 2, o.z + o.h);
  const k = o.fxs ?? 1;
  const ph = `--ph:${-(performance.now() % 60000).toFixed(0)}ms`;
  const g = (inner) => `<g class="iso-fx fx-${o.fx}" style="${ph}" transform="translate(${f1(p[0])},${f1(p[1])}) scale(${k.toFixed(2)})">${inner}</g>`;
  if (o.fx === 'fire') {
    const flame = (c, sx, sy, n) => `<path class="fx-fl fx-fl${n}" d="M0,0 C${-9 * sx},-4 ${-9 * sx},${-16 * sy} 0,${-30 * sy} C${9 * sx},${-16 * sy} ${9 * sx},-4 0,0Z" fill="${c}"/>`;
    const ember = (cx, n) => `<circle class="fx-em fx-em${n}" cx="${cx}" cy="-8" r="1.8"/>`;
    return g(`<ellipse class="fx-glow" rx="24" ry="13" fill="#ff7a1a" filter="url(#${id}-soft)"/>${flame('#ff4d1a', 1, 1, 1)}${flame('#ff9a1f', 0.72, 0.78, 2)}${flame('#ffe066', 0.42, 0.5, 3)}${ember(-5, 1)}${ember(4, 2)}${ember(0, 3)}`);
  }
  if (o.fx === 'glow') {
    const [rx, ry] = ellipse(Math.max(o.w, o.d) * 0.62);
    return g(`<ellipse class="fx-ring" rx="${f1(rx)}" ry="${f1(ry)}"/><ellipse class="fx-ring fx-ring2" rx="${f1(rx)}" ry="${f1(ry)}"/>`);
  }
  if (o.fx === 'ripple') {
    const [rx, ry] = ellipse(Math.min(o.w, o.d) * 0.45);
    return g(`<ellipse class="fx-rip" rx="${f1(rx)}" ry="${f1(ry)}"/><ellipse class="fx-rip fx-rip2" rx="${f1(rx)}" ry="${f1(ry)}"/>`);
  }
  if (o.fx === 'sparkle') {
    const star = (cx, cy, n) => `<g transform="translate(${cx},${cy})"><path class="fx-st fx-st${n}" d="M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2Z"/></g>`;
    return g(`${star(-22, -18, 1)}${star(20, -30, 2)}${star(4, -46, 3)}${star(26, -6, 4)}`);
  }
  return '';
}

export function block(o, id) {
  const { x, y, z, w, d, h } = o;
  if (o.ghost) return o.fx ? `<g opacity="${o.op.toFixed(3)}">${fx(o, id)}</g>` : ''; // an effect on its own, no box
  const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  // the two sides that face the camera (the default view sees y + d and x + w)
  const xs = cam.s >= 0 ? x + w : x;
  const ys = cam.c >= 0 ? y + d : y;
  const left = [P(x, ys, z + h), P(x + w, ys, z + h), P(x + w, ys, z), P(x, ys, z)];
  const right = [P(xs, y, z + h), P(xs, y + d, z + h), P(xs, y + d, z), P(xs, y, z)];
  const bad = o.hot === 'bad';
  const edge = bad ? 'var(--bad)' : o.hot ? 'var(--plasma)' : 'var(--iso-edge)';
  const topFill = bad ? 'color-mix(in srgb, var(--bad) 22%, var(--iso-top))' : o.hot ? 'color-mix(in srgb, var(--plasma) 22%, var(--iso-top))' : o.tint ? `color-mix(in srgb, var(--${o.tint}) 13%, var(--iso-top))` : 'var(--iso-top)';
  let s = `<g opacity="${o.op.toFixed(3)}">`;
  if (o.shadow) {
    const sh = [P(x + 0.2, y + 0.3, 0), P(x + w + 0.2, y + 0.3, 0), P(x + w + 0.2, y + d + 0.3, 0), P(x + 0.2, y + d + 0.3, 0)];
    s += `<polygon points="${pts(sh)}" fill="#000" opacity="0.18" filter="url(#${id}-soft)"/>`;
  }
  s += `<polygon points="${pts(left)}" fill="var(--iso-side)" stroke="var(--iso-edge)" stroke-width="1.2" stroke-linejoin="round"/>`;
  s += `<polygon points="${pts(right)}" fill="url(#${id}-h-${bad ? 'bad' : o.hatch || 'plasma'})" stroke="var(--iso-edge)" stroke-width="1.2" stroke-linejoin="round"/>`;
  s += `<polygon points="${pts(top)}" fill="${topFill}" stroke="${edge}" stroke-width="${o.hot ? 2.6 : 1.2}" stroke-linejoin="round"/>`;
  const [ax, ay] = axes();
  const zu = zUnit() / U;
  if (o.face && h >= 0.42) {
    // on whichever visible side faces the camera more, written left to right (never mirrored)
    const onY = Math.abs(cam.c) >= Math.abs(cam.s);
    const dir = onY ? ax : ay;
    const fwd = dir[0] >= 0;
    const len = onY ? w : d;
    const p = onY ? P(fwd ? x + 0.24 : x + w - 0.24, ys, z + h / 2 - 0.17) : P(xs, fwd ? y + 0.24 : y + d - 0.24, z + h / 2 - 0.17);
    const m = (fwd ? dir : [-dir[0], -dir[1]]).map((n) => (n / U).toFixed(3));
    s += `<text class="iso-face" transform="matrix(${m[0]},${m[1]},0,${zu.toFixed(3)},${f1(p[0])},${f1(p[1])})">${esc(clip(o.face, Math.max(4, Math.floor((len - 0.3) * (o.fch || 2.9)))))}</text>`;
  }
  if (o.top != null && o.top !== '') {
    const p = P(x + w / 2, y + d / 2, z + h);
    const small = String(o.top).length > 3;
    // lie flat on the top, turned (by quarter turns) so it reads left to right: (a, b), (b, -a), (-a, -b), (-b, a)
    const neg = (v) => [-v[0], -v[1]];
    let best = [ax, ay];
    let alongX = true; // does the text run along the block's x side (w) or its y side (d)?
    for (const [pair, ax2] of [[[ay, neg(ax)], false], [[neg(ax), neg(ay)], true], [[neg(ay), ax], false]]) if (pair[0][0] > best[0][0] + 1e-6) (best = pair), (alongX = ax2);
    const m = [...best[0], ...best[1]].map((n) => (n / U).toFixed(3));
    const label = clip(o.top, Math.max(3, Math.floor(w * 3)));
    // the largest font (text px = world units × U) that keeps the label inside the top face; CSS takes min(its size, --fit)
    const [span, across] = alongX ? [w, d] : [d, w];
    const fit = Math.min((0.7 * span * U) / (0.62 * String(label).length), 0.9 * across * U);
    s += `<text class="iso-top${small ? ' is-small' : ''}" style="--fit:${fit.toFixed(1)}px" text-anchor="middle" dominant-baseline="central" transform="matrix(${m.join(',')},${f1(p[0])},${f1(p[1])})">${esc(label)}</text>`;
  }
  if (o.fx) s += fx(o, id);
  return `${s}</g>`;
}

export function callout(o) {
  const a = P(o.x, o.y, o.z);
  const bx = a[0] + o.dx;
  const by = a[1] + o.dy;
  const text = clip(o.n != null ? String(o.text).replace('{n}', o.dp ? o.n.toFixed(o.dp) : Math.round(o.n)) : o.text, 34); // {n}: a counter that tweens (dp: decimals)
  const w = 20 + text.length * 8.2;
  // cls: extra classes; up: the leader drops straight down from the pill (the Visualizer's pointers)
  const cls = `${o.bad ? 'is-bad' : o.hot ? 'is-hot' : ''}${o.cls ? ` ${o.cls}` : ''}`;
  const lx = o.up ? bx : o.dx < 0 ? bx + w / 2 : bx - w / 2;
  const ly = o.up ? by + 14 : by;
  return `<g class="iso-call ${cls}" opacity="${o.op.toFixed(3)}"><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(lx)}" y2="${f1(ly)}"/><circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="4.5"/><rect x="${f1(bx - w / 2)}" y="${f1(by - 14)}" width="${f1(w)}" height="28" rx="9"/><text x="${f1(bx)}" y="${f1(by + 0.5)}" text-anchor="middle" dominant-baseline="central">${esc(text)}</text></g>`;
}

export function link(o, objs) {
  const A = objs.get(o.from);
  const B = objs.get(o.to);
  if (!A || !B) return '';
  const a = P(A.x + A.w / 2, A.y + A.d / 2, A.z + A.h);
  const b = P(B.x + B.w / 2, B.y + B.d / 2, B.z + B.h);
  const mx = (a[0] + b[0]) / 2;
  const my = Math.min(a[1], b[1]) - 36 - Math.abs(a[0] - b[0]) * 0.14;
  return `<path class="iso-link${o.read ? ' is-read' : ''}${o.bad ? ' is-bad' : ''}${o.ctx ? ' is-ctx' : ''}" opacity="${Math.min(A.op, B.op).toFixed(3)}" d="M${f1(a[0])} ${f1(a[1])} Q${f1(mx)} ${f1(my)} ${f1(b[0])} ${f1(b[1])}"/>`;
}

// ---------- step → world ----------
const ZONES = {
  board: { stack: [-0.4, -0.4, 5.2, 7], api: [-0.4, 7, 5.2, 3.6], obj: [-0.4, 11, 5.2, 3.2], mem: [5.4, -0.4, 11.6, 8.2], micro: [5.4, 8.2, 11.6, 2.8], task: [5.4, 11.4, 11.6, 2.8] },
  scene: { stack: [0, 10.2, 5.6, 6.2], mem: [0, 0, 12.4, 8.6], api: [14.2, 0, 7.6, 4.2], obj: [14.2, 5, 7.6, 3.6], micro: [7.6, 10.2, 14.2, 2.8], task: [7.6, 13.6, 14.2, 2.8] },
};
const ZLABEL = { stack: 'call stack', mem: 'memory · environments', api: 'web apis', obj: 'objects', micro: 'microtask queue', task: 'task queue' };
const ZCOLOR = { stack: 'uv', mem: 'plasma', api: 'acid', obj: 'ice', micro: 'volt', task: 'ice' };
// what a step is about, for the scene's camera (null: everything)
const FOCUS = {
  timer: ['api', 'mem', 'stack'], due: ['api', 'task'], queue: ['micro', 'mem', 'stack'], drain: ['micro', 'stack'], micro: ['micro', 'stack', 'mem'],
  task: ['task', 'stack', 'mem'], pause: ['mem', 'stack', 'micro'], resume: ['stack', 'mem', 'micro'], done: null, end: null, create: null,
};

/** the world for one step. opts: { mode: 'board' | 'scene', output: [lines], bad: boolean } */
export function layout(step, { mode = 'board', output = [], bad = false } = {}) {
  const Z = ZONES[mode];
  const scene = mode === 'scene';
  const blocks = [];
  const links = [];
  const callouts = [];
  const focus = scene ? (FOCUS[step.kind] === undefined ? ['stack', 'mem', 'obj'] : FOCUS[step.kind]) : null;
  const used = new Set(['stack', 'mem', 'api', 'micro', 'task']);
  if (step.objects?.length) used.add('obj');

  // the floor: one board (S1) or a platform per zone (S2)
  const plate = 0.55; // tall enough for the zone's name on its side
  if (!scene) blocks.push({ key: 'board', x: -1, y: -1, z: 0, w: 18.6, d: 15.8, h: 0.6, hatch: 'plasma', face: 'js engine' });
  const base = scene ? 0 : 0.6;
  const z0 = base + plate;
  for (const k of used) {
    const [x, y, w, d] = Z[k];
    blocks.push({ key: `z-${k}`, zone: k, x, y, z: base, w, d, h: plate, hatch: ZCOLOR[k], tint: ZCOLOR[k], face: ZLABEL[k], shadow: scene });
  }

  // call stack: execution contexts, a tower with the newest on top
  const [sx, sy, sw, sd] = Z.stack;
  const shown = step.stack.slice(-7);
  shown.forEach((f, k) => {
    const top = k === shown.length - 1;
    blocks.push({ key: `st-${f.id}`, zone: 'stack', x: sx + 0.5, y: sy + sd - 4.1, z: z0 + k * 0.72, w: sw - 1, d: 3.5, h: 0.64, hatch: TONE[f.tone] || 'uv', face: k === 0 && step.stack.length > 7 ? `… ${f.name}` : f.name, shadow: true, hot: top ? (bad ? 'bad' : true) : false });
  });

  // memory: every environment in play, as a platform holding its variables
  const seen = new Set();
  const envList = [...step.stack, ...step.heap].filter((f) => !seen.has(f.id) && seen.add(f.id)).sort((a, b) => +a.id.slice(1) - +b.id.slice(1));
  const [mx, my, mw, md] = Z.mem;
  // too many to show: keep the ones this step is about (global, running frames, what they and queued callbacks
  // point to), then the newest; lay the kept ones out in creation order so they don't jump around
  let list = envList;
  if (envList.length > 9) {
    const want = new Set(['e0', ...step.stack.slice(-4).map((f) => f.id)]);
    for (const f of step.stack.slice(-2)) if (f.outerId) want.add(f.outerId);
    for (const q of [...step.micro, ...step.tasks, ...step.apis]) if (q[2]) want.add(q[2]);
    const pick = [...envList.filter((f) => want.has(f.id)), ...envList.filter((f) => !want.has(f.id)).reverse()].slice(0, 8);
    list = [...pick.sort((x, y) => +x.id.slice(1) - +y.id.slice(1)), { id: 'more', name: `+${envList.length - 8} more`, vars: [], tone: 'fn' }];
  }
  // the grid adapts: one environment fills the zone, two sit side by side, up to four make 2 × 2, then 3 × 2, 3 × 3
  const cols = list.length <= 1 ? 1 : list.length <= 4 ? 2 : 3;
  const rows = list.length <= 2 ? 1 : list.length <= 6 ? 2 : 3;
  const cw = (mw - 0.6) / cols;
  const cd = (md - 0.6) / rows;
  const running = step.stack[step.stack.length - 1];
  const focusEnvs = new Set([running?.id, running?.outerId, step.micro[0]?.[2], step.tasks[0]?.[2]].filter(Boolean));
  list.forEach((f, k) => {
    const ex = mx + 0.45 + (k % cols) * cw;
    const ey = my + 0.45 + Math.floor(k / cols) * cd;
    const pw = cw - 0.7; // a clear gap between environments
    const pd = cd - 0.7;
    const live = step.stack.some((s) => s.id === f.id);
    blocks.push({ key: `env-${f.id}`, zone: 'mem', x: ex, y: ey, z: z0, w: pw, d: pd, h: 0.5, hatch: TONE[f.tone] || 'plasma', tint: live ? TONE[f.tone] : undefined, face: f.name });
    // crowded memory: only the environments this step is about show their variables, the rest say how many they hold
    if (list.length > 4 && !focusEnvs.has(f.id)) {
      if (f.vars.length) blocks[blocks.length - 1].top = `${f.vars.length} var${f.vars.length === 1 ? '' : 's'}`;
      return;
    }
    const vc = pw > 6 ? 3 : 2; // variables per row
    const room = vc * 2;
    const vars = f.vars.length > room ? [...f.vars.slice(0, room - 1), [`+${f.vars.length - room + 1}`, '…', 'more', false]] : f.vars;
    const s = Math.min((pw - 0.6) / vc - 0.15, (pd - 0.6) / 2 - 0.15, 1.9);
    vars.forEach(([n, v, kind, changed], j) => {
      blocks.push({
        key: `v-${f.id}-${n}`, zone: 'mem', x: ex + 0.35 + (j % vc) * (s + 0.3), y: ey + 0.35 + Math.floor(j / vc) * (s + 0.3), z: z0 + 0.5, w: s, d: s, h: 0.85,
        hatch: kind === 'tdz' ? 'bad' : kind === 'fn' ? 'ice' : 'plasma', face: n, top: kind === 'fn' ? 'ƒ' : kind === 'tdz' ? 'tdz' : v, shadow: true, hot: !!changed,
      });
    });
  });

  // Web APIs, the two queues, objects
  const lane = (zone, items, hatch) => {
    const [x, y, w, d] = Z[zone];
    const per = Math.max(1, Math.floor((w - 0.5) / 1.9)); // as many as fit in a row
    const visible = items.slice(0, zone === 'api' ? per * Math.max(1, Math.floor((d - 0.5) / 1.8)) : per);
    visible.forEach(([key, label, remembers], k) => {
      const size = 1.5;
      const ms = zone === 'api' ? /(\d+) ms$/.exec(label) : null;
      blocks.push({
        key: `q-${key}`, zone, x: x + 0.45 + (k % per) * (size + 0.4), y: y + 0.5 + Math.floor(k / per) * (size + 0.3), z: z0, w: size, d: Math.min(size, d - 0.8), h: 1.05,
        hatch, face: String(label).replace(/ · \d+ ms$/, ''), top: ms ? `${ms[1]}ms` : zone !== 'api' && k === 0 ? 'next' : '', shadow: true,
      });
      if (remembers) links.push({ from: `q-${key}`, to: `env-${remembers}` });
    });
    if (items.length > visible.length) callouts.push({ key: `more-${zone}`, at: `z-${zone}`, dx: 70, dy: 40, text: `+${items.length - visible.length} more` });
  };
  lane('api', step.apis, 'acid');
  lane('micro', step.micro, 'volt');
  lane('task', step.tasks, 'ice');
  if (step.objects?.length) {
    const [ox, oy, ow] = Z.obj;
    step.objects.slice(0, Math.max(1, Math.floor((ow - 0.5) / 1.9))).forEach((o, k) => blocks.push({ key: `o-${o.id}`, zone: 'obj', x: ox + 0.45 + k * 1.9, y: oy + 0.45, z: z0, w: 1.5, d: 1.5, h: 0.95, hatch: 'ice', face: o.label, top: `#${o.id}`, shadow: true }));
    const o = step.objects[0];
    if (o.proto?.length) callouts.push({ key: 'proto', at: `o-${o.id}`, dx: 60, dy: -64, text: `#${o.id} → ${o.proto.join(' → ')}` });
  }

  // what this step is about
  const topFrame = step.stack[step.stack.length - 1];
  if (topFrame) {
    links.push({ from: `st-${topFrame.id}`, to: `env-${topFrame.id}`, ctx: true });
    // the scene draws where the running code looks variables up: its outer environment
    if (scene && topFrame.outerId) links.push({ from: `env-${topFrame.id}`, to: `env-${topFrame.outerId}`, read: true, bad });
  }
  const at = topFrame ? `st-${topFrame.id}` : 'z-stack';
  if (step.kind === 'log' && output[step.logN - 1] !== undefined) callouts.push({ key: 'say', at, dx: 96, dy: -70, text: `prints ${output[step.logN - 1]}`, hot: true, bad });
  else if (step.kind === 'error') callouts.push({ key: 'say', at, dx: 96, dy: -70, text: 'error', bad: true });
  else if (step.kind === 'gc') callouts.push({ key: 'say', at: 'z-mem', dx: -80, dy: -60, text: 'freed', hot: true });

  for (const b of blocks) b.fade = !focus || !b.zone || focus.includes(b.zone) ? 1 : 0.28;
  const view = focus ? focus.filter((z) => used.has(z)).map((z) => Z[z]) : null;
  return { blocks, links, callouts, view };
}

/** viewBox [x, y, w, h] fitting the world's box, its focus rects, or every block */
export function viewOf(world, blocks) {
  // world.box: screen bounds [x0, y0, x1, y1] its builder already knows (the Visualizer's panelsWorld)
  if (world.box) return [world.box[0] - 30, world.box[1] - 30, world.box[2] - world.box[0] + 60, world.box[3] - world.box[1] + 60];
  let b = [1e9, 1e9, -1e9, -1e9];
  const grow = (p) => (b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]);
  if (world.view?.length) for (const [x, y, w, d] of world.view) [P(x, y, 3), P(x + w, y, 0), P(x, y + d, 0), P(x + w, y + d, 0)].forEach(grow);
  else for (const o of blocks) [P(o.x, o.y, o.z + o.h), P(o.x + o.w, o.y, o.z), P(o.x, o.y + o.d, o.z), P(o.x + o.w, o.y + o.d, o.z)].forEach(grow);
  const pad = 36;
  return [b[0] - pad, b[1] - pad - 60, b[2] - b[0] + pad * 2, b[3] - b[1] + pad * 2 + 60];
}

// a block's corner nearest the camera, as a depth (the default view: x + w, y + d)
const near = (o) => depth(cam.s >= 0 ? o.x + o.w : o.x, cam.c >= 0 ? o.y + o.d : o.y);

/** SVG markup for a set of (interpolated) objects */
export function draw(id, map, links, view) {
  const order = [...map.values()].filter((o) => o.w != null).sort((a, b) => Math.round(a.z * 10) - Math.round(b.z * 10) || near(a) - near(b));
  let s = `${defs(id)}<rect x="${f1(view[0] - 3000)}" y="${f1(view[1] - 3000)}" width="${f1(view[2] + 6000)}" height="${f1(view[3] + 6000)}" fill="url(#${id}-floor)"/>`;
  for (const o of order) if (o.op > 0.01) s += block(o, id);
  for (const l of links) s += link(l, map);
  for (const o of map.values()) {
    if (!o.at || o.op <= 0.01) continue;
    const a = map.get(o.at);
    if (a) s += callout({ ...o, x: a.x + a.w / 2, y: a.y + a.d / 2, z: a.z + a.h });
  }
  return s;
}

/** a short name for a step, for the step strip and the Next button */
export function stepTitle(s, output = []) {
  const name = /^(\S+?\(\))/.exec(s.say || '')?.[1];
  switch (s.kind) {
    case 'create': return 'Creation phase';
    case 'hoist': return 'Hoisting';
    case 'line': return `Line ${s.line}`;
    case 'enter': return `Call ${s.stack[s.stack.length - 1]?.name || name || ''}`.trim();
    case 'exit': return `${name || 'It'} returns`;
    case 'log': return `Print ${clip(output[s.logN - 1] ?? '', 16)}`;
    case 'timer': return 'Start a timer';
    case 'due': return 'Timer done';
    case 'queue': return 'Queue a callback';
    case 'drain': return 'Run microtasks';
    case 'micro': return 'Microtask runs';
    case 'task': return 'Task runs';
    case 'pause': return /yield/.test(s.say) ? 'Pause at yield' : 'Pause at await';
    case 'resume': return 'Resume';
    case 'block': return /Iteration (\d+)/i.exec(s.say)?.[0] || 'New iteration';
    case 'gc': return 'Garbage collected';
    case 'done': return 'Script done';
    case 'end': return 'All done';
    case 'error': return 'Error';
    default: return s.kind;
  }
}
