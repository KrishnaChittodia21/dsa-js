// JS Core → Puzzles: classic interview and logic puzzles, each with a step-by-step 3D walkthrough drawn by IsoStage
// (components/core/iso/iso.js draw). A puzzle's frames() returns [{ say, blocks, callouts, links }]; blocks keep their
// key from frame to frame, so IsoStage slides, grows and fades them instead of swapping them. The algorithmic ones
// (BFS, backtracking, two pointers…) compute their frames by running the algorithm, so the picture cannot drift from
// the answer. q: the practice question that already exists for it (/topic/:topic/q/:id).

// ---------- tiny scene kit ----------
const B = (key, x, y, o = {}) => ({ key, x, y, z: 0, w: 0.9, d: 0.9, h: 0.9, hatch: 'plasma', ...o });
const C = (key, at, text, o = {}) => ({ key: `k:${key}`, at, text: String(text), dx: 0, dy: -58, up: true, ...o });
const F = (say, blocks, callouts = [], links = []) => ({ say, blocks, callouts, links });
const bars = (a, k = 0.42, mark = () => null) => a.map((v, i) => B(`b${i}`, i * 1.15, 0, { h: Math.max(0.12, v * k), top: v, hatch: 'ice', ...mark(i, v) }));
const range = (n) => Array.from({ length: n }, (_, i) => i);
const ringAt = (i, n, r = 3) => [r + r * Math.cos((i * 2 * Math.PI) / n - Math.PI / 2), r + r * Math.sin((i * 2 * Math.PI) / n - Math.PI / 2)];

// a balance scale: tilt 'L' / 'R' = that side is heavier (lower), '=' level; coins not on a pan wait in a row in front
function balance(all, left = [], right = [], tilt = '=', mark = () => null) {
  const zl = 1.4 + (tilt === 'L' ? -0.45 : tilt === 'R' ? 0.45 : 0);
  const zr = 1.4 + (tilt === 'R' ? -0.45 : tilt === 'L' ? 0.45 : 0);
  const out = [B('post', 3.9, 3.45, { w: 0.5, d: 0.5, h: 1.5, hatch: 'uv' }), B('panL', 0, 3, { z: zl, w: 3.4, d: 1.4, h: 0.15, hatch: 'uv' }), B('panR', 4.9, 3, { z: zr, w: 3.4, d: 1.4, h: 0.15, hatch: 'uv' })];
  for (const n of all) {
    const l = left.indexOf(n);
    const r = right.indexOf(n);
    const at = l >= 0 ? { x: 0.1 + l * 0.82, y: 3.35, z: zl + 0.15 } : r >= 0 ? { x: 5 + r * 0.82, y: 3.35, z: zr + 0.15 } : { x: (n - 1) * 0.82, y: 0, z: 0 };
    out.push(B(`c${n}`, at.x, at.y, { z: at.z, w: 0.66, d: 0.66, h: 0.3, top: n, hatch: 'acid', ...mark(n) }));
  }
  return out;
}

// breadth-first search over states: the list of states from start to the first goal (or null)
function bfs(start, isGoal, next, key = String) {
  const prev = new Map([[key(start), null]]);
  const q = [start];
  for (let i = 0; i < q.length; i++) {
    const s = q[i];
    if (isGoal(s)) {
      const path = [];
      for (let cur = s; cur; cur = prev.get(key(cur))) path.unshift(cur);
      return path;
    }
    for (const t of next(s)) {
      if (prev.has(key(t))) continue;
      prev.set(key(t), s);
      q.push(t);
    }
  }
  return null;
}

// BFS distances and parents on a grid; step(r, c) lists the cells one move away
function gridBfs(n, start, step) {
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const q = [start];
  for (let i = 0; i < q.length; i++) {
    const [r, c] = q[i].split(',').map(Number);
    for (const [R, Cc] of step(r, c)) {
      const k = `${R},${Cc}`;
      if (R < 0 || Cc < 0 || R >= n || Cc >= n || dist.has(k)) continue;
      dist.set(k, dist.get(q[i]) + 1);
      prev.set(k, q[i]);
      q.push(k);
    }
  }
  const pathTo = (k) => {
    const p = new Set([k]);
    for (let x = k; prev.has(x); x = prev.get(x)) p.add(prev.get(x));
    return p;
  };
  return { dist, pathTo };
}

// ---------- poisoned wine (bits) ----------
function wineFrames() {
  const bin = (n) => n.toString(2).padStart(3, '0');
  const bottles = (m = () => null) => range(8).map((i) => B(`w${i}`, i * 1.2, 0, { w: 0.7, d: 0.7, h: 1.3, hatch: 'uv', top: bin(i), ...m(i) }));
  const rats = (m = () => null) => range(3).map((k) => B(`r${k}`, 1.6 + k * 2.4, 3.2, { w: 1.4, d: 0.9, h: 0.7, hatch: 'acid', face: `R${k + 1}`, ...m(k) }));
  const sip = (k) =>
    F(
      `Rat ${k + 1} sips from every bottle whose bit ${k} (counting from the right, from 0) is 1.`,
      [...bottles((i) => ((i >> k) & 1 ? { hot: true } : { fade: 0.35 })), ...rats((j) => (j === k ? { hot: true } : null))],
      [],
      range(8).filter((i) => (i >> k) & 1).map((i) => ({ from: `r${k}`, to: `w${i}` })),
    );
  const dead = (k) => (k === 1 ? null : { hot: 'bad', h: 0.25 });
  return [
    F('A small copy of the puzzle: 8 bottles and 3 rats. 1,000 bottles and 10 rats work exactly the same way.', [...bottles((i) => ({ top: i })), ...rats()]),
    F('Write each bottle number in binary. 3 bits count 0 to 7, just as 10 bits count 0 to 1,023.', [...bottles(), ...rats()]),
    sip(0),
    sip(1),
    sip(2),
    F('One hour later rats 1 and 3 are dead and rat 2 lives. Read rat 3, rat 2, rat 1 as bits: 1 0 1.', [...bottles(), ...rats(dead)], [C('a', 'r2', 'bit 2 = 1', { hot: true }), C('b', 'r1', 'bit 1 = 0', { dy: -100 }), C('c', 'r0', 'bit 0 = 1', { hot: true })]),
    F('101 in binary is 5, so bottle 5 is poisoned. Each rat is one bit; 10 rats give 2¹⁰ = 1,024 patterns, enough for 1,000 bottles.', [...bottles((i) => (i === 5 ? { hot: 'bad' } : { fade: 0.4 })), ...rats(dead)], [C('p', 'w5', 'poison: 5', { bad: true })]),
  ];
}

// ---------- egg drop (DP) ----------
function eggFrames() {
  const k = 0.07;
  const floors = (m = () => null) => range(100).map((i) => B(`f${i + 1}`, 0, 0, { z: i * k, w: 1.4, d: 1.4, h: k * 0.8, hatch: 'ice', ...m(i + 1) }));
  const egg = (n, f, o = {}) => B(`e${n}`, 2, 0.3, { z: (f - 1) * k, w: 0.5, d: 0.5, h: 0.5, hatch: n === 1 ? 'volt' : 'acid', top: `e${n}`, ...o });
  const jumps = [14, 27, 39, 50, 60, 69, 77, 84, 90, 95, 99, 100];
  const safe = new Set();
  const mark = (f) => (safe.has(f) ? { tint: 'good' } : null);
  const out = [
    F('100 floors, 2 eggs. Some floor F is the highest where an egg survives. With one egg you must try 1, 2, 3, …: up to 100 drops.', [...floors(), egg(1, 1), egg(2, 1)]),
    F('Egg 1 jumps, egg 2 walks the gap. Make each jump one floor shorter than the last so the worst case stays n: n + (n−1) + … + 1 ≥ 100 gives n = 14.', [...floors((f) => (jumps.includes(f) ? { hot: true } : null)), egg(1, 1), egg(2, 1)]),
  ];
  for (let j = 0; j < 4; j++) {
    const f = jumps[j];
    safe.add(f);
    out.push(F(`Drop egg 1 from floor ${f}: it survives. Jump ${jumps[j + 1] - f} floors higher.`, [...floors(mark), egg(1, f, { hot: true }), egg(2, 1)], [C('e', `f${f}`, `floor ${f}: safe`)]));
  }
  out.push(F('Floor 60: egg 1 breaks. F is between 50 and 59, and egg 2 must walk 51 to 59 one at a time.', [...floors((f) => (f === 60 ? { hot: 'bad' } : mark(f))), egg(1, 60, { hot: 'bad', fade: 0.3 }), egg(2, 51)], [C('e', 'f60', 'breaks!', { bad: true })]));
  for (let f = 51; f <= 57; f++) safe.add(f);
  out.push(F('Egg 2 survives 51 to 57 and breaks at 58, so F = 57. That took 5 + 8 = 13 drops, never more than 14.', [...floors((f) => (f >= 58 && f <= 60 ? { hot: 'bad' } : mark(f))), egg(1, 60, { fade: 0 }), egg(2, 58, { hot: 'bad' })], [C('e', 'f57', 'F = 57', { hot: true })]));
  out.push(F('The DP view: cover(e, m) = cover(e−1, m−1) + cover(e, m−1) + 1 floors can be checked with e eggs and m drops. With 2 eggs that is m(m+1)/2, and 14 drops cover 105 ≥ 100.', floors(() => ({ tint: 'good' })), [C('e', 'f100', '14 drops cover 105')]));
  return out;
}

// ---------- three switches ----------
function switchFrames() {
  const sw = (m = () => null) => range(3).map((i) => B(`s${i}`, i * 2, 0, { w: 1, d: 0.6, h: 0.5, hatch: 'uv', face: `S${i + 1}`, ...m(i) }));
  const bulbs = (m = () => null) => range(3).map((i) => B(`l${i}`, i * 2, 4, { w: 1.4, d: 1.4, h: 1, hatch: 'ice', top: '?', ...m(i) }));
  return [
    F('Three switches outside, three bulbs inside. You may go in only once. Lit or dark tells only two bulbs apart; you need a second clue.', [...sw(), ...bulbs()]),
    F('Turn S1 on and wait ten minutes. Its bulb gets hot.', [...sw((i) => (i === 0 ? { hot: true } : null)), ...bulbs()]),
    F('Turn S1 off, turn S2 on, and walk in right away.', [...sw((i) => (i === 1 ? { hot: true } : null)), ...bulbs()]),
    F('The lit bulb is S2. The dark but warm bulb is S1. The cold dark bulb is S3. Heat is the second clue.', [...sw((i) => (i === 1 ? { hot: true } : null)), ...bulbs((i) => [{ top: 'warm', tint: 'plasma' }, { top: 'lit', hot: true, tint: 'volt' }, { top: 'cold', tint: 'ice' }][i])], [C('a', 'l0', 'S1'), C('b', 'l1', 'S2', { hot: true }), C('c', 'l2', 'S3')]),
  ];
}

// ---------- bridge and torch (greedy) ----------
function bridgeFrames() {
  const T = [1, 2, 7, 10];
  const steps = [
    [[1, 2], 'Send the two fastest, 1 and 2, across', 2],
    [[1], '1 brings the torch back', 1],
    [[7, 10], 'Now the two slowest cross together, so the 10 also covers the 7', 10],
    [[2], '2 brings the torch back', 2],
    [[1, 2], '1 and 2 cross again', 2],
  ];
  const side = { 1: 0, 2: 0, 7: 0, 10: 0 };
  let torch = 0;
  let total = 0;
  const scene = (hot = []) => [
    B('river', 2.2, -0.6, { w: 3.2, d: 5.6, h: 0.05, hatch: 'ice', fade: 0.5 }),
    ...T.map((t, i) => B(`p${t}`, side[t] ? 6 : 0, i * 1.3, { w: 1, d: 0.9, h: 1.3, hatch: 'plasma', top: t, hot: hot.includes(t) || undefined })),
    B('torch', torch ? 7.3 : -1.1, 2, { w: 0.4, d: 0.4, h: 0.9, hatch: 'volt', hot: true }),
  ];
  const out = [F('Four people, one torch, a bridge for two. They take 1, 2, 7 and 10 minutes; a pair walks at the slower speed.', scene())];
  for (const [who, say, t] of steps) {
    for (const p of who) side[p] ^= 1;
    torch ^= 1;
    total += t;
    out.push(F(`${say}: +${t} min (total ${total}).`, scene(who), [C('t', `p${who[0]}`, `${total} min`)]));
  }
  out.push(F('17 minutes. Escorting everyone with the fastest person costs 10 + 1 + 7 + 1 + 2 = 21; pairing the two slowest saves the 7.', scene()));
  return out;
}

// ---------- mislabelled boxes ----------
function boxFrames() {
  const label = ['APPLES', 'ORANGES', 'MIXED'];
  const box = (m = () => null) => range(3).map((i) => B(`x${i}`, i * 3.2, 0, { w: 2.8, d: 1.4, h: 1.2, hatch: 'acid', face: label[i], top: '?', ...m(i) }));
  return [
    F('Three boxes; every label is wrong. You may take one fruit from one box.', box()),
    F('Pick from the box labelled MIXED. It is not mixed, so it holds one kind only. You get an apple.', [...box((i) => (i === 2 ? { hot: true } : null)), B('fruit', 6.95, 0.35, { z: 1.8, w: 1.7, d: 0.6, h: 0.6, hatch: 'bad', top: 'apple' })]),
    F('So the MIXED box holds apples.', box((i) => (i === 2 ? { top: 'apples', tint: 'good' } : null))),
    F('The ORANGES box is not oranges (wrong label) and not apples (taken), so it is mixed. The APPLES box holds oranges.', box((i) => ({ top: ['oranges', 'mixed', 'apples'][i], tint: 'good' }))),
  ];
}

// ---------- water jugs (BFS over states) ----------
const jug = (n, cap, l, x) => [B(`w${n}`, x + 0.1, 0.1, { w: 1.4, d: 1.4, h: Math.max(0.04, l * 0.55), hatch: 'ice', tint: 'ice' }), B(`g${n}`, x, 0, { w: 1.6, d: 1.6, h: cap * 0.55, hatch: 'uv', fade: 0.22 })];
// [blocks, callouts] for a 3-litre jug holding a and a 5-litre jug holding b
const jugWorld = ([a, b]) => [[...jug('a', 3, a, 0), ...jug('b', 5, b, 3)], [C('a', 'ga', `${a} / 3 L`, { dy: -30 }), C('b', 'gb', `${b} / 5 L`, { dy: -70, hot: b === 4 })]];

