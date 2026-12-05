// The Visualizer's isometric 3D stage: a frame's panels (src/content/stepSchema.js) become one world of blocks,
// floor edges and callouts on a single floor, drawn with the JS Core Engine room's renderer (components/core/iso).
// Pure functions. Keys are stable across frames (an array's cell i is always `<panel>:c<i>`, a pointer is keyed by
// its label), so IsoStage tweens cells, slides pointers and drops new blocks in.
// vars and table panels are text: they stay HTML (panels.jsx), so they are not in KINDS_3D.
import { P, block, callout, defs, esc, depth as camDepth } from '../../components/core/iso/iso.js';

export const KINDS_3D = new Set(['array', 'stack', 'queue', 'list', 'nodes', 'grid', 'intervals']);

const CELL = 1.5; // a cube's footprint (world units)
const GAP = 0.2;
const TILE = 0.45; // index tile / base plate height (tall enough for a face label)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const str = (v) => (v === null ? 'null' : v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
// wide enough for its top text (iso.js clips tops at 3 chars per unit, 13 px mono when longer than 3)
const topW = (s, min = CELL, max = 5.2) => clamp(String(s).length / 3 + 0.4, min, max);
// wide enough for a face label (iso.js clips faces at 2.9 chars per unit)
// how long a plate must be for its name on the side face (13.5px mono labels, about 2.3 characters per world unit)
const faceW = (s) => clamp(String(s).length / 2.25 + 0.8, 1.6, 26);

/** a cell / node state (stepSchema STATES) as block colours */
function look(state) {
  switch (state) {
    case 'active': return { hot: true, hatch: 'plasma' };
    case 'done': return { tint: 'good', hatch: 'good' };
    case 'bad': return { hot: 'bad' };
    case 'muted': return { fade: 0.35, hatch: 'uv' };
    case 'visited': return { tint: 'ice', hatch: 'ice' };
    default: return { hatch: 'uv' }; // window is drawn as the acid tile under the cell
  }
}

/** value-tall bars: same rule as the 2D panel (small non-negative integers, at most 16) */
function barsUnit(values) {
  if (!values.length || values.length > 16) return 0;
  if (!values.every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 0)) return 0;
  const max = Math.max(...values, 1);
  return max > 40 ? 0 : Math.min(0.45, 4.5 / max);
}

/** pointers as pills above their cells; each hangs off an invisible anchor block so it slides between cells */
function pointersOn(pk, pointers, cubes, B, C) {
  const seen = {};
  const names = {};
  for (const ptr of pointers || []) {
    const c = cubes[ptr.index];
    if (!c) continue;
    const k = (seen[ptr.index] = (seen[ptr.index] || 0) + 1) - 1;
    const n = (names[ptr.label] = (names[ptr.label] || 0) + 1) - 1;
    const id = n ? `${ptr.label}~${n}` : ptr.label;
    const at = `${pk}:pa:${id}`;
    B.push({ key: at, x: c.x + c.w / 2, y: c.y + c.d / 2, z: c.z + c.h, w: 0, d: 0, h: 0, fade: 0 });
    C.push({ key: `${pk}:p:${id}`, at, dx: 0, dy: -40 - k * 32, text: str(ptr.label), cls: `ptr-${ptr.color || 'a'}`, up: true });
  }
}

