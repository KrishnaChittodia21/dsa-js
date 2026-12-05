// The Engine room's "Execution contexts" view (design/execution-context, design 1 · Office). A recorded run (run.js)
// becomes one world per step. The call stack is an in-tray tower on the left, one card per execution context (name;
// creation/execution badge and this). Every environment is a filing cabinet with its drawer pulled out; cabinets stand
// in a column down the screen, global at the back/top, each inner scope in front/below. Each cabinet's variables are a
// list of upright one-line plates beside it (name left, big value right; TDZ / undefined / ƒ told apart, changed values
// outlined), with a folder per variable in the drawer. The scope chain is a pneumatic tube in the lane between the
// tower and the cabinets, from a drawer to its outer drawer; the chain the running context looks variables up in is
// lit. An environment kept alive by a closure glows, with a cable from the function value that holds it.
// Sized for a ~720×580 stage (the player puts code and console beside it): every plate keeps its px size at ≥ 0.95.
import { P, esc, defs, block, callout, depth, camKey } from './iso.js';

const f1 = (n) => n.toFixed(1);
const pts = (a) => a.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' ');
const Pq = (q) => P(q[0], q[1], q[2] || 0);
const seg = (a, b, attrs) => {
  const p = Pq(a);
  const q = Pq(b);
  return `<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" ${attrs}/>`;
};
const clip = (s, n) => {
  const t = String(s ?? '');
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const MONO = 'var(--f-mono, ui-monospace, monospace)';
const UI = 'var(--f-ui, system-ui, sans-serif)';
// fit (a frame or environment marked fit: the call stack's long calls): shrink the mono text to its room, down to min
// px, before clipping; ~0.62em a mono char. → [text, px]
const fitText = (text, room, max, min) => {
  const px = Math.max(min, Math.min(max, room / (0.62 * text.length)));
  return [clip(text, Math.floor(room / (0.62 * px))), px];
};
const txt = (x, y, text, style, anchor = 'middle') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" dominant-baseline="central" style="${style}">${esc(text)}</text>`;

// ---------- the floor plan (world units) ----------
const T = [9.81, 15.59]; // the in-tray tower's axis: left of the cabinets on screen
const TN = [1.75, -2.25]; // narrow screens: the tower stands above the cabinet column instead (half the width)
const SLOTS = 4; // trays shown; deeper stacks say "+N below" on the bottom card
const GAP = 2.15; // tray spacing: 56px, a card plate is 50px
const CARD = [2.4, 2.0, 0.45];
const cardAt = (k, t = T) => [t[0] - CARD[0] / 2, t[1] - CARD[1] / 2, 0.35 + k * GAP];
const EW = 3.0; // drawer width / depth
const ED = 3.0;
const DZ = 0.6; // drawer height
const ROW = 6.6; // cabinets go down the screen 172px apart (one variable list fits between)
const envAt = (j) => [6 + j * ROW, 2 + j * ROW];
const MAXENV = 3; // cabinets shown; the rest are "+N more environments"
const MAXVAR = 4; // list rows per cabinet; the 4th says "+N more" when there are more
const FOLDER = [0.35, 0.3, 0.75];
const folderAt = (ox, oy, i) => [ox + 0.4 + i * 0.55, oy + 0.9, DZ];
const L = { w: 250, head: 38, gap: 4, row: 28, step: 31 }; // a cabinet's list, screen px
const CP = { w: 200, h: 50 }; // a context card's plate
const COLOR = { global: 'uv', fn: 'plasma', cb: 'volt', kept: 'volt', paused: 'ice', block: 'acid' };
const HATCH = { tdz: 'bad', undef: 'uv', fn: 'ice', more: 'uv' };

// where a cabinet's list starts on screen: right of the drawer, level with the cabinet's back
const listAt = (ox, oy) => [P(ox + EW, oy, 0)[0] + 14, P(ox, oy - 0.9, 2.0)[1]];

/** the upright plates of a world (or an interpolated map's values), as screen rects: used to draw and to test */
export function officePlates(items) {
  const out = [];
  for (const o of items) {
    if (o.k === 'card') {
      const c = P(o.x + o.w / 2, o.y + o.d / 2, o.z + o.h / 2);
      out.push({ key: o.key, o, x: c[0] - CP.w / 2, y: c[1] - CP.h / 2, w: CP.w, h: CP.h });
    } else if (o.k === 'env') {
      const [x, y] = listAt(o.x, o.y);
      out.push({ key: o.key, o, x, y, w: L.w, h: L.head });
    } else if (o.k === 'var') {
      const [x, y] = listAt(o.x - 0.4 - o.i * 0.55, o.y - 0.9);
      out.push({ key: o.key, o, x, y: y + L.head + L.gap + o.i * L.step, w: L.w, h: L.row });
    } else if (o.k === 'more') {
      const c = P(o.x, o.y, o.z);
      out.push({ key: o.key, o, x: c[0] - CP.w / 2, y: c[1] + 16, w: CP.w, h: 34 });
    }
  }
  return out;
}

let statics = null; // the tower never changes; built once per stage id and run size
function floor(id, nFr, t) {
  if (statics?.id === id && statics.n === nFr && statics.t === t && statics.cam === camKey()) return statics.s;
  let s = '';
  const top = 0.35 + (nFr - 1) * GAP + 1.2;
  for (const [px, py] of [[t[0] - 1.4, t[1] - 1.2], [t[0] + 1.4, t[1] - 1.2], [t[0] - 1.4, t[1] + 1.2]]) s += seg([px, py, 0], [px, py, top], 'stroke="var(--uv)" stroke-width="5"');
  for (let k = 0; k < nFr; k++) s += block({ x: t[0] - 1.4, y: t[1] - 1.2, z: 0.1 + k * GAP, w: 2.8, d: 2.4, h: 0.25, hatch: 'uv', tint: 'uv', shadow: k === 0, op: 1 }, id);
  statics = { id, n: nFr, t, cam: camKey(), s };
  return s;
}

// which environments get a cabinet: the running context's, the one it looks up in next, global, then the newest
const num = (id) => +String(id).replace(/\D/g, '') || 0;
function pickEnvs(s) {
  const all = [];
  const byId = new Map();
  for (const f of [...s.stack, ...s.heap]) {
    if (byId.has(f.id)) continue;
    byId.set(f.id, f);
    all.push(f);
  }
  const top = s.stack[s.stack.length - 1];
  const chain = [];
  for (let e = top && byId.get(top.id); e && !chain.includes(e.id); e = byId.get(e.outerId)) chain.push(e.id);
  const pick = [];
  const add = (id) => {
    if (id && byId.has(id) && !pick.includes(id) && pick.length < MAXENV) pick.push(id);
  };
  add(chain[0]);
  add(chain[1]);
  add(all.find((f) => f.tone === 'global')?.id);
  chain.slice(2).forEach(add);
  [...all].sort((a, b) => num(b.id) - num(a.id)).forEach((f) => add(f.id));
  const list = pick.sort((a, b) => num(a) - num(b)).map((id) => byId.get(id)); // outer scopes first: back/top
  return { list, byId, lit: new Set(chain), more: all.length - list.length, top };
}

// the screen box of a run: the same for every step, so the camera never moves
// where the "+N more environments" note stands: under the tower, or (narrow) below the last cabinet's list
const moreAt = (t, nEnv) => (t === TN ? [envAt(nEnv - 1)[0] + EW + 0.5, envAt(nEnv - 1)[1] + ED + 0.5, 0] : [t[0], t[1], 0]);
function boxOf(nEnv, nFr, more, t) {
  let b = [1e9, 1e9, -1e9, -1e9];
  const add = (x, y) => {
    b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
  };
  const rect = (r) => {
    add(r.x, r.y);
    add(r.x + r.w, r.y + r.h);
  };
  const probe = [];
  for (let k = 0; k < nFr; k++) {
    const [x, y, z] = cardAt(k, t);
    probe.push({ k: 'card', x, y, z, w: CARD[0], d: CARD[1], h: CARD[2] });
  }
  for (let j = 0; j < nEnv; j++) {
    const [ox, oy] = envAt(j);
    probe.push({ k: 'env', x: ox, y: oy });
    for (let i = 0; i < MAXVAR; i++) probe.push({ k: 'var', i, x: folderAt(ox, oy, i)[0], y: folderAt(ox, oy, i)[1] });
    for (const q of [[ox, oy + ED + 1.6, 0], [ox + EW, oy - 1.0, 2.0], [ox, oy - 1.0, 2.0]]) add(...Pq(q));
  }
  if (more) {
    const [x, y, z] = moreAt(t, nEnv);
    probe.push({ k: 'more', x, y, z });
  }
  if (t === TN) probe.push({ k: 'more', x: t[0], y: t[1], z: cardAt(0, t)[2] }); // "call stack empty"
  officePlates(probe).forEach(rect);
  const top = Pq(cardAt(nFr - 1, t));
  add(top[0], top[1] - CP.h / 2 - 72); // a callout above the top card
  add(...Pq([t[0] - 1.6, t[1] + 1.4, 0]));
  add(b[2] + 26, b[1]); // room for a closure cable bulging past the lists
  if (t === TN) return [b[0] - 6, b[1] - 120, b[2] + 6, b[3] + 96]; // a phone's stage is this box's shape: room for the step chip and the nav buttons
  return [b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6];
}

/** one world per step: { blocks, links: [], callouts, box } */
export function officeWorlds(steps, output = [], narrow = false) {
  const t = narrow ? TN : T;
  const picks = steps.map(pickEnvs);
  const nEnv = Math.max(1, ...picks.map((p) => p.list.length));
  const nFr = Math.max(1, ...steps.map((s) => Math.min(SLOTS, s.stack.length)));
  const box = boxOf(nEnv, nFr, picks.some((p) => p.more > 0), t);
  return steps.map((s, i) => {
    const p = picks[i];
    const blocks = [{ key: 'tower', n: nFr, t }]; // no size: the renderer reads how many trays this run needs, and where
    const callouts = [];
    const creating = s.phase === 'creation';
    // the call stack: one card per execution context, newest on top
    const shown = s.stack.slice(-SLOTS);
    const hidden = s.stack.length - shown.length;
    shown.forEach((f, k) => {
      const [x, y, z] = cardAt(k, t);
      const run = k === shown.length - 1;
      blocks.push({ key: `fr-${f.id}`, k: 'card', x, y, z, w: CARD[0], d: CARD[1], h: CARD[2], name: k === 0 && hidden ? `+${hidden} below · ${f.name}` : f.name, fit: !!f.fit, tone: f.tone, thisv: f.this || '', creation: run && creating, run });
    });
    // shortcut: on the wide layout it shares the "+N more environments" note's spot on a one-tray tower, so it is left out when that note shows
    if (!shown.length && (narrow || !(p.more > 0))) blocks.push({ key: 'stack-empty', k: 'more', x: t[0], y: t[1], z: cardAt(0, t)[2], text: 'call stack empty' });
    // memory: a cabinet per environment, a folder (and a list row) per variable
    p.list.forEach((e, j) => {
      const [ox, oy] = envAt(j);
      const run = !!p.top && e.id === p.top.id;
      const outer = p.byId.get(e.outerId);
      blocks.push({ key: `env-${e.id}`, k: 'env', x: ox, y: oy, z: 0, w: EW, d: ED, h: DZ, eid: e.id, name: e.name, title: e.title, tone: e.tone, note: e.note || '', outerId: e.outerId || '', outerName: outer ? outer.name : '', lit: p.lit.has(e.id), run, creation: run && creating, row: j });
      const vars = e.vars.length > MAXVAR ? [...e.vars.slice(0, MAXVAR - 1), ['', `+${e.vars.length - MAXVAR + 1} more`, 'more', false]] : e.vars;
      vars.forEach(([name, value, kind, changed, home], n) => {
        const [x, y, z] = folderAt(ox, oy, n);
        blocks.push({ key: `v-${e.id}-${name || '+more'}`, k: 'var', x, y, z, w: FOLDER[0], d: FOLDER[1], h: FOLDER[2], env: `env-${e.id}`, i: n, name, value: String(value), vk: kind || 'val', changed: !!changed, home: home || '', fit: !!e.fit });
      });
    });
    if (p.more > 0) {
      const [x, y, z] = moreAt(t, nEnv);
      blocks.push({ key: 'env-more', k: 'more', x, y, z, text: `+${p.more} more environment${p.more > 1 ? 's' : ''}` });
    }
    // what this step is about, in one pill above the running context's card
    const at = p.top && shown.length ? `fr-${p.top.id}` : null;
    if (at && s.kind === 'log' && output[s.logN - 1] !== undefined) callouts.push({ key: 'say', at, dx: 0, dy: -60, up: true, text: `prints ${output[s.logN - 1]}`, hot: true });
    else if (at && s.kind === 'error') callouts.push({ key: 'say', at, dx: 0, dy: -60, up: true, text: 'error', bad: true });
    return { blocks, links: [], callouts, box };
  });
}

// ---------- plates (screen px, inline styles so they read the same everywhere) ----------
function varPlate({ o, x, y, w, h }) {
  const more = o.vk === 'more';
  const tdz = o.vk === 'tdz';
  const stroke = tdz ? 'var(--bad)' : o.changed ? 'var(--plasma)' : 'var(--line-3)';
  const fill = o.changed && !tdz ? 'color-mix(in srgb, var(--plasma) 16%, var(--surface))' : 'var(--surface)';
  const vcol = tdz ? 'var(--bad)' : o.vk === 'undef' || more ? 'var(--muted)' : o.vk === 'fn' ? 'var(--ice-t, var(--ice))' : 'var(--text)';
  const name = clip(o.name, 10);
  // the value gets what the name leaves (mono: ~8.6px a char at 14px, ~11.8 at 19px; a non-ASCII glyph like ↩ is wider)
  const room = Math.max(3, Math.floor((w - 32 - (name.length + /[^\x20-\x7e]/.test(name)) * 8.6) / 11.8));
  const [fv, fpx] = o.fit && !more && !tdz ? fitText(o.value, w - 32 - (name.length + 1) * 8.6, 19, 12) : [];
  const value = fv ?? (more ? o.value : tdz ? (room >= 13 ? 'uninitialized' : 'TDZ') : clip(o.value, Math.min(12, room)));
  const vstyle = `font:${o.vk === 'undef' ? 'italic 700' : '800'} ${fpx ? fpx.toFixed(1) : tdz || o.vk === 'undef' || more ? 18 : 19}px ${MONO};fill:${vcol}`;
  return `<g opacity="${o.op.toFixed(3)}"><rect x="${f1(x)}" y="${f1(y)}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${o.changed || tdz ? 2.2 : 1.3}"${tdz ? ' stroke-dasharray="6 4"' : ''}/>${more ? '' : txt(x + 10, y + h / 2, name, `font:700 14px ${MONO};fill:var(--muted)`, 'start')}${txt(more ? x + w / 2 : x + w - 10, y + h / 2, value, vstyle, more ? 'middle' : 'end')}</g>`;
}
function envPlate({ o, x, y, w, h }) {
  const kept = o.tone === 'kept';
  const t1 = o.title ? clip(o.title, 26) : `${clip(o.name, 14)} environment`; // title: a caller's own heading in the same 26-char room (the call stack's full call)
  const t2 = o.creation ? 'creation phase · hoisting' : kept ? 'kept alive by a closure' : clip(o.note, 30) || (o.outerName ? `outer → ${clip(o.outerName, 18)}` : 'outer → null (end of chain)');
  return `<g opacity="${o.op.toFixed(3)}"><rect x="${f1(x)}" y="${f1(y)}" width="${w}" height="${h}" rx="8" fill="var(--surface)" stroke="${kept ? 'var(--volt)' : o.run ? 'var(--plasma)' : 'var(--line-3)'}" stroke-width="${kept || o.run ? 2.4 : 1.3}"/><rect x="${f1(x)}" y="${f1(y)}" width="6" height="${h}" rx="3" fill="var(--${COLOR[o.tone] || 'plasma'})"/>${txt(x + 14, y + 12, t1, `font:800 14px ${MONO};fill:var(--text)`, 'start')}${txt(x + 14, y + 28, t2, `font:600 13px ${UI};fill:${kept ? 'var(--volt)' : 'var(--muted)'}`, 'start')}</g>`;
}
function cardPlate({ o, x, y, w, h }) {
  const col = COLOR[o.tone] || 'plasma';
  const badge = o.creation ? 'CREATION' : 'EXECUTION';
  const bw = o.creation ? 80 : 88;
  const bx = x + 14;
  const [nm, npx] = o.fit ? fitText(o.name, w - 22, 16, 11) : [clip(o.name, 17), 16];
  return `<g opacity="${o.op.toFixed(3)}"><rect x="${f1(x)}" y="${f1(y)}" width="${w}" height="${h}" rx="9" fill="var(--surface)" stroke="${o.run ? 'var(--plasma)' : 'var(--line-3)'}" stroke-width="${o.run ? 2.6 : 1.3}"/><rect x="${f1(x)}" y="${f1(y)}" width="6" height="${h}" rx="3" fill="var(--${col})"/>${txt(x + 14, y + 14, nm, `font:800 ${npx === 16 ? 16 : npx.toFixed(1)}px ${MONO};fill:var(--text)`, 'start')}<rect x="${f1(bx)}" y="${f1(y + 27)}" width="${bw}" height="18" rx="5" fill="${o.creation ? 'none' : 'var(--plasma)'}" stroke="${o.creation ? 'var(--ice)' : 'none'}" stroke-width="1.5"${o.creation ? ' stroke-dasharray="4 3"' : ''}/>${txt(bx + bw / 2, y + 36, badge, `font:800 13px ${MONO};fill:${o.creation ? 'var(--ice-t, var(--ice))' : '#1a0b04'}`)}${o.thisv ? txt(bx + bw + 6, y + 36, `this → ${clip(o.thisv.replace(/^globalThis\b.*/, 'global'), 7)}`, `font:600 13px ${UI};fill:var(--muted)`, 'start') : ''}</g>`;
}

// the scope-chain tube: from a drawer's left side out to the lane, along it, into its outer drawer
function tube(a, b, lane, lit, op) {
  const k = 0.6 + lane * 0.45;
  const pa = [a.x + 0.3, a.y + ED, 0.3];
  const pb = [b.x + 0.3, b.y + ED, 0.3];
  const path = [pa, [pa[0] - k, pa[1] + k, 0.05], [pb[0] - k, pb[1] + k, 0.05], pb];
  const p = pts(path.map(Pq));
  const core = lit ? 'color-mix(in srgb, var(--ice) 55%, var(--iso-top))' : 'color-mix(in srgb, var(--iso-top) 55%, var(--iso-side))';
  return `<g opacity="${op.toFixed(3)}"><polyline points="${p}" fill="none" stroke="var(--iso-edge)" stroke-width="${lit ? 14 : 10}" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${p}" fill="none" stroke="${core}" stroke-width="${lit ? 9 : 5}" stroke-linejoin="round" stroke-linecap="round"/>${lit ? `<polyline class="iso-flow" points="${p}" fill="none" stroke="var(--plasma)" stroke-width="3" stroke-dasharray="10 8" stroke-linejoin="round"/>` : ''}</g>`;
}

/** SVG markup for an (interpolated) office world: same signature as iso.js draw */
export function drawOffice(id, map, links, view) {
  const all = [...map.values()].filter((o) => o.op > 0.01);
  const cards = all.filter((o) => o.k === 'card');
  const envs = all.filter((o) => o.k === 'env').sort((a, b) => a.y - b.y);
  const vars = all.filter((o) => o.k === 'var');
  let s = `${defs(id)}<rect x="${f1(view[0] - 3000)}" y="${f1(view[1] - 3000)}" width="${f1(view[2] + 6000)}" height="${f1(view[3] + 6000)}" fill="url(#${id}-floor)"/>`;
  const tower = map.get('tower');
  s += floor(id, tower?.n || Math.max(1, cards.length), tower?.t || T);
  // the scope chain first (it runs along the floor): every drawer's tube to its outer drawer; the running chain is lit
  envs.forEach((o) => {
    const outer = o.outerId && map.get(`env-${o.outerId}`);
    if (outer && outer.op > 0.01) s += tube(o, outer, Math.max(0, Math.round((o.y - outer.y) / ROW) - 1), o.lit && outer.lit, Math.min(o.op, outer.op));
  });
  // cabinets: a low back cabinet behind each pulled-out drawer, folders in the drawer
  for (const o of envs) {
    const col = COLOR[o.tone] || 'plasma';
    s += block({ x: o.x, y: o.y - 1.0, z: 0, w: EW, d: 0.9, h: 1.4, hatch: col, tint: col, shadow: true, op: o.op }, id);
    s += block({ x: o.x + 0.1, y: o.y, z: 0, w: EW - 0.2, d: ED, h: DZ, hatch: col, tint: o.creation ? 'ice' : col, hot: o.run, op: o.op }, id);
    const ring = (z, attrs) => `<polygon points="${pts([[o.x, o.y - 1.0, z], [o.x + EW, o.y - 1.0, z], [o.x + EW, o.y - 0.1, z], [o.x, o.y - 0.1, z]].map(Pq))}" ${attrs} opacity="${o.op.toFixed(3)}"/>`;
    if (o.tone === 'kept') s += ring(1.42, 'fill="none" stroke="var(--volt)" stroke-width="4"');
    if (o.creation) s += `<polygon points="${pts([[o.x + 0.1, o.y, DZ + 0.01], [o.x + EW - 0.1, o.y, DZ + 0.01], [o.x + EW - 0.1, o.y + ED, DZ + 0.01], [o.x + 0.1, o.y + ED, DZ + 0.01]].map(Pq))}" fill="none" stroke="var(--ice)" stroke-width="2.5" stroke-dasharray="7 5" opacity="${o.op.toFixed(3)}"/>`;
  }
  const solid = [...vars, ...cards].sort((a, b) => depth(a.x, a.y, a.z) - depth(b.x, b.y, b.z));
  for (const o of solid) {
    if (o.k === 'var') s += block({ ...o, hatch: HATCH[o.vk] || 'acid', tint: o.vk === 'undef' || o.vk === 'more' ? null : HATCH[o.vk] || 'acid', hot: o.changed ? (o.vk === 'tdz' ? 'bad' : true) : false, shadow: false }, id);
    else {
      const col = COLOR[o.tone] || 'plasma';
      s += block({ ...o, hatch: col, tint: col, hot: o.run, shadow: true }, id);
    }
  }
  const plates = officePlates(all);
  const plate = new Map(plates.map((r) => [r.key, r]));
  // leaders: each list row to its folder (drawn before the plates)
  for (const o of vars) {
    const r = plate.get(o.key);
    const f = P(o.x + o.w / 2, o.y + o.d / 2, o.z + o.h);
    s += `<line x1="${f1(r.x)}" y1="${f1(r.y + r.h / 2)}" x2="${f1(f[0])}" y2="${f1(f[1])}" stroke="var(--line-3)" stroke-width="1.3" opacity="${o.op.toFixed(3)}"/>`;
  }
  // a closure: the function value that holds a kept environment, cabled to that cabinet's list, bulging right
  for (const kept of envs.filter((o) => o.tone === 'kept')) {
    const holder = vars.find((v) => v.env !== kept.key && v.home === kept.eid); // the variable holding a function that closes over this scope
    const a = holder && plate.get(holder.key);
    const b = plate.get(kept.key);
    if (!a || !b) continue;
    const ax = a.x + a.w;
    const ay = a.y + a.h / 2;
    const bx = b.x + b.w;
    const by = b.y + b.h / 2;
    s += `<g opacity="${Math.min(holder.op, kept.op).toFixed(3)}"><path d="M${f1(ax)} ${f1(ay)}C${f1(ax + 30)} ${f1(ay)} ${f1(bx + 30)} ${f1(by)} ${f1(bx)} ${f1(by)}" fill="none" stroke="var(--volt)" stroke-width="3.5" stroke-dasharray="8 5"/><circle cx="${f1(bx)}" cy="${f1(by)}" r="5" fill="var(--volt)" stroke="var(--iso-edge)" stroke-width="1.5"/></g>`;
  }
  // callouts under the plates: the pill stands clear above the top card, its leader and dot tuck under the card's words
  for (const o of map.values()) {
    if (!o.at || o.op <= 0.01) continue;
    const a = map.get(o.at);
    if (a?.w != null) s += callout({ ...o, x: a.x + a.w / 2, y: a.y + a.d / 2, z: a.z + a.h });
  }
  // plates last, so nothing paints over a word
  for (const r of plates) {
    if (r.o.k === 'var') s += varPlate(r);
    else if (r.o.k === 'env') s += envPlate(r);
    else if (r.o.k === 'card') s += cardPlate(r);
    else s += `<g opacity="${r.o.op.toFixed(3)}"><rect x="${f1(r.x)}" y="${f1(r.y)}" width="${r.w}" height="${r.h}" rx="8" fill="var(--surface)" stroke="var(--line-3)" stroke-width="1.3" stroke-dasharray="6 4"/>${txt(r.x + r.w / 2, r.y + r.h / 2, r.o.text, `font:700 14px ${MONO};fill:var(--muted)`)}</g>`;
  }
  return s;
}