function jugFrames() {
  const path = bfs(
    [0, 0],
    ([, b]) => b === 4,
    ([a, b]) => {
      const p = Math.min(a, 5 - b);
      const q = Math.min(b, 3 - a);
      return [[3, b], [a, 5], [0, b], [a, 0], [a - p, b + p], [a + q, b - q]];
    },
    (s) => s.join(),
  );
  const say = (p, [c, d]) => {
    if (!p) return 'A 3-litre and a 5-litre jug, no markings. A move fills a jug, empties one, or pours one into the other until it is full or empty.';
    const [a, b] = p;
    if (c === 3 && b === d) return 'Fill the 3-litre jug.';
    if (d === 5 && a === c) return 'Fill the 5-litre jug.';
    if (c === 0 && b === d) return 'Empty the 3-litre jug.';
    if (d === 0 && a === c) return 'Empty the 5-litre jug.';
    return c > a ? 'Pour the 5 into the 3.' : 'Pour the 3 into the 5.';
  };
  return path.map((s, i) =>
    F(
      `${say(path[i - 1], s)}${s[1] === 4 ? ` The 5-litre jug now holds exactly 4 litres, after ${i} moves (BFS: no shorter way exists). It works because gcd(3, 5) = 1 divides 4.` : ''}`,
      ...jugWorld(s),
    ),
  );
}

// ---------- 25 horses ----------
function horseFrames() {
  const G = 'ABCDE';
  const all = (fn) => range(5).flatMap((g) => range(5).map((r) => B(`h${g}${r}`, r * 1.2, g * 1.3, { w: 0.9, d: 0.9, h: 0.8, hatch: 'acid', top: '?', ...fn(g, r) })));
  const name = (g, r) => `${G[g]}${r + 1}`;
  const alive = (g, r) => g + r <= 2; // A1–A3, B1–B2, C1
  return [
    F('25 horses, races of 5, no stopwatch: only finishing order. Split them into 5 groups.', all(() => ({}))),
    F('Races 1 to 5: race each group. Rows are groups; the column is the place inside the group.', all((g, r) => ({ top: name(g, r) }))),
    F('Race 6: the five group winners. Name the groups by how their winner finished, so A1 is the fastest horse of all.', all((g, r) => ({ top: name(g, r), hot: r === 0 || undefined }))),
    F('Who can still be 2nd or 3rd? Any horse with 3 known faster horses is out. Only A2, A3, B1, B2 and C1 remain.', all((g, r) => ({ top: name(g, r), fade: alive(g, r) ? 1 : 0.2, tint: g + r === 0 ? 'good' : undefined }))),
    F('Race 7: A2, A3, B1, B2, C1. Its top two are 2nd and 3rd overall. 7 races in total.', all((g, r) => ({ top: name(g, r), fade: alive(g, r) ? 1 : 0.2, hot: alive(g, r) && g + r > 0 ? true : undefined, tint: g + r === 0 ? 'good' : undefined }))),
  ];
}

// ---------- 100 prisoners (cycles) ----------
function prisonerFrames() {
  const p = [2, 0, 1, 5, 3, 7, 9, 4, 6, 8]; // box i holds p[i]; cycles (0 2 1) (3 5 7 4) (6 9 8)
  const opened = new Set();
  const box = (m = () => null) => range(10).map((i) => B(`x${i}`, (i % 5) * 1.4, Math.floor(i / 5) * 1.6, { w: 1, d: 1, h: 0.8, hatch: 'uv', face: `#${i}`, top: opened.has(i) ? p[i] : '?', ...m(i) }));
  const out = [
    F('10 boxes, 10 prisoners (100 and 50 work the same way). Each may open half the boxes, 5 here. Opening at random, all succeed with odds (1/2)¹⁰.', box()),
    F('The trick: start at the box with your own number, then open the box named by the number inside. Prisoner 4 opens box #4.', box((i) => (i === 4 ? { hot: true } : null))),
  ];
  const links = [];
  for (let i = 4, n = 1; ; n++) {
    opened.add(i);
    if (p[i] === 4) {
      out.push(F(`Box #${i} holds 4: found in ${n} opens. Following the numbers walks the cycle that contains your own number.`, box((j) => (j === i ? { hot: true, tint: 'good' } : null)), [C('f', `x${i}`, 'found 4!', { hot: true })], [...links]));
      break;
    }
    out.push(F(`Box #${i} holds ${p[i]}, so open box #${p[i]} next.`, box((j) => (j === i ? { hot: true } : null)), [], [...links]));
    links.push({ from: `x${i}`, to: `x${p[i]}` });
    i = p[i];
  }
  const cyc = ['acid', 'acid', 'acid', 'plasma', 'plasma', 'plasma', 'ice', 'plasma', 'ice', 'ice'];
  range(10).forEach((i) => opened.add(i));
  out.push(F('All succeed exactly when no cycle is longer than half the boxes. Here the cycles have length 3, 4 and 3, so all ten go free. With 100 prisoners that happens about 31% of the time (1 − ln 2).', box((i) => ({ hatch: cyc[i], tint: cyc[i] })), [], range(10).map((i) => ({ from: `x${i}`, to: `x${p[i]}` }))));
  return out;
}

// ---------- missing number ----------
function missingFrames() {
  const a = [3, 7, 1, 8, 2, 6, 4];
  const out = [F('Numbers 1 to 8 with one missing. 1 + 2 + … + n = n(n+1)/2 = 36, so whatever the array is short of is the answer.', bars(a))];
  let s = 0;
  a.forEach((v, i) => {
    s += v;
    out.push(F(`Add ${v}: running sum ${s}.`, bars(a, 0.42, (j) => (j < i ? { tint: 'good' } : j === i ? { hot: true } : null)), [C('s', `b${i}`, `sum ${s}`)]));
  });
  out.push(F(`36 − ${s} = ${36 - s}. O(n) time, O(1) space. The XOR version (xor every index and value) gives the same answer and cannot overflow.`, [...bars(a, 0.42, () => ({ tint: 'good' })), B('gap', 7 * 1.15 + 0.4, 0, { h: 5 * 0.42, top: 5, hot: 'bad', fade: 0.55 })], [C('m', 'gap', 'missing 5', { bad: true })]));
  return out;
}

// ---------- find the duplicate (Floyd) ----------
function duplicateFrames() {
  const a = [1, 3, 4, 2, 2];
  const box = (m = () => null) => a.map((v, i) => B(`b${i}`, i * 1.6, 0, { w: 1, d: 1, h: 0.8, hatch: 'ice', face: `#${i}`, top: v, ...m(i) }));
  const links = a.map((v, i) => ({ from: `b${i}`, to: `b${v}` }));
  const at = (sl, fa, say) => F(say, box((i) => (i === sl || i === fa ? { hot: true } : null)), [C('s', `b${sl}`, 'slow'), C('f', `b${fa}`, 'fast', { dy: -100, hot: true })], links);
  const out = [F('Read each value as a pointer from index i to index a[i]. Values are 1..n, so two cells point to the same place, and that place is the duplicate: a linked list with a cycle.', box(), [], links)];
  let slow = a[0];
  let fast = a[a[0]];
  out.push(at(slow, fast, 'Phase 1 (Floyd): slow moves one step, fast moves two.'));
  while (slow !== fast) {
    slow = a[slow];
    fast = a[a[fast]];
    out.push(at(slow, fast, slow === fast ? `They meet at #${slow}, inside the cycle.` : 'Step again.'));
  }
  slow = 0;
  out.push(at(slow, fast, 'Phase 2: put slow back at #0; both now move one step at a time.'));
  while (slow !== fast) {
    slow = a[slow];
    fast = a[fast];
    out.push(at(slow, fast, slow === fast ? `They meet at #${slow}, the cycle's entrance: the duplicate is ${slow}. O(n) time, O(1) space, array untouched.` : 'One step each.'));
  }
  return out;
}

// ---------- peak element (binary search) ----------
function peakFrames() {
  const a = [1, 2, 1, 3, 5, 6, 4];
  let lo = 0;
  let hi = a.length - 1;
  const view = (say, mid) =>
    F(say, bars(a, 0.42, (i) => (i < lo || i > hi ? { fade: 0.25 } : i === mid ? { hot: true } : null)), [
      C('l', `b${lo}`, 'lo', { dx: -30 }),
      C('h', `b${hi}`, 'hi', { dx: 30 }),
      ...(mid != null && mid !== lo && mid !== hi ? [C('m', `b${mid}`, 'mid', { hot: true })] : []),
    ]);
  const out = [view('Neighbours always differ, and both ends count as −∞. Walking uphill must reach a peak, so binary search on the slope.')];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const down = a[mid] > a[mid + 1];
    out.push(view(`mid = ${mid}: ${a[mid]} ${down ? '>' : '<'} ${a[mid + 1]}, the slope goes ${down ? 'down, so a peak is at mid or to its left' : 'up, so a peak is to the right'}.`, mid));
    if (down) hi = mid;
    else lo = mid + 1;
  }
  out.push(view(`lo = hi = ${lo}: ${a[lo]} is a peak. O(log n).`, lo));
  return out;
}

// ---------- largest rectangle in a histogram (monotonic stack) ----------
function histogramFrames() {
  const a = [2, 1, 5, 6, 2, 3];
  const st = [];
  let best = 0;
  let bestSpan = null;
  const view = (say, span, cur) =>
    F(
      say,
      [
        ...bars(a, 0.42, (i) => (span && i >= span[0] && i <= span[1] ? { hot: true } : st.includes(i) ? { tint: 'uv' } : null)),
        ...(span ? [B('area', span[0] * 1.15, 1.05, { w: (span[1] - span[0]) * 1.15 + 0.9, d: 0.3, h: span[2] * 0.42, hatch: 'volt', fade: 0.6 })] : []),
      ],
      cur != null && cur < a.length ? [C('i', `b${cur}`, `i = ${cur}`)] : [],
    );
  const out = [view('Keep a stack of bar indices with rising heights (tinted). When a lower bar arrives, each taller bar on the stack has found its right edge.')];
  for (let i = 0; i <= a.length; i++) {
    const h = i === a.length ? 0 : a[i];
    while (st.length && a[st[st.length - 1]] >= h) {
      const j = st.pop();
      const left = st.length ? st[st.length - 1] + 1 : 0;
      const area = a[j] * (i - left);
      if (area > best) {
        best = area;
        bestSpan = [left, i - 1, a[j]];
      }
      out.push(view(`Pop bar ${j} (height ${a[j]}): it spans ${left}..${i - 1}, area ${a[j]} × ${i - left} = ${area}. Best so far ${best}.`, [left, i - 1, a[j]], i));
    }
    if (i < a.length) st.push(i);
  }
  out.push(view(`Largest rectangle: ${best}. Every bar is pushed and popped once: O(n).`, bestSpan));
  return out;
}

// ---------- container with most water (two pointers) ----------
function containerFrames() {
  const a = [1, 8, 6, 2, 5, 4, 8, 3, 7];
  let l = 0;
  let r = a.length - 1;
  let best = 0;
  const out = [];
  while (l < r) {
    const h = Math.min(a[l], a[r]);
    best = Math.max(best, h * (r - l));
    out.push(
      F(
        `l = ${l}, r = ${r}: width ${r - l} × height ${h} = ${h * (r - l)} (best ${best}). Move the shorter side inward: keeping it can only shrink the area.`,
        [...bars(a, 0.32, (i) => (i === l || i === r ? { hot: true } : i < l || i > r ? { fade: 0.3 } : null)), B('water', l * 1.15 + 0.9, 1, { w: Math.max(0.1, (r - l) * 1.15 - 0.9), d: 0.4, h: h * 0.32, hatch: 'ice', tint: 'ice', fade: 0.55 })],
        [C('l', `b${l}`, 'l', { dx: -20 }), C('r', `b${r}`, 'r', { dx: 20 })],
      ),
    );
    if (a[l] < a[r]) l++;
    else r--;
  }
  out.push(F(`The pointers met. Most water: ${best}. One pass, O(n).`, bars(a, 0.32)));
  return out;
}

// ---------- search in a rotated sorted array ----------
function rotatedFrames() {
  const a = [4, 5, 6, 7, 0, 1, 2];
  const t = 0;
  let lo = 0;
  let hi = a.length - 1;
  const view = (say, mid, found) =>
    F(say, bars(a, 0.42, (i) => (i < lo || i > hi ? { fade: 0.25 } : i === mid ? { hot: found || undefined, tint: found ? 'good' : 'volt' } : null)), [
      C('l', `b${lo}`, 'lo', { dx: -30 }),
      C('h', `b${hi}`, 'hi', { dx: 30 }),
      ...(mid != null ? [C('m', `b${mid}`, found ? 'found' : 'mid', { hot: true, dy: -92 })] : []),
    ]);
  const out = [view(`Find ${t}. Around any mid, one half is sorted; check whether the target lies inside that sorted half.`)];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] === t) {
      out.push(view(`a[${mid}] = ${t}: found. O(log n).`, mid, true));
      break;
    }
    if (a[lo] <= a[mid]) {
      const inside = a[lo] <= t && t < a[mid];
      out.push(view(`Left half ${a[lo]}..${a[mid]} is sorted; ${t} is ${inside ? '' : 'not '}inside it, so go ${inside ? 'left' : 'right'}.`, mid));
      if (inside) hi = mid - 1;
      else lo = mid + 1;
    } else {
      const inside = a[mid] < t && t <= a[hi];
      out.push(view(`Right half ${a[mid]}..${a[hi]} is sorted; ${t} is ${inside ? '' : 'not '}inside it, so go ${inside ? 'right' : 'left'}.`, mid));
      if (inside) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return out;
}

// ---------- gas station (greedy) ----------
function gasFrames() {
  const gas = [1, 2, 3, 4, 5];
  const cost = [3, 4, 5, 1, 2];
  const n = gas.length;
  const ring = (m = () => null) => range(n).map((i) => B(`s${i}`, ...ringAt(i, n), { w: 1.1, d: 1.1, h: 0.4 + gas[i] * 0.2, hatch: 'acid', top: `+${gas[i]}`, ...m(i) }));
  const links = range(n).map((i) => ({ from: `s${i}`, to: `s${(i + 1) % n}` }));
  const sum = (x) => x.reduce((p, q) => p + q, 0);
  const out = [F(`Station i gives gas[i]; driving to the next costs cost[i]. gas = [${gas.join(', ')}], cost = [${cost.join(', ')}]. Total gas ${sum(gas)} ≥ total cost ${sum(cost)}, so some start works.`, ring(), [], links)];
  let start = 0;
  let tank = 0;
  for (let i = 0; i < n; i++) {
    tank += gas[i] - cost[i];
    const failed = tank < 0;
    out.push(F(failed ? `At ${i}: tank ${tank} < 0. No station from ${start} to ${i} can be the start, so try ${i + 1} with an empty tank.` : `At ${i}: tank ${tank} after driving on.`, ring((j) => (j === i ? { hot: failed ? 'bad' : true } : j === start ? { tint: 'good' } : null)), [C('t', `s${i}`, `tank ${tank}`, { bad: failed })], links));
    if (failed) {
      start = i + 1;
      tank = 0;
    }
  }
  out.push(F(`Start at station ${start}. One pass, O(n): a failed stretch rules out every start inside it.`, ring((j) => (j === start ? { hot: true, tint: 'good' } : null)), [C('s', `s${start}`, 'start here', { hot: true })], links));
  return out;
}