function arrayPart(p, pk, { bars }) {
  const { values = [], highlights = {}, range, pointers = [], label, showIndices = true, indexBase = 0 } = p;
  const B = [];
  const C = [];
  const unit = bars ? barsUnit(values) : 0;
  let x0 = 0;
  if (label) {
    const w = faceW(label);
    B.push({ key: `${pk}:name`, x: 0, y: CELL + GAP - 0.8, z: 0, w, d: 0.8, h: TILE, floor: true, hatch: 'acid', face: label });
    x0 = w + 0.3;
  }
  if (!values.length) B.push({ key: `${pk}:empty`, x: x0, y: 0, z: 0, w: Math.max(2.4, faceW('empty')), d: CELL + GAP, h: TILE, floor: true, hatch: 'uv', face: 'empty', fade: 0.7 });
  const ROW = unit ? Infinity : 22; // wrap a long row (bars never wrap: at most 16)
  const pitch = CELL + GAP + 1.2; // room so a row's cubes never hide the index faces of the row behind
  let x = x0;
  let row = 0;
  const cubes = [];
  values.forEach((v, i) => {
    const ri = i + num(indexBase);
    const text = str(v);
    const cw = unit ? CELL : topW(text);
    if (x > x0 && x - x0 + cw + GAP > ROW) {
      row++;
      x = x0;
    }
    const y = row * pitch;
    const st = highlights[i];
    const inR = !!range && i >= range[0] && i <= range[1];
    const th = inR ? 0.66 : TILE; // the range is a raised band
    B.push({
      key: `${pk}:t${ri}`, x, y, z: 0, w: cw + GAP, d: CELL + GAP, h: th, floor: true, face: showIndices ? String(ri) : '',
      hatch: st === 'window' ? 'acid' : inR ? 'uv' : 'plasma', tint: st === 'window' ? 'acid' : inR ? 'uv' : undefined,
    });
    const cube = { key: `${pk}:c${ri}`, x: x + GAP / 2, y: y + GAP / 2, z: th, w: cw, d: CELL, h: unit ? Math.max(0.3, num(v) * unit) : 1, top: text, shadow: true, ...look(st) };
    B.push(cube);
    cubes[i] = cube;
    x += cw + GAP;
  });
  pointersOn(pk, pointers, cubes, B, C);
  return { blocks: B, links: [], callouts: C };
}

function stackPart(p, pk) {
  const vals = p.values || [];
  const shown = vals.slice(-9);
  const off = vals.length - shown.length;
  const w = clamp(Math.max(3, ...shown.map((v) => str(v).length + (off ? 4 : 0))) / 2.3 + 0.5, 2.6, 11); // faces hold 2.3 chars per unit; 11 fits a 24-char call like dfs(node 7, 2, [5,4,11])
  const name = `${p.label || 'stack'}${vals.length ? '' : ' · empty'}`;
  const B = [{ key: `${pk}:base`, x: 0, y: 0, z: 0, w: Math.max(w + 0.8, faceW(name)), d: 2.8, h: TILE, floor: true, hatch: 'uv', face: name }];
  shown.forEach((v, k) => {
    const top = k === shown.length - 1;
    B.push({ key: `${pk}:s${off + k}`, x: 0.4, y: 0.4, z: TILE + k * 0.66, w, d: 2, h: 0.6, hatch: 'uv', face: `${k === 0 && off ? `+${off} … ` : ''}${str(v)}`, top: top ? str(v) : '', hot: top, shadow: true });
  });
  return { blocks: B, links: [], callouts: [] };
}

function queuePart(p, pk) {
  const vals = p.values || [];
  const shown = vals.slice(0, 14);
  const B = [];
  const C = [];
  const seen = {};
  let x = 0.4;
  const cubes = shown.map((v, i) => {
    const text = str(v);
    const n = (seen[text] = (seen[text] || 0) + 1) - 1; // keyed by value, so the rest slide forward on a dequeue
    const cw = topW(text);
    const c = { key: `${pk}:q${text}#${n}`, x, y: 0.4, z: TILE, w: cw, d: CELL, h: 1, top: text, shadow: true, ...(i === 0 ? { tint: 'ice', hatch: 'ice' } : { hatch: 'uv' }) };
    x += cw + GAP;
    return c;
  });
  B.push({ key: `${pk}:base`, x: 0, y: 0, z: 0, w: Math.max(x + 0.2, faceW(`${p.label || 'queue'}${vals.length ? '' : ' · empty'}`)), d: CELL + 0.8, h: TILE, floor: true, hatch: 'ice', face: `${p.label || 'queue'}${vals.length ? '' : ' · empty'}` }, ...cubes);
  if (cubes.length) C.push({ key: `${pk}:front`, at: cubes[0].key, dx: 0, dy: -40, text: 'front', cls: 'is-tag', up: true });
  if (cubes.length > 1) C.push({ key: `${pk}:back`, at: cubes.at(-1).key, dx: 0, dy: -40, text: vals.length > shown.length ? `back · +${vals.length - shown.length}` : 'back', cls: 'is-tag', up: true });
  return { blocks: B, links: [], callouts: C };
}