// ---------- 100 doors ----------
function doorFrames() {
  const open = new Array(101).fill(false);
  const grid = () => range(100).map((i) => B(`d${i + 1}`, (i % 10) * 1.05, Math.floor(i / 10) * 1.05, { w: 0.9, d: 0.9, h: open[i + 1] ? 0.9 : 0.15, hatch: open[i + 1] ? 'volt' : 'uv', tint: open[i + 1] ? 'volt' : undefined, top: i + 1 }));
  const out = [F('100 closed doors. Person k toggles every k-th door, for k = 1 to 100. Raised doors are open.', grid())];
  for (let k = 1; k <= 100; k++) {
    for (let d = k; d <= 100; d += k) open[d] = !open[d];
    if (k <= 4) out.push(F(`Person ${k} toggles doors ${k}, ${2 * k}, ${3 * k}, …`, grid()));
  }
  out.push(F('After all 100 passes, door d was toggled once per divisor of d. Divisors pair up (a × b = d) except a square root, so only perfect squares stay open: 1, 4, 9, …, 100. Ten doors.', grid()));
  return out;
}

// ---------- Monty Hall ----------
function montyFrames() {
  const door = (m = () => null) => range(3).map((i) => B(`d${i}`, i * 1.8, 0, { w: 1.5, d: 0.4, h: 1.8, hatch: 'uv', face: 'ABC'[i], top: '?', ...m(i) }));
  const world = (car) => range(3).map((i) => B(`w${car}${i}`, i * 1.8, 2.2 + car * 1.9, { w: 1.5, d: 0.9, h: 0.5, hatch: i === car ? 'volt' : 'ice', top: i === car ? 'car' : 'goat', hot: i === 0 || undefined }));
  return [
    F('Three doors: one car, two goats.', door()),
    F('You pick A. The chance the car is behind A: 1/3. Behind B or C together: 2/3.', door((i) => (i === 0 ? { hot: true } : null)), [C('a', 'd0', '1/3', { dy: -30 }), C('b', 'd2', '2/3 for B or C', { dy: -30 })]),
    F('The host, who knows, opens C: a goat. He never opens your door or the car, so he gives no news about A.', door((i) => (i === 0 ? { hot: true } : i === 2 ? { h: 0.3, top: 'goat', fade: 0.6 } : null)), [C('b', 'd1', 'B now holds the 2/3')]),
    F('Play out the three equally likely worlds (car behind A, B or C; you picked A). The block at the end of each row says which choice wins there: staying wins only in the first world, switching in the other two. Switch: 2/3.', [...door((i) => (i === 0 ? { hot: true } : null)), ...world(0), ...world(1), ...world(2), ...range(3).map((car) => B(`v${car}`, 5.6, 2.2 + car * 1.9, { w: 2.4, d: 0.9, h: 0.5, hatch: car ? 'plasma' : 'uv', hot: car > 0 || undefined, face: car ? 'switch' : 'stay' }))]),
  ];
}

// ---------- 12 coins ----------
function coinFrames() {
  const all = range(12).map((i) => i + 1);
  const good = new Set();
  const m = (fake) => (n) => (n === fake ? { hot: 'bad' } : good.has(n) ? { tint: 'good', fade: 0.55 } : null);
  const out = [
    F('12 coins, one fake: heavier or lighter, we do not know which. Three weighings give 3 × 3 × 3 = 27 outcomes, enough for the 24 cases (12 coins × heavy or light). Say the fake is coin 6, heavy.', balance(all)),
    F('Weighing 1: 1 2 3 4 vs 5 6 7 8. The right side goes down. So 9 to 12 are genuine, and the fake is 1–4 (light) or 5–8 (heavy).', balance(all, [1, 2, 3, 4], [5, 6, 7, 8], 'R')),
  ];
  [9, 10, 11, 12].forEach((n) => good.add(n));
  out.push(F('Weighing 2: 1 2 5 vs 3 4 6. Right down again. A light 3 or 4 would lift the right, a heavy 5 would sink the left, a heavy 7 or 8 would leave it level: all cleared. Left: 1 or 2 light, or 6 heavy.', balance(all, [1, 2, 5], [3, 4, 6], 'R', m())));
  [3, 4, 5, 7, 8].forEach((n) => good.add(n));
  out.push(F('Weighing 3: 1 vs 2. They balance, so neither is light: coin 6 is the fake, and it is heavy. Every other branch is settled the same way in three weighings.', balance(all, [1], [2], '=', m(6)), [C('f', 'c6', 'fake: heavy', { bad: true })]));
  return out;
}

// ---------- birthday paradox ----------
function birthdayFrames() {
  const ns = [5, 10, 15, 20, 23, 30, 40, 50, 60];
  const p = (n) => 1 - range(n).reduce((acc, i) => acc * ((365 - i) / 365), 1);
  const pct = ns.map((n) => Math.round(p(n) * 100));
  const view = (upto, hot) => ns.map((n, i) => B(`b${i}`, i * 1.15, 0, { h: Math.max(0.12, pct[i] * 0.05), top: n, hatch: n >= 23 ? 'volt' : 'ice', fade: i <= upto ? 1 : 0.15, hot: n === hot || undefined }));
  const p23 = (p(23) * 100).toFixed(1);
  return [
    F('Count the opposite: the chance that n people all have different birthdays is 365/365 × 364/365 × … × (365−n+1)/365. One minus that is the chance of a match. Bars: n people; height: that chance.', view(-1)),
    F(`With 5, 10, 15 and 20 people: ${pct.slice(0, 4).join('%, ')}%. It grows fast because the pairs grow as n(n−1)/2.`, view(3), [C('c', 'b3', `${pct[3]}%`)]),
    F(`23 people: ${p23}%, the first n over one half. 23 people make 253 pairs.`, view(4, 23), [C('c', 'b4', `${p23}%`, { hot: true })]),
    F(`By 50 people it is ${pct[7]}%, by 60 it is ${pct[8]}%.`, view(8, 23), [C('c', 'b4', 'n = 23', { hot: true }), C('d', 'b8', `${pct[8]}%`)]),
  ];
}

// ---------- prisoners and hats ----------
function hatFrames() {
  const scene = (hats, m = () => null) => [
    ...range(3).map((i) => B(`p${i}`, i * 2, 0, { w: 1, d: 1, h: 1.6, hatch: 'plasma', face: 'ABC'[i], ...m(i) })),
    ...hats.map((c, i) => B(`h${i}`, i * 2 + 0.15, 0.15, { z: 1.6, w: 0.7, d: 0.7, h: 0.45, hatch: c[0] === 'B' ? 'uv' : 'ice', tint: c[0] === 'B' ? 'uv' : undefined, top: c[0] === 'B' ? 'B?' : 'W', fade: c.endsWith('?') ? 0.6 : 1 })),
  ];
  return [
    F('Hats come from 3 white (W) and 2 black (B). All three wear white. Each sees the other two hats; at first nobody speaks.', scene(['W', 'W', 'W'])),
    F('A reasons: suppose my hat were black.', scene(['B?', 'W', 'W'], (i) => (i === 0 ? { hot: true } : null))),
    F('Then B would think: "If mine were black too, C would see two black hats, and with only two in play C would say white at once."', scene(['B?', 'B?', 'W'], (i) => (i === 2 ? { hot: true } : null))),
    F('C stayed silent, so B would know his own hat is white and would say so. But B is silent too.', scene(['B?', 'W', 'W'], (i) => (i === 1 ? { hot: true } : null))),
    F("So A's guess was wrong: A's hat is not black. A announces white. The silence carried the information.", scene(['W', 'W', 'W'], (i) => (i === 0 ? { hot: true, tint: 'good' } : null)), [C('a', 'h0', 'white!', { hot: true })]),
  ];
}

// ---------- knight's shortest path (BFS) ----------
function knightFrames() {
  const N = 8;
  const J = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const { dist, pathTo } = gridBfs(N, '0,0', (r, c) => J.map(([a, b]) => [r + a, c + b]));
  const goal = dist.get('7,7');
  const path = pathTo('7,7');
  const board = (upto, showPath) =>
    range(N * N).map((i) => {
      const k = `${Math.floor(i / N)},${i % N}`;
      const d = dist.get(k);
      const lit = d <= upto;
      const on = showPath && path.has(k);
      return B(`t${i}`, i % N, Math.floor(i / N), { w: 0.96, d: 0.96, h: on ? 0.5 : 0.15, hatch: (i + Math.floor(i / N)) % 2 ? 'uv' : 'ice', top: lit ? d : '', tint: lit ? 'volt' : undefined, hot: on || undefined });
    });
  const out = [F('A knight starts in one corner (0,0) and must reach the opposite one (7,7). Every move costs the same, so breadth-first search finds the fewest moves.', board(0), [C('s', 't0', 'start'), C('g', 't63', 'goal')])];
  for (let d = 1; d <= goal; d++) out.push(F(`Layer ${d}: every square first reached in ${d} move${d > 1 ? 's' : ''}.`, board(d), [C('g', 't63', 'goal')]));
  out.push(F(`The goal first appears in layer ${goal}: ${goal} moves. Follow the parents back for the path. O(N²): each square is visited once.`, board(goal, true), [C('g', 't63', `${goal} moves`, { hot: true })]));
  return out;
}

// ---------- maze (BFS) ----------
function mazeFrames() {
  const M = ['..#....', '#.#.#..', '.....#.', '.###.#.', '...#...', '##.###.', '.......'];
  const N = M.length;
  const wall = (r, c) => M[r][c] === '#';
  const { dist, pathTo } = gridBfs(N, '0,0', (r, c) => [[r, c + 1], [r + 1, c], [r, c - 1], [r - 1, c]].filter(([R, Cc]) => !(M[R]?.[Cc] === '#')));
  const end = `${N - 1},${N - 1}`;
  const goal = dist.get(end);
  const path = pathTo(end);
  const last = `m${N * N - 1}`;
  const grid = (upto, showPath) =>
    range(N * N).map((i) => {
      const r = Math.floor(i / N);
      const c = i % N;
      if (wall(r, c)) return B(`m${i}`, c, r, { w: 1, d: 1, h: 0.9, hatch: 'uv' });
      const d = dist.get(`${r},${c}`);
      const lit = d != null && d <= upto;
      const on = showPath && path.has(`${r},${c}`);
      return B(`m${i}`, c, r, { w: 0.96, d: 0.96, h: on ? 0.4 : 0.12, hatch: 'ice', tint: lit ? 'volt' : undefined, top: lit ? d : '', hot: on || undefined });
    });
  const out = [F('Walls are the tall blocks. Is there a path from the top-left corner to the bottom-right, and how short can it be? BFS answers both, spreading one step per layer.', grid(0), [C('s', 'm0', 'in'), C('e', last, 'out')])];
  for (let d = 2; d < goal; d += 2) out.push(F(`Layers up to ${d}: every cell reachable in ${d} steps or fewer.`, grid(d), [C('e', last, 'out')]));
  out.push(F(`The exit is reached in layer ${goal}, so a path exists and the shortest one takes ${goal} steps. An exit never reached would mean no path. O(n²).`, grid(goal, true), [C('e', last, `${goal} steps`, { hot: true })]));
  return out;
}

// ---------- N-Queens (backtracking) ----------
function queenFrames() {
  const N = 4;
  const cols = [];
  const out = [];
  let sols = 0;
  const board = (bad) => [
    ...range(N * N).map((i) => B(`t${i}`, i % N, Math.floor(i / N), { w: 0.96, d: 0.96, h: 0.15, hatch: (i + Math.floor(i / N)) % 2 ? 'uv' : 'ice' })),
    ...cols.map((c, r) => B(`q${r}`, c + 0.2, r + 0.2, { z: 0.15, w: 0.56, d: 0.56, h: 0.9, hatch: 'volt', top: 'Q', hot: bad === r ? 'bad' : undefined })),
  ];
  const safe = (r, c) => cols.every((cc, rr) => cc !== c && Math.abs(cc - c) !== r - rr);
  out.push(F('Place 4 queens on a 4 × 4 board, one per row, so no two share a column or a diagonal. Try each column in a row; if none fits, back up.', board()));
  const go = (r) => {
    if (r === N) {
      sols++;
      out.push(F(`Solution ${sols}: columns [${cols.join(', ')}].`, board()));
      return;
    }
    let placed = false;
    for (let c = 0; c < N; c++) {
      if (!safe(r, c)) continue;
      placed = true;
      cols.push(c);
      out.push(F(`Row ${r}: column ${c} is safe, place a queen.`, board()));
      go(r + 1);
      cols.pop();
    }
    if (!placed && r > 0) out.push(F(`Row ${r}: every column is attacked. Backtrack: move the queen in row ${r - 1}.`, board(r - 1)));
  };
  go(0);
  out.push(F(`Done: ${sols} solutions for N = 4 (92 for N = 8). Worst case O(N!), but checking the column and both diagonals prunes most branches early.`, board()));
  return out;
}

// ---------- Tower of Hanoi ----------
const ROD = ['from', 'via', 'to'];
const DISK_W = { 1: 1.2, 2: 1.9, 3: 2.6 };
const ROD_NAMES = ROD.map((n, p) => C(`r${p}`, `base${p}`, n, { dy: -40 }));
const hanoiScene = (pegs, hot) => [
  ...range(3).map((p) => B(`base${p}`, p * 3.6, 0, { w: 3, d: 3, h: 0.1, hatch: 'uv', face: ROD[p] })),
  ...pegs.flatMap((s, p) => s.map((d, lvl) => B(`d${d}`, p * 3.6 + 1.5 - DISK_W[d] / 2, 1.5 - DISK_W[d] / 2, { z: 0.1 + lvl * 0.4, w: DISK_W[d], d: DISK_W[d], h: 0.38, hatch: ['acid', 'plasma', 'ice'][d - 1], top: d, hot: d === hot || undefined }))),
];

function hanoiFrames() {
  const pegs = [[3, 2, 1], [], []];
  const moves = [];
  const solve = (n, a, b, c) => {
    if (!n) return;
    solve(n - 1, a, c, b);
    moves.push([a, c]);
    solve(n - 1, b, a, c);
  };
  solve(3, 0, 1, 2);
  const out = [F('Move 3 disks from the left rod to the right one: one disk at a time, never a bigger disk on a smaller one.', hanoiScene(pegs), ROD_NAMES)];
  moves.forEach(([a, c], i) => {
    const d = pegs[a].pop();
    pegs[c].push(d);
    out.push(F(`Move ${i + 1}: disk ${d} from "${ROD[a]}" to "${ROD[c]}".${i === 3 ? ' The top 2 went aside, then the biggest moved once.' : ''}`, hanoiScene(pegs, d), ROD_NAMES));
  });
  out.push(F('7 moves. In general moves(n) = 2 × moves(n−1) + 1 = 2ⁿ − 1: move n−1 aside, the biggest across, then n−1 back on top.', hanoiScene(pegs), ROD_NAMES));
  return out;
}

// ---------- celebrity ----------
function celebFrames() {
  const n = 5;
  const celeb = 3;
  const knows = (a, b) => b === celeb || (a === 1 && b === 4) || (a === 2 && b === 0);
  const gone = new Set();
  const people = (cand, m = () => null) => range(n).map((i) => B(`p${i}`, i * 1.6, 0, { w: 1, d: 1, h: 1.4, hatch: 'plasma', face: `P${i}`, fade: gone.has(i) ? 0.2 : 1, hot: i === cand || undefined, ...m(i) }));
  const out = [F('5 guests. The celebrity is known by everyone and knows no one. Ask "does A know B?" as few times as you can. Start with P0 as the candidate.', people(0))];
  let c = 0;
  for (let i = 1; i < n; i++) {
    const k = knows(c, i);
    gone.add(k ? c : i);
    out.push(F(`Does P${c} know P${i}? ${k ? `Yes: P${c} knows someone, so P${c} is out and P${i} is the new candidate.` : `No: P${c} does not know P${i}, so P${i} cannot be the celebrity.`}`, people(k ? i : c), [], [{ from: `p${c}`, to: `p${i}` }]));
    if (k) c = i;
  }
  out.push(F(`Each question removes one person, so n − 1 = 4 questions leave P${c}. Then check that P${c} knows nobody and everyone knows P${c} (2(n − 1) more). At most 3(n − 1) questions: O(n).`, people(c, (i) => (i === c ? { tint: 'good' } : null)), [C('c', `p${c}`, 'celebrity', { hot: true })], range(n).filter((i) => i !== c).map((i) => ({ from: `p${i}`, to: `p${c}` }))));
  return out;
}

// ---------- 15 puzzle (BFS over boards) ----------
function fifteenFrames() {
  const solved = FIFTEEN_SOLVED;
  const nbr = (s) => {
    const z = s.indexOf(0);
    const r = Math.floor(z / 4);
    const c = z % 4;
    return [[-1, 0], [1, 0], [0, -1], [0, 1]]
      .filter(([a, b]) => r + a >= 0 && r + a < 4 && c + b >= 0 && c + b < 4)
      .map(([a, b]) => {
        const t = [...s];
        [t[z], t[z + a * 4 + b]] = [t[z + a * 4 + b], t[z]];
        return t;
      });
  };
  const start = fifteenStart();
  const path = bfs(start, (s) => s.join() === solved.join(), nbr, (s) => s.join());
  const board = fifteenBoard;
  const moves = path.length - 1;
  return path.map((s, i) => {
    const moved = i ? path[i - 1][s.indexOf(0)] : null;
    const say = i === 0 ? `A scrambled board. Each board is a graph node and each slide an edge; BFS from here finds the fewest slides: ${moves}.` : i === moves ? `Solved in ${moves} slides. Deep scrambles need A* or IDA* with the Manhattan-distance heuristic: there are 16!/2 reachable boards.` : `Slide ${moved} into the gap.`;
    return F(say, board(s, moved));
  });
}

// ---------- two ropes ----------
function ropeFrames() {
  const rope = (n, len, y, fires) => [
    B(`r${n}`, 0, y, { w: Math.max(0.02, len), d: 0.35, h: 0.35, hatch: 'acid', fade: len > 0 ? 1 : 0 }),
    ...[0, 1].map((e) => B(`f${n}${e}`, e ? Math.max(0, len) - 0.1 : -0.3, y - 0.05, { w: 0.45, d: 0.45, h: 0.55, hatch: 'bad', hot: 'bad', fade: fires[e] && len > 0 ? 1 : 0 })),
  ];
  return [
    F('Two ropes each burn in exactly 60 minutes, but unevenly: half the rope is not half the time. Here bar length is burn time left.', [...rope('A', 6, 0, [0, 0]), ...rope('B', 6, 2, [0, 0])], [C('a', 'rA', 'A: 60 min'), C('b', 'rB', 'B: 60 min')]),
    F('At t = 0, light rope A at both ends and rope B at one end.', [...rope('A', 6, 0, [1, 1]), ...rope('B', 6, 2, [1, 0])], [C('t', 'rA', 't = 0')]),
    F('The two flames on A burn its 60 minutes between them, so they meet after 30 minutes however uneven it is. A is gone; B has 30 minutes left.', [...rope('A', 0, 0, [1, 1]), ...rope('B', 3, 2, [1, 0])], [C('t', 'rB', 't = 30')]),
    F("Now light B's other end: its last 30 minutes burn from both sides, in 15.", [...rope('A', 0, 0, [0, 0]), ...rope('B', 3, 2, [1, 1])], [C('t', 'rB', 't = 30, both ends', { hot: true })]),
    F('B burns out at t = 30 + 15 = 45 minutes.', [...rope('A', 0, 0, [0, 0]), ...rope('B', 0, 2, [0, 0]), B('done', 0, 1, { w: 1.4, d: 1, h: 0.5, hatch: 'volt', top: '45' })], [C('t', 'done', '45 minutes', { hot: true })]),
  ];
}

// ---------- chocolate bar ----------
function chocolateFrames() {
  const R = 5;
  const Cn = 8;
  const bar = (rowGap, splitRows) =>
    range(R * Cn).map((i) => {
      const r = Math.floor(i / Cn);
      const g = splitRows > r ? 0.35 : 0;
      return B(`q${i}`, (i % Cn) * (1 + g), r * (1 + rowGap), { w: 1, d: 1, h: 0.4, hatch: 'plasma' });
    });
  return [
    F('A 5 × 8 bar: 40 squares, one piece. Each break takes one piece and makes it two.', bar(0, 0), [C('n', 'q0', '1 piece')]),
    F('4 breaks split it into 5 rows: 5 pieces.', bar(0.35, 0), [C('n', 'q0', '5 pieces')]),
    F('7 more breaks split the first row into squares: 12 pieces. In any order, each break adds exactly one piece.', bar(0.35, 1), [C('n', 'q0', '12 pieces')]),
    F('So going from 1 piece to 40 always takes 40 − 1 = 39 breaks: no strategy does better or worse.', bar(0.35, 5), [C('n', 'q0', '40 pieces, 39 breaks', { hot: true })]),
  ];
}

// ---------- 8 balls ----------
function ballFrames() {
  const all = range(8).map((i) => i + 1);
  return [
    F('8 balls, one heavier, two weighings. Each weighing has 3 outcomes, so split into 3 groups: 3, 3 and 2. Say ball 7 is heavy.', balance(all)),
    F('Weighing 1: 1 2 3 vs 4 5 6. Level, so the heavy ball is 7 or 8. (Had a side gone down, weigh one of its 3 against another; the third waits.)', balance(all, [1, 2, 3], [4, 5, 6], '=')),
    F('Weighing 2: 7 vs 8. The left goes down: ball 7 is heavy. 2 weighings cover 3² = 9 ≥ 8 balls.', balance(all, [7], [8], 'L', (n) => (n === 7 ? { hot: 'bad' } : n <= 6 ? { tint: 'good', fade: 0.55 } : null)), [C('h', 'c7', 'heavy', { bad: true })]),
  ];
}

// ---------- poisoned chocolate (bits) ----------
function chocFrames() {
  const N = 745;
  const bit = (k) => (N >> k) & 1;
  const testers = (m = () => null) => range(10).map((k) => B(`t${k}`, (9 - k) * 1.1, 2.5, { w: 0.9, d: 0.9, h: 1, hatch: 'acid', top: 2 ** k, ...m(k) }));
  const sick = range(10).filter(bit);
  return [
    F('Tester k stands for the value 2ᵏ (1, 2, 4, … 512). Every chocolate number 1..1000 is a sum of some of these: its binary digits.', testers()),
    F(`Each tester eats a crumb of every chocolate whose number has their bit set. Say chocolate ${N} = ${N.toString(2)} in binary is poisoned: these testers ate from it.`, [B('choc', 4.4, 0, { w: 1.6, d: 0.9, h: 0.6, hatch: 'bad', top: N }), ...testers((k) => (bit(k) ? { hot: true } : null))], [], sick.map((k) => ({ from: 'choc', to: `t${k}` }))),
    F(`A day later the testers for ${sick.map((k) => 2 ** k).reverse().join(' + ')} are sick. Add them up: ${N}. One round, 10 testers, 2¹⁰ = 1,024 ≥ 1,000.`, [B('choc', 4.4, 0, { w: 1.6, d: 0.9, h: 0.6, hatch: 'bad', top: N, hot: 'bad' }), ...testers((k) => (bit(k) ? { hot: 'bad', h: 0.3 } : { tint: 'good' }))], [C('s', 'choc', `= ${N}`, { bad: true })]),
  ];
}

// ---------- Josephus ----------
function josephusFrames() {
  const n = 7;
  const k = 3;
  const out = new Set();
  const ring = (hot) => range(n).map((i) => B(`p${i}`, ...ringAt(i, n), { w: 1, d: 1, h: 1.2, hatch: 'plasma', top: i + 1, fade: out.has(i) && i !== hot ? 0.15 : 1, hot: i === hot ? 'bad' : undefined }));
  const frames = [F(`${n} people in a circle. Count ${k}; the ${k}rd person leaves; keep counting from the next one. Who is last?`, ring())];
  const alive = range(n);
  let at = 0;
  while (alive.length > 1) {
    at = (at + k - 1) % alive.length;
    const [gone] = alive.splice(at, 1);
    out.add(gone);
    frames.push(F(`Count ${k}: person ${gone + 1} leaves.`, ring(gone)));
  }
  let j = 0;
  for (let m = 2; m <= n; m++) j = (j + k) % m;
  frames.push(F(`Person ${alive[0] + 1} survives. Without simulating: J(1) = 0, J(m) = (J(m−1) + k) mod m, so J(${n}) = ${j}, which is person ${j + 1}. O(n).`, ring(), [C('w', `p${alive[0]}`, 'survivor', { hot: true })]));
  return frames;
}

// ---------- wolf, goat and cabbage (BFS) ----------
function riverFrames() {
  const who = RIVER_WHO;
  const next = (s) => [0, 1, 2, 3].filter((i) => s[i] === s[0]).map((i) => s.map((v, j) => (j === 0 || j === i ? 1 - v : v))).filter(riverSafe);
  const path = bfs([0, 0, 0, 0], (s) => s.every((v) => v === 1), next, (s) => s.join(''));
  const scene = riverScene;
  return path.map((s, i) => {
    if (!i) return F('The boat carries the farmer and at most one passenger. Left alone, the wolf eats the goat and the goat eats the cabbage. Every safe arrangement is a graph node; BFS finds the fewest crossings.', scene(s));
    const p = path[i - 1];
    const took = who.find((_, j) => j && p[j] !== s[j]);
    return F(`Crossing ${i}: the farmer ${took ? `takes the ${took}` : 'goes alone'} ${s[0] ? 'over' : 'back'}.${took === 'goat' && !s[0] ? ' Bringing the goat back is the trick.' : ''}${i === path.length - 1 ? ` Everyone is across in ${i} crossings.` : ''}`, scene(s));
  });
}

// ---------- ants on a stick ----------
function antFrames() {
  const L = 10;
  const ants = [[2, 1], [3, -1], [5, 1], [7, -1], [8, -1]]; // position, direction
  // pretend ants pass through each other ("ghosts"); real ants keep their left-to-right order, so the i-th ghost still
  // on the stick, from the left, is the i-th real ant still on it
  const scene = (t) => {
    const g = ants.map(([x, d]) => [x + d * t, d]).filter(([x]) => x >= 0 && x <= L).sort((a, b) => a[0] - b[0]);
    const fellLeft = ants.filter(([x, d]) => d < 0 && x - t < 0).length;
    return [
      B('stick', -0.2, 0, { w: L + 0.4, d: 0.5, h: 0.2, hatch: 'uv' }),
      ...ants.map((_, i) => {
        const k = i - fellLeft;
        const on = k >= 0 && k < g.length;
        return B(`a${i}`, on ? g[k][0] - 0.3 : i < fellLeft ? -1.5 : L + 0.9, -0.05, { z: 0.2, w: 0.6, d: 0.6, h: 0.4, hatch: 'bad', top: on ? (g[k][1] > 0 ? '→' : '←') : '', fade: on ? 1 : 0 });
      }),
    ];
  };
  const last = Math.max(...ants.map(([x, d]) => (d > 0 ? L - x : x)));
  return [
    F(`Ants on a ${L} cm stick walk 1 cm/s and turn around when two meet. When does the last one fall off?`, scene(0)),
    F('Two ants bouncing look exactly like two ants passing through each other; only their names swap. So pretend they pass through.', scene(1)),
    F('Then each ant simply walks straight to the end it faces.', scene(3)),
    F('More fall off. Bounces change which ant falls, not when.', scene(5)),
    F(`The last one falls at ${last} s: the longest straight walk, max(L − x for ants facing right, x for ants facing left). O(n), no simulation.`, scene(last - 0.5), [C('t', 'stick', `${last} s`, { hot: true })]),
  ];
}

// ---------- mutilated chessboard ----------
function boardFrames() {
  const cut = new Set([0, 63]);
  const board = (gone, dom) =>
    range(64).map((i) => {
      const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
      return B(`t${i}`, i % 8, Math.floor(i / 8), { w: 0.96, d: 0.96, h: dom?.includes(i) ? 0.45 : 0.15, hatch: dark ? 'uv' : 'ice', tint: dark ? 'uv' : undefined, fade: gone && cut.has(i) ? 0 : 1, hot: dom?.includes(i) || undefined });
    });
  return [
    F('An 8 × 8 board: 32 light and 32 dark squares. Can 31 dominoes (2 × 1) cover it after two opposite corners are cut off?', board(false)),
    F('Cut the corners. Opposite corners have the same colour, both light here, so 30 light and 32 dark remain.', board(true), [C('a', 't9', '30 light · 32 dark')]),
    F('Wherever a domino lies, it covers one light and one dark square.', board(true, [27, 28])),
    F('31 dominoes would cover 31 light and 31 dark, but there are 30 and 32. Impossible: an invariant (the colour count) beats any search.', board(true), [C('a', 't27', 'impossible', { bad: true })]),
  ];
}

// ---------- five pirates ----------
function pirateFrames() {
  // splits for the last n pirates (most senior first), from backward induction; a plan passes with at least half the votes
  const split = { 1: [100], 2: [100, 0], 3: [99, 0, 1], 4: [99, 0, 1, 0], 5: [98, 0, 1, 0, 1] };
  const scene = (n) =>
    range(5).flatMap((i) => {
      const k = i - (5 - n);
      const coins = k >= 0 ? split[n][k] : 0;
      return [
        B(`p${i}`, i * 1.6, 0, { w: 1, d: 1, h: 1, hatch: 'plasma', face: 'ABCDE'[i], fade: k >= 0 ? 1 : 0.2, hot: k === 0 || undefined }),
        B(`g${i}`, i * 1.6 + 0.15, 1.6, { w: 0.7, d: 0.7, h: Math.max(0.04, coins * 0.03), hatch: 'volt', top: coins, fade: k >= 0 ? 1 : 0.15 }),
      ];
    });
  return [
    F('5 pirates, A most senior, split 100 coins. The senior proposes; with at least half the votes the plan passes, otherwise he walks the plank. Everyone is greedy and perfectly logical. Work backwards: with E alone, E takes all 100.', scene(1)),
    F('Two left (D, E): D votes for his own plan, which is half. D takes all 100.', scene(2)),
    F('Three (C, D, E): C needs one more vote. E gets nothing if C goes, so 1 coin buys E. C 99, D 0, E 1.', scene(3)),
    F("Four (B to E): B needs one more vote. D gets 0 in C's plan, so 1 coin buys D. B 99, C 0, D 1, E 0.", scene(4)),
    F("Five: A needs two more votes. C and E get 0 in B's plan, so 1 coin each buys them. A keeps 98.", scene(5), [C('a', 'g0', '98', { hot: true })]),
  ];
}