function listPart(p, pk) {
  const { values = [], next = [], pointers = [], highlights = {}, doubly = false } = p;
  const B = [];
  const C = [];
  const L = [];
  const PER = 8;
  const pitch = CELL + 1.6;
  const x0 = 0.4 + 1.4 + 1.1; // room for a null before the head (a list being reversed)
  let x = x0;
  const cubes = values.map((v, i) => {
    if (i && i % PER === 0) x = x0;
    const text = str(v);
    const cw = topW(text);
    const c = { key: `${pk}:n${i}`, x, y: 0.4 + Math.floor(i / PER) * pitch, z: TILE, w: cw, d: CELL, h: 1, top: text, shadow: true, ...look(highlights[i]) };
    x += cw + 1.1;
    return c;
  });
  const nul = (key, nx, ny) => ({ key, x: nx, y: ny, z: TILE, w: 1.4, d: CELL, h: 0.5, top: 'null', hatch: 'uv', fade: 0.75 });
  if (values.length > 1 && next[0] === null) {
    B.push(nul(`${pk}:null0`, 0.4, 0.4));
    L.push({ from: cubes[0].key, to: `${pk}:null0`, arrow: true });
  }
  const n = values.length;
  if (n && next[n - 1] === null) {
    const last = cubes[n - 1];
    B.push(nul(`${pk}:null`, last.x + last.w + 1.1, last.y));
    L.push({ from: last.key, to: `${pk}:null`, arrow: true });
  }
  next.forEach((j, i) => {
    if (j !== null && j !== undefined && cubes[j] && cubes[i] && j !== i) L.push({ from: cubes[i].key, to: cubes[j].key, arrow: true, both: !!doubly });
  });
  B.push(...cubes);
  let maxX = 3;
  for (const b of B) maxX = Math.max(maxX, b.x + b.w);
  const rows = Math.max(1, Math.ceil(n / PER));
  B.unshift({ key: `${pk}:base`, x: 0, y: 0, z: 0, w: Math.max(maxX + 0.4, faceW(`${p.label || 'list'}${n ? '' : ' · empty'}`)), d: (rows - 1) * pitch + CELL + 0.8, h: TILE, floor: true, hatch: 'volt', face: `${p.label || 'list'}${n ? '' : ' · empty'}` });
  pointersOn(pk, pointers, cubes, B, C);
  return { blocks: B, links: L, callouts: C };
}