// ---------- tiling a 2 × n board (DP) ----------
function tilingFrames() {
  const f = [1, 1];
  for (let i = 2; i <= 6; i++) f[i] = f[i - 1] + f[i - 2];
  const dp = (upto) => range(6).map((i) => B(`b${i}`, i * 1.15, 3, { h: Math.max(0.12, f[i + 1] * 0.25), top: f[i + 1], hatch: 'ice', fade: i < upto ? 1 : 0.15, hot: i === upto - 1 || undefined }));
  const board = (tiles) => tiles.map(([x, y, w, d], i) => B(`d${i}`, x, y, { w: w - 0.06, d: d - 0.06, h: 0.35, hatch: ['acid', 'plasma', 'uv', 'volt', 'ice', 'acid'][i % 6] }));
  return [
    F('How many ways can 2 × 1 dominoes tile a 2 × n board? Look at the right end: either one domino stands upright…', [...board([[0, 0, 1, 2], [1, 0, 1, 2], [2, 0, 1, 2], [3, 0, 1, 2], [4, 0, 1, 2]]), ...dp(0)]),
    F('…or two lie flat, stacked. Upright leaves a 2 × (n−1) board, flat leaves 2 × (n−2): ways(n) = ways(n−1) + ways(n−2), Fibonacci.', [...board([[0, 0, 1, 2], [1, 0, 1, 2], [2, 0, 1, 2], [3, 0, 2, 1], [3, 1, 2, 1]]), ...dp(2)]),
    F('Fill the table left to right: 1, 2, 3, 5, 8, 13.', [...board([[0, 0, 2, 1], [0, 1, 2, 1], [2, 0, 1, 2], [3, 0, 2, 1], [3, 1, 2, 1]]), ...dp(4)]),
    F(`ways(6) = ${f[6]}. O(n) time, O(1) space with two variables: the same shape as climbing stairs.`, [...board([[0, 0, 2, 1], [0, 1, 2, 1], [2, 0, 2, 1], [2, 1, 2, 1], [4, 0, 1, 2], [5, 0, 1, 2]]), ...dp(6)], [C('a', 'b5', `${f[6]} ways`, { hot: true })]),
  ];
}

// ---------- single number (XOR) ----------
function singleFrames() {
  const a = [4, 1, 2, 1, 2];
  const bin = (n) => n.toString(2).padStart(3, '0');
  const row = (upto) => a.map((v, i) => B(`a${i}`, i * 1.3, 0, { top: v, hatch: 'ice', fade: i < upto ? 0.35 : 1, hot: i === upto - 1 || undefined }));
  const acc = (x) => B('acc', 2.1, 3, { w: 1.6, d: 1.2, h: 0.6, hatch: 'volt', top: bin(x), face: 'xor' });
  const out = [F('Every number appears twice except one. Find it in O(n) time and O(1) extra space: no hash set, no sorting.', [...row(0), acc(0)], [C('x', 'acc', 'x = 000')])];
  let x = 0;
  a.forEach((v, i) => {
    const was = x;
    x ^= v;
    out.push(F(`x = ${bin(was)} XOR ${bin(v)} = ${bin(x)}.${i === 3 ? ' The second 1 cancelled the first: a XOR a = 0.' : ''}`, [...row(i + 1), acc(x)], [C('x', 'acc', `x = ${bin(x)}`, { hot: i === a.length - 1 })], [{ from: `a${i}`, to: 'acc' }]));
  });
  out.push(F(`Pairs cancel (a ^ a = 0) and 0 ^ a = a, in any order, so only the loner survives: the single number is ${x}.`, [...row(0), acc(x)], [C('x', 'acc', `answer ${x}`, { hot: true })]));
  return out;
}

// ---------- counting bits (DP on bits) ----------
function countBitsFrames() {
  const n = 8;
  const bits = [0];
  const scene = (upto) => bars(range(n + 1).map((i) => (i <= upto ? bits[i] : 0)), 0.6, (i) => ({ face: String(i), fade: i <= upto ? 1 : 0.2, hot: i === upto || undefined, top: i <= upto ? bits[i] : '' }));
  const out = [F('How many 1 bits does each number from 0 to 8 have? Counting each one costs O(log n); reuse earlier answers instead. bits[0] = 0.', scene(0))];
  for (let i = 1; i <= n; i++) {
    bits[i] = bits[i >> 1] + (i & 1);
    out.push(F(`${i} = ${i.toString(2)}: drop the last bit to get ${i >> 1} (${(i >> 1).toString(2) || '0'}), which has ${bits[i >> 1]}; the dropped bit was ${i & 1}. bits[${i}] = ${bits[i]}.`, scene(i), [], [{ from: `b${i >> 1}`, to: `b${i}` }]));
  }
  out.push(F(`bits = [${bits.join(', ')}]. bits[i] = bits[i >> 1] + (i & 1): one O(1) step per number, O(n) in total.`, scene(n)));
  return out;
}

// ---------- coin change (greedy fails, DP works) ----------
function changeFrames() {
  const coins = [1, 3, 4];
  const T = 6;
  const dp = [0];
  const from = [];
  const table = (upto, hot) => range(T + 1).map((a) => B(`b${a}`, a * 1.15, 0, { h: a <= upto ? Math.max(0.12, dp[a] * 0.5) : 0.12, top: a <= upto ? dp[a] : '', face: String(a), hatch: 'ice', fade: a <= upto ? 1 : 0.2, hot: a === hot || undefined }));
  const pile = (cs, tag) => cs.map((c, i) => B(`${tag}${i}`, i * 1.3, 2.6, { w: 1, d: 1, h: 0.3, hatch: 'volt', top: c }));
  const out = [
    F('Coins 1, 3 and 4. Make 6 with as few coins as possible. Greedy grabs the biggest coin first: 4, then 1, then 1. Three coins.', [...table(-1), ...pile([4, 1, 1], 'g')], [C('g', 'g0', 'greedy: 3 coins')]),
    F('But 3 + 3 is only two. Greedy is wrong here, so build a table instead: dp[a] = fewest coins that make a. dp[0] = 0.', table(0, 0)),
  ];
  for (let a = 1; a <= T; a++) {
    let best = Infinity;
    for (const c of coins) if (c <= a && dp[a - c] + 1 < best) (best = dp[a - c] + 1), (from[a] = a - c);
    dp[a] = best;
    out.push(F(`dp[${a}] = min over coins c of dp[${a} − c] + 1 = ${best}, coming from dp[${from[a]}] with a ${a - from[a]} coin.`, table(a, a), [], [{ from: `b${from[a]}`, to: `b${a}` }]));
  }
  const used = [];
  for (let a = T; a > 0; a = from[a]) used.push(a - from[a]);
  out.push(F(`dp[6] = ${dp[T]}: ${dp[T]} coins (${used.join(' + ')}). Follow the arrows back to read which coins. O(amount × coins) time.`, [...table(T, T), ...pile(used, 'u')], [C('u', 'b6', `${dp[T]} coins`, { hot: true })]));
  return out;
}

// ---------- unique paths (grid DP) ----------
function pathFrames() {
  const R = 4;
  const Cn = 5;
  const g = range(R).map(() => new Array(Cn).fill(0));
  const scene = (rows) => range(R * Cn).map((i) => {
    const r = Math.floor(i / Cn);
    const c = i % Cn;
    const on = r < rows;
    return B(`c${i}`, c * 1.05, r * 1.05, { w: 0.95, d: 0.95, h: on ? 0.15 + g[r][c] * 0.022 : 0.12, top: on ? g[r][c] : '', hatch: i === 0 ? 'volt' : i === R * Cn - 1 ? 'plasma' : 'ice', fade: on ? 1 : 0.3 });
  });
  const out = [F(`A robot at the top-left of a ${R} × ${Cn} grid moves only right or down. How many different routes reach the bottom-right?`, scene(0))];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < Cn; c++) g[r][c] = r === 0 || c === 0 ? 1 : g[r - 1][c] + g[r][c - 1];
    out.push(F(r === 0 ? 'The first row and first column have one route each: straight along the edge.' : `Row ${r + 1}: every cell is reached from above or from the left, so routes = above + left.`, scene(r + 1)));
  }
  out.push(F(`${g[R - 1][Cn - 1]} paths. It is also C(${R + Cn - 2}, ${R - 1}): choose which ${R - 1} of the ${R + Cn - 2} moves go down. O(m·n) time, O(n) space with one row.`, scene(R), [C('e', `c${R * Cn - 1}`, `${g[R - 1][Cn - 1]} paths`, { hot: true })]));
  return out;
}

// ---------- "Try it yourself": playable versions. start() → state; moves(state) → [{ label, next|null, on?, aria? }];
// world(state) → a frame; done(state, moves) → a message once solved. PuzzleRoom draws the buttons and keeps history.
const hanoiPlay = {
  goal: 'Move all three disks to the "to" rod. A bigger disk can never sit on a smaller one.',
  start: () => [[3, 2, 1], [], []],
  moves: (s) =>
    [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]].map(([a, c]) => {
      const ok = s[a].length > 0 && (!s[c].length || s[c].at(-1) > s[a].at(-1));
      return { label: `${ROD[a]} → ${ROD[c]}`, next: ok ? s.map((p, i) => (i === a ? p.slice(0, -1) : i === c ? [...p, s[a].at(-1)] : p)) : null };
    }),
  world: (s) => F('', hanoiScene(s), ROD_NAMES),
  done: (s, n) => (s[2].length === 3 ? `Solved in ${n} moves.${n === 7 ? ' That is the minimum, 2³ − 1.' : ' The minimum is 7: can you match it?'}` : null),
};

const jugPlay = {
  goal: 'Get exactly 4 litres into the 5-litre jug.',
  start: () => [0, 0],
  moves: ([a, b]) => {
    const p = Math.min(a, 5 - b);
    const q = Math.min(b, 3 - a);
    return [
      { label: 'Fill the 3', next: a < 3 ? [3, b] : null },
      { label: 'Fill the 5', next: b < 5 ? [a, 5] : null },
      { label: 'Empty the 3', next: a ? [0, b] : null },
      { label: 'Empty the 5', next: b ? [a, 0] : null },
      { label: 'Pour 3 → 5', next: p ? [a - p, b + p] : null },
      { label: 'Pour 5 → 3', next: q ? [a + q, b - q] : null },
    ];
  },
  world: (s) => F('', ...jugWorld(s)),
  done: ([, b], n) => (b === 4 ? `4 litres in ${n} moves.${n === 6 ? ' That is the minimum.' : ' The minimum is 6.'}` : null),
};

const QN = 5;
const qrc = (i) => [Math.floor(i / QN), i % QN];
const attacks = (i, j) => {
  const [r, c] = qrc(i);
  const [R, Cc] = qrc(j);
  return r === R || c === Cc || Math.abs(r - R) === Math.abs(c - Cc);
};
const queenPlay = {
  goal: `Place ${QN} queens on the ${QN} × ${QN} board so that no two share a row, a column or a diagonal. Tap a square to place or lift a queen.`,
  cols: QN,
  start: () => [],
  moves: (s) =>
    range(QN * QN).map((i) => {
      const on = s.includes(i);
      return { label: on ? '♛' : '', aria: `row ${qrc(i)[0] + 1}, column ${qrc(i)[1] + 1}${on ? ', queen' : ''}`, on, next: on ? s.filter((x) => x !== i) : [...s, i] };
    }),
  world: (s) =>
    F('', [
      ...range(QN * QN).map((i) => B(`t${i}`, i % QN, Math.floor(i / QN), { w: 0.96, d: 0.96, h: 0.15, hatch: (i + Math.floor(i / QN)) % 2 ? 'uv' : 'ice' })),
      ...s.map((i) => B(`q${i}`, (i % QN) + 0.2, Math.floor(i / QN) + 0.2, { z: 0.15, w: 0.56, d: 0.56, h: 0.9, hatch: 'volt', top: 'Q', hot: s.some((j) => j !== i && attacks(i, j)) ? 'bad' : undefined })),
    ]),
  done: (s) => (s.length === QN && s.every((i) => s.every((j) => j === i || !attacks(i, j))) ? `Solved: ${QN} queens, no attacks. A ${QN} × ${QN} board has 10 solutions; try another.` : null),
};

// ---------- house robber (DP: take or skip) ----------
function robberFrames() {
  const v = [2, 7, 9, 3, 1];
  const best = [];
  const row = (upto, pick = new Set()) => [
    ...v.map((x, i) => B(`h${i}`, i * 1.4, 0, { w: 1.1, d: 1.1, h: 0.4 + x * 0.12, top: x, hatch: pick.has(i) ? 'volt' : 'ice', hot: i === upto || undefined, fade: pick.size && !pick.has(i) ? 0.35 : 1 })),
    ...v.map((_, i) => B(`b${i}`, i * 1.4, 2.4, { w: 1.1, d: 1.1, h: i <= upto ? Math.max(0.12, best[i] * 0.09) : 0.12, top: i <= upto ? best[i] : '', hatch: 'uv', fade: i <= upto ? 1 : 0.2 })),
  ];
  const out = [F('Houses on a street hold 2, 7, 9, 3 and 1. Robbing two neighbours sets off the alarm. What is the most you can take? The back row will hold best[i]: the most from the first i + 1 houses.', row(-1))];
  v.forEach((x, i) => {
    const skip = i ? best[i - 1] : 0;
    const take = x + (i > 1 ? best[i - 2] : 0);
    best[i] = Math.max(skip, take);
    out.push(F(`House ${i + 1} (${x}): skip it and keep ${skip}, or rob it: ${x} + ${i > 1 ? best[i - 2] : 0} = ${take}. best = ${best[i]}.`, row(i), [], i > 1 ? [{ from: `b${i - 2}`, to: `b${i}` }] : []));
  });
  const pick = new Set();
  for (let i = v.length - 1; i >= 0; ) {
    if (i === 0 || best[i] !== best[i - 1]) (pick.add(i), (i -= 2));
    else i -= 1;
  }
  const order = [...pick].sort((p, q) => p - q);
  out.push(F(`The most is ${best.at(-1)}: rob houses ${order.map((i) => i + 1).join(', ')} (${order.map((i) => v[i]).join(' + ')}). best[i] = max(best[i−1], best[i−2] + v[i]): O(n) time, two variables of space.`, row(v.length - 1, pick), [C('t', `b${v.length - 1}`, `${best.at(-1)}`, { hot: true })]));
  return out;
}

// ---------- Gray code (bits) ----------
function grayFrames() {
  const show = (codes, flip = []) => codes.map((c, i) => B(`g${i}`, i * 1.4, 0, { w: 1.2, d: 1, h: 0.5, top: c, hatch: i < codes.length / 2 || codes.length < 3 ? 'ice' : 'uv', hot: flip.includes(i) || undefined }));
  let codes = ['0', '1'];
  const out = [F('List all 3-bit numbers so that each one differs from the one before it in exactly one bit, like a dial that never jumps. Start with 1 bit: 0, 1.', show(codes))];
  for (let n = 2; n <= 3; n++) {
    const mirrored = [...codes].reverse();
    out.push(F(`Copy the list and mirror it: ${mirrored.join(', ')}. Its first item matches the last of the original, so the join is still one step.`, show([...codes, ...mirrored])));
    codes = [...codes.map((c) => `0${c}`), ...mirrored.map((c) => `1${c}`)];
    out.push(F(`Put 0 in front of the first half and 1 in front of the mirrored half: ${codes.join(', ')}.`, show(codes, [codes.length / 2 - 1, codes.length / 2])));
  }
  out.push(F(`Gray code: ${codes.join(', ')}. The shortcut is g(i) = i XOR (i >> 1). Each neighbour differs in one bit, including the last back to the first.`, show(codes)));
  return out;
}

// ---------- add without + (bits) ----------
function addFrames() {
  const bits = (n) => n.toString(2).padStart(4, '0');
  const rows = (a, b, hot) => [
    ...range(4).map((k) => B(`a${k}`, k * 1.2, 0, { top: bits(a)[k], hatch: 'ice', hot: hot === 'a' || undefined })),
    ...range(4).map((k) => B(`b${k}`, k * 1.2, 2, { top: bits(b)[k], hatch: 'uv', hot: hot === 'b' || undefined })),
  ];
  let a = 5;
  let b = 3;
  const out = [F(`Add 5 and 3 without using + or −. Front row: a = ${bits(a)}. Back row: b = ${bits(b)}.`, rows(a, b), [C('a', 'a3', `a = ${a}`), C('b', 'b0', `b = ${b}`)])];
  while (b) {
    const sum = a ^ b;
    const carry = (a & b) << 1;
    out.push(F(`XOR adds without carrying: ${bits(a)} ^ ${bits(b)} = ${bits(sum)}. AND finds the carries, and << 1 moves them left: ${bits(carry)}. Repeat with those two.`, rows(sum, carry, carry ? 'b' : 'a'), [C('a', 'a3', `a = ${sum}`), C('b', 'b0', `carry = ${carry}`)]));
    a = sum;
    b = carry;
  }
  out.push(F(`No carries left, so a holds the sum: ${bits(a)} = ${a}. Each round pushes carries one place left, so it ends within 32 rounds.`, rows(a, 0, 'a'), [C('a', 'a3', `${a}`, { hot: true })]));
  return out;
}

// ---------- partition equal subset sum (DP over sums) ----------
function partitionFrames() {
  const nums = [1, 5, 11, 5];
  const T = nums.reduce((x, y) => x + y, 0) / 2;
  const can = [true, ...new Array(T).fill(false)];
  const scene = (fresh = []) => range(T + 1).map((s) => B(`s${s}`, s * 1.05, 0, { w: 0.9, d: 0.9, h: can[s] ? 0.8 : 0.12, top: s, hatch: can[s] ? 'volt' : 'uv', tint: can[s] ? 'volt' : undefined, hot: fresh.includes(s) || undefined }));
  const out = [F(`Can 1, 5, 11, 5 be split into two groups with equal sums? The total is 22, so we need a group that sums to ${T}. Raised blocks are sums we can make; at first only 0.`, scene())];
  for (const x of nums) {
    const fresh = [];
    for (let s = T; s >= x; s--) if (can[s - x] && !can[s]) (can[s] = true), fresh.push(s);
    out.push(F(`Add ${x}: every sum we could make, plus ${x}, now also works${fresh.length ? ` (${fresh.sort((p, q) => p - q).join(', ')})` : ''}. Walk the sums from high to low so ${x} is used once.`, scene(fresh)));
  }
  out.push(F(`${T} is reachable, so it can be split: 11 against 1 + 5 + 5. The table is O(n × sum) time and O(sum) space.`, scene([T]), [C('t', `s${T}`, `sum ${T}`, { hot: true })]));
  return out;
}

// ---------- shared scenes for the river and 15-puzzle games ----------
const RIVER_WHO = ['farmer', 'wolf', 'goat', 'cabbage'];
const riverSafe = (s) => !((s[1] === s[2] && s[0] !== s[1]) || (s[2] === s[3] && s[0] !== s[2]));
const riverScene = (s) => [B('river', 3.3, -0.6, { w: 3.2, d: 5.6, h: 0.05, hatch: 'ice', fade: 0.5 }), ...RIVER_WHO.map((n, i) => B(`a${i}`, s[i] ? 7 : 0, i * 1.3, { w: 2.8, d: 0.9, h: i ? 0.7 : 1.3, hatch: ['plasma', 'uv', 'acid', 'volt'][i], face: n }))];

const riverPlay = {
  goal: 'Get the farmer, wolf, goat and cabbage across. The boat holds the farmer and one passenger. Never leave the wolf with the goat, or the goat with the cabbage.',
  start: () => [0, 0, 0, 0],
  moves: (s) => [
    { label: 'Cross alone', next: s.map((v, j) => (j ? v : 1 - v)) },
    ...[1, 2, 3].map((i) => ({ label: `Take the ${RIVER_WHO[i]}`, next: s[i] === s[0] ? s.map((v, j) => (j === 0 || j === i ? 1 - v : v)) : null })),
  ],
  world: (s) => F('', riverScene(s)),
  lost: (s) => (riverSafe(s) ? null : s[1] === s[2] && s[0] !== s[1] ? 'The wolf ate the goat. Undo and try another move.' : 'The goat ate the cabbage. Undo and try another move.'),
  done: (s, n) => (s.every((v) => v === 1) ? `Everyone is across in ${n} crossings.${n === 7 ? ' That is the minimum.' : ' The minimum is 7.'}` : null),
};

const FIFTEEN_SOLVED = [...range(15).map((i) => i + 1), 0];
const fifteenBoard = (s, moved) => [B('tray', -0.15, -0.15, { w: 4.3, d: 4.3, h: 0.1, hatch: 'uv' }), ...s.flatMap((v, i) => (v ? [B(`n${v}`, i % 4, Math.floor(i / 4), { z: 0.1, w: 0.94, d: 0.94, h: 0.45, hatch: 'acid', top: v, hot: v === moved || undefined })] : []))];
// the walkthrough's scramble: slide the gap through these cells
const fifteenStart = () => [11, 10, 9, 13, 14, 10, 6, 7].reduce((s, z) => {
  const t = [...s];
  const g = t.indexOf(0);
  [t[g], t[z]] = [t[z], t[g]];
  return t;
}, FIFTEEN_SOLVED);

const fifteenPlay = {
  goal: 'Slide the tiles back into order 1 to 15, gap last. Tap a tile next to the gap.',
  cols: 4,
  start: fifteenStart,
  moves: (s) => {
    const g = s.indexOf(0);
    return s.map((v, i) => {
      const near = Math.abs(Math.floor(i / 4) - Math.floor(g / 4)) + Math.abs((i % 4) - (g % 4)) === 1;
      const t = [...s];
      [t[g], t[i]] = [t[i], t[g]];
      return { label: v ? String(v) : '', aria: v ? `tile ${v}` : 'gap', next: v && near ? t : null };
    });
  },
  world: (s) => F('', fifteenBoard(s)),
  // an arrow slides the tile on that side of the gap into it (ArrowUp moves the tile below the gap up)
  key: (s, k) => {
    const g = s.indexOf(0);
    const from = { ArrowUp: g + 4, ArrowDown: g - 4, ArrowLeft: g % 4 < 3 ? g + 1 : -1, ArrowRight: g % 4 > 0 ? g - 1 : -1 }[k];
    return from >= 0 && from < 16 ? fifteenPlay.moves(s)[from].next : null;
  },
  done: (s, n) => (s.join() === FIFTEEN_SOLVED.join() ? `Solved in ${n} slides.${n <= 8 ? ' That is the minimum.' : ' BFS needs only 8.'}` : null),
};

// 12 coins: the fake is hidden at random. Tap a coin to put it on the left pan, again for the right, again to lift it.
const coinPlay = {
  goal: 'One of 12 coins is fake: heavier or lighter. Load the pans and weigh, at most 3 times. To answer, leave only your suspect on the left pan and say heavy or light.',
  cols: 6,
  start: (rnd = Math.random) => ({ fake: 1 + Math.floor(rnd() * 12), heavy: rnd() < 0.5, pans: {}, log: [], shown: null, guess: null }),
  moves: (s) =>
    range(12).map((i) => {
      const n = i + 1;
      const pan = s.pans[n];
      const nextPan = !pan ? 'L' : pan === 'L' ? 'R' : undefined;
      return { label: `${n}${pan ? ` ${pan}` : ''}`, aria: `coin ${n}${pan === 'L' ? ', on the left pan' : pan === 'R' ? ', on the right pan' : ''}`, on: !!pan, next: s.guess ? null : { ...s, shown: null, pans: { ...s.pans, [n]: nextPan } } };
    }),
  actions: (s) => {
    const L = Object.keys(s.pans).filter((n) => s.pans[n] === 'L').map(Number);
    const R = Object.keys(s.pans).filter((n) => s.pans[n] === 'R').map(Number);
    const weight = (side) => side.reduce((w, n) => w + (n === s.fake ? (s.heavy ? 2 : 0) : 1), 0);
    const tilt = weight(L) > weight(R) ? 'L' : weight(L) < weight(R) ? 'R' : '=';
    const one = L.length === 1 && !R.length && !s.guess;
    return [
      { label: `Weigh (${s.log.length + 1} of 3)`, next: L.length && L.length === R.length && s.log.length < 3 && !s.guess ? { ...s, pans: {}, shown: { L, R, tilt }, log: [...s.log, { L, R, tilt }] } : null },
      { label: `Coin ${one ? L[0] : '?'} is heavy`, next: one ? { ...s, guess: { n: L[0], heavy: true } } : null },
      { label: `Coin ${one ? L[0] : '?'} is light`, next: one ? { ...s, guess: { n: L[0], heavy: false } } : null },
    ];
  },
  count: (s) => `${s.log.length} of 3 weighings`,
  status: (s) => s.log.map((w, i) => `${i + 1}) ${w.L.join(' ')} vs ${w.R.join(' ')}: ${w.tilt === '=' ? 'balance' : w.tilt === 'L' ? 'left side down' : 'right side down'}`).join(' · '),
  world: (s) => {
    const all = range(12).map((i) => i + 1);
    if (s.shown) return F('', balance(all, s.shown.L, s.shown.R, s.shown.tilt));
    const on = (side) => Object.keys(s.pans).filter((n) => s.pans[n] === side).map(Number);
    return F('', balance(all, on('L'), on('R'), '=', (n) => (s.guess && n === s.fake ? { hot: 'bad' } : null)));
  },
  lost: (s) => (s.guess && (s.guess.n !== s.fake || s.guess.heavy !== s.heavy) ? `Not quite: coin ${s.fake} was ${s.heavy ? 'heavy' : 'light'}. Start over for a new fake.` : null),
  done: (s) => (s.guess && s.guess.n === s.fake && s.guess.heavy === s.heavy ? `Right: coin ${s.fake} is ${s.heavy ? 'heavy' : 'light'}, after ${s.log.length} weighing${s.log.length === 1 ? '' : 's'}.${s.log.length < 3 ? ' Lucky, or did you really know?' : ''}` : null),
};

// ---------- more "Try it yourself" games ----------
const BRIDGE_T = [1, 2, 7, 10];
const bridgePlay = {
  goal: 'Get all four across in as few minutes as you can. At most two cross at once, at the slower one’s pace, and someone must bring the torch back.',
  start: () => ({ side: [0, 0, 0, 0], torch: 0, total: 0 }),
  count: (s) => `${s.total} min`,
  moves: (s) => {
    const here = range(4).filter((i) => s.side[i] === s.torch);
    const groups = here.flatMap((a, k) => [[a], ...here.slice(k + 1).map((b) => [a, b])]);
    return groups.map((g) => {
      const t = Math.max(...g.map((i) => BRIDGE_T[i]));
      return {
        label: `${g.map((i) => BRIDGE_T[i]).join(' + ')} ${s.torch ? 'back' : 'over'} (${t} min)`,
        next: { side: s.side.map((v, i) => (g.includes(i) ? 1 - v : v)), torch: 1 - s.torch, total: s.total + t },
      };
    });
  },
  world: (s) =>
    F('', [
      B('river', 2.2, -0.6, { w: 3.2, d: 5.6, h: 0.05, hatch: 'ice', fade: 0.5 }),
      ...BRIDGE_T.map((t, i) => B(`p${t}`, s.side[i] ? 6 : 0, i * 1.3, { w: 1, d: 0.9, h: 1.3, hatch: 'plasma', top: t })),
      B('torch', s.torch ? 7.3 : -1.1, 2, { w: 0.4, d: 0.4, h: 0.9, hatch: 'volt', hot: true }),
    ]),
  done: (s) => (s.side.every((v) => v) ? `Everyone is across in ${s.total} minutes.${s.total === 17 ? ' That is the minimum.' : ' The best is 17: try pairing the two slowest.'}` : null),
};

const JN = 7;
const JK = 3;
const josephusPlay = {
  goal: `${JN} people in a circle. Counting starts at person 1; every ${JK}rd person leaves, and counting goes on from the next one. Tap the person who leaves next.`,
  cols: JN,
  start: () => ({ alive: range(JN), at: 0, wrong: null }),
  moves: (s) =>
    range(JN).map((i) => {
      const gone = !s.alive.includes(i);
      const at = (s.at + JK - 1) % s.alive.length;
      const right = s.alive[at] === i;
      return { label: gone ? '' : String(i + 1), aria: `person ${i + 1}${gone ? ', gone' : ''}`, next: gone ? null : right ? { alive: s.alive.filter((x) => x !== i), at, wrong: null } : { ...s, wrong: i } };
    }),
  world: (s) => F('', range(JN).map((i) => B(`p${i}`, ...ringAt(i, JN), { w: 1, d: 1, h: 1.2, hatch: 'plasma', top: i + 1, fade: s.alive.includes(i) ? 1 : 0.15, hot: s.wrong === i ? 'bad' : undefined }))),
  lost: (s) => (s.wrong === null ? null : `Not ${s.wrong + 1}: count ${JK} from the person after the last one who left. Undo and try again.`),
  done: (s) => (s.alive.length === 1 ? `Person ${s.alive[0] + 1} is the survivor. J(m) = (J(m−1) + ${JK}) mod m gives the same seat without the counting.` : null),
};