const NODE_MAX_W = 2.2;
function nodesPart(p, pk) {
  const nodes = p.nodes || [];
  const B = [];
  const C = [];
  const L = [];
  const D = 1.3;
  const ky = p.freeLayout ? 1 : 1.15;
  // the smallest scale at which no two nodes (hidden ones too, so it never changes mid-run) overlap
  let S = 1.4;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = Math.abs(num(nodes[i].x) - num(nodes[j].x));
      const dy = Math.abs(num(nodes[i].y) - num(nodes[j].y)) * ky;
      const s = Math.min(dx > 1e-6 ? (NODE_MAX_W + 0.3) / dx : Infinity, dy > 1e-6 ? (D + 0.35) / dy : Infinity);
      if (Number.isFinite(s)) S = Math.max(S, s);
    }
  }
  S = Math.min(S, 8);
  const xs = nodes.map((n) => num(n.x));
  const ys = nodes.map((n) => num(n.y));
  const minX = Math.min(...xs, 0);
  const minY = Math.min(...ys, 0);
  const loops = (p.edges || []).some((e) => e.from === e.to);
  const pad = loops ? 2.2 : 0.9;
  // a tree (layered layout: x across, y = depth) is turned 45° so it stands upright on screen — root at the top,
  // children spread left and right below it — instead of running along one isometric axis; free layouts keep x/y
  const tree = !p.freeLayout;
  const A = (n) => (num(n.x) - minX) * S;
  const Bd = (n) => (num(n.y) - minY) * S * ky;
  const maxA = nodes.length ? Math.max(...nodes.map(A)) : 0;
  const cx = (n) => pad + NODE_MAX_W / 2 + (tree ? A(n) + Bd(n) : A(n));
  const cy = (n) => pad + D / 2 + (tree ? Bd(n) - A(n) + maxA : Bd(n));
  const key = (id) => `${pk}:n${id}`;
  const visible = new Set();
  for (const n of nodes) {
    if (n.state === 'hidden') continue;
    visible.add(n.id);
    const text = str(n.label);
    const w = clamp(text.length / 3 + 0.5, 1.3, NODE_MAX_W);
    B.push({ key: key(n.id), x: cx(n) - w / 2, y: cy(n) - D / 2, z: TILE, w, d: D, h: 1, top: text, shadow: true, ...look(n.state) });
    if (n.tag !== undefined && n.tag !== null && n.tag !== '') C.push({ key: `${pk}:tag${n.id}`, at: key(n.id), dx: 0, dy: -36, text: str(n.tag), cls: 'is-tag', up: true });
  }
  for (const e of p.edges || []) {
    if (!visible.has(e.from) || !visible.has(e.to)) continue;
    L.push({ from: key(e.from), to: key(e.to), arrow: !!p.directed, label: e.label === undefined || e.label === null ? '' : str(e.label), state: e.state || '', self: e.from === e.to });
  }
  // the plate covers the nodes shown so far, not the whole run: a tree that grows (a recursion tree, say) starts as
  // one small plate the camera can zoom in on, instead of a huge empty board with unreadable labels
  const shown = nodes.filter((n) => visible.has(n.id));
  const xs0 = shown.length ? Math.min(...shown.map(cx)) - NODE_MAX_W / 2 - pad : 0;
  const ys0 = shown.length ? Math.min(...shown.map(cy)) - D / 2 - pad : 0;
  const w = shown.length ? Math.max(...shown.map(cx)) + NODE_MAX_W / 2 + pad - xs0 : 3;
  const d = shown.length ? Math.max(...shown.map(cy)) + D / 2 + pad - ys0 : 2;
  B.unshift({ key: `${pk}:base`, x: xs0, y: ys0, z: 0, w: Math.max(w, faceW(`${p.label || ''}${visible.size ? '' : ' empty'}`.trim())), d, h: TILE, floor: true, hatch: 'plasma', face: `${p.label || ''}${visible.size ? '' : ' empty'}`.trim() });
  return { blocks: B, links: L, callouts: C };
}

function gridPart(p, pk) {
  const cells = p.cells || [];
  const R = cells.length;
  const cols = Math.max(0, ...cells.map((r) => r.length));
  let len = 1;
  for (const r of cells) for (const v of r) len = Math.max(len, str(v).length);
  const cw = clamp(len / 3 + 0.4, 1.2, 3.2);
  const D = 1.2;
  const px = cw + 0.25;
  const py = D + 0.25;
  const x0 = 1.6;
  const y0 = 0.4;
  const B = [{ key: `${pk}:base`, x: 0, y: 0, z: 0, w: Math.max(x0 + cols * px + 0.3, faceW(p.label || 'grid')), d: y0 + R * py + 1.1, h: TILE, floor: true, hatch: 'ice', face: p.label || 'grid' }];
  cells.forEach((row, r) => {
    B.push({ key: `${pk}:r${r}`, x: 0.4, y: y0 + r * py + 0.2, z: TILE, w: 0.9, d: 0.8, h: 0.12, top: String(r), hatch: 'uv', fade: 0.75 });
    row.forEach((v, c) => {
      B.push({ key: `${pk}:g${r}-${c}`, x: x0 + c * px, y: y0 + r * py, z: TILE, w: cw, d: D, h: 0.5, top: str(v), ...look(p.states?.[r]?.[c]) });
    });
  });
  for (let c = 0; c < cols; c++) B.push({ key: `${pk}:k${c}`, x: x0 + c * px + (cw - 0.9) / 2, y: y0 + R * py + 0.1, z: TILE, w: 0.9, d: 0.8, h: 0.12, top: String(c), hatch: 'uv', fade: 0.75 });
  return { blocks: B, links: [], callouts: [] };
}