const DN = 16;
const sameSet = (a, b) => [...a].sort((p, q) => p - q).join() === [...b].sort((p, q) => p - q).join();
const doorsPlay = {
  goal: `A small version: ${DN} closed doors, and person k toggles every k-th door for k = 1 to ${DN}. Tap the doors you think end up open, then check.`,
  cols: 8,
  start: () => ({ pick: [], checked: false }),
  moves: (s) => range(DN).map((i) => ({ label: String(i + 1), aria: `door ${i + 1}`, on: s.pick.includes(i + 1), next: s.checked ? null : { ...s, pick: s.pick.includes(i + 1) ? s.pick.filter((d) => d !== i + 1) : [...s.pick, i + 1] } })),
  actions: (s) => [{ label: 'Check', next: s.checked ? null : { ...s, checked: true } }],
  world: (s) => {
    const open = (d) => Number.isInteger(Math.sqrt(d));
    return F('', range(DN).map((i) => {
      const d = i + 1;
      const up = s.checked ? open(d) : s.pick.includes(d);
      return B(`d${d}`, (i % 8) * 1.05, Math.floor(i / 8) * 1.05, { w: 0.9, d: 0.9, h: up ? 0.9 : 0.15, top: d, hatch: up ? 'volt' : 'uv', tint: up ? 'volt' : undefined, hot: s.checked && open(d) !== s.pick.includes(d) ? 'bad' : undefined });
    }));
  },
  lost: (s) => (s.checked && !sameSet(s.pick, [1, 4, 9, 16]) ? 'Not quite: the open doors are 1, 4, 9 and 16 (red marks your misses). A door is toggled once per divisor, and only squares have an odd number of them.' : null),
  done: (s) => (s.checked && sameSet(s.pick, [1, 4, 9, 16]) ? 'Right: 1, 4, 9 and 16, the perfect squares. Divisors come in pairs except a square root.' : null),
};

const EF = 36; // floors; 8 drops cover 8 × 9 / 2 = 36
const eggPlay = {
  goal: `${EF} floors and 2 eggs. Some floor F is the highest where an egg survives (it might be 0). Tap a floor to drop an egg from it, and pin down F in as few drops as you can. The best guaranteed is 8.`,
  cols: 6,
  start: (rnd = Math.random) => ({ F: Math.floor(rnd() * (EF + 1)), eggs: 2, safe: 0, broke: EF + 1, drops: [] }),
  count: (s) => `${s.drops.length} drops · ${s.eggs} egg${s.eggs === 1 ? '' : 's'} left`,
  moves: (s) =>
    range(EF).map((i) => {
      const f = i + 1;
      const tried = s.drops.find((d) => d.f === f);
      const pointless = f <= s.safe || f >= s.broke;
      const breaks = f > s.F;
      return {
        label: tried ? (tried.broke ? '✗' : '✓') : String(f),
        aria: `floor ${f}${tried ? (tried.broke ? ', egg broke' : ', egg survived') : ''}`,
        next: tried || pointless || !s.eggs || s.broke === s.safe + 1 ? null : { ...s, eggs: s.eggs - (breaks ? 1 : 0), safe: breaks ? s.safe : f, broke: breaks ? f : s.broke, drops: [...s.drops, { f, broke: breaks }] },
      };
    }),
  world: (s) => {
    const k = 0.24;
    const last = s.drops.at(-1);
    return F('', [
      // floors known safe are acid, known to break are red, still unknown ice; every 6th floor is a darker band to count by
      ...range(EF).map((i) => B(`f${i + 1}`, 0, 0, { z: i * k, w: 1.4, d: 1.4, h: k * 0.85, hatch: i + 1 <= s.safe ? 'acid' : i + 1 >= s.broke ? 'bad' : (i + 1) % 6 ? 'ice' : 'uv' })),
      ...(last ? [B('egg', 2, 0.3, { z: (last.f - 1) * k, w: 0.6, d: 0.6, h: 0.5, hatch: last.broke ? 'bad' : 'volt', hot: last.broke ? 'bad' : true })] : []),
    ], last ? [C('e', 'egg', `floor ${last.f}: ${last.broke ? 'broke' : 'safe'}`, { bad: last.broke, hot: !last.broke })] : []);
  },
  lost: (s) => (!s.eggs && s.broke !== s.safe + 1 ? `Out of eggs, and F could still be anything from ${s.safe} to ${s.broke - 1}. With one egg left, only floor-by-floor steps are safe.` : null),
  done: (s) => (s.broke === s.safe + 1 ? `F = ${s.safe}, found in ${s.drops.length} drops.${s.drops.length <= 8 ? '' : ' A plan of 8, 15, 21, 26, 30, 33, 35, 36 never needs more than 8.'}` : null),
};

export const PUZZLE_CATS = ['Logic', 'Math', 'Probability', 'Arrays & searching', 'Dynamic programming', 'Recursion & backtracking', 'Graphs', 'Greedy', 'Bit manipulation', 'Brain teasers'];