function intervalsPart(p, pk) {
  const min = num(p.min);
  const span = Math.max(1, num(p.max) - min);
  const k = clamp(16 / span, 0.3, 2.5);
  const x0 = 0.8;
  const items = p.items || [];
  const B = [];
  items.forEach((it, i) => {
    const s = num(it.start);
    const e = num(it.end, s);
    B.push({ key: `${pk}:i${i}`, x: x0 + (s - min) * k, y: 0.4 + i * 1.05, z: TILE, w: Math.max(0.4, (e - s) * k), d: 0.8, h: 0.55, top: `${s},${e}`, shadow: true, ...look(it.state) });
  });
  const step = Math.max(1, Math.ceil(span / 12));
  const tw = clamp(k * step - 0.15, 0.6, 1.4);
  const ty = 0.4 + items.length * 1.05 + 0.2;
  for (let t = min; t <= min + span; t += step) B.push({ key: `${pk}:tick${t}`, x: x0 + (t - min) * k - tw / 2, y: ty, z: TILE, w: tw, d: 0.7, h: 0.12, top: String(t), hatch: 'uv', fade: 0.8 });
  B.unshift({ key: `${pk}:base`, x: 0, y: 0, z: 0, w: Math.max(x0 + span * k + 1, faceW(`${p.label || 'intervals'}${items.length ? '' : ' · none yet'}`)), d: ty + 1.1, h: TILE, floor: true, hatch: 'acid', face: `${p.label || 'intervals'}${items.length ? '' : ' · none yet'}` });
  return { blocks: B, links: [], callouts: [] };
}

const BUILD = { array: arrayPart, stack: stackPart, queue: queuePart, list: listPart, nodes: nodesPart, grid: gridPart, intervals: intervalsPart };

const pillW = (text) => 20 + Math.min(String(text).length, 34) * 8.2; // as iso.js callout()

/**
 * Every 3D-drawable panel of one frame on one floor: panels go down a column (each in front of the last), a new
 * column starts when one gets deep. Returns { blocks, links, callouts, box } in iso.js world form; `box` is the
 * screen-space bounds [x0, y0, x1, y1] (blocks and pills) for the camera (iso.js viewOf).
 * opts.bars: draw arrays of small non-negative integers as value-tall bars (sorting scenes).
 */