export const PUZZLES = [
  {
    id: 'poisoned-wine', title: 'The poisoned wine bottles', cat: 'Bit manipulation', level: 'Medium', frames: wineFrames,
    statement: '1,000 wine bottles, exactly one poisoned. You have 10 rats, and poison kills within an hour. Each rat may drink from many bottles at the start. Find the poisoned bottle in one hour.',
    hints: ['A rat ends up dead or alive: one bit of information.', '10 rats give 2¹⁰ = 1,024 different dead/alive patterns.', 'Give every bottle its own pattern: its number in binary.'],
    answer: 'Number the bottles in binary. Rat k drinks from every bottle whose bit k is 1. After an hour the dead rats are the 1 bits: read them as a binary number.',
    complexity: '⌈log₂ n⌉ testers: 10 rats for 1,000 bottles.',
  },
  {
    id: 'egg-drop', title: 'The egg drop', cat: 'Dynamic programming', level: 'Hard', frames: eggFrames, play: eggPlay,
    statement: 'Two identical eggs and a 100-floor building. Find the highest floor an egg survives, with the fewest drops in the worst case.',
    hints: ['With one egg left you can only go up one floor at a time.', 'Fixed-size jumps make the worst case uneven. Shrink each jump by one.', 'Find the smallest n with n(n+1)/2 ≥ 100.'],
    answer: '14 drops: drop egg 1 from floors 14, 27, 39, 50, 60, 69, 77, 84, 90, 95, 99, 100; when it breaks, walk the gap with egg 2.',
    complexity: 'DP: cover(e, m) = cover(e−1, m−1) + cover(e, m−1) + 1; O(e · answer).',
    q: { topic: 'dp-1d', id: 'climbing-stairs', title: 'DP warm-up: Climbing Stairs' },
  },
  {
    id: 'three-switches', title: 'Three switches, three bulbs', cat: 'Brain teasers', level: 'Easy', frames: switchFrames,
    statement: 'Three switches outside a closed room, three bulbs inside; each switch controls one bulb. You may enter the room only once. Which switch controls which bulb?',
    hints: ['On/off alone only tells two bulbs apart.', 'A bulb tells you something besides being lit.'],
    answer: 'S1 on for 10 minutes, then off; S2 on; walk in. Lit = S2, warm and dark = S1, cold and dark = S3.',
  },
  {
    id: 'bridge-torch', title: 'Bridge and torch', cat: 'Greedy', level: 'Medium', frames: bridgeFrames, play: bridgePlay,
    statement: "Four people cross a bridge at night in 1, 2, 7 and 10 minutes. At most two cross at once, at the slower one's pace, and they share one torch. What is the minimum total time?",
    hints: ['The torch has to come back after every crossing but the last.', 'Let the two slowest cross together so the 7 hides inside the 10.'],
    answer: '17 minutes: 1+2 over (2), 1 back (1), 7+10 over (10), 2 back (2), 1+2 over (2).',
    complexity: 'For n people: sort, then greedily pick the cheaper way to move the two slowest; O(n log n).',
  },
  {
    id: 'mislabelled-boxes', title: 'Three mislabelled boxes', cat: 'Logic', level: 'Easy', frames: boxFrames,
    statement: 'Three boxes hold apples, oranges and a mix; every label is wrong. Take one fruit from one box, then label all three correctly.',
    hints: ['Which box is guaranteed to hold only one kind?'],
    answer: "Take a fruit from the box labelled MIXED. That fruit is its whole content; the other two follow because every label is wrong.",
  },
  {
    id: 'water-jugs', title: 'The water jugs', cat: 'Math', level: 'Medium', frames: jugFrames, play: jugPlay,
    statement: 'A 3-litre and a 5-litre jug without markings, and unlimited water. Measure exactly 4 litres.',
    hints: ['Fill, empty, and pour until one jug is full or empty are the only moves.', 'Treat (litres in the 3, litres in the 5) as a state and search.'],
    answer: 'Fill the 5, pour into the 3 (2 left), empty the 3, pour the 2 into it, fill the 5, top up the 3: 4 litres stay in the 5.',
    complexity: 'BFS over (a, b) states: O(A · B). Possible exactly when gcd(A, B) divides the target.',
  },
  {
    id: 'twenty-five-horses', title: 'The 25 horses', cat: 'Logic', level: 'Hard', frames: horseFrames,
    statement: '25 horses, a track for 5 at a time, no stopwatch. Find the 3 fastest with the fewest races.',
    hints: ['Every horse must race at least once: 5 races.', 'Race the 5 winners.', 'Rule out any horse with 3 known faster horses.'],
    answer: '7 races: 5 group races, one race of the winners, then A2, A3, B1, B2 and C1 race for 2nd and 3rd.',
  },
  {
    id: 'hundred-prisoners', title: '100 prisoners, 100 boxes', cat: 'Probability', level: 'Hard', frames: prisonerFrames,
    statement: "100 boxes each hold one prisoner's number, at random. Each prisoner opens 50 boxes, and all must find their own number. Maximise the chance that everyone survives.",
    hints: ['Opening at random gives (1/2)¹⁰⁰.', 'The boxes form a permutation, and a permutation splits into cycles.', 'Start at the box with your own number.'],
    answer: "Open your own number's box, then the box named by each number found. Everyone wins exactly when no cycle is longer than 50: about 31%.",
    complexity: 'P(no cycle longer than n/2) = 1 − Σ_{k>n/2} 1/k → 1 − ln 2 ≈ 0.31.',
  },
  {
    id: 'missing-number', title: 'Find the missing number', cat: 'Arrays & searching', level: 'Easy', frames: missingFrames,
    statement: 'An array holds 1..1000 with one number missing. Find it in O(n) time and O(1) extra space.',
    hints: ['You know what the total should be.', 'XOR cancels pairs: XOR every index and value.'],
    answer: 'n(n+1)/2 − sum(array), or the XOR of 1..n with every element.',
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'array-techniques', id: 'missing-number', title: 'Missing Number' },
  },
  {
    id: 'find-duplicate', title: 'Find the duplicate number', cat: 'Arrays & searching', level: 'Medium', frames: duplicateFrames,
    statement: 'n+1 integers, each between 1 and n, at least one repeated. Find a duplicate without changing the array, in O(1) extra space.',
    hints: ['Treat a[i] as a pointer from i to a[i].', 'Two indices point to the duplicate, which makes a cycle.', "Floyd's tortoise and hare finds where a cycle starts."],
    answer: 'Floyd: slow = a[slow], fast = a[a[fast]] until they meet; reset slow to 0 and step both by one; they meet at the duplicate.',
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'linked-list', id: 'find-the-duplicate-number', title: 'Find the Duplicate Number' },
  },
  {
    id: 'peak-element', title: 'Find a peak element', cat: 'Arrays & searching', level: 'Medium', frames: peakFrames,
    statement: 'Adjacent elements differ. Find any element greater than its neighbours in O(log n).',
    hints: ['Compare a[mid] with a[mid+1].', 'Going uphill always leads to a peak.'],
    answer: 'Binary search: if a[mid] > a[mid+1] keep the left half including mid, otherwise the right half.',
    complexity: 'O(log n).',
    q: { topic: 'binary-search', id: 'find-peak-element', title: 'Find Peak Element' },
  },
  {
    id: 'histogram', title: 'Largest rectangle in a histogram', cat: 'Arrays & searching', level: 'Hard', frames: histogramFrames,
    statement: 'Given the bar heights of a histogram, find the largest rectangle made of consecutive bars.',
    hints: ['For each bar: how far can it stretch left and right?', 'A monotonic stack finds the first lower bar on each side.'],
    answer: 'Keep a stack of rising heights; when a lower bar comes, pop and compute height × width for each popped bar.',
    complexity: 'O(n) time, O(n) space.',
    q: { topic: 'stack', id: 'largest-rectangle-in-histogram', title: 'Largest Rectangle in Histogram' },
  },
  {
    id: 'container-water', title: 'Container with most water', cat: 'Arrays & searching', level: 'Medium', frames: containerFrames,
    statement: 'n vertical lines: choose the two that, with the x-axis, hold the most water. Solve it in O(n).',
    hints: ['Start with the widest pair.', 'Which line can never do better if you keep it?'],
    answer: 'Two pointers at both ends: record min(height) × width, then move the shorter line inward.',
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'two-pointers', id: 'container-with-most-water', title: 'Container With Most Water' },
  },
  {
    id: 'rotated-search', title: 'Search a rotated sorted array', cat: 'Arrays & searching', level: 'Medium', frames: rotatedFrames,
    statement: 'A sorted array was rotated at an unknown pivot. Find a target in O(log n).',
    hints: ['At least one half around mid is sorted.', 'Check whether the target lies in the sorted half.'],
    answer: 'Binary search: find the sorted half by comparing a[lo] with a[mid], then keep the half that can hold the target.',
    complexity: 'O(log n).',
    q: { topic: 'binary-search', id: 'search-in-rotated-sorted-array', title: 'Search in Rotated Sorted Array' },
  },
  {
    id: 'gas-station', title: 'The circular gas station', cat: 'Greedy', level: 'Medium', frames: gasFrames,
    statement: 'n stations in a circle give gas[i]; driving to the next costs cost[i]. Find a start from which you can drive the whole loop.',
    hints: ['If total gas < total cost there is no answer.', 'If you run dry at i after starting at s, no start between s and i works.'],
    answer: 'One pass with a running tank; whenever it goes negative, restart from the next station.',
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'greedy', id: 'gas-station', title: 'Gas Station' },
  },
  {
    id: 'hundred-doors', title: 'The 100 doors', cat: 'Math', level: 'Easy', frames: doorFrames, play: doorsPlay,
    statement: '100 closed doors. Person k toggles every k-th door, for k = 1 to 100. Which doors end up open?',
    hints: ['Door d is toggled once per divisor of d.', 'Which numbers have an odd number of divisors?'],
    answer: 'The perfect squares: 1, 4, 9, 16, 25, 36, 49, 64, 81, 100.',
    complexity: '⌊√n⌋ doors stay open.',
  },
  {
    id: 'monty-hall', title: 'The Monty Hall problem', cat: 'Probability', level: 'Medium', frames: montyFrames,
    statement: 'Pick one of three doors (one car, two goats). The host opens another door, showing a goat. Should you stay or switch?',
    hints: ['Your first pick is right 1/3 of the time, and the host cannot change that.', 'List the three equally likely worlds.'],
    answer: 'Switch: you win 2/3 of the time.',
  },
  {
    id: 'twelve-coins', title: 'The 12 coins', cat: 'Logic', level: 'Hard', frames: coinFrames, play: coinPlay,
    statement: '12 coins, one fake that is heavier or lighter (you do not know which). With three weighings on a balance, find the fake and say whether it is heavy or light.',
    hints: ['3 weighings × 3 outcomes = 27 ≥ 24 cases.', 'Start with 4 against 4.', 'In weighing 2, move some coins across and bring in known-good ones.'],
    answer: '4 vs 4; then mix: 1 2 5 vs 3 4 6 (or 9 10 11 vs 1 2 3 if level); then one against one.',
  },
  {
    id: 'birthday-paradox', title: 'The birthday paradox', cat: 'Probability', level: 'Easy', frames: birthdayFrames,
    statement: 'How many people must be in a room before the chance of a shared birthday passes 50%? Assume 365 equally likely days.',
    hints: ['Compute the chance that all birthdays differ.', 'Count pairs, not people.'],
    answer: '23 people (50.7%).',
  },
  {
    id: 'hat-prisoners', title: 'Prisoners and hats', cat: 'Logic', level: 'Medium', frames: hatFrames,
    statement: "Three prisoners wear hats taken from 3 white and 2 black. Each sees the others' hats, not their own. After a silence, one of them knows their own colour. How?",
    hints: ['Suppose your hat is black. What would the others then see and do?', 'Nobody speaking is information.'],
    answer: 'If my hat were black, the others could deduce their own colours quickly; their silence proves my hat is white.',
  },
  {
    id: 'knight-path', title: "Knight's shortest path", cat: 'Graphs', level: 'Medium', frames: knightFrames,
    statement: 'On an 8 × 8 chessboard, find the fewest knight moves from one square to another.',
    hints: ['Every move costs the same.', 'Breadth-first search, layer by layer.'],
    answer: 'BFS from the start; the layer where the target first appears is the answer (6 moves corner to corner).',
    complexity: 'O(N²) for an N × N board.',
  },
  {
    id: 'maze', title: 'The maze escape', cat: 'Graphs', level: 'Medium', frames: mazeFrames,
    statement: 'An n × n maze of walls and open cells. Is there a path from the entrance to the exit? If so, find the shortest one.',
    hints: ['Cells are nodes; open neighbours are edges.', 'BFS gives shortest paths in unweighted graphs; keep a parent pointer to rebuild the path.'],
    answer: 'BFS from the entrance; if the exit is reached, its layer is the shortest length, otherwise there is no path.',
    complexity: 'O(n²).',
    q: { topic: 'graphs', id: 'shortest-path-in-binary-matrix', title: 'Shortest Path in Binary Matrix' },
  },
  {
    id: 'n-queens', title: 'The N-Queens', cat: 'Recursion & backtracking', level: 'Hard', frames: queenFrames, play: queenPlay,
    statement: 'Place N queens on an N × N board so that no two attack each other. Find all arrangements.',
    hints: ['Exactly one queen per row.', 'Track used columns and both diagonals (r − c and r + c).', 'Backtrack when a row has no safe column.'],
    answer: 'Backtrack row by row, with sets for columns and diagonals. N = 4 has 2 solutions, N = 8 has 92.',
    complexity: 'O(N!) worst case.',
    q: { topic: 'backtracking', id: 'n-queens', title: 'N-Queens' },
  },
  {
    id: 'hanoi', title: 'Tower of Hanoi', cat: 'Recursion & backtracking', level: 'Easy', frames: hanoiFrames, play: hanoiPlay,
    statement: 'Move N disks from one rod to another using a spare rod: one disk at a time, never a larger disk on a smaller one. What is the minimum number of moves?',
    hints: ['To move the biggest disk, all the others must sit on the spare rod.'],
    answer: '2ᴺ − 1 moves: hanoi(n−1, from → via), move disk n, hanoi(n−1, via → to).',
    complexity: 'O(2ᴺ) moves, O(N) recursion depth.',
  },
  {
    id: 'celebrity', title: 'The celebrity problem', cat: 'Graphs', level: 'Medium', frames: celebFrames,
    statement: 'At a party one person is known by everyone but knows nobody. You may only ask "does A know B?". Find the celebrity with the fewest questions.',
    hints: ['Each question rules out one of the two people.', 'Verify the last candidate.'],
    answer: 'Keep a candidate; if the candidate knows i, i becomes the candidate. Then verify. At most 3(n − 1) questions.',
    complexity: 'O(n) questions.',
  },
  {
    id: 'fifteen-puzzle', title: 'The 15 puzzle', cat: 'Graphs', level: 'Hard', frames: fifteenFrames, play: fifteenPlay,
    statement: 'A 4 × 4 board holds 15 numbered tiles and a gap. Slide tiles into the gap to reach the target layout in the fewest moves.',
    hints: ['A board is a node; a slide is an edge.', 'BFS works for short distances; A* or IDA* with Manhattan distance for real ones.', 'Half of all boards are unreachable (parity of inversions).'],
    answer: 'Search the state graph: BFS for small scrambles, IDA* with the Manhattan heuristic in general.',
    complexity: 'Up to 16!/2 states; IDA* keeps memory at O(depth).',
  },
  {
    id: 'two-ropes', title: 'The two ropes', cat: 'Brain teasers', level: 'Easy', frames: ropeFrames,
    statement: 'Two ropes each burn in 60 minutes, but unevenly. Measure exactly 45 minutes.',
    hints: ['Lighting both ends halves the time, however uneven the rope is.'],
    answer: "Light A at both ends and B at one. When A finishes (30 min), light B's other end; it finishes 15 minutes later.",
  },
  {
    id: 'chocolate-bar', title: 'The chocolate bar', cat: 'Brain teasers', level: 'Easy', frames: chocolateFrames,
    statement: 'A 5 × 8 chocolate bar. What is the minimum number of breaks to separate every square, breaking one piece at a time?',
    hints: ['How many pieces does one break add?'],
    answer: '39: each break adds exactly one piece, and you need 40.',
  },
  {
    id: 'eight-balls', title: 'The 8 balls', cat: 'Logic', level: 'Easy', frames: ballFrames,
    statement: '8 identical-looking balls, one heavier. Find it with two weighings.',
    hints: ['A weighing has three outcomes, so split into three groups.'],
    answer: '3 vs 3. If level, weigh the remaining 2. Otherwise take the heavy 3 and weigh 1 against 1.',
    complexity: '⌈log₃ n⌉ weighings.',
  },
  {
    id: 'poisoned-chocolate', title: 'The poisoned chocolate', cat: 'Bit manipulation', level: 'Medium', frames: chocFrames,
    statement: '1,000 chocolates, one poisoned, 10 testers, results after 24 hours. Find the poisoned one in a single round.',
    hints: ['Same idea as the wine: one tester per bit.'],
    answer: "Tester k tastes every chocolate with bit k set; the sick testers' values add up to the poisoned number.",
    complexity: '⌈log₂ n⌉ testers.',
  },
  {
    id: 'josephus', title: 'The Josephus circle', cat: 'Recursion & backtracking', level: 'Medium', frames: josephusFrames, play: josephusPlay,
    statement: 'n people stand in a circle; every k-th person leaves until one remains. Who survives?',
    hints: ['After one removal you have the same problem with n − 1 people, shifted by k.'],
    answer: 'J(1) = 0, J(n) = (J(n − 1) + k) mod n; the survivor is J(n) + 1.',
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'recursion', id: 'find-the-winner-of-the-circular-game', title: 'Find the Winner of the Circular Game' },
  },
  {
    id: 'river-crossing', title: 'Wolf, goat and cabbage', cat: 'Graphs', level: 'Easy', frames: riverFrames, play: riverPlay,
    statement: 'A farmer must ferry a wolf, a goat and a cabbage across a river; the boat holds him and one passenger. Left alone, the wolf eats the goat and the goat eats the cabbage.',
    hints: ['List the safe states and search.', 'You may bring something back.'],
    answer: '7 crossings: goat over, back alone, wolf over, goat back, cabbage over, back alone, goat over.',
    complexity: 'BFS over 2⁴ = 16 states.',
  },
  {
    id: 'ants-stick', title: 'Ants on a stick', cat: 'Brain teasers', level: 'Medium', frames: antFrames,
    statement: 'Ants on a stick walk at 1 cm/s, each facing left or right, and turn around when two meet. When does the last ant fall off?',
    hints: ['Can you tell a bounce apart from two ants passing through each other?'],
    answer: 'Pretend they pass through: the answer is the longest straight walk to the end each ant faces.',
    complexity: 'O(n).',
  },
  {
    id: 'mutilated-chessboard', title: 'The mutilated chessboard', cat: 'Math', level: 'Medium', frames: boardFrames,
    statement: 'Remove two opposite corners of a chessboard. Can 31 dominoes cover the remaining 62 squares?',
    hints: ['What colour are the removed corners?', 'What does every domino cover?'],
    answer: 'No: the corners share a colour, leaving 30 of one and 32 of the other, while each domino covers one of each.',
  },
  {
    id: 'five-pirates', title: 'Five pirates and 100 coins', cat: 'Logic', level: 'Hard', frames: pirateFrames,
    statement: 'Five ranked pirates split 100 coins. The most senior proposes; with at least half the votes the plan passes, otherwise he is thrown overboard. What should the most senior propose?',
    hints: ['Solve it for 1 pirate, then 2, then 3…', 'A pirate votes yes if he gets more than he would in the next round.'],
    answer: 'A 98, B 0, C 1, D 0, E 1.',
  },
  {
    id: 'domino-tiling', title: 'Tiling a 2 × n board', cat: 'Dynamic programming', level: 'Easy', frames: tilingFrames,
    statement: 'In how many ways can 2 × 1 dominoes tile a 2 × n board?',
    hints: ['Look at how the rightmost column is covered.'],
    answer: 'ways(n) = ways(n−1) + ways(n−2), with ways(1) = 1 and ways(2) = 2: Fibonacci (13 for n = 6).',
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'dp-1d', id: 'climbing-stairs', title: 'Climbing Stairs' },
  },
  {
    id: 'single-number', title: 'The odd one out', cat: 'Bit manipulation', level: 'Easy', frames: singleFrames,
    statement: 'In a list, every number appears exactly twice except one. Find the loner using O(n) time and O(1) extra memory.',
    hints: ['What is x XOR x? What is x XOR 0?', 'XOR does not care about order.'],
    answer: 'XOR all the numbers together. Each pair cancels to 0, and 0 XOR the loner is the loner.',
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'bit-manipulation', id: 'single-number', title: 'Single Number' },
  },
  {
    id: 'counting-bits', title: 'Count the 1 bits from 0 to n', cat: 'Bit manipulation', level: 'Easy', frames: countBitsFrames,
    statement: 'For every number from 0 to n, how many 1 bits does it have? Do better than counting each number from scratch.',
    hints: ['i >> 1 drops the last bit of i, and it is smaller than i.', 'The dropped bit is i & 1.'],
    answer: 'bits[i] = bits[i >> 1] + (i & 1): the answer for i is the answer for i without its last bit, plus that bit.',
    complexity: 'O(n) time, one step per number.',
    q: { topic: 'bit-manipulation', id: 'counting-bits', title: 'Counting Bits' },
  },
  {
    id: 'coin-change', title: 'When greedy change fails', cat: 'Dynamic programming', level: 'Medium', frames: changeFrames,
    statement: 'With coins of 1, 3 and 4, pay exactly 6 using the fewest coins. Does always taking the biggest coin work?',
    hints: ['Try greedy: 4 first. How many coins does that cost?', 'Let dp[a] be the fewest coins for amount a. The last coin used is 1, 3 or 4.'],
    answer: 'Greedy gives 4 + 1 + 1 (3 coins), but 3 + 3 uses 2. dp[a] = 1 + min(dp[a − c]) over the coins c ≤ a, built from 0 up.',
    complexity: 'O(amount × coins) time, O(amount) space.',
    q: { topic: 'dp-1d', id: 'coin-change', title: 'Coin Change' },
  },
  {
    id: 'grid-paths', title: 'Robot routes on a grid', cat: 'Dynamic programming', level: 'Easy', frames: pathFrames,
    statement: 'A robot starts at the top-left corner of a 4 × 5 grid and moves only right or down. How many routes reach the bottom-right corner?',
    hints: ['A cell can only be entered from above or from the left.', 'Or count the moves: how many go down, how many right?'],
    answer: '35. Each cell holds above + left; the edges hold 1. Equivalently C(7, 3) = 35: pick which 3 of the 7 moves go down.',
    complexity: 'O(m·n) time; O(n) space keeping one row.',
    q: { topic: 'dp-2d', id: 'unique-paths', title: 'Unique Paths' },
  },
{
    id: 'house-robber', title: 'The careful burglar', cat: 'Dynamic programming', level: 'Medium', frames: robberFrames,
    statement: 'Houses on a street hold 2, 7, 9, 3 and 1. Robbing two houses next to each other sets off the alarm. What is the most you can take?',
    hints: ['Greedy (take the biggest first) fails on cases like 2, 3, 2.', 'For each house: either skip it, or rob it and skip the one before.'],
    answer: '12 (2 + 9 + 1). best[i] = max(best[i − 1], best[i − 2] + v[i]).',
    complexity: 'O(n) time, O(1) space with two variables.',
    q: { topic: 'dp-1d', id: 'house-robber', title: 'House Robber' },
  },
  {
    id: 'partition-subset', title: 'Split the loot fairly', cat: 'Dynamic programming', level: 'Medium', frames: partitionFrames,
    statement: 'Can the numbers 1, 5, 11 and 5 be split into two groups with the same sum?',
    hints: ['Both groups must sum to half the total. Is the total even?', 'Track which sums are reachable using some of the numbers seen so far.'],
    answer: 'Yes: 11 against 1 + 5 + 5. Keep a set of reachable sums; for each number, add it to every reachable sum (high to low, so it is used once). Ask whether half the total is reachable.',
    complexity: 'O(n × sum) time, O(sum) space.',
    q: { topic: 'dp-2d', id: 'partition-equal-subset-sum', title: 'Partition Equal Subset Sum' },
  },
  {
    id: 'gray-code', title: 'The dial that never jumps', cat: 'Bit manipulation', level: 'Medium', frames: grayFrames,
    statement: 'List all 3-bit numbers so that each one differs from the one before it in exactly one bit.',
    hints: ['Solve it for 1 bit, then build 2 bits from that.', 'Mirror the list and put a different bit in front of each half.'],
    answer: '000, 001, 011, 010, 110, 111, 101, 100. Reflect and prefix, or directly: g(i) = i XOR (i >> 1).',
    complexity: 'O(2ⁿ): one step per code.',
    q: { topic: 'bit-manipulation', id: 'gray-code', title: 'Gray Code' },
  },
  {
    id: 'add-without-plus', title: 'Add without plus', cat: 'Bit manipulation', level: 'Medium', frames: addFrames,
    statement: 'Add two integers without using the + or − operators.',
    hints: ['Adding bits without carrying is XOR.', 'The carries are where both bits are 1: AND, shifted one place left.'],
    answer: 'Repeat: sum = a ^ b, carry = (a & b) << 1, until the carry is 0. Then sum is the answer: 5 + 3 = 8.',
    complexity: 'At most 32 rounds for 32-bit integers.',
    q: { topic: 'bit-manipulation', id: 'sum-of-two-integers', title: 'Sum of Two Integers' },
  },
];