export function panelsWorld(panels = [], { bars = false } = {}) {
  const parts = [];
  const used = new Map();
  let group = null; // the array a following slice (indexBase > 0, no label) continues
  for (const p of panels) {
    if (!p || !KINDS_3D.has(p.kind)) {
      group = null;
      continue;
    }
    let pk;
    if (p.kind === 'array' && group && !p.label && num(p.indexBase) > 0) pk = group;
    else {
      // keyed by kind + label (a changing count in brackets dropped), so a run's panels keep their keys
      const base = `${p.kind}:${String(p.label || '').replace(/\s*\(.*$/, '').trim() || '_'}`;
      const n = used.get(base) || 0;
      used.set(base, n + 1);
      pk = n ? `${base}#${n}` : base;
    }
    group = p.kind === 'array' ? pk : null;
    parts.push(BUILD[p.kind](p, pk, { bars }));
  }

  // place the parts
  const blocks = [];
  const links = [];
  const callouts = [];
  const sizes = parts.map((part) => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let h = 0;
    for (const b of part.blocks) {
      x0 = Math.min(x0, b.x);
      y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w);
      y1 = Math.max(y1, b.y + b.d);
      h = Math.max(h, b.z + b.h);
    }
    return { x0, y0, w: x1 - x0, d: y1 - y0, h };
  });
  const colMax = Math.max(14, ...sizes.map((s) => s.w * 0.7));
  let colX = 0;
  let colW = 0;
  let y = 0;
  parts.forEach((part, i) => {
    const s = sizes[i];
    if (y > 0) y += 1.4 + Math.max(0, s.h - 1.6); // a tall panel in front needs more room to not hide the one behind
    if (y > 0 && y + s.d > colMax) {
      colX += colW + 2.4;
      colW = 0;
      y = 0;
    }
    const dx = colX - s.x0;
    const dy = y - s.y0;
    for (const b of part.blocks) blocks.push({ ...b, x: b.x + dx, y: b.y + dy });
    links.push(...part.links);
    callouts.push(...part.callouts);
    colW = Math.max(colW, s.w);
    y += s.d;
  });

  // keys must be unique (two nodes with one id, say): later ones get a suffix
  const seen = new Set();
  for (const o of [...blocks, ...callouts]) {
    let k = o.key;
    for (let n = 1; seen.has(k); n++) k = `${o.key}~${n}`;
    o.key = k;
    seen.add(k);
  }

  // screen bounds, and pills lifted until they don't cover each other
  let box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (px, py) => (box = [Math.min(box[0], px), Math.min(box[1], py), Math.max(box[2], px), Math.max(box[3], py)]);
  const byKey = new Map(blocks.map((b) => [b.key, b]));
  for (const b of blocks) for (const pt of [P(b.x, b.y, b.z + b.h), P(b.x + b.w, b.y, b.z), P(b.x, b.y + b.d, b.z), P(b.x + b.w, b.y + b.d, b.z)]) grow(...pt);
  const pills = [];
  for (const c of callouts) {
    const a = byKey.get(c.at);
    if (!a) continue;
    const [ax, ay] = P(a.x + a.w / 2, a.y + a.d / 2, a.z + a.h);
    const w = pillW(c.text);
    const hit = (dy) => pills.some((r) => Math.abs(r[0] - (ax + c.dx)) < (r[2] + w) / 2 + 4 && Math.abs(r[1] - (ay + dy)) < 32);
    let tries = 0;
    while (hit(c.dy) && tries++ < 8) c.dy -= 32;
    pills.push([ax + c.dx, ay + c.dy, w]);
    grow(ax + c.dx - w / 2, ay + c.dy - 16);
    grow(ax + c.dx + w / 2, ay + c.dy + 16);
  }
  if (!blocks.length) box = [-120, -80, 120, 80];
  return { blocks, links, callouts: callouts.filter((c) => byKey.has(c.at)), box };
}

const f1 = (n) => n.toFixed(1);

/** an edge on the floor between two blocks (graph edge, list link), cut at the blocks' sides, with an arrowhead */
function edge(l, map) {
  const A = map.get(l.from);
  const B = map.get(l.to);
  if (!A || !B) return '';
  const op = Math.min(A.op, B.op);
  if (op <= 0.01) return '';
  const cls = `iso-edge${l.state ? ` is-${l.state}` : ''}`;
  const z = (A.z + B.z) / 2;
  const ax = A.x + A.w / 2;
  const ay = A.y + A.d / 2;
  if (l.self) {
    const s = P(ax + A.w / 2, ay - 0.2, z);
    const c1 = P(ax + A.w / 2 + 1.6, ay - 1.6, z);
    const c2 = P(ax + 0.2, ay - A.d / 2 - 1.8, z);
    const e = P(ax - 0.1, ay - A.d / 2 - 0.1, z);
    let out = `<g class="${cls}" opacity="${op.toFixed(3)}"><path d="M${f1(s[0])} ${f1(s[1])} C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(e[0])} ${f1(e[1])}"/>`;
    if (l.arrow) out += head(c2, e);
    if (l.label) {
      const m = P(ax + 1.2, ay - 1.6, z);
      out += `<text class="iso-elabel" x="${f1(m[0])}" y="${f1(m[1])}" text-anchor="middle" dominant-baseline="central">${esc(l.label)}</text>`;
    }
    return `${out}</g>`;
  }
  const bx = B.x + B.w / 2;
  const by = B.y + B.d / 2;
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const cut = (o) => Math.min(o.w / 2 / Math.max(Math.abs(ux), 1e-6), o.d / 2 / Math.max(Math.abs(uy), 1e-6)) + 0.1;
  const ca = cut(A);
  const cb = cut(B);
  if (ca + cb >= len) return '';
  const a = P(ax + ux * ca, ay + uy * ca, z);
  const b = P(bx - ux * cb, by - uy * cb, z);
  let out = `<g class="${cls}" opacity="${op.toFixed(3)}"><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}"/>`;
  if (l.arrow) out += head(a, b);
  if (l.both) out += head(b, a);
  if (l.label) {
    const m = P((ax + bx) / 2, (ay + by) / 2, z);
    out += `<text class="iso-elabel" x="${f1(m[0])}" y="${f1(m[1] - 6)}" text-anchor="middle" dominant-baseline="central">${esc(l.label.length > 10 ? `${l.label.slice(0, 9)}…` : l.label)}</text>`;
  }
  return `${out}</g>`;
}

function head(from, tip) {
  const dx = tip[0] - from[0];
  const dy = tip[1] - from[1];
  const n = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / n, dy / n];
  const L = 11;
  const W = 5.5;
  const p1 = [tip[0] - ux * L - uy * W, tip[1] - uy * L + ux * W];
  const p2 = [tip[0] - ux * L + uy * W, tip[1] - uy * L - ux * W];
  return `<polygon class="iso-arrow" points="${f1(tip[0])},${f1(tip[1])} ${f1(p1[0])},${f1(p1[1])} ${f1(p2[0])},${f1(p2[1])}"/>`;
}

/**
 * SVG markup for a set of (interpolated) panel objects: IsoStage's `render`. Like iso.js draw(), plus floor edges
 * between the floor (plates, index tiles) and what stands on it, and a green hatch for "done".
 */
export function drawPanels(id, map, links, view) {
  const objs = [...map.values()].filter((o) => o.w != null && o.op > 0.01);
  const depth = (o) => camDepth(o.x + o.w / 2, o.y + o.d / 2);
  const floor = objs.filter((o) => o.floor).sort((a, b) => a.z - b.z || depth(a) - depth(b));
  const rest = objs.filter((o) => !o.floor).sort((a, b) => depth(a) - depth(b) || a.z - b.z);
  const good = `<defs><pattern id="${id}-h-good" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="7" height="7" fill="color-mix(in srgb, var(--good) 24%, var(--iso-top))"/><rect width="3.2" height="7" fill="var(--good)"/></pattern></defs>`;
  let s = `${defs(id)}${good}<rect x="${f1(view[0] - 3000)}" y="${f1(view[1] - 3000)}" width="${f1(view[2] + 6000)}" height="${f1(view[3] + 6000)}" fill="url(#${id}-floor)"/>`;
  for (const o of floor) s += block({ ...o, fch: 2.3 }, id);
  for (const l of links) s += edge(l, map);
  for (const o of rest) s += block({ ...o, fch: 2.3 }, id);
  for (const o of map.values()) {
    if (!o.at || o.op <= 0.01) continue;
    const a = map.get(o.at);
    if (a) s += callout({ ...o, x: a.x + a.w / 2, y: a.y + a.d / 2, z: a.z + a.h });
  }
  return s;
}
