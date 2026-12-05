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

// an invisible marker over a bar or box: a callout pinned to it slides when it moves, where re-pinning would jump
const pin = (key, x, h, o = {}) => B(key, x, 0, { h: Math.max(0.12, h), ghost: true, ...o }); // as tall as bars() draws it
// a frame with a heading for the step card ("The setup", "Step 2 · …"); o can add ms / flow / hold
const titled = (title, f, o = {}) => ({ ...f, title, ...o });

// ---------- poisoned wine (bits) ----------
function wineFrames() {
  const bin = (n) => n.toString(2).padStart(3, '0');
  const bottles = (m = () => null) => range(8).map((i) => B(`w${i}`, i * 1.2, 0, { w: 0.7, d: 0.7, h: 1.3, hatch: 'uv', top: bin(i), ...m(i) }));
  const rats = (m = () => null) => range(3).map((k) => B(`r${k}`, 1.6 + k * 2.4, 3.2, { w: 1.4, d: 0.9, h: 0.7, hatch: 'acid', face: `R${k + 1}`, ...m(k) }));
  const sip = (k) =>
    titled(
      `Step ${k + 2} · Rat R${k + 1} tests bit ${k}`,
      F(
        `R${k + 1} drinks a drop from every bottle whose bit ${k} is 1 (bit 0 is the rightmost digit): bottles ${range(8).filter((i) => (i >> k) & 1).join(', ')}.`,
        [...bottles((i) => ((i >> k) & 1 ? { hot: true } : { fade: 0.35 })), ...rats((j) => (j === k ? { hot: true, fx: 'glow' } : null))],
        [],
        range(8).filter((i) => (i >> k) & 1).map((i) => ({ from: `r${k}`, to: `w${i}` })),
      ),
    );
  const dead = (k) => (k === 1 ? null : { hot: 'bad', h: 0.25 });
  const bits = [C('a', 'r2', 'dead → 1', { hot: true }), C('b', 'r1', 'alive → 0', { dy: -110 }), C('c', 'r0', 'dead → 1', { hot: true })];
  const num = (m) => bottles((i) => ({ top: i, ...m(i) }));
  return [
    titled('The setup', F('A small copy of the puzzle: 8 bottles numbered 0 to 7, one of them poisoned, and 3 rats, R1, R2 and R3. The real puzzle, 1,000 bottles and 10 rats, works the same way.', [...num(() => null), ...rats()], [C('b', 'w0', 'bottle 0'), C('r', 'r0', 'rat R1')])),
    titled('The catch', F('The poison kills only after one hour, and you have just one hour. So there is no time to test bottles one after another: every rat drinks at the start, and you read the answer once.', [...num(() => null), ...rats()], [C('t', 'r1', 'one hour, one round', { bad: true })])),
    titled('The goal', F('After the hour, all you see is which rats are dead. From that alone, name the poisoned bottle.', [...num(() => null), ...rats()], [C('q', 'w4', 'which bottle?', { hot: true })])),
    titled('The key idea', F('Each rat ends up dead or alive: one yes/no answer, a bit. 3 rats give 2 × 2 × 2 = 8 patterns, one for each bottle. So give every bottle its own pattern: its number in binary.', [...bottles(), ...rats()])),
    titled('Step 1 · Write the numbers in binary', F('Each label is now the bottle number in binary. Bottle 5 is 101: bit 2 = 1, bit 1 = 0, bit 0 = 1 (4 + 0 + 1 = 5).', [...bottles((i) => (i === 5 ? { hot: true } : null)), ...rats()], [C('f', 'w5', 'bottle 5 = 101', { hot: true })])),
    sip(0),
    sip(1),
    sip(2),
    // the hour passes as one slow motion: the poisoned rats sink while the clock runs
    titled('Step 5 · Wait one hour', F('An hour later R1 and R3 are dead and R2 is alive. Dead means bit 1, alive means bit 0.', [...bottles(), ...rats(dead)], bits), { ms: 2400, flow: true }),
    titled('Step 6 · Read the bits', F('Read the rats from R3 down to R1: dead, alive, dead = 1 0 1.', [...bottles(), ...rats(dead)], bits)),
    titled('The answer: bottle 5', F('101 in binary is 4 + 0 + 1 = 5, so bottle 5 is poisoned.', [...bottles((i) => (i === 5 ? { hot: 'bad', fx: 'sparkle' } : { fade: 0.4 })), ...rats(dead)], [C('p', 'w5', 'poison: bottle 5', { bad: true })])),
    titled('Check', F('Only bottle 5 was drunk by R1 and R3 but not R2. Every other bottle has a different pattern, so it would have killed a different set of rats.', [...bottles((i) => (i === 5 ? { hot: 'bad' } : { fade: 0.4 })), ...rats(dead)], [C('p', 'w5', '101 ✓', { bad: true })], [{ from: 'r0', to: 'w5' }, { from: 'r2', to: 'w5' }])),
    titled('Why 10 rats for 1,000 bottles', F('10 rats give 2¹⁰ = 1,024 patterns, enough for 1,000 bottles. 9 rats give only 512, too few, so 10 is the least that works.', [...bottles(), ...rats()], [C('n', 'r1', '2¹⁰ = 1,024 ≥ 1,000', { hot: true })])),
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
  const ends = [C('t', 'f100', 'floor 100'), C('b', 'f1', 'floor 1', { dy: 40 })];
  const out = [
    titled('The setup', F('A 100-floor building and 2 identical eggs. Somewhere there is a floor F: an egg dropped from F or below survives, and from any floor above F it breaks. F could be 0 (every drop breaks) or 100.', [...floors(), egg(1, 1), egg(2, 1)], ends)),
    titled('The rules', F('A surviving egg can be dropped again; a broken egg is gone. You choose each next floor after seeing what happened.', [...floors(), egg(1, 1), egg(2, 1)], ends)),
    titled('The catch', F('With only one egg left you must climb one floor at a time (1, 2, 3, …): if you skip a floor and the egg breaks, that floor stays unknown. One egg could need 100 drops.', [...floors((f) => (f <= 12 ? { hot: true } : null)), egg(1, 1, { fade: 0 }), egg(2, 12, { hot: true })], [C('c', 'e2', '1 egg: up to 100 drops', { bad: true })])),
    titled('The goal', F('Find F for certain, with as few drops as possible in the worst case (whatever F turns out to be).', [...floors(), egg(1, 1), egg(2, 1)], [C('g', 'f50', 'F = ?', { hot: true })])),
    titled('The key idea', F('Egg 1 jumps ahead; when it breaks, egg 2 walks the floors in between. Make each jump one floor shorter than the last, so every outcome costs the same: 14 + 13 + … + 1 = 105 ≥ 100 floors, so 14 drops.', [...floors((f) => (jumps.includes(f) ? { hot: true } : null)), egg(1, 1), egg(2, 1)], [C('k', 'f14', 'first jump: 14')])),
  ];
  for (let j = 0; j < 4; j++) {
    const f = jumps[j];
    safe.add(f);
    // each drop climbs at an even pace with the floor counting up, and the jumps run on one after another
    out.push(titled(`Step ${j + 1} · Drop egg 1 from floor ${f}`, F(`Egg 1 survives, so F ≥ ${f}. The next jump is ${jumps[j + 1] - f} floors, to floor ${jumps[j + 1]}.`, [...floors(mark), egg(1, f, { hot: true }), egg(2, 1)], [C('e', 'e1', 'floor {n}: safe', { n: f })]), { ms: 2000, flow: true }));
  }
  out.push(titled('Step 5 · Drop egg 1 from floor 60', F('Egg 1 breaks. So F is between 50 and 59. Egg 2 must test 51, 52, … one at a time, from the bottom.', [...floors((f) => (f === 60 ? { hot: 'bad' } : mark(f))), egg(1, 60, { hot: 'bad', fade: 0.3 }), egg(2, 51)], [C('e', 'e1', 'floor {n}: breaks!', { n: 60, bad: true }), C('w', 'e2', 'egg 2: floor {n}', { n: 51, dx: -80, dy: -40 })]), { ms: 1500, flow: true }));
  for (let f = 51; f <= 57; f++) safe.add(f);
  out.push(titled('Step 6 · Egg 2 walks up', F('Egg 2 survives floors 51 to 57 and breaks at 58.', [...floors((f) => (f >= 58 && f <= 60 ? { hot: 'bad' } : mark(f))), egg(1, 60, { fade: 0 }), egg(2, 58, { hot: 'bad' })], [C('w', 'e2', 'egg 2: floor {n}', { n: 58, dx: -80, dy: -40 })]), { ms: 3200, flow: true }));
  const found = B('found', -1.1, 0.45, { z: 56 * k, w: 0.5, d: 0.5, h: 0.5, ghost: true, fx: 'sparkle' });
  out.push(titled('The answer: F = 57', F('57 survived and 58 broke, so F = 57. That took 5 drops of egg 1 and 8 of egg 2: 13 drops.', [...floors((f) => (f >= 58 && f <= 60 ? { hot: 'bad' } : mark(f))), egg(2, 58, { hot: 'bad' }), found], [C('e', 'f57', 'F = 57', { hot: true })])));
  out.push(titled('Check: never more than 14', F('If egg 1 breaks on its k-th drop, the gap below holds 14 − k untested floors, so egg 2 needs at most 14 − k more drops: k + (14 − k) = 14 in every case.', floors((f) => (jumps.includes(f) ? { hot: true } : null)), [C('c', 'f60', 'k + (14 − k) = 14')])));
  out.push(titled('Why 14 is the least', F('With 13 drops the best plan covers only 13 + 12 + … + 1 = 91 floors, fewer than 100. In DP terms: e eggs and m drops cover cover(e−1, m−1) + cover(e, m−1) + 1 floors.', floors(() => ({ tint: 'good' })), [C('e', 'f100', '14 drops cover 105 ≥ 100', { hot: true })])));
  return out;
}

// ---------- three switches ----------
function switchFrames() {
  const sw = (m = () => null) => range(3).map((i) => B(`s${i}`, i * 2, 0, { w: 1, d: 0.6, h: 0.5, hatch: 'uv', face: `S${i + 1}`, ...m(i) }));
  const bulbs = (m = () => null) => range(3).map((i) => B(`l${i}`, i * 2, 4, { w: 1.4, d: 1.4, h: 1, hatch: 'ice', top: '?', ...m(i) }));
  const shown = (i) => [{ top: 'warm', tint: 'plasma' }, { top: 'lit', hot: true, tint: 'volt', fx: 'glow' }, { top: 'cold', tint: 'ice' }][i];
  const room = [C('o', 's1', 'outside: switches'), C('i', 'l1', 'inside: bulbs')];
  return [
    titled('The setup', F('Three switches, S1, S2 and S3, outside a closed room; three bulbs inside. Each switch turns on one bulb, but from outside you cannot see which.', [...sw(), ...bulbs()], room)),
    titled('The catch', F('You may go into the room only once. A bulb is either lit or dark, which splits the bulbs into just two groups, but you need to tell three switches apart.', [...sw(), ...bulbs()], [C('c', 'l1', 'lit or dark: only 2 signals', { bad: true, dx: 50 })])),
    titled('The goal', F('Work out which switch controls which bulb, with a single visit to the room.', [...sw(), ...bulbs()], [C('g', 'l1', 'S? S? S?', { hot: true })])),
    titled('The key idea', F('A bulb that has been on for a while is hot, and stays warm for a few minutes after it is switched off. So a bulb can show three states: lit, dark and warm, or dark and cold.', [...sw(), ...bulbs()], [C('k', 'l0', 'heat is a 3rd signal', { hot: true, dx: 50 })])),
    titled('Step 1 · Turn S1 on', F('Switch S1 on and leave S2 and S3 off.', [...sw((i) => (i === 0 ? { hot: true } : null)), ...bulbs()], [C('t', 's0', 'on for {n} min', { n: 0 })])),
    titled('Step 2 · Wait ten minutes', F('Ten minutes is long enough for S1’s bulb to get hot.', [...sw((i) => (i === 0 ? { hot: true, fx: 'glow' } : null)), ...bulbs()], [C('t', 's0', 'on for {n} min', { n: 10 })]), { ms: 3000, flow: true }),
    titled('Step 3 · S1 off, S2 on, go in', F('Switch S1 off, switch S2 on, and walk into the room straight away, before S1’s bulb cools.', [...sw((i) => (i === 1 ? { hot: true } : null)), ...bulbs()], [C('t', 's1', 'on now')])),
    titled('Step 4 · Look, then touch', F('Inside, one bulb is lit. Of the two dark ones, touch them: one is warm, one is cold.', [...sw((i) => (i === 1 ? { hot: true } : null)), ...bulbs(shown)])),
    titled('The answer', F('Lit bulb = S2 (it is on now). Dark and warm = S1 (it was on, then off). Dark and cold = S3 (never on).', [...sw((i) => (i === 1 ? { hot: true } : null)), ...bulbs((i) => ({ ...shown(i), fx: 'sparkle' }))], [C('a', 'l0', 'S1'), C('b', 'l1', 'S2', { hot: true }), C('c', 'l2', 'S3')])),
    titled('Check', F('Each switch left a different trace: on now, on earlier, never on. Three different states for three bulbs, so one visit settles all three.', [...sw(), ...bulbs(shown)], [C('a', 'l0', 'on earlier'), C('b', 'l1', 'on now', { hot: true, dy: -120 }), C('c', 'l2', 'never on')])),
  ];
}

// ---------- bridge and torch (greedy) ----------
function bridgeFrames() {
  const T = [1, 2, 7, 10];
  const steps = [
    [[1, 2], 'Step 1 · 1 and 2 cross', 'The two fastest go first, so a fast person is waiting on the far side.', 2],
    [[1], 'Step 2 · 1 brings the torch back', 'The fastest walks the torch back.', 1],
    [[7, 10], 'Step 3 · 7 and 10 cross together', 'The two slowest cross as a pair, so the 7 minutes hide inside the 10.', 10],
    [[2], 'Step 4 · 2 brings the torch back', '2 was waiting on the far side, so 2 returns with the torch.', 2],
    [[1, 2], 'Step 5 · 1 and 2 cross again', 'The last trip: everyone is over.', 2],
  ];
  const side = { 1: 0, 2: 0, 7: 0, 10: 0 };
  let torch = 0;
  let total = 0;
  const scene = (hot = [], fx) => [
    B('river', 2.2, -0.6, { w: 3.2, d: 5.6, h: 0.05, hatch: 'ice', fade: 0.5 }),
    ...T.map((t, i) => B(`p${t}`, side[t] ? 6 : 0, i * 1.3, { w: 1, d: 0.9, h: 1.3, hatch: 'plasma', top: t, hot: hot.includes(t) || undefined })),
    B('torch', torch ? 7.3 : -1.1, 2, { w: 0.3, d: 0.3, h: 1.8, hatch: 'volt', hot: true, fx: fx || 'fire', fxs: 0.8 }),
  ];
  const clock = (n, o = {}) => C('t', 'torch', '{n} min', { n, dx: torch ? -60 : 40, dy: -75, ...o }); // leans toward the middle of the stage
  const out = [
    titled('The setup', F('Four people at a narrow bridge, at night. Walking alone they take 1, 2, 7 and 10 minutes (the numbers on them). They have one torch.', scene(), [clock(0), C('b', 'river', 'the bridge', { dy: 60 })])),
    titled('The rules', F('At most two people on the bridge at once, walking at the slower one’s pace. Nobody crosses without the torch, so after each trip someone must carry it back.', scene(), [clock(0)])),
    titled('The catch', F('The obvious plan: 1 walks everyone over and comes back each time. That costs 10 + 1 + 7 + 1 + 2 = 21 minutes, because 7 and 10 each cross on their own.', scene([1]), [C('c', 'p1', '1 as escort: 21 min', { bad: true })])),
    titled('The goal', F('Get all four to the far side in the least total time.', scene(), [clock(0)])),
    titled('The key idea', F('Send the two slowest, 7 and 10, across together: then the 7 costs nothing extra. For that, a fast person must already be on the far side to bring the torch back.', scene([7, 10]), [clock(0)])),
  ];
  for (const [who, title, say, t] of steps) {
    for (const p of who) side[p] ^= 1;
    torch ^= 1;
    total += t;
    // each crossing walks at an even pace (longer for slower walkers) while the clock on the torch counts up
    out.push(titled(title, F(`${say} +${t} min, total ${total}.`, scene(who), [clock(total)]), { ms: 900 + t * 250, flow: true }));
  }
  out.push(titled('The answer: 17 minutes', F('Everyone is across after 2 + 1 + 10 + 2 + 2 = 17 minutes.', scene([], 'sparkle'), [clock(total, { hot: true })])));
  out.push(titled('Why it’s the best', F('Moving 7 and 10 as a pair costs 2 + 1 + 10 + 2 = 15; escorting them one by one costs 10 + 1 + 7 + 1 = 19. Pairing wins because 2 + 2 < 1 + 7, so 17 beats 21.', scene(), [clock(total, { hot: true })])));
  return out;
}

// ---------- mislabelled boxes ----------
function boxFrames() {
  const label = ['APPLES', 'ORANGES', 'MIXED'];
  const box = (m = () => null) => range(3).map((i) => B(`x${i}`, i * 3.2, 0, { w: 2.8, d: 1.4, h: 1.2, hatch: 'acid', face: label[i], top: '?', ...m(i) }));
  const fruit = B('fruit', 6.95, 0.35, { z: 1.8, w: 2.1, d: 0.6, h: 0.6, hatch: 'bad', top: 'apple' });
  const real = ['oranges', 'mixed', 'apples'];
  return [
    titled('The setup', F('Three closed boxes: one holds only apples, one only oranges, one a mix of both. Their labels say APPLES, ORANGES and MIXED.', box())),
    titled('The catch', F('Every label is wrong. So APPLES is not apples, ORANGES is not oranges, and MIXED is not mixed.', box(), [C('a', 'x0', 'not apples', { bad: true }), C('b', 'x1', 'not oranges', { bad: true }), C('c', 'x2', 'not mixed', { bad: true })])),
    titled('The goal', F('Take one fruit from one box, without looking inside, then put the right label on all three boxes.', box(), [C('g', 'x1', 'one fruit → three labels', { hot: true })])),
    titled('The key idea', F('The box labelled MIXED cannot be mixed, so it holds only one kind. One fruit from it tells you everything in it.', box((i) => (i === 2 ? { hot: true } : null)), [C('k', 'x2', 'one kind only', { hot: true })])),
    titled('Step 1 · Take a fruit from MIXED', F('Reach into the box labelled MIXED. Say you pull out an apple.', [...box((i) => (i === 2 ? { hot: true, fx: 'glow' } : null)), fruit])),
    titled('Step 2 · MIXED holds apples', F('That box holds only one kind, and it gave an apple, so it is the apples box.', box((i) => (i === 2 ? { top: 'apples', tint: 'good' } : null)), [C('s', 'x2', 'apples', { hot: true })])),
    titled('Step 3 · The ORANGES box', F('It is not oranges (its label is wrong) and not apples (that is the MIXED box), so it must be the mix.', box((i) => (i === 2 ? { top: 'apples', tint: 'good' } : i === 1 ? { top: 'mixed', tint: 'good', hot: true } : null)), [C('s', 'x1', 'not oranges, not apples → mixed', { hot: true })])),
    titled('Step 4 · The APPLES box', F('Only oranges are left, so the box labelled APPLES holds oranges.', box((i) => (i === 0 ? { top: 'oranges', tint: 'good', hot: true } : { top: real[i], tint: 'good' })), [C('s', 'x0', 'oranges', { hot: true })])),
    titled('The answer', F('APPLES holds oranges, ORANGES holds the mix, MIXED holds apples. (Had you drawn an orange, swap apples and oranges throughout.)', box((i) => ({ top: real[i], tint: 'good', fx: 'sparkle' })))),
    titled('Check', F('Every box now has a label different from its old one, as the rules say. Any other box would not work: an orange from APPLES could be from the oranges box or the mix.', box((i) => ({ top: real[i], tint: 'good' })), [C('c', 'x0', 'why not this box? 2 options', { bad: true, dx: 70 })])),
  ];
}

// ---------- water jugs (BFS over states) ----------
const jug = (n, cap, l, x, o = {}) => [B(`w${n}`, x + 0.1, 0.1, { w: 1.4, d: 1.4, h: Math.max(0.04, l * 0.55), hatch: 'ice', tint: 'ice', fx: l ? 'ripple' : undefined }), B(`g${n}`, x, 0, { w: 1.6, d: 1.6, h: cap * 0.55, hatch: 'uv', fade: 0.22, ...o })];
// [blocks, callouts] for a 3-litre jug holding a and a 5-litre jug holding b
const jugWorld = ([a, b]) => [[...jug('a', 3, a, 0), ...jug('b', 5, b, 3, b === 4 ? { fx: 'sparkle' } : {})], [C('a', 'ga', '{n} / 3 L', { n: a, dy: -30 }), C('b', 'gb', '{n} / 5 L', { n: b, dy: -70, hot: b === 4 })]];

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
  const act = ([a, b], [c, d]) => {
    if (c === 3 && b === d) return 'Fill the 3-litre jug';
    if (d === 5 && a === c) return 'Fill the 5-litre jug';
    if (c === 0 && b === d) return 'Empty the 3-litre jug';
    if (d === 0 && a === c) return 'Empty the 5-litre jug';
    return c > a ? 'Pour the 5 into the 3' : 'Pour the 3 into the 5';
  };
  const n = path.length - 1;
  const [b0, c0] = jugWorld([0, 0]);
  const out = [
    titled('The setup', F('A 3-litre jug and a 5-litre jug, both empty, and a tap with as much water as you like.', b0, c0)),
    titled('The rules', F('The jugs have no markings. So a move can only fill a jug to the top, empty it, or pour one into the other until the first is empty or the second is full.', b0, c0)),
    titled('The goal', F('Get exactly 4 litres in the 5-litre jug, in as few moves as possible.', b0, [...c0, C('g', 'gb', 'goal: 4 L', { hot: true, dx: -20, dy: -110 })])),
    titled('The key idea', F('Write the state as (litres in the 3, litres in the 5). A breadth-first search tries every 1-move state, then every 2-move state, and so on, so the first time it reaches 4 litres is a shortest way.', b0, c0)),
  ];
  // every fill, empty and pour runs at an even pace, the litres counting as the water moves
  for (let i = 1; i <= n; i++) {
    const [a, b] = path[i];
    out.push(titled(`Step ${i} · ${act(path[i - 1], path[i])}`, F(`${act(path[i - 1], path[i])}. Now the 3-litre jug holds ${a} L and the 5-litre jug ${b} L.`, ...jugWorld(path[i])), { ms: 1800, flow: true }));
  }
  const [bn, cn] = jugWorld(path[n]);
  out.push(titled(`The answer: ${n} moves`, F(`${path.slice(1).map((s, i) => act(path[i], s).toLowerCase()).join(', ')}: 4 litres in the 5-litre jug.`.replace(/^./, (c) => c.toUpperCase()), bn, cn)));
  out.push(titled('Check', F(`The 5-litre jug now holds exactly 4 litres, after ${n} moves, and BFS tried every shorter sequence first. It is possible at all because 3 and 5 share no factor (gcd = 1), so any whole number of litres up to 5 can be made.`, bn, cn)));
  return out;
}

// ---------- 25 horses ----------
function horseFrames() {
  const G = 'ABCDE';
  const all = (fn) => range(5).flatMap((g) => range(5).map((r) => B(`h${g}${r}`, r * 1.2, g * 1.3, { w: 0.9, d: 0.9, h: 0.8, hatch: 'acid', top: '?', ...fn(g, r) })));
  const name = (g, r) => `${G[g]}${r + 1}`;
  const alive = (g, r) => g + r <= 2; // A1–A3, B1–B2, C1
  const named = (fn = () => ({})) => all((g, r) => ({ top: name(g, r), ...fn(g, r) }));
  return [
    titled('The setup', F('25 horses and a track that fits 5 at a time. There is no stopwatch: a race only tells you the finishing order of its 5 horses.', all(() => ({})))),
    titled('The catch', F('Times from different races cannot be compared, so the winner of one race might still be slower than the 2nd place of another.', all(() => ({})), [C('c', 'h22', 'only order, no times', { bad: true })])),
    titled('The goal', F('Find the fastest, 2nd-fastest and 3rd-fastest horses, with as few races as possible.', all(() => ({})), [C('g', 'h22', 'top 3 = ?', { hot: true })])),
    titled('The key idea', F('Every horse must race at least once. Then race the winners to rank the groups, and drop every horse that already has 3 horses known to be faster.', all(() => ({})))),
    titled('Step 1 · Races 1 to 5', F('Split the horses into 5 groups and race each group. Each row is a group; the column is the place inside its group (1 = won).', named())),
    titled('Step 2 · Race 6: the winners', F('Race the five group winners. Name the groups A to E by how their winner finished, so A1 won race 6: A1 is the fastest horse of all.', named((g, r) => ({ hot: r === 0 || undefined, fx: g + r === 0 ? 'sparkle' : undefined })), [C('a', 'h00', 'A1: fastest', { hot: true })])),
    titled('Step 3 · Rule horses out', F('A horse with 3 horses known to be faster cannot be top 3. D1 and E1 lost to A1, B1 and C1, so groups D and E are out; so are C2 (behind C1, B1, A1), B3 and A4.', named((g, r) => ({ fade: alive(g, r) ? 1 : 0.2, tint: g + r === 0 ? 'good' : undefined })))),
    titled('Step 4 · Race 7', F('Only A2, A3, B1, B2 and C1 can be 2nd or 3rd: exactly 5 horses, one race. Its top two are 2nd and 3rd overall.', named((g, r) => ({ fade: alive(g, r) ? 1 : 0.2, hot: alive(g, r) && g + r > 0 ? true : undefined, tint: g + r === 0 ? 'good' : undefined, fx: alive(g, r) && g + r > 0 ? 'glow' : undefined })))),
    titled('The answer: 7 races', F('A1 is 1st; the winner and runner-up of race 7 are 2nd and 3rd. 5 + 1 + 1 = 7 races.', named((g, r) => ({ fade: alive(g, r) ? 1 : 0.2, tint: alive(g, r) ? 'good' : undefined, fx: g + r === 0 ? 'sparkle' : undefined })))),
    titled('Why not 6', F('After 6 races, A2, A3, B1, B2 and C1 have never been compared with each other in one race, and any two of them could be 2nd and 3rd. So a 7th race is needed.', named((g, r) => ({ fade: alive(g, r) ? 1 : 0.2 })), [C('w', 'h10', 'B1 vs A2? unknown')])),
  ];
}

// ---------- 100 prisoners (cycles) ----------
function prisonerFrames() {
  const p = [2, 0, 1, 5, 3, 7, 9, 4, 6, 8]; // box i holds p[i]; cycles (0 2 1) (3 5 7 4) (6 9 8)
  const opened = new Set();
  const box = (m = () => null) => range(10).map((i) => B(`x${i}`, (i % 5) * 1.4, Math.floor(i / 5) * 1.6, { w: 1, d: 1, h: 0.8, hatch: 'uv', face: `#${i}`, top: opened.has(i) ? p[i] : '?', ...m(i) }));
  // prisoner 4, a glowing marker that walks from box to box (ms on each frame below)
  const me = (i, o = {}) => B('me', (i % 5) * 1.4, Math.floor(i / 5) * 1.6, { w: 1, d: 1, h: 0.8, ghost: true, fx: 'glow', ...o });
  const out = [
    titled('The setup', F('A small copy: 10 boxes, #0 to #9, and 10 prisoners numbered 0 to 9. Each box holds one prisoner’s number, shuffled at random. (100 prisoners and 100 boxes work the same way.)', box())),
    titled('The rules', F('One at a time, each prisoner may open 5 boxes (half of them) looking for their own number. The boxes are closed again after each prisoner, and nobody can pass on any message.', box())),
    titled('The catch', F('If even one prisoner fails, everyone loses. Opening 5 boxes at random, each prisoner succeeds with chance 1/2, so all ten succeed with (1/2)¹⁰ ≈ 0.1%.', box(), [C('c', 'x2', 'random: 0.1%', { bad: true })])),
    titled('The goal', F('Agree on a way to open boxes, before anyone starts, that makes “everyone finds their number” as likely as possible.', box())),
    titled('The key idea', F('Start at the box with your own number. Open the box named by the number you find, and keep going. The numbers form loops, and you are walking the loop that holds your own number.', box())),
  ];
  const links = [];
  for (let i = 4, n = 1; ; n++) {
    opened.add(i);
    if (p[i] === 4) {
      out.push(titled(`Step ${n} · Box #${i}: found it`, F(`Box #${i} holds 4: prisoner 4 found their number in ${n} opens, well within 5. The path closed a loop back to #4.`, [...box((j) => (j === i ? { hot: true, tint: 'good' } : null)), me(i, { fx: 'sparkle' })], [C('f', `x${i}`, 'found 4!', { hot: true })], [...links]), { ms: 1100 }));
      break;
    }
    out.push(titled(`Step ${n} · Open box #${i}`, F(`${n === 1 ? 'Prisoner 4 starts at box #4. ' : ''}Box #${i} holds ${p[i]}, so open box #${p[i]} next.`, [...box((j) => (j === i ? { hot: true } : null)), me(i)], [], [...links]), { ms: 1100 }));
    links.push({ from: `x${i}`, to: `x${p[i]}` });
    i = p[i];
  }
  const cyc = ['acid', 'acid', 'acid', 'plasma', 'plasma', 'plasma', 'ice', 'plasma', 'ice', 'ice'];
  range(10).forEach((i) => opened.add(i));
  const loops = range(10).map((i) => ({ from: `x${i}`, to: `x${p[i]}` }));
  out.push(titled('The loops', F('Draw an arrow from every box to the box its number names. The 10 boxes split into loops: here of length 3, 4 and 3 (one colour each).', box((i) => ({ hatch: cyc[i], tint: cyc[i] })), [], loops)));
  out.push(titled('The answer', F('Each prisoner walks their own loop, so everyone succeeds exactly when no loop is longer than 5. Here the longest is 4: all ten go free.', box((i) => ({ hatch: cyc[i], tint: cyc[i], fx: i === 3 ? 'sparkle' : undefined })), [C('l', 'x3', 'longest loop: 4 ≤ 5', { hot: true })], loops)));
  out.push(titled('How likely is that?', F('For 100 prisoners opening 50 boxes each, no loop is longer than 50 about 31% of the time (1 − ln 2), against (1/2)¹⁰⁰ for random guessing.', box((i) => ({ hatch: cyc[i], tint: cyc[i] })), [C('p', 'x2', '≈ 31% vs ≈ 0%', { hot: true })], loops)));
  return out;
}

// ---------- missing number ----------
function missingFrames() {
  const a = [3, 7, 1, 8, 2, 6, 4];
  const out = [
    titled('The setup', F('An array of 7 numbers: every number from 1 to 8 except one, in any order.', bars(a), [C('n', 'b3', 'n = 8')])),
    titled('The rules', F('Use one pass and only O(1) extra memory: a few variables, no sorting and no “seen” table.', bars(a))),
    titled('The goal', F('Find the one number from 1 to 8 that is not in the array.', bars(a), [C('g', 'b6', 'missing = ?', { hot: true })])),
    titled('The key idea', F('You know what 1 + 2 + … + 8 adds up to: n(n+1)/2 = 8 × 9 / 2 = 36. The array’s sum falls short of 36 by exactly the missing number.', bars(a), [C('k', 'b3', 'should total 36', { hot: true })])),
  ];
  let s = 0;
  a.forEach((v, i) => {
    s += v;
    out.push(titled(`Step ${i + 1} · Add ${v}`, F(`Running sum: ${s - v} + ${v} = ${s}.`, [...bars(a, 0.42, (j) => (j < i ? { tint: 'good' } : j === i ? { hot: true } : null)), pin('at', i * 1.15, v * 0.42)], [C('s', 'at', 'sum {n}', { n: s })]), { ms: 1100, flow: true }));
  });
  const gap = (o = {}) => B('gap', 7 * 1.15 + 0.4, 0, { h: 5 * 0.42, top: 5, hot: 'bad', fade: 0.55, ...o });
  out.push(titled('The answer: 5', F(`The array adds up to ${s}. 36 − ${s} = ${36 - s}, so ${36 - s} is missing.`, [...bars(a, 0.42, () => ({ tint: 'good' })), gap({ fx: 'sparkle' })], [C('m', 'gap', '36 − 31 = 5', { bad: true })])));
  out.push(titled('Check', F('5 is indeed the only number from 1 to 8 not in [3, 7, 1, 8, 2, 6, 4]. One pass, one variable: O(n) time, O(1) space. XOR-ing 1..n with every element also gives 5, and cannot overflow.', [...bars(a, 0.42, () => ({ tint: 'good' })), gap()], [C('m', 'gap', '5 ✓', { bad: true })])));
  return out;
}

// ---------- find the duplicate (Floyd) ----------
function duplicateFrames() {
  const a = [1, 3, 4, 2, 2];
  const box = (m = () => null) => a.map((v, i) => B(`b${i}`, i * 1.6, 0, { w: 1, d: 1, h: 0.8, hatch: 'ice', face: `#${i}`, top: v, ...m(i) }));
  const links = a.map((v, i) => ({ from: `b${i}`, to: `b${v}` }));
  const mk = (k, i, o = {}) => pin(k, i * 1.6, 0.8, { w: 1, d: 1, ...o });
  const at = (title, sl, fa, say) => titled(title, F(say, [...box((i) => (i === sl || i === fa ? { hot: true } : null)), mk('ms', sl), mk('mf', fa, sl === fa ? { fx: 'sparkle' } : {})], [C('s', 'ms', 'slow'), C('f', 'mf', 'fast', { dy: -125, hot: true })], links), { ms: 1000 });
  const out = [
    titled('The setup', F('An array of 5 numbers, each between 1 and 4: [1, 3, 4, 2, 2]. With 5 slots and only 4 possible values, some value must repeat. The label under each box is its index.', box())),
    titled('The rules', F('You may not change the array (no sorting, no marking), and may use only O(1) extra memory.', box())),
    titled('The goal', F('Find a value that appears more than once.', box(), [C('g', 'b2', 'duplicate = ?', { hot: true })])),
    titled('The key idea', F('Read each cell as an arrow from index i to index a[i]. The duplicate has two arrows pointing into it, so following arrows from #0 runs into a loop, and the loop’s entrance is the duplicate.', box(), [C('k', 'b2', 'two arrows in', { hot: true })], links)),
    titled('The tool: two runners', F('Floyd’s method finds a loop’s entrance with two markers. Slow moves 1 arrow per step, fast moves 2. Inside a loop, fast must catch slow.', box(), [], links)),
  ];
  let slow = a[0];
  let fast = a[a[0]];
  let k = 1;
  out.push(at(`Step ${k++} · Phase 1: first move`, slow, fast, `From #0: slow follows 1 arrow to #${slow}, fast follows 2 to #${fast}.`));
  while (slow !== fast) {
    slow = a[slow];
    fast = a[a[fast]];
    out.push(at(slow === fast ? `Step ${k++} · They meet` : `Step ${k++} · Move again`, slow, fast, slow === fast ? `Both are at #${slow}, somewhere inside the loop. Phase 1 is done.` : `Slow is at #${slow}, fast at #${fast}.`));
  }
  slow = 0;
  out.push(at(`Step ${k++} · Phase 2: slow back to #0`, slow, fast, 'Put slow back at #0 and leave fast where they met. Now both move 1 arrow per step: they meet exactly at the loop’s entrance.'));
  while (slow !== fast) {
    slow = a[slow];
    fast = a[fast];
    out.push(slow === fast ? at('The answer: 2', slow, fast, `They meet at #${slow}, the loop's entrance: the duplicate is ${slow}. Check: a[3] = a[4] = 2 ✓. O(n) time, O(1) space, array untouched.`) : at(`Step ${k++} · One step each`, slow, fast, `Slow is at #${slow}, fast at #${fast}.`));
  }
  return out;
}

// ---------- peak element (binary search) ----------
function peakFrames() {
  const a = [1, 2, 1, 3, 5, 6, 4];
  let lo = 0;
  let hi = a.length - 1;
  const view = (say, mid, extra = []) => ({
    ...F(say, [...bars(a, 0.42, (i) => (i < lo || i > hi ? { fade: 0.25 } : i === mid ? { hot: true } : null)), pin('pl', lo * 1.15, a[lo] * 0.42), pin('ph', hi * 1.15, a[hi] * 0.42), ...(mid != null ? [pin('pm', mid * 1.15, a[mid] * 0.42, lo === hi ? { fx: 'sparkle' } : {})] : [])], [
      C('l', 'pl', 'lo', { dx: -30 }),
      C('h', 'ph', 'hi', { dx: 30 }),
      ...(mid != null && mid !== lo && mid !== hi ? [C('m', 'pm', 'mid', { hot: true })] : []),
      ...extra,
    ]),
    ms: 1000,
  });
  const plain = (say, extra = []) => F(say, bars(a), extra);
  const out = [
    titled('The setup', plain('An array where neighbours are never equal: [1, 2, 1, 3, 5, 6, 4], indexes 0 to 6.')),
    titled('The rules', plain('A peak is bigger than both its neighbours. Outside both ends counts as −∞, so an end can be a peak. If there are several peaks, any one will do.', [C('p', 'b1', 'peak'), C('q', 'b5', 'peak')])),
    titled('The goal', plain('Find the index of any peak in O(log n) steps, without scanning every element.')),
    titled('The key idea', view('Compare a[mid] with its right neighbour. If the slope goes up, walking uphill to the right must reach a peak; if it goes down, a peak is at mid or to its left. Either way, keep half.')),
  ];
  let k = 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const down = a[mid] > a[mid + 1];
    out.push(titled(`Step ${k++} · Look at mid = ${mid}`, view(`lo = ${lo}, hi = ${hi}, mid = ${mid}. a[${mid}] = ${a[mid]} ${down ? '>' : '<'} a[${mid + 1}] = ${a[mid + 1]}: the slope goes ${down ? 'down, so a peak is at mid or to its left: hi = mid' : 'up, so a peak is to the right: lo = mid + 1'}.`, mid)));
    if (down) hi = mid;
    else lo = mid + 1;
  }
  out.push(titled(`The answer: index ${lo}`, view(`lo = hi = ${lo}: only one index is left, and a[${lo}] = ${a[lo]} is a peak. ${k - 1} comparisons for ${a.length} elements: O(log n).`, lo)));
  out.push(titled('Check', view(`a[${lo}] = ${a[lo]} is bigger than ${a[lo - 1]} on its left and ${a[lo + 1]} on its right ✓. Index 1 (value 2) is also a peak; the search may return either.`, lo)));
  return out;
}

// ---------- largest rectangle in a histogram (monotonic stack) ----------
function histogramFrames() {
  const a = [2, 1, 5, 6, 2, 3];
  const st = [];
  let best = 0;
  let bestSpan = null;
  const view = (say, span, cur, extra = []) =>
    F(
      say,
      [
        ...bars(a, 0.42, (i) => (span && i >= span[0] && i <= span[1] ? { hot: true } : st.includes(i) ? { tint: 'uv' } : null)),
        ...(span ? [B('area', span[0] * 1.15, 1.05, { w: (span[1] - span[0]) * 1.15 + 0.9, d: 0.3, h: span[2] * 0.42, hatch: 'volt', fade: 0.6 })] : []),
      ],
      [...(cur != null && cur < a.length ? [C('i', `b${cur}`, `i = ${cur}`, { dx: 30, dy: -50 })] : []), ...extra],
    );
  const done = (f) => ({ ...f, blocks: f.blocks.map((b) => (b.key === 'area' ? { ...b, fx: 'sparkle' } : b)) });
  const out = [
    titled('The setup', view('A histogram: 6 bars, each 1 wide, with heights [2, 1, 5, 6, 2, 3] standing side by side.')),
    titled('The rules', view('A rectangle stands on the ground and covers a run of neighbouring bars. It can be no taller than the shortest bar it covers. Here: all 6 bars at height 1 give area 6.', [0, 5, 1])),
    titled('The goal', view('Find the largest area any such rectangle can have.')),
    titled('The key idea', view('The best rectangle is as tall as one of its bars, and stretches left and right until a shorter bar stops it. A stack of bars with rising heights (tinted) finds those stopping bars in one pass.')),
  ];
  let k = 1;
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
      const why = i === a.length ? 'The end of the array acts as a bar of height 0, so every bar left on the stack is popped.' : `Bar ${i} (height ${a[i]}) is lower than bar ${j} (height ${a[j]}), so bar ${j} can stretch no further right.`;
      out.push(titled(`Step ${k++} · Pop bar ${j}`, view(`${why} Bar ${j} spans bars ${left} to ${i - 1}: ${a[j]} × ${i - left} = ${area}. Best so far: ${best}.`, [left, i - 1, a[j]], i)));
    }
    if (i < a.length) st.push(i);
  }
  out.push(titled(`The answer: ${best}`, done(view(`Largest rectangle: ${best}, height ${bestSpan[2]} across bars ${bestSpan[0]} to ${bestSpan[1]}. Check: ${bestSpan[2]} × ${bestSpan[1] - bestSpan[0] + 1} = ${best}, and both bars are at least ${bestSpan[2]} tall. Every bar is pushed and popped once: O(n).`, bestSpan))));
  return out;
}

// ---------- container with most water (two pointers) ----------
function containerFrames() {
  const a = [1, 8, 6, 2, 5, 4, 8, 3, 7];
  let l = 0;
  let r = a.length - 1;
  let best = 0;
  let bestAt = null;
  const water = (L, R, o = {}) => B('water', L * 1.15 + 0.9, 1, { w: Math.max(0.1, (R - L) * 1.15 - 0.9), d: 0.4, h: Math.min(a[L], a[R]) * 0.32, hatch: 'ice', tint: 'ice', fade: 0.55, fx: 'ripple', fxs: 0.8, ...o });
  const out = [
    titled('The setup', F('9 vertical lines on the x-axis, 1 unit apart, with heights [1, 8, 6, 2, 5, 4, 8, 3, 7].', bars(a, 0.32))),
    titled('The rules', F('Pick two lines: with the ground between them they make a container. Water fills up to the shorter line, so it holds width × shorter height. Lines 0 and 8: 8 × 1 = 8.', [...bars(a, 0.32, (i) => (i === 0 || i === 8 ? { hot: true } : null)), water(0, 8)], [C('a', 'water', '8 × 1 = 8', { dy: -100 })])),
    titled('The goal', F('Find the most water any two lines can hold, without trying all 36 pairs.', bars(a, 0.32))),
    titled('The key idea', F('Start with the widest pair, the two ends. Moving inward always loses width. The shorter line limits the height, and any pair it forms further in is narrower and no taller, so it can never do better: move it inward.', bars(a, 0.32, (i) => (i === 0 ? { hot: 'bad' } : null)), [C('k', 'b0', 'shorter: drop it', { bad: true, dx: 50 })])),
  ];
  let k = 1;
  while (l < r) {
    const h = Math.min(a[l], a[r]);
    if (h * (r - l) > best) {
      best = h * (r - l);
      bestAt = [l, r];
    }
    out.push(
      titled(`Step ${k++} · l = ${l}, r = ${r}`, F(
        `Width ${r - l} × height ${h} = ${h * (r - l)}. Best so far: ${best}. Line ${a[l] < a[r] ? `l (${a[l]})` : `r (${a[r]})`} is shorter${a[l] === a[r] ? ' or equal' : ''}, so move it inward.`,
        [...bars(a, 0.32, (i) => (i === l || i === r ? { hot: true } : i < l || i > r ? { fade: 0.3 } : null)), water(l, r), pin('pl', l * 1.15, a[l] * 0.32), pin('pr', r * 1.15, a[r] * 0.32), pin('pa', a.length * 1.15 + 0.6, 0.4)],
        [C('l', 'pl', 'l', { dx: -20 }), C('r', 'pr', 'r', { dx: 20 }), C('a', 'pa', 'area {n}', { n: h * (r - l), hot: h * (r - l) === best })],
      ), { ms: 1000 }),
    );
    if (a[l] < a[r]) l++;
    else r--;
  }
  const [L, R] = bestAt;
  out.push(titled(`The answer: ${best}`, F(`The pointers met. Most water: ${best}, from lines ${L} and ${R} (heights ${a[L]} and ${a[R]}): width ${R - L} × height ${Math.min(a[L], a[R])}. One pass, O(n).`, [...bars(a, 0.32, (i) => (i === L || i === R ? { hot: true } : null)), water(L, R, { fx: 'sparkle' })], [C('a', 'water', `${R - L} × ${Math.min(a[L], a[R])} = ${best}`, { dy: -100, hot: true })])));
  return out;
}

// ---------- search in a rotated sorted array ----------
function rotatedFrames() {
  const a = [4, 5, 6, 7, 0, 1, 2];
  const t = 0;
  let lo = 0;
  let hi = a.length - 1;
  const view = (say, mid, found) => ({
    ...F(say, [...bars(a, 0.42, (i) => (i < lo || i > hi ? { fade: 0.25 } : i === mid ? { hot: found || undefined, tint: found ? 'good' : 'volt' } : null)), pin('pl', lo * 1.15, a[lo] * 0.42), pin('ph', hi * 1.15, a[hi] * 0.42), ...(mid != null ? [pin('pm', mid * 1.15, a[mid] * 0.42, found ? { fx: 'sparkle' } : {})] : [])], [
      C('l', 'pl', 'lo', { dx: -30 }),
      C('h', 'ph', 'hi', { dx: 30 }),
      ...(mid != null ? [C('m', 'pm', found ? 'found' : 'mid', { hot: true, dy: -92 })] : []),
    ]),
    ms: 1000,
  });
  const out = [
    titled('The setup', F('The sorted array [0, 1, 2, 4, 5, 6, 7] was rotated: its first part was moved to the end, giving [4, 5, 6, 7, 0, 1, 2]. You do not know where the cut is.', bars(a), [C('c', 'b4', 'the cut is here (hidden)', { dy: -100 })])),
    titled('The rules', F('Return the index of the target, or −1 if it is missing. All values differ. Use O(log n) steps, not a scan.', bars(a))),
    titled('The goal', F(`Find the index of the target, ${t}.`, bars(a), [C('g', 'b3', `target = ${t}`, { hot: true })])),
    titled('The key idea', view('Split at mid. The cut can be in only one half, so the other half is in sorted order. If the target lies within that sorted half’s range, search there; otherwise search the other half.')),
  ];
  let k = 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] === t) {
      out.push(titled(`The answer: index ${mid}`, view(`a[${mid}] = ${t}: found at index ${mid} after ${k} looks. Each look halved the range: 7 → 3 → 1. O(log n).`, mid, true)));
      break;
    }
    if (a[lo] <= a[mid]) {
      const inside = a[lo] <= t && t < a[mid];
      out.push(titled(`Step ${k++} · mid = ${mid}`, view(`a[${mid}] = ${a[mid]}. a[lo] = ${a[lo]} ≤ ${a[mid]}, so the left half ${a[lo]}..${a[mid]} is sorted. ${t} is ${inside ? '' : 'not '}between ${a[lo]} and ${a[mid]}, so go ${inside ? 'left' : 'right'}.`, mid)));
      if (inside) hi = mid - 1;
      else lo = mid + 1;
    } else {
      const inside = a[mid] < t && t <= a[hi];
      out.push(titled(`Step ${k++} · mid = ${mid}`, view(`a[${mid}] = ${a[mid]}. a[lo] = ${a[lo]} > ${a[mid]}, so the right half ${a[mid]}..${a[hi]} is sorted. ${t} is ${inside ? '' : 'not '}in that range, so go ${inside ? 'right' : 'left'}.`, mid)));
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
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const ring = (m = () => null) => range(n).map((i) => B(`s${i}`, ...ringAt(i, n), { w: 1.1, d: 1.1, h: 0.4 + gas[i] * 0.2, hatch: 'acid', face: `#${i}`, top: `+${gas[i]}`, ...m(i) }));
  const links = range(n).map((i) => ({ from: `s${i}`, to: `s${(i + 1) % n}` }));
  // a car drives each leg at an even pace, riding on the station tops; the tank callout rides on it and counts
  const car = (at, o = {}) => B('car', ringAt(at, n)[0] + 0.25, ringAt(at, n)[1] + 0.25, { z: 0.4 + gas[at] * 0.2, w: 0.6, d: 0.6, h: 0.45, hatch: 'plasma', ...o });
  const tank = (v, o = {}) => C('t', 'car', 'tank {n}', { n: v, ...o });
  const costs = range(n).map((i) => C(`c${i}`, `s${i}`, `cost ${cost[i]}`, { dy: i === 0 ? -84 : -44 }));
  const out = [
    S('The setup', F('Five stations in a circle, #0 to #4. The number on top is the gas you can fill there (+1 to +5). Driving on to the next station, the way the arrows point, costs the litres shown.', [...ring(), car(0)], costs, links)),
    S('The rules', F('Start at any station with an empty tank. At each station: fill up, then pay the cost of the next leg. The tank may never drop below 0.', [...ring(), car(0)], [tank(0)], links)),
    S('The catch', F('Try starting at #0: fill +1, but the leg to #1 costs 3. 1 − 3 = −2, so the car runs dry. Not every start works.', [...ring((i) => (i === 0 ? { hot: 'bad' } : null)), car(0, { hot: 'bad' })], [tank(-2, { bad: true })], links)),
    S('The goal', F('The goal: find the station to start from so the car gets all the way round. Total gas 1 + 2 + 3 + 4 + 5 = 15 and total cost 3 + 4 + 5 + 1 + 2 = 15, so at least one start works.', [...ring(), car(0)], [tank(0)], links)),
    S('The key idea', F('Drive once round with a running tank. If it drops below 0 at station i, no start from the current one up to i can work (each reaches i with no more gas), so restart at i + 1 with an empty tank.', [...ring(), car(0)], [tank(0)], links)),
  ];
  let start = 0;
  let t = 0;
  for (let i = 0; i < n; i++) {
    const before = t;
    t += gas[i] - cost[i];
    const failed = t < 0;
    const say = `Tank ${before} + ${gas[i]} − ${cost[i]} = ${t}.${failed ? ` Below 0: no start from #${start} to #${i} works, so restart at #${i + 1} with an empty tank.` : ` Still 0 or more: keep driving with start #${start}.`}`;
    out.push(S(`Step ${i + 1} · station #${i}`, F(say, [...ring((j) => (j === i ? { hot: failed ? 'bad' : true } : j === start ? { tint: 'good' } : null)), car((i + 1) % n, failed ? { hot: 'bad' } : { fx: 'glow' })], [tank(t, { bad: failed })], links), { ms: 1500, flow: true, hold: 1800 }));
    if (failed) {
      start = i + 1;
      t = 0;
    }
  }
  out.push(S(`The answer: start at #${start}`, F(`The pass ends with start = #${start}: every earlier station was ruled out, and from #${start} the tank never went below 0. Start at station ${start}.`, [...ring((j) => (j === start ? { hot: true, tint: 'good', fx: 'sparkle' } : null)), car(start)], [C('s', `s${start}`, 'start here', { hot: true, dy: -80 })], links)));
  let left = 0;
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    const b = left;
    left += gas[i] - cost[i];
    out.push(S(`Check · leg ${k + 1} of ${n}`, F(`From #${i}: tank ${b} + ${gas[i]} − ${cost[i]} = ${left}, not below 0.`, [...ring((j) => (j === i ? { hot: true } : j === start ? { tint: 'good' } : null)), car((i + 1) % n, { fx: 'glow' })], [tank(left)], links), { ms: 1300, flow: true, hold: 1200 }));
  }
  out.push(S('Check passed', F(`Back at station ${start} with ${left} litres left: the whole loop, never below 0. One pass over the stations: O(n) time.`, [...ring((j) => (j === start ? { hot: true, tint: 'good', fx: 'sparkle' } : null)), car(start)], [tank(left)], links)));
  return out;
}

// ---------- 100 doors ----------
function doorFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const open = new Array(101).fill(false);
  // k: the person whose pass is drawn (their doors marked); end: the squares glow once every pass is done
  const grid = (k = 0, end = false, mark = () => null) => range(100).map((i) => B(`d${i + 1}`, (i % 10) * 1.05, Math.floor(i / 10) * 1.05, { w: 0.9, d: 0.9, h: open[i + 1] ? 0.9 : 0.15, hatch: open[i + 1] ? 'volt' : 'uv', tint: open[i + 1] ? 'volt' : undefined, top: i + 1, hot: (k && (i + 1) % k === 0) || undefined, fx: end && open[i + 1] ? 'glow' : undefined, ...mark(i + 1) }));
  const out = [
    S('The setup', F('One hundred doors, numbered 1 to 100, all closed (flat). A raised block will mean an open door.', grid())),
    S('The rules', F('Person k toggles every k-th door: opens it if it is closed, closes it if it is open. Door 6, for example, is toggled by persons 1, 2, 3 and 6.', grid(0, false, (d) => (d === 6 ? { hot: true } : null)), [C('six', 'd6', 'toggled by 1, 2, 3, 6')])),
    S('The goal', F('The goal: after persons 1 to 100 have all passed, which doors are open, and how many?', grid())),
    S('The key idea', F('Door d is toggled once for every number that divides d. It starts closed, so it ends open only if it has an odd number of divisors.', grid())),
  ];
  const says = {
    1: 'Person 1 toggles every door: all 100 are open.',
    2: 'Person 2 toggles 2, 4, 6, …: every even door closes again.',
    3: 'Person 3 toggles 3, 6, 9, …: door 3 closes, door 6 opens again.',
    4: 'Person 4 toggles 4, 8, 12, …: door 4 opens again (persons 1, 2 and 4 touched it).',
  };
  for (let k = 1; k <= 100; k++) {
    for (let d = k; d <= 100; d += k) open[d] = !open[d];
    if (k <= 4) out.push(S(`Step ${k} · person ${k}`, F(says[k], grid(k)), { ms: 1400, flow: true, hold: 1800 }));
  }
  out.push(S('Step 5 · persons 5 to 100', F('Persons 5 to 100 do the same. Door 6 is toggled 4 times (by 1, 2, 3, 6) and ends closed; door 9 only 3 times (by 1, 3, 9) and ends open.', grid(0, false, (d) => (d === 6 || d === 9 ? { hot: true } : null)), [C('six', 'd6', '4 toggles: closed', { dx: -90 }), C('nine', 'd9', '3 toggles: open', { dx: 90, dy: 50 })]), { ms: 2200, flow: true }));
  out.push(S('Why only squares', F('Divisors come in pairs a × b = d: 12 = 1 × 12 = 2 × 6 = 3 × 4, an even count. A square has one divisor with no partner (36 = 6 × 6), so its count is odd.', grid(0, true))));
  out.push(S('The answer: 10 doors', F('The open doors are the perfect squares: 1, 4, 9, 16, 25, 36, 49, 64, 81 and 100. Ten doors.', grid(0, true), [C('a', 'd100', '10 open', { hot: true })])));
  out.push(S('Check', F('Check: 10 × 10 = 100 is the largest square up to 100, and 11 × 11 = 121 is too big, so exactly 10 doors stay open.', grid(0, true))));
  return out;
}

// ---------- Monty Hall ----------
function montyFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const door = (m = () => null) => range(3).map((i) => B(`d${i}`, i * 1.8, 0, { w: 1.5, d: 0.4, h: 1.8, hatch: 'uv', face: 'ABC'[i], top: '?', ...m(i) }));
  // one row per world (where the car really is, you picked A), and a block saying which choice wins there
  const world = (car) => range(3).map((i) => B(`w${car}${i}`, i * 1.8, 2.2 + car * 1.9, { w: 1.5, d: 0.9, h: 0.5, hatch: i === car ? 'volt' : 'ice', top: i === car ? 'car' : 'goat', hot: i === 0 || undefined }));
  const verdict = (car, fx) => B(`v${car}`, 5.6, 2.2 + car * 1.9, { w: 2.4, d: 0.9, h: 0.5, hatch: car ? 'plasma' : 'uv', hot: car > 0 || undefined, face: car ? 'switch' : 'stay', fx });
  const pick = (i) => (i === 0 ? { hot: true, fx: 'glow' } : null);
  const opened = (i) => (i === 2 ? { h: 0.3, top: 'goat', fade: 0.6 } : pick(i));
  const rows = (k, fx) => range(k).flatMap((car) => [...world(car), verdict(car, car ? fx : undefined)]);
  return [
    S('The setup', F('Three closed doors, A, B and C. Behind one is a car; behind the other two, goats. Each door is equally likely to hide the car.', door())),
    S('The rules', F('You pick a door. The host, who knows where the car is, opens one of the other two doors, and it is always a goat. Then you may switch to the last closed door.', door())),
    S('The goal', F('You pick A. After the host shows a goat, should you stay with A or switch, and how often does each choice win?', door(pick), [C('p', 'd0', 'your pick')])),
    S('The key idea', F('Your first pick is right 1/3 of the time, and the host cannot change that: he can always find a goat to show. The other two doors together hold the car 2/3 of the time.', door(pick), [C('a', 'd0', '1/3', { dy: -30 }), C('b', 'd2', 'B or C: 2/3', { dy: -100 })])),
    S('Step 1 · the host opens C', F('The host opens C: a goat. The 2/3 that belonged to "B or C" now sits on B alone, the only one of the two still closed.', door(opened), [C('a', 'd0', '1/3', { dy: -30 }), C('b', 'd1', 'B: 2/3', { dy: -100 })]), { ms: 1500, flow: true }),
    S('Step 2 · world 1: car behind A', F('Chance 1/3: the car is behind A. The host opens either goat door. Staying wins; switching loses.', [...door(pick), ...rows(1)])),
    S('Step 3 · world 2: car behind B', F('Chance 1/3: the car is behind B. The host must open C (A is yours, B has the car). Switching to B wins.', [...door(pick), ...rows(2)])),
    S('Step 4 · world 3: car behind C', F('Chance 1/3: the car is behind C. The host must open B. Switching to C wins.', [...door(pick), ...rows(3)])),
    S('The answer: switch (2/3)', F('Switching wins in 2 of the 3 equally likely worlds: a 2/3 chance. Staying wins only in world 1: 1/3. Always switch.', [...door(pick), ...rows(3, 'sparkle')])),
    S('Check', F('Check with 100 doors: you pick one, and the host opens 98 goats, leaving one other door shut. Your door is right 1 time in 100; the other door has the car the other 99 times.', [...door(pick), ...rows(3, 'sparkle')])),
  ];
}

// ---------- 12 coins ----------
// a weighing as two flow frames: the items slide onto level pans, then the beam tips (coins, balls); it rests on the tip
const weigh = (all, place, tip, left, right, tilt, mark, callouts = [], title) => [
  { ...F(place, balance(all, left, right, '=', mark)), title, ms: 1400, flow: true },
  { ...F(tip, balance(all, left, right, tilt, mark), callouts), title, ms: 900, flow: true, hold: 2400 },
];

function coinFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const all = range(12).map((i) => i + 1);
  const good = new Set();
  const m = (fake, fx = 'glow') => (n) => (n === fake ? { hot: 'bad', fx } : good.has(n) ? { tint: 'good', fade: 0.55 } : null);
  const out = [
    S('The setup', F('Twelve coins, numbered 1 to 12, and a balance with two pans. Eleven coins are genuine; one is fake and is either heavier or lighter, we do not know which.', balance(all))),
    S('The rules', F('A weighing ends one of three ways: left side down, right side down, or level. You get three weighings, and each may depend on the results so far.', balance(all))),
    S('The goal', F('Find the fake and say whether it is heavy or light, whatever happens. To follow one case, say the fake is coin 6 and it is heavy (the weighings do not know that).', balance(all), [C('g', 'c6', 'secretly heavy', { dy: -50 })])),
    S('The key idea', F('There are 24 possibilities: 12 coins × heavy or light. Three weighings give 3 × 3 × 3 = 27 results, so each weighing must split what is left into three nearly equal groups.', balance(all))),
    ...weigh(all, 'Put 1 2 3 4 on the left pan and 5 6 7 8 on the right. Coins 9 to 12 wait.', 'The right side goes down. So 9 to 12 are genuine, and the fake is one of 1–4 (light) or one of 5–8 (heavy): 8 cases left.', [1, 2, 3, 4], [5, 6, 7, 8], 'R', () => null, [], 'Weighing 1 · 1 2 3 4 vs 5 6 7 8'),
  ];
  [9, 10, 11, 12].forEach((n) => good.add(n));
  out.push(...weigh(all, 'Now mix: 1 2 5 on the left, 3 4 6 on the right. Coins 7 and 8 wait.', 'Right down again. A light 3 or 4 would lift the right, a heavy 5 would sink the left, and a heavy 7 or 8 would leave it level. Left: 1 or 2 light, or 6 heavy. 3 cases.', [1, 2, 5], [3, 4, 6], 'R', m(), [], 'Weighing 2 · 1 2 5 vs 3 4 6'));
  [3, 4, 5, 7, 8].forEach((n) => good.add(n));
  out.push(...weigh(all, 'Weigh coin 1 against coin 2.', 'They balance, so neither 1 nor 2 is light. One case is left: coin 6, heavy.', [1], [2], '=', m(6), [C('f', 'c6', 'fake: heavy', { bad: true })], 'Weighing 3 · 1 vs 2'));
  out.push(S('The answer: coin 6, heavy', F('Coin 6 is the fake, and it is heavier. Three weighings: 1 2 3 4 vs 5 6 7 8, then 1 2 5 vs 3 4 6, then 1 vs 2.', balance(all, [], [], '=', m(6, 'sparkle')), [C('f', 'c6', 'fake: heavy', { bad: true })])));
  out.push(S('Check', F('Each weighing cut the cases to about a third: 24 → 8 → 3 → 1. Had the first weighing balanced, 9 10 11 vs 1 2 3 (known genuine) and then one against one finish the same way.', balance(all, [], [], '=', m(6)), [C('f', 'c6', '24 → 8 → 3 → 1', { hot: true })])));
  return out;
}

// ---------- birthday paradox ----------
function birthdayFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const ns = [5, 10, 15, 20, 23, 30, 40, 50, 60];
  const p = (n) => 1 - range(n).reduce((acc, i) => acc * ((365 - i) / 365), 1);
  const pct = ns.map((n) => Math.round(p(n) * 100));
  // bars not reached yet lie flat, so each step grows them at an even pace
  const view = (upto, hot, fx = 'glow') => ns.map((n, i) => B(`b${i}`, i * 1.15, 0, { h: i <= upto ? Math.max(0.12, pct[i] * 0.05) : 0.12, top: n, hatch: n >= 23 ? 'volt' : 'ice', fade: i <= upto ? 1 : 0.6, hot: n === hot || undefined, fx: n === hot ? fx : undefined }));
  const half = B('half', -0.3, -0.3, { z: 2.5, w: 10.6, d: 1.5, h: 0.03, hatch: 'bad', fade: 0.25 }); // the 50% level: height 50 × 0.05
  const p22 = (p(22) * 100).toFixed(1);
  const p23 = (p(23) * 100).toFixed(1);
  return [
    S('The setup', F('Each bar is a room with n people, from 5 to 60 (the number on top). Its height will show the chance that at least two people in that room share a birthday.', view(-1))),
    S('The rules', F('Every birthday is one of 365 days, all equally likely. "Shared" means any two people in the room match, not someone matching you.', view(-1))),
    S('The goal', F('The goal: the smallest room where a shared birthday is more likely than not. The thin red sheet marks 50%.', [...view(-1), half])),
    S('The key idea', F('Count the opposite. All n birthdays differ with chance 365/365 × 364/365 × … × (365 − n + 1)/365, since each new person must miss everyone before. One minus that is the chance of a match.', [...view(-1), half])),
    S('Step 1 · 5 to 20 people', F(`5 people: ${pct[0]}%. 10: ${pct[1]}%. 15: ${pct[2]}%. 20: ${pct[3]}%. Still under half, but climbing fast.`, [...view(3), half], [C('c', 'b3', `${pct[3]}%`)]), { ms: 1800, flow: true, hold: 2000 }),
    S('Step 2 · 23 people', F(`22 people give ${p22}%, just under half. 23 people give ${p23}%: the first room over 50%.`, [...view(4, 23), half], [C('c', 'b4', `${p23}%`, { hot: true })]), { ms: 900, flow: true, hold: 2000 }),
    S('Step 3 · bigger rooms', F(`30 people: ${pct[5]}%. 50 people: ${pct[7]}%. 60 people: ${pct[8]}%.`, [...view(8, 23), half], [C('c', 'b4', 'n = 23'), C('d', 'b8', `${pct[8]}%`)]), { ms: 1800, flow: true }),
    S('The answer: 23 people', F(`23 people are enough: the chance of a shared birthday is then ${p23}%.`, [...view(8, 23, 'sparkle'), half], [C('c', 'b4', `23 people: ${p23}%`, { hot: true })])),
    S('Check', F(`Why so few? 23 people make 23 × 22 / 2 = 253 pairs, and each pair is a chance to match. 1 − (364/365)²⁵³ ≈ ${(100 * (1 - (364 / 365) ** 253)).toFixed(0)}%, the same answer.`, [...view(8, 23), half], [C('c', 'b4', '253 pairs', { hot: true })])),
  ];
}

// ---------- prisoners and hats ----------
function hatFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const scene = (hats, m = () => null) => [
    ...range(3).map((i) => B(`p${i}`, i * 2, 0, { w: 1, d: 1, h: 1.6, hatch: 'plasma', face: 'ABC'[i], ...m(i) })),
    ...hats.map((c, i) => B(`h${i}`, i * 2 + 0.15, 0.15, { z: 1.6, w: 0.7, d: 0.7, h: 0.45, hatch: c[0] === 'B' ? 'uv' : 'ice', tint: c[0] === 'B' ? 'uv' : undefined, top: c[0] === 'B' ? 'B?' : 'W', fade: c.endsWith('?') ? 0.6 : 1 })),
  ];
  const thinks = (k) => (i) => (i === k ? { hot: true, fx: 'glow' } : null); // whoever is reasoning right now
  const all = ['W', 'W', 'W'];
  return [
    S('The setup', F('Three prisoners, A, B and C. Their hats come from a bag of 3 white (W) and 2 black (B); the two left over are hidden. Here all three wear white.', scene(all))),
    S('The rules', F('Each prisoner sees the other two hats but not their own. They may speak only when certain of their own colour. All three are perfectly logical.', scene(all))),
    S('The catch', F('An easy case first: if C saw two black hats, C would know at once, because only two black hats exist. C’s own would have to be white.', scene(['B?', 'B?', 'W'], thinks(2)), [C('c', 'h2', 'sees 2 black: "white!"')])),
    S('The goal', F('The real case: everyone sees two white hats, and for a while nobody speaks. Then A says "my hat is white". How can A be sure?', scene(all, thinks(0)))),
    S('The key idea', F('A tests the opposite: "Suppose my hat were black. What would B and C have done?" If that world makes someone speak, the silence rules it out.', scene(['B?', 'W', 'W'], thinks(0)), [C('a', 'h0', 'suppose black?')])),
    S('Step 1 · B’s view in that world', F('If A wore black, B would see A black and C white, and think: "If my hat were black too, C would see two black hats and say white at once."', scene(['B?', 'B?', 'W'], thinks(1)))),
    S('Step 2 · C stays silent', F('C says nothing. So in that world B would conclude "my hat is not black" and announce white quickly. C would reason the same way about B.', scene(['B?', 'W', 'W'], thinks(2)))),
    S('Step 3 · but nobody speaks', F('In reality B and C both stay silent. So the world where A wears black is not the real one.', scene(['B?', 'W', 'W'], (i) => (i > 0 ? { fade: 0.6 } : null)), [C('s', 'h1', 'silence', { bad: true })])),
    S('The answer: A wears white', F('A’s hat is not black, so it is white. A announces white. The silence carried the information.', scene(all, (i) => (i === 0 ? { hot: true, tint: 'good', fx: 'sparkle' } : null)), [C('a', 'h0', 'white!', { hot: true })])),
    S('Check', F('Check: had A worn black, B or C would have worked out their own colour and spoken. Nobody did, so A is white. B and C can reason the same way about themselves.', scene(all), [C('a', 'h0', 'W ✓', { hot: true })])),
  ];
}

// ---------- knight's shortest path (BFS) ----------
function knightFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const N = 8;
  const J = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const { dist, pathTo } = gridBfs(N, '0,0', (r, c) => J.map(([a, b]) => [r + a, c + b]));
  const goal = dist.get('7,7');
  const path = pathTo('7,7');
  const route = [...path].reverse(); // start → goal
  const name = (k) => {
    const [r, c] = k.split(',').map(Number);
    return `${'abcdefgh'[c]}${r + 1}`;
  };
  const board = (upto, showPath, mark = () => null) =>
    range(N * N).map((i) => {
      const k = `${Math.floor(i / N)},${i % N}`;
      const d = dist.get(k);
      const lit = d <= upto;
      const on = showPath && path.has(k);
      return B(`t${i}`, i % N, Math.floor(i / N), { w: 0.96, d: 0.96, h: on ? 0.5 : lit ? 0.24 : 0.15, hatch: (i + Math.floor(i / N)) % 2 ? 'uv' : 'ice', top: lit ? d : '', tint: lit ? 'volt' : undefined, hot: on || undefined, ...mark(k) });
    });
  // the knight stands on its square's top; it jumps along the route, one even-paced move per frame
  const knight = (k, o = {}) => {
    const [r, c] = k.split(',').map(Number);
    return B('kn', c + 0.2, r + 0.2, { z: path.has(k) && o.raised ? 0.5 : 0.15, w: 0.56, d: 0.56, h: 0.9, hatch: 'plasma', fx: 'glow', ...o, raised: undefined });
  };
  const layer = (d) => [...dist.values()].filter((x) => x === d).length;
  const ends = [C('s', 't0', 'a1: start'), C('g', 't63', 'h8: goal')];
  const out = [
    S('The setup', F('An empty 8 × 8 chessboard. The knight starts on a1, the near corner, and wants to reach h8, the far corner. Numbers on the squares will count moves.', [...board(0), knight('0,0', { fx: undefined })], ends)),
    S('The rules', F('A knight jumps in an L: two squares one way, then one square to the side. From a1 it can reach only two squares, b3 and c2.', [...board(0, false, (k) => (k === '1,2' || k === '2,1' ? { hot: true } : null)), knight('0,0', { fx: undefined })], [C('c2', 't10', 'c2', { dx: 40 }), C('b3', 't17', 'b3', { dx: -40 })])),
    S('The goal', F('The goal: the fewest jumps from a1 to h8, and a route that uses that many.', [...board(0), knight('0,0', { fx: undefined })], ends)),
    S('The key idea', F('Label squares by distance. a1 gets 0; every square one jump from a 0 gets 1; every new square one jump from a 1 gets 2; and so on (breadth-first search). The first label h8 gets is the answer.', [...board(0), knight('0,0', { fx: undefined })], ends)),
  ];
  for (let d = 1; d <= goal; d++) {
    const c = layer(d);
    out.push(S(`Step ${d} · layer ${d}`, F(`Layer ${d}: ${c} new square${c > 1 ? 's' : ''}, each one jump from a square labelled ${d - 1}.${d === goal ? ' h8 is among them.' : ''}`, [...board(d), knight('0,0', { fx: undefined })], [C('g', 't63', d === goal ? `h8: ${d}` : 'h8: goal', { hot: d === goal })]), { ms: 900, flow: true, hold: 1400 }));
  }
  out.push(S(`The answer: ${goal} moves`, F(`h8 first appears in layer ${goal}: ${goal} moves is the fewest. Following each square back to the square that labelled it gives a route.`, [...board(goal, true), knight('0,0', { raised: true, fx: undefined })], [C('g', 't63', `${goal} moves`, { hot: true })])));
  for (let k = 1; k <= goal; k++) {
    const end = k === goal;
    out.push(S(`Route · jump ${k} of ${goal}`, F(`Jump ${k}: ${name(route[k - 1])} → ${name(route[k])}.`, [...board(goal, true), knight(route[k], { raised: true, fx: end ? 'sparkle' : 'glow' })], [C('g', 't63', `${goal} moves`, { hot: end })]), { ms: 700, flow: true, hold: 500 }));
  }
  out.push(S('Check', F(`The route ${route.map(name).join(' → ')} uses ${goal} jumps, and no square in layers 0 to ${goal - 1} is h8, so fewer cannot work. Each square is labelled once: O(N²).`, [...board(goal, true), knight('7,7', { raised: true, fx: 'sparkle' })], [C('g', 't63', `${goal} moves`, { hot: true })])));
  return out;
}

// ---------- maze (BFS) ----------
function mazeFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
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
      return B(`m${i}`, c, r, { w: 0.96, d: 0.96, h: on ? 0.4 : lit ? 0.2 : 0.12, hatch: 'ice', tint: lit ? 'volt' : undefined, top: lit ? d : '', hot: on || undefined });
    });
  const ends = [C('s', 'm0', 'in'), C('e', last, 'out')];
  const out = [
    S('The setup', F('A 7 × 7 maze seen from above: tall blocks are walls, flat tiles are open cells. You enter at the top-left corner ("in") and want to reach the bottom-right corner ("out").', grid(-1), ends)),
    S('The rules', F('Each step moves to a neighbouring open cell: up, down, left or right, never through a wall or diagonally. From the entrance the only way is right.', grid(-1), [C('s', 'm0', 'in', { dx: -50 }), C('r', 'm1', 'only way', { dx: 60 })])),
    S('The goal', F('The goal: is there a way out at all? If so, what is the shortest path, and how many steps does it take?', grid(-1), ends)),
    S('The key idea', F('Spread out from the entrance one step at a time (breadth-first search) and write on each cell how many steps it took. The first number to land on the exit is the shortest length; if none ever lands, there is no way out.', grid(0), ends)),
  ];
  for (let d = 2, k = 1; d < goal; d += 2, k++) out.push(S(`Step ${k} · up to ${d} steps`, F(`Every open cell reachable in ${d} steps or fewer is now numbered.`, grid(d), [C('e', last, 'out')]), { ms: 1000, flow: true, hold: 1200 }));
  // then walk it: a runner glides corner to corner along the path, one even-paced frame per straight run
  const route = [...path].reverse().map((k) => k.split(',').map(Number));
  const runner = (j, o = {}) => B('run', route[j][1] + 0.25, route[j][0] + 0.25, { z: 0.4, w: 0.46, d: 0.46, h: 0.46, hatch: 'volt', fx: 'glow', ...o });
  out.push(S(`The answer: ${goal} steps`, F(`The exit is numbered for the first time at ${goal}. So there is a way out, and the shortest path takes ${goal} steps. Following each cell back to the cell it was reached from gives the raised path.`, [...grid(goal, true), runner(0, { fx: undefined })], [C('e', last, `${goal} steps`, { hot: true })]), { ms: 1000, flow: true }));
  const turns = route.map((_, j) => j).filter((j) => j === route.length - 1 || (j > 0 && (route[j + 1][0] - route[j][0] !== route[j][0] - route[j - 1][0] || route[j + 1][1] - route[j][1] !== route[j][1] - route[j - 1][1])));
  let from = 0;
  for (const j of turns) {
    const done = j === route.length - 1;
    out.push(S(`Walk · ${j} of ${goal} steps`, F(done ? `At the exit after ${goal} steps.` : `Walk the shortest path: ${j} of ${goal} steps so far.`, [...grid(goal, true), runner(j, done ? { fx: 'sparkle' } : {})], [C('e', last, done ? `${goal} steps` : 'out', { hot: done })]), { ms: 260 * (j - from), flow: true, hold: 300 }));
    from = j;
  }
  out.push(S('Check', F(`${goal} steps from in to out. BFS numbered every cell closer than ${goal} first without meeting the exit, so no shorter path exists. Each cell is visited once: O(n²).`, [...grid(goal, true), runner(route.length - 1, { fx: 'sparkle' })], [C('e', last, `${goal} steps`, { hot: true })])));
  return out;
}

// ---------- N-Queens (backtracking) ----------
function queenFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const N = 4;
  let cols = [];
  const out = [];
  const found = [];
  let step = 0;
  // row and column names along two edges, so the captions can point at squares
  const tags = [...range(N).map((r) => B(`rl${r}`, -1.1, r + 0.15, { w: 0.7, d: 0.7, h: 0.12, hatch: 'uv', top: `r${r}` })), ...range(N).map((c) => B(`cl${c}`, c + 0.15, -1.1, { w: 0.7, d: 0.7, h: 0.12, hatch: 'uv', top: `c${c}` }))];
  // bad: the row whose queen must move (it glows); won: every queen sparkles on a solution; tint(r, c) colours squares
  const board = (bad, won, tint = () => undefined) => [
    ...tags,
    ...range(N * N).map((i) => B(`t${i}`, i % N, Math.floor(i / N), { w: 0.96, d: 0.96, h: 0.15, hatch: (i + Math.floor(i / N)) % 2 ? 'uv' : 'ice', tint: tint(Math.floor(i / N), i % N) })),
    ...cols.map((c, r) => B(`q${r}`, c + 0.2, r + 0.2, { z: 0.15, w: 0.56, d: 0.56, h: 0.9, hatch: 'volt', top: 'Q', hot: bad === r ? 'bad' : undefined, fx: won ? 'sparkle' : bad === r ? 'glow' : undefined })),
  ];
  const safe = (r, c) => cols.every((cc, rr) => cc !== c && Math.abs(cc - c) !== r - rr);
  out.push(S('The setup', F('A 4 × 4 board with rows r0 to r3 and columns c0 to c3 marked along the edges. We have 4 queens to place.', board())));
  cols = [1];
  out.push(S('The rules', F('A queen attacks its whole row, its column and both diagonals. The red squares are the ones this queen (row r0, column c1) attacks. No two queens may attack each other.', board(undefined, false, (r, c) => (r > 0 && !safe(r, c) ? 'bad' : undefined)))));
  cols = [];
  out.push(S('The goal', F('The goal: find every way to place all 4 queens with no two attacking, and count them.', board())));
  out.push(S('The key idea', F('Each row needs exactly one queen. Go row by row: try columns c0 to c3 and keep the first safe one. If a row has no safe column, go back and move the previous queen on (backtracking).', board())));
  const go = (r) => {
    if (r === N) {
      found.push([...cols]);
      out.push(S(`Solution ${found.length} found`, F(`All 4 rows have a queen and none attack each other: columns [${cols.join(', ')}] for rows r0 to r3.`, board(undefined, true))));
      return;
    }
    let placed = false;
    for (let c = 0; c < N; c++) {
      if (!safe(r, c)) continue;
      placed = true;
      cols.push(c);
      out.push(S(`Step ${++step} · row r${r}: queen on c${c}`, F(`Row r${r}: column c${c} is not attacked by any queen placed so far, so put a queen there.`, board())));
      go(r + 1);
      cols.pop();
    }
    if (!placed && r > 0) out.push(S(`Step ${++step} · dead end in row r${r}`, F(`Row r${r}: all 4 columns are attacked. Backtrack: take back the queen in row r${r - 1} and try its next column.`, board(r - 1))));
  };
  go(0);
  cols = found[0];
  out.push(S(`The answer: ${found.length} solutions`, F(`There are exactly ${found.length} solutions for N = 4: ${found.map((f) => `[${f.join(', ')}]`).join(' and ')}, the queen’s column in rows r0 to r3.`, board(undefined, true))));
  cols = found[1];
  out.push(S('Check', F(`Every row tried every column that could still work, so nothing was missed: ${found.length} solutions (the same search finds 92 on an 8 × 8 board). Checking only the column and both diagonals prunes most branches early; the worst case is O(N!).`, board(undefined, true))));
  return out;
}

// ---------- Tower of Hanoi ----------
const ROD = ['from', 'via', 'to'];
const DISK_W = { 1: 1.2, 2: 1.9, 3: 2.6 };
const ROD_NAMES = ROD.map((n, p) => C(`r${p}`, `base${p}`, n, { dy: 48, dx: -30 }));
const hanoiScene = (pegs, hot) => [
  ...range(3).map((p) => B(`base${p}`, p * 3.6, 0, { w: 3, d: 3, h: 0.1, hatch: 'uv', face: ROD[p] })),
  ...pegs.flatMap((s, p) => s.map((d, lvl) => B(`d${d}`, p * 3.6 + 1.5 - DISK_W[d] / 2, 1.5 - DISK_W[d] / 2, { z: 0.1 + lvl * 0.4, w: DISK_W[d], d: DISK_W[d], h: 0.38, hatch: ['acid', 'plasma', 'ice'][d - 1], top: d, hot: d === hot || undefined }))),
];

function hanoiFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const pegs = [[3, 2, 1], [], []];
  const moves = [];
  const solve = (n, a, b, c) => {
    if (!n) return;
    solve(n - 1, a, c, b);
    moves.push([a, c]);
    solve(n - 1, b, a, c);
  };
  solve(3, 0, 1, 2);
  // a disk in the air above rod p, clear of every stack (3 disks × 0.4 high)
  const air = (d, p) => B(`d${d}`, p * 3.6 + 1.5 - DISK_W[d] / 2, 1.5 - DISK_W[d] / 2, { z: 1.7, w: DISK_W[d], d: DISK_W[d], h: 0.38, hatch: ['acid', 'plasma', 'ice'][d - 1], top: d, hot: true });
  const glowTo = (fx) => (b) => (b.key === 'base2' ? { ...b, fx } : b);
  const out = [
    S('The setup', F('Three rods: "from", "via" and "to". Three disks sit on "from": disk 1 (small) on top, then 2, then 3 (large) at the bottom.', hanoiScene(pegs), ROD_NAMES)),
    S('The rules', F('Move one disk at a time, from the top of one rod onto another rod. Never put a bigger disk on a smaller one. Right now only disk 1 can move.', hanoiScene(pegs, 1), [...ROD_NAMES, C('one', 'd1', 'only the top disk moves', { dy: -60, dx: 90 })])),
    S('The goal', F('The goal: the whole stack on "to", in as few moves as possible.', hanoiScene(pegs).map(glowTo('glow')), ROD_NAMES)),
    S('The key idea', F('Disk 3 must move at some point, and then disks 1 and 2 must both sit on "via". So: (1) move the top 2 disks to "via", (2) move disk 3 to "to", (3) move the 2 disks back on top of it.', hanoiScene(pegs), ROD_NAMES)),
  ];
  const stage = (i) => (i < 3 ? 'Stage 1: clear disks 1 and 2 onto "via".' : i === 3 ? 'Stage 2: "from" holds only disk 3 and "to" is empty, so the big disk moves.' : 'Stage 3: bring disks 1 and 2 back on top of disk 3.');
  // each move is three even-paced frames, lift → across → drop, so played it runs as one motion
  moves.forEach(([a, c], i) => {
    const d = pegs[a].pop();
    const title = `Move ${i + 1} of 7 · disk ${d}: ${ROD[a]} → ${ROD[c]}`;
    const say = `${stage(i)} Disk ${d} goes from "${ROD[a]}" to "${ROD[c]}".`;
    out.push(S(title, F(say, [...hanoiScene(pegs), air(d, a)], ROD_NAMES), { ms: 380, flow: true }));
    out.push(S(title, F(say, [...hanoiScene(pegs), air(d, c)], ROD_NAMES), { ms: 620, flow: true }));
    pegs[c].push(d);
    out.push(S(title, F(say, hanoiScene(pegs, d), ROD_NAMES), { ms: 380, flow: true, hold: 900 }));
  });
  out.push(S('The answer: 7 moves', F('All three disks are on "to" after 7 moves, never a bigger disk on a smaller one.', hanoiScene(pegs).map(glowTo('sparkle')), ROD_NAMES)));
  out.push(S('Check', F('7 moves = 3 (disks 1 and 2 aside) + 1 (disk 3) + 3 (disks 1 and 2 back). For N disks, moves(N) = 2 × moves(N − 1) + 1 = 2ᴺ − 1: 1, 3, 7, 15, …', hanoiScene(pegs).map(glowTo('sparkle')), ROD_NAMES)));
  return out;
}

// ---------- celebrity ----------
function celebFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const n = 5;
  const celeb = 3;
  const knows = (a, b) => b === celeb || (a === 1 && b === 4) || (a === 2 && b === 0);
  const gone = new Set();
  const people = (cand, m = () => null) => range(n).map((i) => B(`p${i}`, i * 1.6, 0, { w: 1, d: 1, h: 1.4, hatch: 'plasma', face: `P${i}`, fade: gone.has(i) ? 0.2 : 1, hot: i === cand || undefined, ...m(i) }));
  // a ring on the candidate's head that glides to each new candidate
  const ring = (cand, fx = 'glow') => B('cand', cand * 1.6, 0, { w: 1, d: 1, h: 1.4, ghost: true, fx });
  const out = [
    S('The setup', F('Five guests, P0 to P4. The celebrity, if there is one, is known by every other guest but knows none of them.', people(-1))),
    S('The rules', F('You may only ask "does A know B?". A yes means A is not the celebrity (the celebrity knows nobody); a no means B is not the celebrity (everyone knows the celebrity).', people(-1), [C('q', 'p0', 'P0 → P1?')], [{ from: 'p0', to: 'p1' }])),
    S('The goal', F('The goal: find the celebrity with as few questions as possible. Asking about every pair would take 5 × 4 = 20 questions.', people(-1))),
    S('The key idea', F('Every answer rules out one person. Keep one candidate, starting with P0, and ask whether the candidate knows the next guest: yes replaces the candidate, no drops the guest.', [...people(0), ring(0)], [C('c', 'p0', 'candidate')])),
  ];
  let c = 0;
  for (let i = 1; i < n; i++) {
    const k = knows(c, i);
    gone.add(k ? c : i);
    out.push(S(`Question ${i} · does P${c} know P${i}?`, F(k ? `Yes: P${c} knows someone, so P${c} is out and P${i} becomes the candidate.` : `No: P${c} does not know P${i}, so P${i} cannot be the celebrity (everyone knows the celebrity).`, [...people(k ? i : c), ring(k ? i : c)], [], [{ from: `p${c}`, to: `p${i}` }]), { ms: 900, flow: true, hold: 1600 }));
    if (k) c = i;
  }
  out.push(S('Step 5 · one candidate left', F(`Each question ruled out one guest, so ${n - 1} questions leave P${c} as the only possible celebrity.`, [...people(c), ring(c)], [C('c', `p${c}`, 'last candidate')])));
  const others = range(n).filter((i) => i !== c);
  out.push(S(`Step 6 · verify P${c}`, F(`P${c} might still not be a celebrity, so check: P${c} knows none of the other 4 (4 questions: all no), and all 4 know P${c} (4 questions: all yes).`, [...people(c), ring(c)], [], others.map((i) => ({ from: `p${i}`, to: `p${c}` })))));
  out.push(S(`The answer: P${c}`, F(`P${c} is the celebrity: ${n - 1} questions to find the candidate plus ${2 * (n - 1)} to verify, ${3 * (n - 1)} in all.`, [...people(c, (i) => (i === c ? { tint: 'good' } : null)), ring(c, 'sparkle')], [C('c', `p${c}`, 'celebrity', { hot: true })], others.map((i) => ({ from: `p${i}`, to: `p${c}` })))));
  out.push(S('Check', F('In general: n − 1 questions find the candidate and at most 2(n − 1) verify it, so at most 3(n − 1) questions: O(n), instead of the n(n − 1) needed to ask about every pair.', [...people(c, (i) => (i === c ? { tint: 'good' } : null)), ring(c, 'sparkle')], [C('c', `p${c}`, 'celebrity', { hot: true })])));
  return out;
}

// ---------- 15 puzzle (BFS over boards) ----------
function fifteenFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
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
  // the tiles next to the gap: the only ones that can slide
  const movable = nbr(start).map((t) => t[start.indexOf(0)]);
  const tiles = path.slice(1).map((s, i) => path[i][s.indexOf(0)]);
  const DIR = { 1: 'left', [-1]: 'right', 4: 'up', [-4]: 'down' };
  const out = [
    S('The setup', F('A 4 × 4 tray with 15 numbered tiles and one gap. The tiles have been shuffled.', board(start))),
    S('The rules', F(`A move slides one tile that is next to the gap into it: up, down, left or right. Here only tiles ${movable.join(' and ')} can move.`, board(start).map((b) => (movable.includes(b.top) ? { ...b, hot: true } : b)))),
    S('The goal', F('The goal: tiles 1 to 15 in reading order with the gap at the bottom right, like this, in the fewest slides.', board(solved))),
    S('The key idea', F('Treat every board as a node and every slide as an edge. Breadth-first search tries all boards 1 slide away, then 2, and so on; the first time it meets the target is along a shortest route.', board(start))),
  ];
  path.slice(1).forEach((s, i) => {
    const moved = tiles[i];
    const dir = DIR[s.indexOf(0) - path[i].indexOf(0)];
    out.push(S(`Slide ${i + 1} of ${moves} · tile ${moved}`, F(`Slide tile ${moved} ${dir} into the gap.`, board(s, moved)), { ms: 520, flow: true, hold: 500 }));
  });
  out.push(S(`The answer: ${moves} slides`, F(`${moves} slides: ${tiles.join(', ')}. BFS looked at every board fewer slides away first, so no shorter solution exists.`, [...board(solved), FIFTEEN_WIN])));
  out.push(S('Check', F(`Solved in ${moves} slides. BFS is fine for short scrambles, but there are 16!/2 ≈ 10¹³ reachable boards: deep scrambles need A* or IDA*, guided by how far each tile is from home (Manhattan distance).`, [...board(solved), FIFTEEN_WIN])));
  return out;
}

// ---------- two ropes ----------
// one minute = 0.1 of rope; each rope is drawn from `from` to `to` (what is left), with live flames on its burning ends
// and grey ash where it has burned. The two burns are `flow` frames, so played they run as one continuous fire.
function ropeFrames() {
  const rope = (n, y, from, to, lit) => [
    B(`tag${n}`, -0.9, y - 0.12, { w: 0.6, d: 0.6, h: 0.35, hatch: 'acid', top: n }), // which rope is which
    B(`ash${n}`, 0, y, { w: 6, d: 0.35, h: 0.04, hatch: 'uv', fade: 0.35 }),
    B(`r${n}`, from, y, { w: Math.max(0.02, to - from), d: 0.35, h: 0.35, hatch: 'acid', fade: to > from || lit[0] || lit[1] ? 1 : 0 }), // stays solid while its flames still burn
    ...[0, 1].map((e) => B(`f${n}${e}`, (e ? to : from) - 0.175, y, { w: 0.35, d: 0.35, h: 0.35, ghost: true, fx: 'fire', fxs: 0.8, fade: lit[e] ? 1 : 0 })),
  ];
  const clock = (o = {}) => [B('clock', -2.4, -1.6, { w: 1, d: 1, h: 0.6, hatch: 'volt', ...o })];
  const t = (n, o = {}) => C('t', 'clock', 't = {n} min', { n, ...o });
  const both = (a, b, more = []) => [...rope('A', 0, ...a), ...rope('B', 2, ...b), ...clock(), ...more];
  const fresh = [0, 6, [0, 0]];
  return [
    { ...F('Two ropes, A and B, and a lighter, but no clock. Each rope takes exactly 60 minutes to burn from end to end. Here a rope’s length stands for the burning time it has left.', both(fresh, fresh), [C('a', 'rA', 'A: 60 min'), C('b', 'rB', 'B: 60 min')]), title: 'The setup' },
    { ...F('The catch: the ropes burn unevenly. The first half of A might burn in 10 minutes and the second half in 50, so you cannot measure 30 minutes by burning to the middle.', both(fresh, fresh, [B('mid', 2.9, -0.05, { w: 0.2, d: 0.45, h: 0.5, hatch: 'bad', hot: 'bad' })]), [C('m', 'mid', 'the middle is NOT 30 min', { bad: true })]), title: 'The catch' },
    { ...F('The goal: measure exactly 45 minutes. All you can do is light a rope’s ends, and notice when a rope has burned out.', both(fresh, fresh), [C('g', 'clock', 'goal: 45 min', { hot: true })]), title: 'The goal' },
    { ...F('Key idea: light a rope at both ends. Two flames eat its 60 minutes of burning together, so they meet after exactly 30 minutes, wherever along the rope that happens.', both(fresh, fresh), [C('k', 'rA', 'both ends → 30 min', { hot: true })]), title: 'The key idea' },
    { ...F('At t = 0, light rope A at both ends and rope B at one end, at the same moment. The timer starts.', both([0, 6, [1, 1]], [0, 6, [1, 0]]), [t(0)]), title: 'Step 1 · Light the ropes' },
    { ...F('A’s two flames burn toward each other. B burns from one end only, so after the same 30 minutes it has burned for 30 of its 60.', both([3, 3, [1, 1]], [3, 6, [1, 0]]), [t(30)]), title: 'Step 2 · Wait for A to burn out', ms: 4500, flow: true },
    { ...F('A has just gone out, so exactly 30 minutes have passed. B has 30 minutes of burning left (not necessarily half its length). Light B’s other end now.', both([3, 3, [0, 0]], [3, 6, [1, 1]]), [t(30, { hot: true })]), title: 'Step 3 · Light B’s other end' },
    { ...F('B’s 30 remaining minutes now burn from both sides at once, so its flames meet after half of that: 15 minutes.', both([3, 3, [0, 0]], [4.5, 4.5, [1, 1]]), [t(45)]), title: 'Step 4 · Wait for B to burn out', ms: 3000, flow: true },
    { ...F('B goes out at t = 30 + 15 = 45 minutes. That moment is the 45 you were asked to measure.', both([3, 3, [0, 0]], [4.5, 4.5, [0, 0]], []).map((b) => (b.key === 'clock' ? { ...b, hot: true, fx: 'sparkle' } : b)), [t(45, { hot: true })]), title: 'The answer: 45 minutes' },
    { ...F('Check: A (both ends) = 30 minutes, then B’s last 30 minutes from both ends = 15 minutes. 30 + 15 = 45, and the unevenness never mattered.', both([3, 3, [0, 0]], [4.5, 4.5, [0, 0]]), [C('c', 'clock', '30 + 15 = 45 ✓', { hot: true })]), title: 'Check' },
  ];
}

// ---------- chocolate bar ----------
function chocolateFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const R = 5;
  const Cn = 8;
  // gap(k): extra space opened before row k; splitRows: how many rows (from the first) are broken into squares
  const bar = (gap, splitRows) =>
    range(R * Cn).map((i) => {
      const r = Math.floor(i / Cn);
      const g = splitRows > r ? 0.35 : 0;
      const y = range(r + 1).reduce((a, k) => a + gap(k), 0);
      return B(`q${i}`, (i % Cn) * (1 + g), r + y, { w: 1, d: 1, h: 0.4, hatch: 'plasma' });
    });
  const whole = () => 0;
  const rows = (k) => (k > 0 ? 0.35 : 0);
  const once = (k) => (k === 1 ? 0.6 : 0);
  const n = (v, o = {}) => C('n', 'q0', v === 1 ? '{n} piece' : '{n} pieces', { n: v, ...o });
  // the bar comes apart at an even pace while the piece count climbs with it
  return [
    S('The setup', F('A bar of 5 rows × 8 columns: 40 small squares, all joined, so it is 1 piece.', bar(whole, 0), [n(1)])),
    S('The rules', F('One break snaps one piece along a straight groove into two pieces. Here a single break between the first and second rows: 1 piece became 2.', bar(once, 0), [n(2)]), { ms: 1200, flow: true }),
    S('The goal', F('The goal: break until all 40 squares are separate, with as few breaks as possible. Is there a clever order?', bar(whole, 0), [n(1)])),
    S('The key idea', F('Count pieces, not breaks. Every break turns one piece into two, so it adds exactly one piece, whichever piece you break and wherever.', bar(whole, 0), [n(1)])),
    S('Step 1 · split the rows', F('4 breaks split the bar into its 5 rows: 1 + 4 = 5 pieces.', bar(rows, 0), [n(5)]), { ms: 1400, flow: true, hold: 1800 }),
    S('Step 2 · split one row', F('7 breaks split the first row into its 8 squares: 5 + 7 = 12 pieces.', bar(rows, 1), [n(12)]), { ms: 1600, flow: true, hold: 1800 }),
    S('Step 3 · split the rest', F('The other 4 rows take 7 breaks each, 28 more: 12 + 28 = 40 pieces after 4 + 7 + 28 = 39 breaks.', bar(rows, 5), [n(40)]), { ms: 2200, flow: true }),
    S('The answer: 39 breaks', F('39 breaks. Going from 1 piece to 40, one piece per break, takes 40 − 1 = 39.', bar(rows, 5), [n(40, { text: '{n} pieces, 39 breaks', hot: true })])),
    S('Check', F('Any order gives the same count. A 2 × 2 square needs 3 = 4 − 1 breaks, whether you split rows first or columns first; an m × n bar always needs m × n − 1.', bar(rows, 5), [n(40, { text: '{n} pieces, 39 breaks', hot: true })])),
  ];
}

// ---------- 8 balls ----------
function ballFrames() {
  const S = (title, f, o = {}) => ({ ...f, title, ...o });
  const all = range(8).map((i) => i + 1);
  const mk = (fx) => (n) => (n === 7 ? { hot: 'bad', fx } : n <= 6 ? { tint: 'good', fade: 0.55 } : null);
  const heavy = [C('h', 'c7', 'heavy', { bad: true })];
  return [
    S('The setup', F('Eight balls that look the same, numbered 1 to 8, and a balance with two pans. Seven weigh the same; one is slightly heavier.', balance(all))),
    S('The rules', F('A weighing shows left down, right down, or level. You may weigh only twice, and the second weighing may depend on the first.', balance(all))),
    S('The goal', F('The goal: name the heavy ball in two weighings, whichever it is. To follow one case, say ball 7 is the heavy one (the weighings do not know that).', balance(all), [C('g', 'c7', 'secretly heavy', { dy: -50 })])),
    S('The key idea', F('Each weighing has 3 results, so two give 3 × 3 = 9 outcomes: enough for 8 balls. So split the balls three ways: 3 on each pan and 2 off.', balance(all))),
    ...weigh(all, 'Put 1 2 3 on the left pan and 4 5 6 on the right. Balls 7 and 8 wait.', 'Level: 1 to 6 all weigh the same, so the heavy ball is 7 or 8. (Had a side gone down, the heavy ball would be one of its 3.)', [1, 2, 3], [4, 5, 6], '=', () => null, [], 'Weighing 1 · 1 2 3 vs 4 5 6'),
    ...weigh(all, 'Weigh ball 7 against ball 8.', 'The left side goes down: ball 7 is the heavy one.', [7], [8], 'L', mk('glow'), heavy, 'Weighing 2 · 7 vs 8'),
    S('The answer: ball 7', F('Ball 7 is heavy, found in 2 weighings: 1 2 3 vs 4 5 6, then 7 vs 8.', balance(all, [], [], '=', mk('sparkle')), heavy)),
    S('Check', F('Every case works: if weighing 1 tips, weigh 2 of that side’s 3 balls; the lower one is heavy, or the third if they balance. Two weighings can handle up to 3² = 9 balls.', balance(all, [], [], '=', mk('glow')), heavy)),
  ];
}

// ---------- poisoned chocolate (bits) ----------
const T3 = (title, f, o = {}) => ({ ...f, title, ...o }); // a frame with its step title (and ms / flow / hold)
function chocFrames() {
  const N = 745;
  const bit = (k) => (N >> k) & 1;
  const testers = (m = () => null) => range(10).map((k) => B(`t${k}`, (9 - k) * 1.1, 2.5, { w: 0.9, d: 0.9, h: 1, hatch: 'acid', top: 2 ** k, ...m(k) }));
  const choc = (o = {}) => B('choc', 4.4, 0, { w: 1.6, d: 0.9, h: 0.6, hatch: 'bad', top: '?', ...o });
  const sick = range(10).filter(bit);
  const sum = sick.map((k) => 2 ** k).reverse().join(' + ');
  const ill = (k) => (bit(k) ? { hot: 'bad', h: 0.3, fx: 'glow' } : { tint: 'good' });
  return [
    T3('The setup', F('1,000 chocolates, numbered 1 to 1,000, and exactly one is poisoned (the red box stands for it). 10 testers wait in the back row. Poison makes a tester sick exactly 24 hours later.', [choc(), ...testers()], [C('c', 'choc', 'which one?', { bad: true })])),
    T3('The catch', F('There is time for only one round: everyone tastes at once, then you wait 24 hours. One tester per chocolate would need 1,000 testers; you have 10.', [choc(), ...testers()], [C('t', 't5', '10 testers, 1 round')])),
    T3('The goal', F('Plan who tastes which chocolates, so that the set of testers who get sick names the poisoned chocolate.', [choc(), ...testers()])),
    T3('The key idea', F('Use binary. 10 binary digits are enough for every number up to 1,023. Give each tester one digit: tester k is worth 2ᵏ, so the testers are worth 512, 256, … 2, 1 (the numbers on their tops).', [choc(), ...testers((k) => ({ hot: true }))], [C('k', 't9', 'worth 512'), C('k1', 't0', 'worth 1')])),
    T3('Step 1 · Plan the tasting', F(`Tester k tastes every chocolate whose number has a 1 in digit k. Say the poisoned one is ${N} = ${N.toString(2)} in binary: its 1s mean testers ${sum} taste it.`, [choc({ top: N }), ...testers((k) => (bit(k) ? { hot: true } : null))], [], sick.map((k) => ({ from: 'choc', to: `t${k}` })))),
    T3('Step 2 · Wait 24 hours', F(`Exactly the testers who tasted chocolate ${N} get sick: ${sum}. Everyone else is fine.`, [choc({ top: N, hot: 'bad' }), ...testers(ill)], [C('s', 'choc', '= {n}', { n: 0, bad: true })]), { ms: 1400 }),
    T3('Step 3 · Add up the sick testers', F(`Add the values of the sick testers: ${sum} = ${N}.`, [choc({ top: N, hot: 'bad' }), ...testers(ill)], [C('s', 'choc', '= {n}', { n: N, bad: true })]), { ms: 2400, flow: true }),
    T3(`The answer: chocolate ${N}`, F(`The poisoned chocolate is number ${N}, found with 10 testers in one round.`, [choc({ top: N, hot: 'bad', fx: 'sparkle' }), ...testers(ill)], [C('s', 'choc', `chocolate ${N}`, { hot: true })])),
    T3('Check', F('Any other chocolate has a different binary pattern, so it would make a different set of testers sick. 10 testers give 2¹⁰ = 1,024 patterns, enough for 1,000 chocolates.', [choc({ top: N, hot: 'bad' }), ...testers(ill)], [C('s', 'choc', '1,024 ≥ 1,000 ✓', { hot: true })])),
  ];
}

// ---------- Josephus ----------
function josephusFrames() {
  const n = 7;
  const k = 3;
  const out = new Set();
  // ptr: a glowing ring on the floor that walks round the circle, one person per count (each count a short, even move)
  const ring = (hot, ptr, win) => [
    ...range(n).map((i) => B(`p${i}`, ...ringAt(i, n), { w: 1, d: 1, h: 1.2, hatch: 'plasma', top: i + 1, fade: out.has(i) && i !== hot ? 0.15 : 1, hot: i === hot ? 'bad' : i === ptr || undefined, fx: i === win ? 'sparkle' : undefined })),
    ...(ptr == null ? [] : [B('ptr', ...ringAt(ptr, n), { w: 1, d: 1, h: 0.02, ghost: true, fx: 'glow' })]),
  ];
  const frames = [
    T3('The setup', F(`${n} people stand in a circle, numbered 1 to ${n}. The counting starts at person 1.`, ring(), [C('s', 'p0', 'start here')])),
    T3('The rules', F(`Count 1, 2, ${k} round the circle. Whoever is counted ${k} leaves the circle. The next count starts with the person after them, skipping anyone already out.`, ring(2), [C('r', 'p2', `counted ${k}: leaves`, { bad: true })])),
    T3('The goal', F('Keep counting and removing until only one person is left. Which number survives?', ring())),
    T3('The key idea', F(`No trick is needed to get the answer: simulate it carefully, ${k} counts at a time. (A shortcut formula comes at the end.)`, ring())),
  ];
  const alive = range(n);
  let at = 0;
  let round = 0;
  while (alive.length > 1) {
    round++;
    for (let c = 1; c < k; c++) {
      const p = alive[(at + c - 1) % alive.length];
      frames.push(T3(`Round ${round} · count ${c}`, F(`Count ${c}: person ${p + 1}.`, ring(undefined, p)), { ms: 450, flow: true }));
    }
    at = (at + k - 1) % alive.length;
    const [gone] = alive.splice(at, 1);
    out.add(gone);
    const next = alive.length > 1 ? ` The next count starts at person ${alive[at % alive.length] + 1}.` : '';
    frames.push(T3(`Round ${round} · person ${gone + 1} leaves`, F(`Count ${k}: person ${gone + 1} leaves. Still in: ${alive.map((x) => x + 1).join(', ')}.${next}`, ring(gone, gone)), { ms: 450, flow: true, hold: 1600 }));
  }
  const js = [];
  let j = 0;
  for (let m = 2; m <= n; m++) js.push(`J(${m}) = ${(j = (j + k) % m)}`);
  const s = alive[0] + 1;
  frames.push(T3(`The answer: person ${s}`, F(`Only person ${s} is left, so person ${s} survives.`, ring(undefined, undefined, alive[0]), [C('w', `p${alive[0]}`, 'survivor', { hot: true })])));
  frames.push(T3('Shortcut · the formula', F(`Number the seats from 0. After one person leaves, the rest is the same puzzle with one person fewer, started ${k} seats later. So J(1) = 0 and J(m) = (J(m − 1) + ${k}) mod m.`, ring(undefined, undefined, alive[0]))));
  frames.push(T3('Check', F(`Person ${s} survives, and the formula agrees: ${js.join(', ')}, and seat ${j} is person ${j + 1}.`, ring(undefined, undefined, alive[0]), [C('w', `p${alive[0]}`, `J(${n}) = ${j} → person ${j + 1} ✓`, { hot: true })])));
  return frames;
}

// ---------- wolf, goat and cabbage (BFS) ----------
function riverFrames() {
  const who = RIVER_WHO;
  const next = (s) => [0, 1, 2, 3].filter((i) => s[i] === s[0]).map((i) => s.map((v, j) => (j === 0 || j === i ? 1 - v : v))).filter(riverSafe);
  const path = bfs([0, 0, 0, 0], (s) => s.every((v) => v === 1), next, (s) => s.join(''));
  const scene = riverScene;
  const right = (s) => who.filter((_, j) => j && s[j]);
  const why = (i, took, s) => {
    const r = right(s);
    if (!took) return `Row back alone. On the right bank, the ${r.join(' and the ')} ${r.length > 1 ? 'are' : 'is'} safe without the farmer.`;
    if (took === 'goat' && !s[0]) return `The trick: bring the goat back, so it is not left alone with the ${r.join('')} on the right.`;
    if (took === 'goat') return i === 1 ? 'Take the goat over first. The wolf and the cabbage are safe together on the left: wolves don’t eat cabbage.' : 'Take the goat over again. Now all four are on the right bank.';
    return r.includes('goat') ? `Take the ${took} over. The goat is on the right too, so the farmer can’t leave them alone there.` : `Take the ${took} over and leave it with the ${r.filter((x) => x !== took).join('')}: they ignore each other.`;
  };
  const frames = [
    T3('The setup', F('A farmer, a wolf, a goat and a cabbage stand on the left bank of a river. There is one small boat, and only the farmer can row it.', scene(path[0]))),
    T3('The rules', F('The boat holds the farmer plus at most one passenger. Left without the farmer, the wolf eats the goat, and the goat eats the cabbage. The wolf ignores the cabbage.', scene(path[0]), [C('w', 'a1', 'eats the goat', { bad: true, dx: 120, dy: -90 }), C('g', 'a2', 'eats the cabbage', { bad: true, dx: -150, dy: -30 })])),
    T3('The goal', F('Get all four to the right bank, with nothing eaten, in as few crossings as possible. One trip across or back counts as one crossing.', scene(path[0]))),
    T3('The key idea', F('The goat is the problem: it can’t be left with the wolf or with the cabbage. So the goat goes first, and later the farmer brings it back once.', scene(path[0]), [C('g', 'a2', 'the troublemaker', { hot: true, dx: -60 })])),
  ];
  path.slice(1).forEach((s, k) => {
    const i = k + 1;
    const p = path[i - 1];
    const took = who.find((_, j) => j && p[j] !== s[j]);
    frames.push(T3(`Crossing ${i} · ${took ? `the ${took} ${s[0] ? 'over' : 'back'}` : 'the farmer back alone'}`, F(why(i, took, s), scene(s)), { ms: 1800 })); // a slow, readable crossing
  });
  const n = path.length - 1;
  frames.push(T3(`The answer: ${n} crossings`, F(`Everyone is on the right bank, and nothing was ever eaten: ${n} crossings.`, scene(path[n]))));
  frames.push(T3('Check', F(`At every stop the bank without the farmer was safe. A search of all 16 arrangements (each of the four on either bank) finds no shorter safe route, so everyone is across in ${n} crossings.`, scene(path[n]))));
  return frames;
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
      B('clk', L / 2, -2.5, { w: 0.1, d: 0.1, h: 0.01, ghost: true }),
      ...ants.map((_, i) => {
        const k = i - fellLeft;
        const on = k >= 0 && k < g.length;
        return B(`a${i}`, on ? g[k][0] - 0.3 : i < fellLeft ? -1.5 : L + 0.9, -0.05, { z: 0.2, w: 0.6, d: 0.6, h: 0.4, hatch: 'bad', top: on ? (g[k][1] > 0 ? '→' : '←') : '', fade: on ? 1 : 0 });
      }),
    ];
  };
  const last = Math.max(...ants.map(([x, d]) => (d > 0 ? L - x : x)));
  const walks = ants.map(([x, d]) => (d > 0 ? L - x : x));
  // ants only turn at half seconds (whole-cm starts, 1 cm/s), so even moves between half-second snapshots are exact:
  // played, the ants walk the whole way in one continuous run
  const say = (t) => (t <= 1 ? 'Ants meet and turn around. To the eye, two ants bouncing look the same as two ants passing through each other.' : t <= 3 ? 'Ants reach the ends and fall off. Watch the times: each one matches a straight walk.' : t <= 5 ? 'More fall off. Bounces change which ant falls, not when.' : 'The last walkers head for the ends.');
  const clock = (t, o) => [C('t', 'clk', '{n} s', { n: t, dp: 1, ...o })]; // on an empty spot behind the stick, clear of the ants
  const out = [
    T3('The setup', F(`A stick ${L} cm long, with 5 ants at 2, 3, 5, 7 and 8 cm from the left end. The arrows show which way each ant faces. Every ant walks at 1 cm per second.`, scene(0), [C('s', 'stick', `${L} cm`), ...clock(0)])),
    T3('The rules', F('When two ants meet, both turn around at once and keep walking. An ant that walks off either end of the stick falls off.', scene(0), [C('m', 'a1', 'meets the ant at 2 cm', { dx: -110 }), ...clock(0)])),
    T3('The goal', F('Find the moment the last ant falls off the stick.', scene(0), clock(0))),
    T3('The key idea', F('Ants look identical, so a bounce looks exactly like two ants passing through each other; only their names swap. So pretend they pass through: each walk then goes straight to the end it faces.', scene(0), clock(0))),
  ];
  for (let t = 0.5; t <= last; t += 0.5) out.push(T3(`Walking · t = ${t} s`, F(say(t), scene(t), clock(t)), { ms: 350, flow: true }));
  out.push(T3(`The answer: ${last} s`, F(`The last ant falls off at ${last} s.`, scene(last), clock(last, { hot: true }))));
  out.push(T3('Check', F(`Walking straight, the five walks take ${walks.join(', ')} s (${L} − position facing right, position facing left). The longest is ${last}, so the last ant falls at ${last} s.`, scene(0), clock(last, { hot: true }))));
  return out;
}

// ---------- mutilated chessboard ----------
function boardFrames() {
  const cut = new Set([0, 63]);
  const board = (gone, dom) =>
    range(64).map((i) => {
      const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
      return B(`t${i}`, i % 8, Math.floor(i / 8), { w: 0.96, d: 0.96, h: dom?.includes(i) ? 0.45 : 0.15, hatch: dark ? 'uv' : 'ice', tint: dark ? 'uv' : undefined, fade: gone && cut.has(i) ? 0 : 1, hot: dom?.includes(i) || undefined, fx: dom?.includes(i) ? 'glow' : undefined });
    });
  return [
    T3('The setup', F('A normal chessboard: 8 × 8 = 64 squares, 32 light and 32 dark, alternating like a checkerboard.', board(false), [C('a', 't27', '32 light · 32 dark')])),
    T3('The rules', F('A domino covers exactly two squares next to each other, lying either way. Dominoes may not overlap or hang off the board.', board(false, [27, 28]), [C('d', 't28', 'one domino')])),
    T3('Step 1 · Cut two corners', F('Cut off two opposite corners: the top-left and bottom-right squares. 62 squares remain, which is exactly 31 dominoes’ worth.', board(true), [C('c0', 't0', 'cut', { bad: true }), C('c1', 't63', 'cut', { bad: true })]), { ms: 1400 }),
    T3('The goal', F('Can 31 dominoes cover all 62 remaining squares exactly, with no gaps? Answer yes (and show how) or no (and prove it).', board(true))),
    T3('The catch', F('Trying layouts by hand keeps failing, but there are far too many to try them all. We need a reason that covers every layout at once.', board(true))),
    T3('The key idea', F('Look at the colours. Wherever a domino lies, it covers one light and one dark square, because neighbouring squares always differ in colour.', board(true, [27, 28]), [C('d', 't28', '1 light + 1 dark')]), { ms: 1000 }),
    T3('Step 2 · Count the colours', F('Opposite corners have the same colour (both light here). So after the cut, 30 light and 32 dark squares remain.', board(true), [C('a', 't9', '30 light · 32 dark', { hot: true })])),
    T3('Step 3 · Count what 31 dominoes cover', F('31 dominoes always cover exactly 31 light and 31 dark squares, whatever the layout.', board(true, [27, 28]), [C('d', 't28', '31 light + 31 dark')])),
    T3('The answer: no', F('Impossible. The board has 30 light squares, but 31 dominoes would need 31 of them.', board(true), [C('a', 't27', 'impossible', { bad: true })])),
    T3('Check', F('The colour count is fixed by the cut and by every domino alike, so no layout, however clever, can work. One counting argument rules out every case.', board(true), [C('a', 't27', '30 ≠ 31', { bad: true })])),
  ];
}

// ---------- five pirates ----------
function pirateFrames() {
  // splits for the last n pirates (most senior first), from backward induction; a plan passes with at least half the votes
  const split = { 1: [100], 2: [100, 0], 3: [99, 0, 1], 4: [99, 0, 1, 0], 5: [98, 0, 1, 0, 1] };
  const scene = (n, show = true) =>
    range(5).flatMap((i) => {
      const k = i - (5 - n);
      const coins = show && k >= 0 ? split[n][k] : 0;
      return [
        B(`p${i}`, i * 1.6, 0, { w: 1, d: 1, h: 1, hatch: 'plasma', face: 'ABCDE'[i], fade: k >= 0 ? 1 : 0.2, hot: (show && k === 0) || undefined, fx: show && k === 0 ? 'glow' : undefined }),
        B(`g${i}`, i * 1.6 + 0.15, 1.6, { w: 0.7, d: 0.7, h: Math.max(0.04, coins * 0.03), hatch: 'volt', top: show && k >= 0 ? coins : '', fade: k >= 0 ? 1 : 0.15, fx: show && n === 5 && i === 0 ? 'sparkle' : undefined }),
      ];
    });
  return [
    T3('The setup', F('Five pirates, ranked A (most senior) down to E, must split 100 gold coins. The front row is the pirates; the back row will show each one’s coins.', scene(5, false), [C('a', 'p0', 'most senior'), C('e', 'p4', 'most junior')])),
    T3('The rules', F('The most senior pirate still aboard proposes a split. Everyone votes, the proposer too. With at least half the votes it passes; otherwise the proposer walks the plank and the next pirate proposes.', scene(5, false))),
    T3('How pirates think', F('Each pirate wants first to survive, then as many coins as possible. He votes no if he would get just as much in the next round. All are perfectly logical.', scene(5, false))),
    T3('The goal', F('What split should A propose, so that it passes and A keeps as many coins as possible?', scene(5, false), [C('a', 'p0', 'A proposes')])),
    T3('The key idea', F('Work backwards. If we know what happens with fewer pirates, we know what each pirate gets if the current plan fails, and so what it costs to buy his vote.', scene(5, false))),
    T3('Step 1 · Only E is left', F('E proposes 100 for himself and votes yes: 1 of 1 votes. E 100.', scene(1)), { ms: 1500 }),
    T3('Step 2 · D and E', F('D votes for his own plan: 1 of 2 votes is half, so it passes. D takes 100 and E gets 0.', scene(2)), { ms: 1500 }),
    T3('Step 3 · C, D and E', F('C needs 2 of 3 votes. E gets nothing if C’s plan fails, so 1 coin buys E’s vote. C 99, D 0, E 1.', scene(3)), { ms: 1500 }),
    T3('Step 4 · B to E', F('B needs 2 of 4 votes. D gets 0 under C’s plan, so 1 coin buys D. B 99, C 0, D 1, E 0.', scene(4)), { ms: 1500 }),
    T3('Step 5 · All five', F('A needs 3 of 5 votes. C and E get 0 under B’s plan, so 1 coin each buys them. A keeps 98.', scene(5)), { ms: 1500 }),
    T3('The answer: 98, 0, 1, 0, 1', F('A proposes A 98, B 0, C 1, D 0, E 1, and keeps 98 coins.', scene(5), [C('a', 'g0', '98', { hot: true })])),
    T3('Check', F('A, C and E vote yes: 3 of 5, at least half. C and E each get 1 instead of 0, so they agree; B and D would do better under B’s plan, but they can’t outvote three.', scene(5), [C('y0', 'p0', 'yes', { hot: true }), C('y2', 'p2', 'yes', { hot: true }), C('y4', 'p4', 'yes', { hot: true })])),
  ];
}

// ---------- tiling a 2 × n board (DP) ----------
function tilingFrames() {
  const f = [1, 1];
  for (let i = 2; i <= 6; i++) f[i] = f[i - 1] + f[i - 2];
  const dp = (upto) => [
    ...range(6).map((i) => B(`b${i}`, i * 1.15, 3, { h: Math.max(0.12, f[i + 1] * 0.25), top: i < upto ? f[i + 1] : '', hatch: 'ice', fade: i < upto ? 1 : 0.15, hot: i === upto - 1 || undefined, fx: i === upto - 1 ? (upto === 6 ? 'sparkle' : 'glow') : undefined })),
    ...range(6).map((i) => B(`n${i}`, i * 1.15, 4.2, { w: 0.9, d: 0.5, h: 0.1, top: `n=${i + 1}`, hatch: 'uv' })),
  ];
  const board = (tiles) => tiles.map(([x, y, w, d], i) => B(`d${i}`, x, y, { w: w - 0.06, d: d - 0.06, h: 0.35, hatch: ['acid', 'plasma', 'uv', 'volt', 'ice', 'acid'][i % 6] }));
  const up6 = range(6).map((i) => [i, 0, 1, 2]);
  const mixed = [[0, 0, 2, 1], [0, 1, 2, 1], [2, 0, 1, 2], [3, 0, 1, 2], [4, 0, 2, 1], [4, 1, 2, 1]];
  const endUp = [[0, 0, 2, 1], [0, 1, 2, 1], [2, 0, 1, 2], [3, 0, 1, 2], [4, 0, 1, 2], [5, 0, 1, 2]];
  const step = (k) =>
    k === 1 ? 'A 2 × 1 board fits only one upright domino: ways(1) = 1.' : k === 2 ? 'A 2 × 2 board: two upright, or two flat. ways(2) = 2.' : `ways(${k}) = ways(${k - 1}) + ways(${k - 2}) = ${f[k - 1]} + ${f[k - 2]} = ${f[k]}.`;
  const out = [
    T3('The setup', F('A board 2 squares tall and 6 squares long (2 × 6). A domino covers 2 squares: it can stand upright, filling one column, or lie flat along a row.', [...board(up6), ...dp(0)])),
    T3('The rules', F('Cover every square exactly once, with no overlaps. Two tilings are different if any domino sits in a different place. Here is another valid tiling.', [...board(mixed), ...dp(0)])),
    T3('The goal', F('Count all the different tilings of the 2 × 6 board. The back row will hold ways(n), the count for a 2 × n board.', [...board(mixed), ...dp(0)], [C('g', 'b5', 'ways(6) = ?', { hot: true })])),
    T3('The key idea, part 1', F('Look at the right end. Either one domino stands upright there, and the rest is any tiling of a 2 × 5 board…', [...board(endUp), ...dp(0)], [C('u', 'd5', 'upright: 2 × 5 left')]), { ms: 1000 }),
    T3('The key idea, part 2', F('…or two flat dominoes cover the last two columns, and the rest is any 2 × 4 tiling. So ways(n) = ways(n − 1) + ways(n − 2).', [...board(mixed), ...dp(0)], [C('f', 'd5', 'flat pair: 2 × 4 left')]), { ms: 1000 }),
  ];
  for (let k = 1; k <= 6; k++) out.push(T3(`ways(${k}) = ${f[k]}`, F(step(k), [...board(k === 6 ? mixed : up6), ...dp(k)]), { ms: 800 }));
  out.push(T3(`The answer: ${f[6]} tilings`, F(`A 2 × 6 board has ${f[6]} tilings.`, [...board(mixed), ...dp(6)], [C('a', 'b5', `${f[6]} ways`, { hot: true })])));
  out.push(T3('Check', F(`Small boards agree when drawn by hand: 2 × 1 has 1 tiling, 2 × 2 has 2, 2 × 3 has 3. Each count adds the two before it (Fibonacci), so ways(6) = 5 + 8 = ${f[6]}. O(n) time.`, [...board(mixed), ...dp(6)], [C('a', 'b5', `${f[6]} ✓`, { hot: true })])));
  return out;
}

// ---------- single number (XOR) ----------
function singleFrames() {
  const a = [4, 1, 2, 1, 2];
  const bin = (n) => n.toString(2).padStart(3, '0');
  const row = (upto) => a.map((v, i) => B(`a${i}`, i * 1.3, 0, { top: v, hatch: 'ice', fade: i < upto ? 0.35 : 1, hot: i === upto - 1 || undefined }));
  const acc = (x, fx = 'glow') => B('acc', 2.1, 3, { w: 1.6, d: 1.2, h: 0.6, hatch: 'volt', top: bin(x), face: 'xor', fx });
  const out = [
    T3('The setup', F('The list is [4, 1, 2, 1, 2] (front row). Every number in it appears exactly twice, except one.', [...row(0), acc(0, undefined)], [C('l', 'a2', 'the list')])),
    T3('The catch', F('The easy ways need extra memory: a set of numbers seen so far, or a count for each number. The challenge: one pass over the list and a single extra variable.', [...row(0), acc(0, undefined)])),
    T3('The goal', F('Find the number that appears only once.', [...row(0), acc(0, undefined)], [C('g', 'a0', 'which one?', { hot: true })])),
    T3('The key idea', F('XOR (written ^) compares two numbers bit by bit: 1 where the bits differ, 0 where they match. So a ^ a = 0, a ^ 0 = a, and the order never matters. Keep a running XOR, x, starting at 000.', [...row(0), acc(0, undefined)], [C('x', 'acc', 'x = 000')])),
  ];
  let x = 0;
  a.forEach((v, i) => {
    const was = x;
    x ^= v;
    out.push(T3(`Step ${i + 1} · x ^ ${v}`, F(`x = ${bin(was)} ^ ${bin(v)} = ${bin(x)}.${i === 3 ? ' The second 1 cancelled the first: 1 ^ 1 = 0.' : i === 4 ? ' The second 2 cancelled the first.' : ''}`, [...row(i + 1), acc(x)], [C('x', 'acc', `x = ${bin(x)}`, { hot: i === a.length - 1 })], [{ from: `a${i}`, to: 'acc' }]), { ms: 1000 }));
  });
  out.push(T3(`The answer: ${x}`, F(`x ends as ${bin(x)} = ${x}: that is the number with no partner.`, [...row(0), acc(x, 'sparkle')], [C('x', 'acc', `answer ${x}`, { hot: true })])));
  out.push(T3('Check', F(`4 ^ 1 ^ 2 ^ 1 ^ 2 = 4 ^ (1 ^ 1) ^ (2 ^ 2) = 4 ^ 0 ^ 0. Pairs cancel in any order, so the single number is ${x}.`, [...row(0), acc(x, 'sparkle')], [C('x', 'acc', `${x} ✓`, { hot: true })])));
  return out;
}

// ---------- counting bits (DP on bits) ----------
function countBitsFrames() {
  const n = 8;
  const bits = [0];
  for (let i = 1; i <= n; i++) bits[i] = bits[i >> 1] + (i & 1);
  const scene = (upto) => [
    ...bars(range(n + 1).map((i) => (i <= upto ? bits[i] : 0)), 0.6, (i) => ({ fade: i <= upto ? 1 : 0.2, hot: i === upto || undefined, top: i <= upto ? bits[i] : '', fx: i === upto && upto > 0 ? 'glow' : undefined })),
    ...range(n + 1).map((i) => B(`n${i}`, i * 1.15, 1.3, { w: 0.9, d: 0.6, h: 0.12, top: i.toString(2), hatch: 'uv', hot: i === upto || undefined })),
  ];
  const out = [
    T3('The setup', F('The numbers 0 to 8, written in binary in the back row. A number’s 1 bits are the 1s in its binary form: 5 = 101 has two.', scene(-1), [C('b', 'n5', '5 = 101: two 1 bits')])),
    T3('The catch', F('Counting each number’s bits from scratch works, but repeats work: 6 = 110 contains all the bits of 3 = 11, just shifted.', scene(-1), [C('s', 'n6', '110 = 11 + a 0')])),
    T3('The goal', F('For every number from 0 to 8, find how many 1 bits it has. The front bars will show the counts.', scene(-1))),
    T3('The key idea', F('i >> 1 (shift right) drops the last binary digit: it is i ÷ 2 rounded down, a smaller number already solved. The dropped digit is i & 1. So bits[i] = bits[i >> 1] + (i & 1).', scene(0), [C('z', 'b0', 'bits[0] = 0')])),
  ];
  for (let i = 1; i <= n; i++) out.push(T3(`bits[${i}] = ${bits[i >> 1]} + ${i & 1} = ${bits[i]}`, F(`${i} = ${i.toString(2)}. Drop the last digit to get ${i >> 1} (${(i >> 1).toString(2)}), which has ${bits[i >> 1]}; the dropped digit was ${i & 1}. So bits[${i}] = ${bits[i]}.`, scene(i), [], [{ from: `b${i >> 1}`, to: `b${i}` }]), { ms: 900 }));
  out.push(T3('The answer', F(`bits = [${bits.join(', ')}]: one entry per number from 0 to 8.`, scene(n))));
  out.push(T3('Check', F(`Spot-check: 7 = 111 has 3 and 8 = 1000 has 1. bits = [${bits.join(', ')}], one O(1) step per number, O(n) in total.`, scene(n), [C('c', 'b7', '111 → 3 ✓', { hot: true })])));
  return out;
}

// ---------- coin change (greedy fails, DP works) ----------
function changeFrames() {
  const coins = [1, 3, 4];
  const T = 6;
  const dp = [0];
  const from = [];
  const table = (upto, hot) => [
    ...range(T + 1).map((a) => B(`b${a}`, a * 1.15, 0, { h: a <= upto ? Math.max(0.12, dp[a] * 0.5) : 0.12, top: a <= upto ? dp[a] : '', hatch: 'ice', fade: a <= upto ? 1 : 0.2, hot: a === hot || undefined, fx: a === hot && a > 0 ? 'glow' : undefined })),
    ...range(T + 1).map((a) => B(`m${a}`, a * 1.15, 1.3, { w: 0.9, d: 0.5, h: 0.1, top: a, hatch: 'uv', hot: a === hot || undefined })),
  ];
  const pile = (cs, tag, fx) => cs.map((c, i) => B(`${tag}${i}`, i * 1.3, 2.9, { w: 1, d: 1, h: 0.3, hatch: 'volt', top: c, fx }));
  const out = [
    T3('The setup', F('You have coins worth 1, 3 and 4, as many of each as you like. You must pay exactly 6.', [...table(-1), ...pile(coins, 'k')], [C('k', 'k1', 'coin types')])),
    T3('The rules', F('The coins must add up to exactly 6, no more and no less. Fewer coins is better.', [...table(-1), ...pile(coins, 'k')])),
    T3('The goal', F('Find the fewest coins that make 6, and which coins they are.', [...table(-1), ...pile(coins, 'k')])),
    T3('The catch: greedy fails', F('Grabbing the biggest coin that fits gives 4, then 1, then 1: three coins. But 3 + 3 makes 6 with just two. Taking the biggest first is not always best.', [...table(-1), ...pile([4, 1, 1], 'g')], [C('g', 'g1', 'greedy: 3 coins', { bad: true })])),
    T3('The key idea', F('Build a table. dp[a] = the fewest coins that make amount a (the amounts are in the back row). The last coin is 1, 3 or 4, so dp[a] = 1 + the smallest of dp[a − 1], dp[a − 3], dp[a − 4]. dp[0] = 0.', table(0, 0), [C('z', 'b0', 'dp[0] = 0')])),
  ];
  for (let a = 1; a <= T; a++) {
    let best = Infinity;
    const opts = [];
    for (const c of coins) {
      if (c > a) continue;
      opts.push(`last coin ${c}: dp[${a - c}] + 1 = ${dp[a - c] + 1}`);
      if (dp[a - c] + 1 < best) (best = dp[a - c] + 1), (from[a] = a - c);
    }
    dp[a] = best;
    out.push(T3(`dp[${a}] = ${best}`, F(`Amount ${a}. ${opts.join('; ')}. The smallest is ${best}.`, table(a, a), [], [{ from: `b${from[a]}`, to: `b${a}` }]), { ms: 900 }));
  }
  const used = [];
  for (let a = T; a > 0; a = from[a]) used.push(a - from[a]);
  out.push(T3(`The answer: ${dp[T]} coins`, F(`Pay 6 with ${dp[T]} coins: ${used.join(' + ')}.`, [...table(T, T), ...pile(used, 'u', 'sparkle')], [C('u', 'b6', `${dp[T]} coins`, { hot: true })])));
  out.push(T3('Check', F(`dp[6] = ${dp[T]}: ${dp[T]} coins (${used.join(' + ')}). Follow the arrows back to read which coins: 6 came from ${from[T]}, and ${from[T]} from ${from[from[T]]}. O(amount × coins) time.`, [...table(T, T), ...pile(used, 'u', 'sparkle')], [C('u', 'b6', `${used.join(' + ')} = 6 ✓`, { hot: true })])));
  return out;
}

// ---------- unique paths (grid DP) ----------
function pathFrames() {
  const R = 4;
  const Cn = 5;
  const g = range(R).map(() => new Array(Cn).fill(0));
  for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) g[r][c] = r === 0 || c === 0 ? 1 : g[r - 1][c] + g[r][c - 1];
  // cells: how many cells are filled so far, row by row; the newest glows, the finished corner sparkles
  const scene = (cells) => range(R * Cn).map((i) => {
    const r = Math.floor(i / Cn);
    const c = i % Cn;
    const on = i < cells;
    return B(`c${i}`, c * 1.05, r * 1.05, { w: 0.95, d: 0.95, h: on ? 0.15 + g[r][c] * 0.022 : 0.12, top: on ? g[r][c] : '', hatch: i === 0 ? 'volt' : i === R * Cn - 1 ? 'plasma' : 'ice', fade: on ? 1 : 0.3, fx: i === cells - 1 ? (i === R * Cn - 1 ? 'sparkle' : 'glow') : undefined });
  });
  const ends = [C('s', 'c0', 'start'), C('e', `c${R * Cn - 1}`, 'finish')];
  const out = [
    T3('The setup', F(`A grid of ${R} rows and ${Cn} columns. A robot starts in the top-left square (yellow) and wants to reach the bottom-right square (pink).`, scene(0), ends)),
    T3('The rules', F('Each move goes one square right or one square down. The robot never moves left or up, so every route has the same length.', scene(0), ends)),
    T3('The goal', F('Count how many different routes lead from start to finish.', scene(0), ends)),
    T3('The key idea', F('Write in each square how many routes reach it. A square can be entered only from above or from the left, so its number = the number above + the number to its left. Squares on the top row or left column have just 1.', scene(0), ends)),
  ];
  // played, the table fills cell by cell in one even run, resting at the end of each row
  for (let r = 0; r < R; r++)
    for (let c = 0; c < Cn; c++) {
      const v = g[r][c];
      const edge = r === 0 || c === 0;
      out.push(T3(edge ? `Square (${r + 1}, ${c + 1}) = 1 · edge` : `Square (${r + 1}, ${c + 1}) = ${g[r - 1][c]} + ${g[r][c - 1]} = ${v}`, F(edge ? 'On the top row or left column there is only one route: straight along the edge.' : `Routes from above (${g[r - 1][c]}) plus routes from the left (${g[r][c - 1]}): ${v}.`, scene(r * Cn + c + 1)), { ms: 260, flow: true, ...(c === Cn - 1 ? { hold: 1400 } : {}) }));
    }
  const ans = g[R - 1][Cn - 1];
  out.push(T3(`The answer: ${ans} routes`, F(`The finish square holds ${ans}: there are ${ans} different routes.`, scene(R * Cn), [C('e', `c${R * Cn - 1}`, `${ans} routes`, { hot: true })])));
  out.push(T3('Check', F(`${ans} paths. Check another way: every route is ${R + Cn - 2} moves, ${R - 1} down and ${Cn - 1} right, so count the ways to choose which ${R - 1} of the ${R + Cn - 2} moves go down: C(${R + Cn - 2}, ${R - 1}) = ${ans}.`, scene(R * Cn), [C('e', `c${R * Cn - 1}`, `C(${R + Cn - 2}, ${R - 1}) = ${ans} ✓`, { hot: true })])));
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
  world: (s) => F('', hanoiScene(s).map((b) => (b.key === 'base2' && s[2].length === 3 ? { ...b, fx: 'sparkle' } : b)), ROD_NAMES),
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
  world: (s) => ({ ...F('', ...jugWorld(s)), ms: 1500, flow: true }),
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
      ...s.map((i) => B(`q${i}`, (i % QN) + 0.2, Math.floor(i / QN) + 0.2, { z: 0.15, w: 0.56, d: 0.56, h: 0.9, hatch: 'volt', top: 'Q', hot: s.some((j) => j !== i && attacks(i, j)) ? 'bad' : undefined, fx: s.length === QN && !s.some((a) => s.some((b) => a !== b && attacks(a, b))) ? 'sparkle' : undefined })),
    ]),
  done: (s) => (s.length === QN && s.every((i) => s.every((j) => j === i || !attacks(i, j))) ? `Solved: ${QN} queens, no attacks. A ${QN} × ${QN} board has 10 solutions; try another.` : null),
};

// ---------- house robber (DP: take or skip) ----------
function robberFrames() {
  const v = [2, 7, 9, 3, 1];
  const best = [];
  const row = (upto, pick = new Set()) => [
    ...v.map((x, i) => B(`h${i}`, i * 1.4, 0, { w: 1.1, d: 1.1, h: 0.4 + x * 0.12, top: x, hatch: pick.has(i) ? 'volt' : 'ice', hot: i === upto || undefined, fade: pick.size && !pick.has(i) ? 0.35 : 1, fx: i === upto && !pick.size ? 'glow' : undefined })),
    ...v.map((_, i) => B(`b${i}`, i * 1.4, 2.4, { w: 1.1, d: 1.1, h: i <= upto ? Math.max(0.12, best[i] * 0.09) : 0.12, top: i <= upto ? best[i] : '', hatch: 'uv', fade: i <= upto ? 1 : 0.2, fx: pick.size && i === v.length - 1 ? 'sparkle' : undefined })),
  ];
  const out = [
    T3('The setup', F('Five houses in a row hold 2, 7, 9, 3 and 1 (the front row, house 1 on the left).', row(-1), [C('m', 'h2', 'money in house 3')])),
    T3('The rules', F('Robbing two houses that are next to each other sets off the alarm. Any set of houses with no two neighbours is fine.', row(-1), [C('n', 'h1', 'neighbours: not both', { bad: true })])),
    T3('The goal', F('Find the most money you can take without setting off the alarm.', row(-1))),
    T3('The catch', F('Taking the biggest first can fail: on 2, 3, 2 it grabs the 3 and loses to 2 + 2 = 4. We need a method that is always right.', row(-1))),
    T3('The key idea', F('best[i] = the most from houses 1 to i (the back row). At house i, either skip it and keep best[i − 1], or rob it: its money + best[i − 2]. Take the larger.', row(-1), [C('b', 'b0', 'best[i]')])),
  ];
  v.forEach((x, i) => {
    const skip = i ? best[i - 1] : 0;
    const take = x + (i > 1 ? best[i - 2] : 0);
    best[i] = Math.max(skip, take);
    out.push(T3(`House ${i + 1}: max(${skip}, ${take}) = ${best[i]}`, F(`Skip house ${i + 1} and keep ${skip}, or rob it: ${x} + ${i > 1 ? best[i - 2] : 0} = ${take}. best[${i + 1}] = ${best[i]}.`, row(i), [], i > 1 ? [{ from: `b${i - 2}`, to: `b${i}` }] : []), { ms: 1000 }));
  });
  const pick = new Set();
  for (let i = v.length - 1; i >= 0; ) {
    if (i === 0 || best[i] !== best[i - 1]) (pick.add(i), (i -= 2));
    else i -= 1;
  }
  const order = [...pick].sort((p, q) => p - q);
  out.push(T3(`The answer: ${best.at(-1)}`, F(`The most is ${best.at(-1)}, from houses ${order.map((i) => i + 1).join(', ')}.`, row(v.length - 1, pick), [C('t', `b${v.length - 1}`, `${best.at(-1)}`, { hot: true })])));
  out.push(T3('Check', F(`The most is ${best.at(-1)}: rob houses ${order.map((i) => i + 1).join(', ')} (${order.map((i) => v[i]).join(' + ')}). No two are neighbours. best[i] = max(best[i−1], best[i−2] + v[i]): O(n) time, two variables of space.`, row(v.length - 1, pick), [C('t', `b${v.length - 1}`, `${order.map((i) => v[i]).join(' + ')} = ${best.at(-1)} ✓`, { hot: true })])));
  return out;
}

// ---------- Gray code (bits) ----------
function grayFrames() {
  const show = (codes, flip = [], fx, bad) => codes.map((c, i) => B(`g${i}`, i * 1.4, 0, { w: 1.2, d: 1, h: 0.5, top: c, hatch: i < codes.length / 2 || codes.length < 3 ? 'ice' : 'uv', hot: flip.includes(i) ? (bad ? 'bad' : true) : undefined, fx: flip.includes(i) && !bad ? 'glow' : i === 0 || i === codes.length - 1 ? fx : undefined })); // fx: the two ends, which also differ in one bit
  const plain = range(8).map((i) => i.toString(2).padStart(3, '0'));
  let codes = ['0', '1'];
  const out = [
    T3('The setup', F('There are 8 three-bit codes, 000 to 111. Counting in order, 011 → 100 changes all three bits at once.', show(plain, [3, 4], undefined, true), [C('j', 'g4', '3 bits change', { bad: true })])),
    T3('The rules', F('List each of the 8 codes exactly once. Each code must differ from the one before it in exactly one bit: one 0 becomes 1, or one 1 becomes 0.', show(plain))),
    T3('The goal', F('Find such an order, starting from 000. (Like a dial that never jumps.)', show(plain), [C('s', 'g0', 'start')])),
    T3('The key idea', F('Build it up: solve it for 1 bit, then mirror the list to get 2 bits, then mirror again for 3 bits.', show(codes))),
    T3('Step 1 · One bit', F('With 1 bit the list is just 0, 1. They differ in one bit.', show(codes))),
  ];
  for (let n = 2; n <= 3; n++) {
    const mirrored = [...codes].reverse();
    out.push(T3(`Step ${n === 2 ? 2 : 4} · Mirror the ${n - 1}-bit list`, F(`Copy the list and add it backwards: ${[...codes, ...mirrored].join(', ')}. Where the halves meet, the same code appears twice.`, show([...codes, ...mirrored])), { ms: 1200 }));
    codes = [...codes.map((c) => `0${c}`), ...mirrored.map((c) => `1${c}`)];
    out.push(T3(`Step ${n === 2 ? 3 : 5} · Put 0 and 1 in front`, F(`Put 0 in front of the first half and 1 in front of the mirrored half: ${codes.join(', ')}. Inside each half the steps were already one bit; at the join only the new front bit changes.`, show(codes, [codes.length / 2 - 1, codes.length / 2])), { ms: 900 }));
  }
  out.push(T3('The answer', F(`The order is ${codes.join(', ')}.`, show(codes, [], 'sparkle'))));
  out.push(T3('Check', F(`${codes.join(', ')}: each neighbour differs in one bit, even the last back to the first. Shortcut: code i = i XOR (i >> 1).`, show(codes, [], 'sparkle'))));
  return out;
}

// ---------- add without + (bits) ----------
function addFrames() {
  const bits = (n) => n.toString(2).padStart(4, '0');
  const rows = (a, b, hot, done) => [
    ...range(4).map((k) => B(`a${k}`, k * 1.2, 0, { top: bits(a)[k], hatch: 'ice', hot: hot === 'a' || undefined, fx: done && k === 3 ? 'sparkle' : undefined })),
    ...range(4).map((k) => B(`b${k}`, k * 1.2, 2, { top: bits(b)[k], hatch: 'uv', hot: hot === 'b' || undefined, fx: hot === 'b' && bits(b)[k] === '1' ? 'glow' : undefined })),
  ];
  let a = 5;
  let b = 3;
  const lbl = (x, y, xl = 'a', yl = 'b') => [C('a', 'a3', `${xl} = {n}`, { n: x }), C('b', 'b0', `${yl} = {n}`, { n: y })];
  const out = [
    T3('The setup', F(`Two numbers, 5 and 3, written in binary: a = ${bits(a)} (front row) and b = ${bits(b)} (back row).`, rows(a, b), lbl(a, b))),
    T3('The rules', F('You may not use + or −. You may use bit operations: XOR (^, 1 where the bits differ), AND (&, 1 where both bits are 1) and shift (<< 1, every bit one place left).', rows(a, b), lbl(a, b))),
    T3('The goal', F('Compute 5 + 3 using only those operations.', rows(a, b), lbl(a, b))),
    T3('The key idea', F('Adding two bits gives a sum bit and maybe a carry. The sum bit, ignoring carries, is XOR. A carry appears where both bits are 1 (AND) and belongs one place to the left (<< 1). Add the carries in the same way, until none are left.', rows(a, b), lbl(a, b))),
  ];
  let r = 0;
  while (b) {
    r++;
    const sum = a ^ b;
    const carry = (a & b) << 1;
    out.push(T3(`Round ${r} · sum ^ and carry &`, F(`Sum without carries: ${bits(a)} ^ ${bits(b)} = ${bits(sum)}. Carries: ${bits(a)} & ${bits(b)} = ${bits(a & b)}, moved left: ${bits(carry)}.${carry ? ' Now add these two.' : ' No carries left.'}`, rows(sum, carry, carry ? 'b' : 'a'), lbl(sum, carry, 'sum', 'carry')), { ms: 1200 }));
    a = sum;
    b = carry;
  }
  out.push(T3(`The answer: ${a}`, F(`No carries are left, so the sum row holds the answer: ${bits(a)} = ${a}.`, rows(a, 0, 'a', true), [C('a', 'a3', '{n}', { n: a, hot: true })])));
  out.push(T3('Check', F(`0101 + 0011 = ${bits(a)} = ${a}, which is 5 + 3. Each round moves the carries one place left, so it always finishes (within 32 rounds for 32-bit numbers).`, rows(a, 0, 'a', true), [C('a', 'a3', '5 + 3 = {n} ✓', { n: a, hot: true })])));
  return out;
}

// ---------- partition equal subset sum (DP over sums) ----------
function partitionFrames() {
  const nums = [1, 5, 11, 5];
  const T = nums.reduce((x, y) => x + y, 0) / 2;
  const can = [true, ...new Array(T).fill(false)];
  const scene = (fresh = [], cur = -1, pick) => [
    ...range(T + 1).map((s) => B(`s${s}`, s * 1.05, 0, { w: 0.9, d: 0.9, h: can[s] ? 0.8 : 0.12, top: s, hatch: can[s] ? 'volt' : 'uv', tint: can[s] ? 'volt' : undefined, hot: fresh.includes(s) || undefined, fx: fresh.includes(s) ? (s === T && fresh.length === 1 ? 'sparkle' : 'glow') : undefined })),
    ...nums.map((x, i) => B(`n${i}`, 3 + i * 1.3, -2.2, { w: 1, d: 1, h: 0.5, top: x, hatch: pick ? (pick.includes(i) ? 'volt' : 'ice') : 'plasma', hot: i === cur || undefined, fx: i === cur ? 'glow' : undefined })),
  ];
  const out = [
    T3('The setup', F('Four numbers: 1, 5, 11 and 5 (the row of tiles at the back). Split them into two groups.', scene(), [C('n', 'n2', 'the numbers')])),
    T3('The rules', F('Every number goes into exactly one of the two groups. The two groups must have the same sum.', scene())),
    T3('The goal', F('Decide whether such a split exists, and if so, find it.', scene())),
    T3('The key idea', F(`The total is 22, so each group must sum to ${T}. So the question is: can some of the numbers add up to exactly ${T}? The front row is the sums 0 to ${T}; a raised block is a sum we can make. At first, only 0 (take nothing).`, scene(), [C('t', `s${T}`, `target ${T}`, { hot: true })])),
  ];
  nums.forEach((x, i) => {
    const fresh = [];
    for (let s = T; s >= x; s--) if (can[s - x] && !can[s]) (can[s] = true), fresh.push(s);
    fresh.sort((p, q) => p - q);
    out.push(T3(`Step ${i + 1} · Add ${x}${fresh.length ? `: new sums ${fresh.join(', ')}` : ': nothing new'}`, F(`Every sum we could already make, plus ${x}, can now be made too${fresh.length ? ` (${fresh.join(', ')})` : ', but none are new'}. Work from high sums to low so ${x} is used once.`, scene(fresh, i)), { ms: 1200 }));
  });
  out.push(T3('The answer: yes', F(`${T} can be made, so the split exists: 11 in one group, 1 + 5 + 5 in the other.`, scene([T], -1, [0, 1, 3]), [C('t', `s${T}`, `sum ${T}`, { hot: true })])));
  out.push(T3('Check', F(`${T} is reachable, and the leftover numbers form the other group: 11 = 1 + 5 + 5. The table is O(n × sum) time and O(sum) space.`, scene([T], -1, [0, 1, 3]), [C('t', `s${T}`, '11 = 1 + 5 + 5 ✓', { hot: true })])));
  return out;
}

// ---------- shared scenes for the river and 15-puzzle games ----------
const RIVER_WHO = ['farmer', 'wolf', 'goat', 'cabbage'];
const riverSafe = (s) => !((s[1] === s[2] && s[0] !== s[1]) || (s[2] === s[3] && s[0] !== s[2]));
// the boat waits at the farmer's bank with a wake rippling round it; everyone across gets a sparkle on the farmer.
// Boat and passengers sit just above the water (z), so they draw over the river while they cross it
const riverScene = (s) => [
  B('river', 3.3, -0.6, { w: 3.2, d: 5.6, h: 0.05, hatch: 'ice', fade: 0.5 }),
  B('boat', s[0] ? 5.1 : 3.5, 1.2, { z: 0.05, w: 1.2, d: 1.8, h: 0.22, hatch: 'volt', fx: 'ripple', fxs: 1.6 }),
  ...RIVER_WHO.map((n, i) => B(`a${i}`, s[i] ? 7 : 0, i * 1.3, { z: 0.06, w: 2.8, d: 0.9, h: i ? 0.7 : 1.3, hatch: ['plasma', 'uv', 'acid', 'volt'][i], face: n, fx: !i && s.every((v) => v === 1) ? 'sparkle' : undefined })),
];

const riverPlay = {
  goal: 'Get the farmer, wolf, goat and cabbage across. The boat holds the farmer and one passenger. Never leave the wolf with the goat, or the goat with the cabbage.',
  start: () => [0, 0, 0, 0],
  moves: (s) => [
    { label: 'Cross alone', next: s.map((v, j) => (j ? v : 1 - v)) },
    ...[1, 2, 3].map((i) => ({ label: `Take the ${RIVER_WHO[i]}`, next: s[i] === s[0] ? s.map((v, j) => (j === 0 || j === i ? 1 - v : v)) : null })),
  ],
  world: (s) => ({ ...F('', riverScene(s)), ms: 1400 }),
  lost: (s) => (riverSafe(s) ? null : s[1] === s[2] && s[0] !== s[1] ? 'The wolf ate the goat. Undo and try another move.' : 'The goat ate the cabbage. Undo and try another move.'),
  done: (s, n) => (s.every((v) => v === 1) ? `Everyone is across in ${n} crossings.${n === 7 ? ' That is the minimum.' : ' The minimum is 7.'}` : null),
};

const FIFTEEN_SOLVED = [...range(15).map((i) => i + 1), 0];
const FIFTEEN_WIN = B('win', 1.5, 1.5, { z: 0.55, w: 1, d: 1, h: 0.05, ghost: true, fx: 'sparkle', fxs: 1.6 });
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
  world: (s) => F('', s.join() === FIFTEEN_SOLVED.join() ? [...fifteenBoard(s), FIFTEEN_WIN] : fifteenBoard(s)),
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
    if (s.shown) return { ...F('', balance(all, s.shown.L, s.shown.R, s.shown.tilt)), ms: 900, flow: true };
    const on = (side) => Object.keys(s.pans).filter((n) => s.pans[n] === side).map(Number);
    return F('', balance(all, on('L'), on('R'), '=', (n) => (s.guess && n === s.fake ? { hot: 'bad', fx: s.guess.n === s.fake && s.guess.heavy === s.heavy ? 'sparkle' : 'glow' } : null)));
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
  world: (s) => ({
    ...F('', [
      B('river', 2.2, -0.6, { w: 3.2, d: 5.6, h: 0.05, hatch: 'ice', fade: 0.5 }),
      ...BRIDGE_T.map((t, i) => B(`p${t}`, s.side[i] ? 6 : 0, i * 1.3, { w: 1, d: 0.9, h: 1.3, hatch: 'plasma', top: t })),
      B('torch', s.torch ? 7.3 : -1.1, 2, { w: 0.3, d: 0.3, h: 1.8, hatch: 'volt', hot: true, fx: 'fire', fxs: 0.8 }),
    ], [C('t', 'torch', '{n} min', { n: s.total, dx: -90, dy: -40 })]),
    ms: 1600,
    flow: true,
  }),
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
  world: (s) => F('', range(JN).map((i) => B(`p${i}`, ...ringAt(i, JN), { w: 1, d: 1, h: 1.2, hatch: 'plasma', top: i + 1, fade: s.alive.includes(i) ? 1 : 0.15, hot: s.wrong === i ? 'bad' : undefined, fx: s.alive.length === 1 && s.alive[0] === i ? 'sparkle' : undefined }))),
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
      return B(`d${d}`, (i % 8) * 1.05, Math.floor(i / 8) * 1.05, { w: 0.9, d: 0.9, h: up ? 0.9 : 0.15, top: d, hatch: up ? 'volt' : 'uv', tint: up ? 'volt' : undefined, hot: s.checked && open(d) !== s.pick.includes(d) ? 'bad' : undefined, fx: s.checked && open(d) && sameSet(s.pick, [1, 4, 9, 16]) ? 'sparkle' : undefined });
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
    const found = s.broke === s.safe + 1;
    return { ms: 1000, flow: true, ...F('', [
      // floors known safe are acid, known to break are red, still unknown ice; every 6th floor is a darker band to count by
      ...range(EF).map((i) => B(`f${i + 1}`, 0, 0, { z: i * k, w: 1.4, d: 1.4, h: k * 0.85, hatch: i + 1 <= s.safe ? 'acid' : i + 1 >= s.broke ? 'bad' : (i + 1) % 6 ? 'ice' : 'uv' })),
      ...(last ? [B('egg', 2, 0.3, { z: (last.f - 1) * k, w: 0.6, d: 0.6, h: 0.5, hatch: last.broke ? 'bad' : 'volt', hot: last.broke ? 'bad' : true, fx: found ? 'sparkle' : undefined })] : []),
    ], last ? [C('e', 'egg', `floor {n}: ${last.broke ? 'broke' : 'safe'}`, { n: last.f, bad: last.broke, hot: !last.broke })] : []) };
  },
  lost: (s) => (!s.eggs && s.broke !== s.safe + 1 ? `Out of eggs, and F could still be anything from ${s.safe} to ${s.broke - 1}. With one egg left, only floor-by-floor steps are safe.` : null),
  done: (s) => (s.broke === s.safe + 1 ? `F = ${s.safe}, found in ${s.drops.length} drops.${s.drops.length <= 8 ? '' : ' A plan of 8, 15, 21, 26, 30, 33, 35, 36 never needs more than 8.'}` : null),
};

const CHANGE_COINS = [1, 3, 4];
const changeBest = (t) => {
  const dp = [0];
  for (let a = 1; a <= t; a++) dp[a] = 1 + Math.min(...CHANGE_COINS.filter((c) => c <= a).map((c) => dp[a - c]));
  return dp[t];
};
const changePlay = {
  goal: 'Coins of 1, 3 and 4. Pay the amount exactly with as few coins as you can. Grabbing the biggest coin first is not always best.',
  start: (rnd = Math.random) => ({ T: [6, 10, 13][Math.floor(rnd() * 3)], coins: [] }),
  count: (s) => `${s.coins.reduce((a, c) => a + c, 0)} of ${s.T} · ${s.coins.length} coin${s.coins.length === 1 ? '' : 's'}`,
  moves: (s) => {
    const sum = s.coins.reduce((a, c) => a + c, 0);
    return CHANGE_COINS.map((c) => ({ label: `Add a ${c}`, next: sum + c <= s.T ? { ...s, coins: [...s.coins, c] } : null }));
  },
  world: (s) => {
    const sum = s.coins.reduce((a, c) => a + c, 0);
    return { ...F('', [
      ...range(s.T).map((a) => B(`a${a}`, a * 0.75, 0, { w: 0.65, d: 0.65, h: a < sum ? 0.5 : 0.1, hatch: a < sum ? 'volt' : 'ice', tint: a < sum ? 'volt' : undefined, top: a === s.T - 1 ? s.T : '', fx: a === s.T - 1 && sum === s.T ? 'sparkle' : undefined })),
      ...s.coins.map((c, i) => B(`c${i}`, i * 1.2, 2, { w: 1, d: 1, h: 0.3, hatch: 'acid', top: c })),
    ]), ms: 800 };
  },
  done: (s) => {
    const n = s.coins.length;
    const best = changeBest(s.T);
    return s.coins.reduce((a, c) => a + c, 0) === s.T ? `${s.T} paid with ${n} coin${n === 1 ? '' : 's'}.${n === best ? ' That is the fewest.' : ` The fewest is ${best}: think of dp[a] = 1 + min(dp[a − c]).`}` : null;
  },
};

const KN = 8;
const KJ = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const square = ([r, c]) => `${'abcdefgh'[c]}${r + 1}`;
const knightPlay = {
  goal: 'Jump the knight from a1 to h8, the opposite corner, in as few moves as you can. Tap a square the knight can reach.',
  cols: KN,
  start: () => [[0, 0]],
  // the whole board as a grid, rank 8 on top like a chessboard: reachable squares are named, the rest blank and disabled
  moves: (s) => {
    const [r, c] = s.at(-1);
    const end = r === KN - 1 && c === KN - 1;
    return range(KN * KN).map((i) => {
      const to = [KN - 1 - Math.floor(i / KN), i % KN];
      const reach = !end && KJ.some(([a, b]) => r + a === to[0] && c + b === to[1]);
      const here = to[0] === r && to[1] === c;
      return { label: reach ? square(to) : here ? '♞' : '', aria: `${square(to)}${here ? ', the knight' : reach ? ', jump here' : ''}`, on: here, next: reach ? [...s, to] : null };
    });
  },
  world: (s) => {
    const step = new Map(s.map((p, i) => [p.join(), i]));
    const [r, c] = s.at(-1);
    return F('', [
      ...range(KN * KN).map((i) => {
        const k = `${Math.floor(i / KN)},${i % KN}`;
        return B(`t${i}`, i % KN, Math.floor(i / KN), { w: 0.96, d: 0.96, h: 0.15, hatch: (i + Math.floor(i / KN)) % 2 ? 'uv' : 'ice', top: step.has(k) ? step.get(k) : '', tint: step.has(k) ? 'volt' : undefined });
      }),
      B('knight', c + 0.2, r + 0.2, { z: 0.15, w: 0.56, d: 0.56, h: 0.9, hatch: 'plasma', hot: true, fx: r === KN - 1 && c === KN - 1 ? 'sparkle' : 'glow' }),
    ], [C('g', `t${KN * KN - 1}`, 'h8')]);
  },
  done: (s, n) => (s.at(-1).join() === `${KN - 1},${KN - 1}` ? `The knight reached h8 in ${n} moves.${n === 6 ? ' That is the fewest.' : ' The fewest is 6: breadth-first search finds it layer by layer.'}` : null),
};

const GB = 3;
const bin = (v) => v.toString(2).padStart(GB, '0');
const oneBit = (a, b) => [1, 2, 4].includes(a ^ b);
const grayPlay = {
  goal: `Start at 000 and visit all ${2 ** GB} three-bit codes, each one differing from the last in exactly one bit. Tap the next code.`,
  cols: GB,
  start: () => [0],
  count: (s) => `${s.length} of ${2 ** GB} codes`,
  moves: (s) => range(GB).map((k) => {
    const to = s.at(-1) ^ (1 << (GB - 1 - k));
    return { label: bin(to), aria: `${bin(to)}, flip bit ${k + 1}${s.includes(to) ? ', already used' : ''}`, next: s.includes(to) ? null : [...s, to] };
  }),
  world: (s) => F('', [
    ...s.map((v, i) => B(`g${i}`, i * 1.4, 0, { w: 1.2, d: 1, h: 0.5, top: bin(v), hatch: 'ice', hot: i === s.length - 1 || undefined, fx: i === s.length - 1 && s.length > 1 ? (s.length === 2 ** GB ? 'sparkle' : 'glow') : undefined })),
    ...range(2 ** GB).filter((v) => !s.includes(v)).map((v, i) => B(`r${v}`, i * 1.4, 2.4, { w: 1.2, d: 1, h: 0.15, top: bin(v), hatch: 'uv', fade: 0.45 })),
  ]),
  lost: (s) => {
    const left = range(2 ** GB).filter((v) => !s.includes(v));
    return left.length && range(GB).every((k) => s.includes(s.at(-1) ^ (1 << k))) ? `Stuck at ${bin(s.at(-1))}: every code one bit away is used, but ${left.map(bin).join(', ')} ${left.length === 1 ? 'is' : 'are'} left. Undo and try another order.` : null;
  },
  done: (s) => (s.length === 2 ** GB ? `All ${2 ** GB} codes, one bit apart: ${s.map(bin).join(', ')}.${oneBit(s[0], s.at(-1)) ? ' The last is one bit from the first too, so it wraps round like a dial.' : ''}` : null),
};

const PN = [2, 3, 7, 8, 10];
const partitionPlay = {
  goal: `Split ${PN.join(', ')} into two piles with the same sum. Tap a number to move it to the other pile.`,
  cols: PN.length,
  start: () => [],
  count: (s) => {
    const R = s.reduce((a, i) => a + PN[i], 0);
    return `${PN.reduce((a, v) => a + v, 0) - R} | ${R}`;
  },
  moves: (s) => PN.map((v, i) => ({ label: String(v), aria: `${v}, in the ${s.includes(i) ? 'right' : 'left'} pile`, on: s.includes(i), next: s.includes(i) ? s.filter((j) => j !== i) : [...s, i] })),
  world: (s) => {
    const pile = (right) => PN.map((v, i) => [v, i]).filter(([, i]) => s.includes(i) === right);
    const sum = (right) => pile(right).reduce((a, [v]) => a + v, 0);
    return { ...F('', [
      ...[false, true].map((right) => B(right ? 'R' : 'L', -0.2, right ? 2.3 : -0.2, { w: PN.length * 1.15 + 0.2, d: 1.3, h: 0.08, hatch: 'uv', fx: sum(false) === sum(true) ? 'sparkle' : undefined })),
      ...[false, true].flatMap((right) => pile(right).map(([v, i], k) => B(`n${i}`, k * 1.15, right ? 2.5 : 0, { z: 0.08, w: 0.9, d: 0.9, h: v * 0.1, hatch: 'acid', top: v }))),
    ], [false, true].map((right) => C(right ? 'rs' : 'ls', right ? 'R' : 'L', `${right ? 'right' : 'left'}: ${sum(right)}`, right ? { dx: -50, dy: 75, up: false, hot: sum(false) === sum(true) } : { dx: 70, dy: -70, hot: sum(false) === sum(true) }))), ms: 700 };
  },
  done: (s) => {
    const R = s.reduce((a, i) => a + PN[i], 0);
    const half = PN.reduce((a, v) => a + v, 0) / 2;
    return R === half ? `Fair: ${PN.filter((_, i) => !s.includes(i)).join(' + ')} = ${s.map((i) => PN[i]).join(' + ')} = ${half}. The DP asks the same question: is half the total a reachable sum?` : null;
  },
};

// a random order of 0..n-1 (start states take rnd so tests can fix them)
const shuffle = (n, rnd) => {
  const a = range(n);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const BULB = 'ABC';
const switchPlay = {
  goal: 'Each switch outside works one of bulbs A, B and C inside, wired at random. Flip switches and wait as you like, walk in once, then say which switch works each bulb.',
  start: (rnd = Math.random) => ({ wire: shuffle(3, rnd), on: [false, false, false], warm: [false, false, false], inside: false, guess: [null, null, null], checked: false }),
  moves: (s) =>
    s.inside
      ? range(3).map((i) => ({ label: `Bulb ${BULB[i]}: ${s.guess[i] == null ? '?' : `S${s.guess[i] + 1}`}`, aria: `bulb ${BULB[i]}, your guess ${s.guess[i] == null ? 'not set' : `switch ${s.guess[i] + 1}`}; tap to change`, next: s.checked ? null : { ...s, guess: s.guess.map((g, k) => (k === i ? ((g ?? -1) + 1) % 3 : g)) } }))
      : range(3).map((i) => ({ label: `S${i + 1} ${s.on[i] ? 'on' : 'off'}`, aria: `switch ${i + 1}, ${s.on[i] ? 'on' : 'off'}; tap to flip`, next: { ...s, on: s.on.map((v, k) => (k === i ? !v : v)) } })),
  actions: (s) =>
    s.inside
      ? [{ label: 'Check', next: !s.checked && s.guess.every((g) => g != null) ? { ...s, checked: true } : null }]
      : [
          { label: 'Wait 10 minutes', next: { ...s, warm: s.warm.map((w, k) => w || s.on[k]) } },
          { label: 'Walk in', next: { ...s, inside: true } },
        ],
  status: (s) => (s.inside ? `Inside: ${range(3).map((i) => `${BULB[i]} is ${s.on[s.wire[i]] ? 'lit' : 'dark'}${s.warm[s.wire[i]] ? ' and warm' : ''}`).join(', ')}.` : ''),
  world: (s) =>
    F('', [
      ...range(3).map((i) => B(`s${i}`, i * 2, 0, { w: 1, d: 0.6, h: 0.5, hatch: 'uv', face: `S${i + 1}`, hot: s.on[i] || undefined })),
      ...range(3).map((i) => {
        const sw = s.wire[i];
        const seen = s.inside ? (s.on[sw] ? 'lit' : s.warm[sw] ? 'warm' : 'cold') : '?';
        const wrong = s.checked && s.guess[i] !== sw;
        return B(`l${i}`, i * 2, 4, { w: 1.4, d: 1.4, h: 1, hatch: 'ice', face: BULB[i], top: seen, hot: wrong ? 'bad' : seen === 'lit' || undefined, tint: seen === 'warm' ? 'plasma' : seen === 'lit' ? 'volt' : undefined, fx: seen === 'lit' ? 'glow' : undefined });
      }),
    ]),
  lost: (s) => (s.checked && s.guess.some((g, i) => g !== s.wire[i]) ? `Not quite: ${range(3).map((i) => `${BULB[i]} is S${s.wire[i] + 1}`).join(', ')}. Lit or dark splits only two ways; heat gives the third.` : null),
  done: (s) => {
    if (!s.checked || s.guess.some((g, i) => g !== s.wire[i])) return null;
    const sure = new Set(range(3).map((k) => `${s.on[k]}${s.warm[k]}`)).size === 3;
    return `Right: ${range(3).map((i) => `${BULB[i]} is S${s.wire[i] + 1}`).join(', ')}.${sure ? ' Lit, warm and cold: three clues for three switches.' : ' Lucky, though: what you saw could not tell all three apart. Heat is the missing clue.'}`;
  },
};

const BOX_LABEL = ['APPLES', 'ORANGES', 'MIXED'];
const BOX_KIND = ['apples', 'oranges', 'mixed'];
const boxPlay = {
  goal: 'Every label is wrong. Take one fruit from one box, then relabel all three.',
  start: (rnd = Math.random) => ({ content: rnd() < 0.5 ? ['oranges', 'mixed', 'apples'] : ['mixed', 'apples', 'oranges'], mix: rnd() < 0.5 ? 'apple' : 'orange', picked: null, guess: [null, null, null], checked: false }),
  moves: (s) =>
    s.picked == null
      ? range(3).map((i) => ({ label: `Take from ${BOX_LABEL[i]}`, aria: `take one fruit from the box labelled ${BOX_LABEL[i].toLowerCase()}`, next: { ...s, picked: i } }))
      : range(3).map((i) => ({ label: `${BOX_LABEL[i]} holds ${s.guess[i] ?? '?'}`, aria: `the box labelled ${BOX_LABEL[i].toLowerCase()}: your guess ${s.guess[i] ?? 'not set'}; tap to change`, next: s.checked ? null : { ...s, guess: s.guess.map((g, k) => (k === i ? BOX_KIND[(BOX_KIND.indexOf(g) + 1) % 3] : g)) } })),
  actions: (s) => (s.picked == null ? [] : [{ label: 'Check', next: !s.checked && s.guess.every(Boolean) ? { ...s, checked: true } : null }]),
  status: (s) => (s.picked == null ? '' : `From ${BOX_LABEL[s.picked]} you drew an ${s.content[s.picked] === 'mixed' ? s.mix : s.content[s.picked].slice(0, -1)}.`),
  world: (s) => {
    const fruit = s.picked == null ? null : s.content[s.picked] === 'mixed' ? s.mix : s.content[s.picked].slice(0, -1);
    return F('', [
      ...range(3).map((i) => B(`x${i}`, i * 3.2, 0, { w: 2.8, d: 1.4, h: 1.2, hatch: 'acid', face: BOX_LABEL[i], top: s.checked ? s.content[i] : (s.guess[i] ?? '?'), hot: s.checked && s.guess[i] !== s.content[i] ? 'bad' : i === s.picked || undefined, tint: s.checked && s.guess[i] === s.content[i] ? 'good' : undefined, fx: s.checked && s.guess.every((g, j) => g === s.content[j]) && i === s.picked ? 'sparkle' : undefined })),
      ...(fruit ? [B('fruit', s.picked * 3.2 + 0.35, 0.35, { z: 1.8, w: 2.1, d: 0.6, h: 0.6, hatch: 'bad', top: fruit })] : []),
    ]);
  },
  lost: (s) => (s.checked && s.guess.some((g, i) => g !== s.content[i]) ? `Not quite: ${range(3).map((i) => `${BOX_LABEL[i]} holds ${s.content[i]}`).join(', ')}. Draw from MIXED: it holds one kind only, so one fruit settles it.` : null),
  done: (s) => (s.checked && s.guess.every((g, i) => g === s.content[i]) ? `Right.${s.picked === 2 ? ' Drawing from MIXED makes it certain: that box holds one kind, and the other two follow.' : ` Lucky, though: from ${BOX_LABEL[s.picked]} one fruit leaves two choices. Draw from MIXED.`}` : null),
};

const PK = 15; // binary search needs at most ceil(log2 15) = 4 looks
const peakPlay = {
  goal: `${PK} hidden heights; neighbours always differ and both ends count as −∞. Tap a spot to see it and its neighbours. Find a peak (higher than both neighbours) in as few looks as you can.`,
  cols: 8,
  start: (rnd = Math.random) => {
    const a = [1 + Math.floor(rnd() * 9)];
    while (a.length < PK) a.push(1 + ((a.at(-1) + Math.floor(rnd() * 8)) % 9)); // any of 1..9 but the last value
    return { a, looks: [], lo: 0, hi: PK - 1 };
  },
  count: (s) => `${s.looks.length} look${s.looks.length === 1 ? '' : 's'}`,
  moves: (s) => {
    const peak = s.looks.find((i) => isPeak(s.a, i));
    return s.a.map((_, i) => ({
      label: String(i),
      aria: `spot ${i}${seenAt(s, i) ? `, height ${s.a[i]}` : ''}${i < s.lo || i > s.hi ? ', ruled out' : ''}`,
      on: s.looks.includes(i),
      next: peak != null || s.looks.includes(i) ? null : look(s, i),
    }));
  },
  world: (s) =>
    F('', s.a.map((v, i) => {
      const seen = seenAt(s, i);
      return B(`b${i}`, i * 1.15, 0, { h: seen ? v * 0.42 : 0.12, top: seen ? v : '?', hatch: 'ice', fade: i < s.lo || i > s.hi ? 0.25 : 1, hot: s.looks.at(-1) === i || undefined, tint: s.looks.includes(i) && isPeak(s.a, i) ? 'good' : undefined, fx: s.looks.includes(i) && isPeak(s.a, i) ? 'sparkle' : undefined });
    })),
  done: (s) => {
    const i = s.looks.find((k) => isPeak(s.a, k));
    return i == null ? null : `Spot ${i} (height ${s.a[i]}) is a peak, found in ${s.looks.length} look${s.looks.length === 1 ? '' : 's'}.${s.looks.length <= 4 ? '' : ' Binary search never needs more than 4 here: look at the middle, then go towards the higher neighbour.'}`;
  },
};
function isPeak(a, i) {
  return (i === 0 || a[i] > a[i - 1]) && (i === a.length - 1 || a[i] > a[i + 1]);
}
function seenAt(s, i) {
  return s.looks.some((k) => Math.abs(k - i) <= 1);
}
// a look at spot i also narrows [lo, hi] the way binary search would: a higher right neighbour means a peak lies to the right
function look(s, i) {
  const looks = [...s.looks, i];
  if (isPeak(s.a, i) || i < s.lo || i > s.hi) return { ...s, looks };
  const right = i < s.a.length - 1 && s.a[i + 1] > s.a[i];
  return { ...s, looks, lo: right ? i + 1 : s.lo, hi: right ? s.hi : i - 1 };
}

const HG = 'ABCDE';
const hname = (i) => `${HG[Math.floor(i / 5)]}${(i % 5) + 1}`;
const horsePlay = {
  goal: '25 horses, no stopwatch. Pick 5 and race them to see their order. Find the 3 fastest in as few races as you can, then tap them 1st, 2nd, 3rd and answer.',
  cols: 5,
  start: (rnd = Math.random) => ({ rank: shuffle(25, rnd), sel: [], races: [], answer: null }), // rank[i]: 0 is the fastest
  count: (s) => `${s.races.length} race${s.races.length === 1 ? '' : 's'}`,
  moves: (s) =>
    range(25).map((i) => {
      const k = s.sel.indexOf(i);
      return { label: k < 0 ? hname(i) : `${hname(i)}·${k + 1}`, aria: `horse ${hname(i)}${k < 0 ? '' : `, picked ${k + 1}`}`, on: k >= 0, next: s.answer ? null : k >= 0 ? { ...s, sel: s.sel.filter((j) => j !== i) } : s.sel.length < 5 ? { ...s, sel: [...s.sel, i] } : null };
    }),
  actions: (s) => [
    { label: `Race these 5`, next: !s.answer && s.sel.length === 5 ? { ...s, sel: [], races: [...s.races, [...s.sel].sort((a, b) => s.rank[a] - s.rank[b])] } : null },
    { label: 'Answer: these 3 are 1st, 2nd, 3rd', next: !s.answer && s.sel.length === 3 ? { ...s, answer: s.sel } : null },
  ],
  status: (s) => s.races.map((r, i) => `Race ${i + 1}: ${r.map(hname).join(' > ')}`).join(' · '),
  world: (s) => {
    const raced = new Set(s.races.flat());
    return F('', range(25).map((i) => B(`h${i}`, (i % 5) * 1.2, Math.floor(i / 5) * 1.3, { w: 0.9, d: 0.9, h: 0.8, hatch: 'acid', top: hname(i), fade: raced.has(i) || s.sel.includes(i) ? 1 : 0.55, hot: s.answer ? (s.rank[i] < 3 ? true : undefined) : s.sel.includes(i) || undefined, tint: s.answer && s.answer.includes(i) ? (s.rank[i] === s.answer.indexOf(i) ? 'good' : 'bad') : undefined, fx: s.answer && s.rank[i] < 3 ? 'sparkle' : undefined })));
  },
  lost: (s) => {
    if (!s.answer) return null;
    if (s.answer.some((h, k) => s.rank[h] !== k)) return `Not quite: the top 3 are ${range(25).sort((a, b) => s.rank[a] - s.rank[b]).slice(0, 3).map(hname).join(', ')}. Race 5 groups, race their winners, then one last race of the 5 still in the running.`;
    const gap = unproven(s);
    return gap ? `Right, but the races don't prove it yet: nothing so far rules out ${hname(gap[1])} beating ${hname(gap[0])}. Race 5 groups, their winners, then the 5 still in the running.` : null;
  },
  done: (s) => (s.answer && s.answer.every((h, k) => s.rank[h] === k) && !unproven(s) ? `Right: ${s.answer.map(hname).join(', ')}, after ${s.races.length} races.${s.races.length === 7 ? ' 7 is the fewest.' : ' It can be done in 7.'}` : null),
};
// the answer is proven when each pick is known (through the races) to beat every horse not picked ahead of it; else [pick, a horse that might beat it]
const unproven = (s) => s.answer.map((h, k) => [h, range(25).find((o) => !s.answer.slice(0, k + 1).includes(o) && !slower(s.races, h).has(o))]).find(([, o]) => o !== undefined);
// every horse known to be slower than h: follow "a finished ahead of b" through all the races
function slower(races, h) {
  const seen = new Set();
  const todo = [h];
  while (todo.length) {
    const a = todo.pop();
    for (const r of races) for (const b of r.slice(r.indexOf(a) + 1 || r.length)) if (!seen.has(b)) seen.add(b), todo.push(b);
  }
  return seen;
}

// rotated search: a look at i keeps the half of [lo, hi] that can still hold the target, by the rotated binary-search rule
const RS = [8, 10, 13, 15, 17, 20, 22, 25, 27, 30, 33, 35, 38, 40, 44];
const rotLook = (s, i) => {
  const { a, t, lo, hi } = s;
  const looks = [...s.looks, i];
  if (a[i] === t) return { ...s, looks };
  const leftSorted = a[lo] <= a[i];
  const goLeft = leftSorted ? a[lo] <= t && t < a[i] : !(a[i] < t && t <= a[hi]);
  return { ...s, looks, lo: goLeft ? lo : i + 1, hi: goLeft ? i - 1 : hi };
};
const rotatedPlay = {
  goal: `${RS.length} sorted numbers, rotated at a hidden pivot. Tap a spot to look at it; the faded spots are ruled out. Find the target in as few looks as you can.`,
  cols: 8,
  start: (rnd = Math.random) => {
    const k = 1 + Math.floor(rnd() * (RS.length - 1));
    const a = [...RS.slice(k), ...RS.slice(0, k)];
    return { a, t: a[Math.floor(rnd() * a.length)], looks: [], lo: 0, hi: a.length - 1 };
  },
  count: (s) => `target ${s.t} · ${s.looks.length} look${s.looks.length === 1 ? '' : 's'}`,
  moves: (s) => {
    const found = s.looks.some((i) => s.a[i] === s.t);
    return s.a.map((v, i) => {
      const seen = s.looks.includes(i) || i === s.lo || i === s.hi;
      return { label: String(i), aria: `spot ${i}${seen ? `, holds ${v}` : ''}${i < s.lo || i > s.hi ? ', ruled out' : ''}`, on: s.looks.includes(i), next: found || i < s.lo || i > s.hi || s.looks.includes(i) ? null : rotLook(s, i) };
    });
  },
  status: (s) => `${s.looks.map((i) => `spot ${i} = ${s.a[i]}`).join(', ') || 'No looks yet'}. Still open: spots ${s.lo}–${s.hi} (${s.a[s.lo]} … ${s.a[s.hi]}).`,
  world: (s) =>
    F('', s.a.map((v, i) => {
      const seen = s.looks.includes(i) || i === s.lo || i === s.hi;
      return B(`r${i}`, i * 1.1, 0, { w: 0.9, d: 0.9, h: seen ? v * 0.05 : 0.15, top: seen ? v : '?', hatch: 'ice', fade: i < s.lo || i > s.hi ? 0.25 : 1, hot: s.looks.at(-1) === i || undefined, tint: s.looks.includes(i) && v === s.t ? 'good' : undefined, fx: s.looks.includes(i) && v === s.t ? 'sparkle' : undefined });
    })),
  done: (s) => {
    const i = s.looks.find((k) => s.a[k] === s.t);
    return i == null ? null : `Found ${s.t} at spot ${i} in ${s.looks.length} look${s.looks.length === 1 ? '' : 's'}.${s.looks.length <= 4 ? '' : ' Binary search never needs more than 4 here: look at the middle; one half is sorted, so check whether the target lies in it.'}`;
  },
};

const WH = [1, 8, 6, 2, 5, 4, 8, 3, 7]; // the best container is 49: lines 1 and 8
const wArea = (l, r) => Math.min(WH[l], WH[r]) * (r - l);
const containerPlay = {
  goal: `Two walls start at both ends. Move one wall inward at a time; the water held is the lower wall × the distance. Pass over the biggest container before the walls meet.`,
  start: () => ({ l: 0, r: WH.length - 1, best: wArea(0, WH.length - 1), ruleKept: true }),
  count: (s) => `area ${wArea(s.l, s.r)} · best ${s.best}`,
  moves: (s) => {
    const step = (l, r, moved) => ({ l, r, best: Math.max(s.best, wArea(l, r)), ruleKept: s.ruleKept && WH[moved] <= WH[moved === s.l ? s.r : s.l] });
    return [
      { label: `Move left wall → (height ${WH[s.l]})`, next: s.r - s.l > 1 ? step(s.l + 1, s.r, s.l) : null },
      { label: `Move right wall ← (height ${WH[s.r]})`, next: s.r - s.l > 1 ? step(s.l, s.r - 1, s.r) : null },
    ];
  },
  world: (s) =>
    F('', [
      ...WH.map((h, i) => B(`w${i}`, i * 1.1, 0, { w: 0.4, d: 1.2, h: h * 0.4, top: h, hatch: 'plasma', fade: i < s.l || i > s.r ? 0.3 : 1, hot: i === s.l || i === s.r || undefined })),
      B('water', s.l * 1.1 + 0.4, 0.1, { w: (s.r - s.l) * 1.1 - 0.4, d: 1, h: Math.min(WH[s.l], WH[s.r]) * 0.4, hatch: 'ice', tint: 'ice', fade: 0.7, fx: 'ripple', fxs: 0.8 }),
    ], [C('area', 'water', 'area {n}', { n: wArea(s.l, s.r) })]),
  lost: (s) => (s.r - s.l === 1 && s.best < 49 ? `The walls met with a best of ${s.best}, but 49 was possible (heights 8 and 7). Always move the lower wall: the higher one can never do better with a narrower gap.` : null),
  done: (s) => (s.r - s.l === 1 && s.best === 49 ? `Best container: 49.${s.ruleKept ? ' You always moved the lower wall: that rule finds the best in one pass, O(n).' : ' You moved a higher wall at least once and got lucky: always moving the lower wall is what makes one pass enough.'}` : null),
};

const GAS = [1, 2, 3, 4, 5];
const COST = [3, 4, 5, 1, 2]; // only station 3 works
const gasPlay = {
  goal: `${GAS.length} stations in a circle. Station i gives gas ${GAS.join(', ')}; driving to the next costs ${COST.join(', ')}. Pick a start, then drive the whole loop without running dry.`,
  cols: GAS.length,
  start: () => ({ from: null, at: 0, tank: 0, legs: 0, dry: false }),
  count: (s) => (s.from == null ? 'pick a start' : `tank ${s.tank} · ${s.legs} of ${GAS.length} legs`),
  moves: (s) => GAS.map((g, i) => ({ label: String(i), aria: `start at station ${i}: gas ${g}, cost to next ${COST[i]}`, on: s.from === i, next: s.from == null ? { ...s, from: i, at: i } : null })),
  actions: (s) => [{ label: 'Fill up and drive on', next: s.from != null && !s.dry && s.legs < GAS.length ? (s.tank + GAS[s.at] - COST[s.at] < 0 ? { ...s, tank: s.tank + GAS[s.at] - COST[s.at], dry: true } : { ...s, tank: s.tank + GAS[s.at] - COST[s.at], at: (s.at + 1) % GAS.length, legs: s.legs + 1 }) : null }],
  status: (s) => (s.from == null ? null : `At station ${s.at}: +${GAS[s.at]} gas, −${COST[s.at]} to reach station ${(s.at + 1) % GAS.length}.`),
  world: (s) => ({
    ...F('', [
      ...GAS.map((g, i) => B(`s${i}`, ...ringAt(i, GAS.length), { w: 1.2, d: 1.2, h: 0.6, top: `+${g}`, face: `#${i}`, hatch: 'volt', tint: s.from === i ? 'good' : undefined, fx: s.from === i && s.legs === GAS.length ? 'sparkle' : undefined })),
      ...(s.from == null ? [] : [B('car', ...ringAt(s.at, GAS.length).map((v) => v + 0.2), { z: 0.6, w: 0.6, d: 0.6, h: 0.45, top: Math.max(0, s.tank), hatch: s.dry ? 'bad' : 'plasma', hot: s.dry ? 'bad' : true, fx: s.dry ? undefined : 'glow' })]),
    ]),
    ...(s.from == null ? {} : { ms: 1100, flow: true }), // the car drives each leg at an even pace
  }),
  lost: (s) => (s.dry ? `Out of gas between station ${s.at} and ${(s.at + 1) % GAS.length}. Undo back to the start and pick another station.` : null),
  done: (s) => (s.legs === GAS.length ? `Round the loop from station ${s.from}. The one-pass rule: start at 0 with a running tank; whenever it goes below zero at i, no start up to i can work, so restart at i + 1. Total gas ≥ total cost means the last restart is the answer.` : null),
};

const PN8 = 8; // 8 prisoners, each may open 4 boxes
const PRIS_LOOK = PN8 / 2;
const cycleOf = (box, p) => {
  const c = [p];
  for (let b = box[p]; b !== p; b = box[b]) c.push(b);
  return c;
};
const prisonerPlay = {
  goal: `A small version: ${PN8} prisoners, ${PN8} boxes, each holding one prisoner's number at random. Each prisoner may open ${PRIS_LOOK} boxes, and all must find their own number. Choose a strategy for all of them.`,
  cols: 4,
  start: (rnd = Math.random) => ({ box: shuffle(PN8, rnd), picks: range(PN8).map(() => shuffle(PN8, rnd).slice(0, PRIS_LOOK)), plan: null }),
  moves: (s) => (s.plan ? s.box.map((v, b) => ({ label: `${b + 1} → ${v + 1}`, aria: `box ${b + 1} holds ${v + 1}`, next: null })) : []),
  actions: (s) => [
    { label: 'Everyone opens boxes at random', next: s.plan ? null : { ...s, plan: 'random' } },
    { label: 'Everyone follows the loop', next: s.plan ? null : { ...s, plan: 'loop' } },
  ],
  status: (s) => {
    if (!s.plan) return null;
    const cycles = range(PN8).filter((p) => Math.min(...cycleOf(s.box, p)) === p).map((p) => cycleOf(s.box, p).length);
    return `Loops in the boxes: ${cycles.join(' + ')}. Found their number: ${range(PN8).filter((p) => prisonerFound(s, p)).map((p) => p + 1).join(', ') || 'nobody'}.`;
  },
  world: (s) => {
    const hues = ['plasma', 'ice', 'acid', 'volt', 'uv']; // one hatch per loop (a 5th loop and later reuse them)
    const firsts = range(PN8).filter((p) => Math.min(...cycleOf(s.box, p)) === p);
    return F('', s.box.map((v, b) => {
      const c = firsts.findIndex((p) => cycleOf(s.box, p).includes(b));
      return B(`bx${b}`, ...ringAt(b, PN8), { w: 1, d: 1, h: 0.7, top: s.plan ? v + 1 : b + 1, hatch: s.plan ? hues[c % hues.length] : 'uv', tint: s.plan && !prisonerFound(s, v) ? 'bad' : undefined });
    }));
  },
  lost: (s) => {
    if (!s.plan) return null;
    const miss = range(PN8).filter((p) => !prisonerFound(s, p)).length;
    return miss ? `${miss} of ${PN8} missed their number, so all lose.${s.plan === 'random' ? ` At random everyone wins only (1/2)^${PN8} ≈ 0.4% of the time.` : ` A loop longer than ${PRIS_LOOK} sank them; following the loop still wins about 37% of the time with ${PN8} (31% with 100).`} Start over for new boxes.` : null;
  },
  done: (s) => (s.plan && range(PN8).every((p) => prisonerFound(s, p)) ? `Everyone found their number.${s.plan === 'loop' ? ` Following the loop wins exactly when no loop is longer than ${PRIS_LOOK}: about 37% with ${PN8}, 31% with 100.` : ' Lucky: at random this happens about 0.4% of the time. Try following the loop.'}` : null),
};
// a prisoner p finds their number: at random, if one of their picks holds it; following the loop, if their loop is at most PRIS_LOOK long
function prisonerFound(s, p) {
  return s.plan === 'loop' ? cycleOf(s.box, p).length <= PRIS_LOOK : s.picks[p].some((b) => s.box[b] === p);
}

export const PUZZLE_CATS = ['Logic', 'Math', 'Probability', 'Arrays & searching', 'Dynamic programming', 'Recursion & backtracking', 'Graphs', 'Greedy', 'Bit manipulation', 'Brain teasers'];

export const PUZZLES = [
  {
    id: 'poisoned-wine', title: 'The poisoned wine bottles', cat: 'Bit manipulation', level: 'Medium', frames: wineFrames,
    statement: '1,000 wine bottles, exactly one poisoned. You have 10 rats, and poison kills within an hour. Each rat may drink from many bottles at the start. Find the poisoned bottle in one hour.',
    setup: 'A king has 1,000 bottles of wine, and exactly one is poisoned. Even a drop of the poison kills a rat, but only after one hour, and the party starts in one hour. You have 10 rats to test the wine.',
    rules: ['A rat may drink a drop from as many bottles as you like, all at the start.', 'The poison takes the whole hour to act, so there is no time for a second round of tests.', 'After the hour, all you see is which rats are dead and which are alive.'],
    example: 'with 8 bottles and 3 rats, a result such as “rats 1 and 3 died, rat 2 lived” must point to exactly one bottle.',
    ask: 'Plan which rat drinks from which bottles, so that after one hour the dead rats tell you exactly which bottle is poisoned.',
    answerIs: 'a drinking plan for the rats, and how to read the poisoned bottle’s number from the dead rats',
    hints: ['A rat ends up dead or alive: one bit of information.', '10 rats give 2¹⁰ = 1,024 different dead/alive patterns.', 'Give every bottle its own pattern: its number in binary.'],
    answer: 'Number the bottles 0 to 999 in binary (10 bits). Rat k drinks from every bottle whose bit k is 1. After an hour, the dead rats are exactly the 1 bits of the poisoned bottle’s number.',
    why: ['Each rat ends up dead or alive: one bit of information.', '10 rats give 2¹⁰ = 1,024 different dead/alive patterns, enough to give each of the 1,000 bottles its own.', 'Write every bottle number in binary; rat k drinks from the bottles whose bit k is 1.', 'The poisoned bottle kills exactly the rats matching its 1 bits, so the dead rats spell its number.', '9 rats give only 512 patterns, fewer than 1,000 bottles, so 10 is the fewest possible.'],
    complexity: '⌈log₂ n⌉ testers: 10 rats for 1,000 bottles.',
  },
  {
    id: 'egg-drop', title: 'The egg drop', cat: 'Dynamic programming', level: 'Hard', frames: eggFrames, play: eggPlay,
    statement: 'Two identical eggs and a 100-floor building. Find the highest floor an egg survives, with the fewest drops in the worst case.',
    setup: 'You have 2 identical eggs and a 100-floor building. There is a floor F: an egg dropped from floor F or lower survives, and an egg dropped from any floor above F breaks. F could be anything from 0 (every drop breaks) to 100.',
    rules: ['An egg that survives a drop is unharmed and can be dropped again.', 'A broken egg cannot be used again.', 'You may choose each next floor after seeing what happened so far.'],
    example: 'if F = 30, a drop from floor 30 survives and a drop from floor 31 breaks.',
    ask: 'Find a strategy that always pins down F, and the fewest drops it needs in the worst case.',
    answerIs: 'a number of drops (the worst case), plus the floors to drop from',
    hints: ['With one egg left you can only go up one floor at a time.', 'Fixed-size jumps make the worst case uneven. Shrink each jump by one.', 'Find the smallest n with n(n+1)/2 ≥ 100.'],
    answer: '14 drops in the worst case. Drop egg 1 from floors 14, 27, 39, 50, 60, 69, 77, 84, 90, 95, 99, 100; when it breaks, test the floors in the gap below with egg 2, one at a time from the bottom.',
    why: ['If egg 1 breaks from floor x, egg 2 must test the untested floors below x one by one, from the bottom.', 'So make each jump of egg 1 one floor shorter than the last: then every outcome costs the same number of drops.', 'With jumps n, n−1, n−2, …, the worst case is n drops, and the jumps cover n + (n−1) + … + 1 = n(n+1)/2 floors.', 'n = 14 covers 105 ≥ 100 floors; n = 13 covers only 91, so 14 is the minimum.'],
    complexity: 'DP: cover(e, m) = cover(e−1, m−1) + cover(e, m−1) + 1; O(e · answer).',
    q: { topic: 'dp-1d', id: 'climbing-stairs', title: 'DP warm-up: Climbing Stairs' },
  },
  {
    id: 'three-switches', title: 'Three switches, three bulbs', cat: 'Brain teasers', level: 'Easy', frames: switchFrames, play: switchPlay,
    statement: 'Three switches outside a closed room, three bulbs inside; each switch controls one bulb. You may enter the room only once. Which switch controls which bulb?',
    setup: 'Outside a closed room are three switches, S1, S2 and S3. Inside are three ordinary light bulbs. Each switch turns on exactly one bulb, but from outside you cannot see the bulbs.',
    rules: ['While outside, you may flip the switches as often as you like.', 'You may enter the room only once; after that you cannot touch the switches.', 'Inside, you can look at the bulbs and touch them.'],
    ask: 'Work out which switch controls which bulb.',
    answerIs: 'what to do with the switches before going in, and how to read the bulbs',
    hints: ['On/off alone only tells two bulbs apart.', 'A bulb tells you something besides being lit.'],
    answer: 'S1 on for 10 minutes, then off; S2 on; walk in. Lit = S2, warm and dark = S1, cold and dark = S3.',
    why: ['A bulb is only lit or dark, which separates just 2 groups; 3 switches need 3 different signals.', 'A bulb that has been on for a while stays warm for a few minutes after it is switched off.', 'So leave S1 on long enough to heat its bulb, then switch it off; switch S2 on; leave S3 off.', 'Inside: lit = S2, dark and warm = S1, dark and cold = S3. Three different states, so one visit is enough.'],
  },
  {
    id: 'bridge-torch', title: 'Bridge and torch', cat: 'Greedy', level: 'Medium', frames: bridgeFrames, play: bridgePlay,
    statement: "Four people cross a bridge at night in 1, 2, 7 and 10 minutes. At most two cross at once, at the slower one's pace, and they share one torch. What is the minimum total time?",
    setup: 'Four people reach a narrow bridge at night. Walking alone, they take 1, 2, 7 and 10 minutes to cross. They have a single torch.',
    rules: ['At most two people can be on the bridge at once.', 'A pair walks at the slower person’s speed.', 'Nobody may cross without the torch, so after each trip someone must carry it back.'],
    example: 'if the 2-minute and 7-minute people cross together, that trip takes 7 minutes.',
    ask: 'Find the least total time to get all four across, and the order of the crossings.',
    answerIs: 'a number of minutes, and the list of trips',
    hints: ['The torch has to come back after every crossing but the last.', 'Let the two slowest cross together so the 7 hides inside the 10.'],
    answer: '17 minutes: 1+2 over (2), 1 back (1), 7+10 over (10), 2 back (2), 1+2 over (2).',
    why: ['The torch must come back after every trip but the last: 3 trips over and 2 back.', 'The 10-minute person costs 10 on whichever trip they take; the 7 costs nothing extra only if they share that trip.', 'For 7 and 10 to cross together, a fast person must already be on the far side to bring the torch back, so 1 and 2 cross first.', 'That plan costs 2 + 1 + 10 + 2 + 2 = 17. The other natural plan, 1 escorting everyone, costs 10 + 1 + 7 + 1 + 2 = 21.', 'Pairing the slowest wins because twice the second-fastest (2 + 2) is less than fastest + second-slowest (1 + 7).'],
    complexity: 'For n people: sort, then greedily pick the cheaper way to move the two slowest; O(n log n).',
  },
  {
    id: 'mislabelled-boxes', title: 'Three mislabelled boxes', cat: 'Logic', level: 'Easy', frames: boxFrames, play: boxPlay,
    statement: 'Three boxes hold apples, oranges and a mix; every label is wrong. Take one fruit from one box, then label all three correctly.',
    setup: 'There are three closed boxes. One holds only apples, one only oranges, and one a mix of apples and oranges. They are labelled APPLES, ORANGES and MIXED, but every label is wrong.',
    rules: ['You may take out one fruit, from one box of your choice, without looking inside.', 'Then you must put the correct label on every box.'],
    example: 'the box labelled APPLES holds either only oranges or the mix, never only apples.',
    ask: 'Say which box to take the fruit from, and how that one fruit tells you the correct label for all three boxes.',
    answerIs: 'the box to pick from, and the correct label for each box',
    hints: ['Which box is guaranteed to hold only one kind of fruit?', 'Say you draw an apple from it. What can the box labelled ORANGES hold now?'],
    answer: "Take a fruit from the box labelled MIXED. That fruit is its whole content; the other two follow because every label is wrong.",
    why: ['The box labelled MIXED is not mixed, so it holds only apples or only oranges.', 'One fruit from it tells you its whole content: say an apple, so it is the apples box.', 'The box labelled ORANGES is not oranges (wrong label) and not apples (taken), so it is the mix.', 'The box labelled APPLES gets what is left: oranges.', 'From any other box one fruit is not enough: an orange from APPLES could mean only oranges or the mix.'],
  },
  {
    id: 'water-jugs', title: 'The water jugs', cat: 'Math', level: 'Medium', frames: jugFrames, play: jugPlay,
    statement: 'A 3-litre and a 5-litre jug without markings, and unlimited water. Measure exactly 4 litres.',
    setup: 'You have a 3-litre jug and a 5-litre jug, both empty, and a tap with unlimited water. The jugs have no markings, so you only know how much is in a jug when it is empty or full.',
    rules: ['Fill a jug to the top from the tap.', 'Empty a jug completely.', 'Pour one jug into the other until the first is empty or the second is full.'],
    example: 'fill the 5, then pour it into the 3: the 3 is full and 2 litres stay in the 5.',
    ask: 'Get exactly 4 litres of water in the 5-litre jug, in as few moves as possible.',
    answerIs: 'a list of moves (6 of them)',
    hints: ['Fill, empty, and pour until one jug is full or empty are the only moves.', 'Treat (litres in the 3, litres in the 5) as a state and search.'],
    answer: 'Fill the 5, pour into the 3 (2 left), empty the 3, pour the 2 into it, fill the 5, top up the 3: 4 litres stay in the 5.',
    why: ['Write the state as (litres in the 3, litres in the 5); every move leads from one state to another.', 'A breadth-first search from (0, 0) visits all states 1 move away, then 2, and so on, so the first time it reaches 4 litres is a shortest way.', 'It finds 6 moves: fill 5 → (0, 5), pour into 3 → (3, 2), empty 3 → (0, 2), pour → (2, 0), fill 5 → (2, 5), top up the 3 → (3, 4).', 'A target is reachable exactly when gcd(3, 5) = 1 divides it, so 4 litres is possible.'],
    complexity: 'BFS over (a, b) states: O(A · B). Possible exactly when gcd(A, B) divides the target.',
  },
  {
    id: 'twenty-five-horses', title: 'The 25 horses', cat: 'Logic', level: 'Hard', frames: horseFrames, play: horsePlay,
    statement: '25 horses, a track for 5 at a time, no stopwatch. Find the 3 fastest with the fewest races.',
    setup: 'There are 25 horses and a race track that fits 5 horses at a time. You have no stopwatch, so a race only tells you the order in which its 5 horses finished.',
    rules: ['A race has at most 5 horses.', 'Each horse always runs at the same speed, so results never contradict each other.', 'You can only compare horses that raced together, or through a chain of results.'],
    example: 'if A beats B in one race and B beats C in another, A is faster than C.',
    ask: 'Find the 3 fastest horses, in order, with as few races as possible. How many races is that?',
    answerIs: 'a number of races, and which horses run in each',
    hints: ['Every horse must race at least once: 5 races.', 'Race the 5 winners.', 'Rule out any horse with 3 known faster horses.'],
    answer: '7 races: 5 group races, one race of the winners, then A2, A3, B1, B2 and C1 race for 2nd and 3rd.',
    why: ['Every horse must race at least once: 5 group races.', 'Race 6, between the 5 group winners, finds the fastest horse (A1) and ranks the groups A to E.', 'Any horse with 3 horses known to be faster cannot be in the top 3. That rules out groups D and E, C2 and below, B3 and below, and A4 and below.', 'Only A2, A3, B1, B2 and C1 remain for 2nd and 3rd: one more race (race 7) settles it.', 'After 6 races those 5 are still unordered among themselves, so 6 races are not enough.'],
  },
  {
    id: 'hundred-prisoners', title: '100 prisoners, 100 boxes', cat: 'Probability', level: 'Hard', frames: prisonerFrames, play: prisonerPlay,
    statement: "100 boxes each hold one prisoner's number, at random. Each prisoner opens 50 boxes, and all must find their own number. Maximise the chance that everyone survives.",
    setup: '100 prisoners are numbered 1 to 100. In a room are 100 boxes; each holds one prisoner’s number, all shuffled at random. One at a time, each prisoner goes in and may open 50 boxes, looking for their own number.',
    rules: ['Each prisoner may open at most 50 of the 100 boxes.', 'The room is put back as it was after each prisoner, and they cannot talk once it starts.', 'They may agree a strategy beforehand.', 'If every prisoner finds their own number, all go free; if even one fails, all lose.'],
    example: 'opening 50 boxes at random, one prisoner succeeds with chance 1/2, so all 100 succeed with chance (1/2)¹⁰⁰: practically zero.',
    ask: 'Find a strategy that gives a far better chance than random that everyone succeeds, and estimate that chance.',
    answerIs: 'a strategy for opening boxes, and the chance that everyone succeeds',
    hints: ['Opening at random gives (1/2)¹⁰⁰.', 'The boxes form a permutation, and a permutation splits into cycles.', 'Start at the box with your own number.'],
    answer: 'About 31%. Each prisoner opens the box with their own number, then the box named by each number found. Everyone wins exactly when no loop is longer than 50.',
    why: ['If box i holds number j, think of an arrow from box i to box j. Following arrows always comes back to the start, so the boxes split into loops.', 'A prisoner who starts at the box with their own number and follows the arrows walks the loop containing their number, and finds it when the loop closes.', 'So a prisoner succeeds exactly when their loop has at most 50 boxes.', 'Everyone succeeds exactly when no loop is longer than 50; for a random shuffle of 100 that happens with probability about 1 − ln 2 ≈ 31%.'],
    complexity: 'P(no cycle longer than n/2) = 1 − Σ_{k>n/2} 1/k → 1 − ln 2 ≈ 0.31.',
  },
  {
    id: 'missing-number', title: 'Find the missing number', cat: 'Arrays & searching', level: 'Easy', frames: missingFrames,
    statement: 'An array holds 1..1000 with one number missing. Find it in O(n) time and O(1) extra space.',
    setup: 'An array holds n − 1 different numbers, all taken from 1 to n, in any order: exactly one number from 1 to n is missing. Here n = 1000, so the array has 999 numbers.',
    rules: ['Use only O(1) extra memory: a few variables, no second array or set.', 'Run in O(n) time: a fixed number of passes over the array.'],
    example: '[3, 7, 1, 8, 2, 6, 4] holds 1 to 8 except one; the answer is 5.',
    ask: 'Find the missing number.',
    answerIs: 'a number',
    hints: ['You know what the total should be.', 'XOR cancels pairs: XOR every index and value.'],
    answer: 'n(n+1)/2 − sum(array). For [3, 7, 1, 8, 2, 6, 4] with n = 8: 36 − 31 = 5. XOR-ing 1..n with every element also works.',
    why: ['The numbers 1 to n add up to n(n+1)/2 (pair 1 with n, 2 with n−1, and so on).', 'The array holds all of them except the missing one, so its sum is short by exactly that number.', 'So missing = n(n+1)/2 − sum(array): one pass and one variable.', 'With XOR instead: x XOR x = 0, so XOR-ing 1..n with every element cancels all but the missing number, with no risk of overflow.'],
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'array-techniques', id: 'missing-number', title: 'Missing Number' },
  },
  {
    id: 'find-duplicate', title: 'Find the duplicate number', cat: 'Arrays & searching', level: 'Medium', frames: duplicateFrames,
    statement: 'n+1 integers, each between 1 and n, at least one repeated. Find a duplicate without changing the array, in O(1) extra space.',
    setup: 'An array holds n + 1 whole numbers, each between 1 and n. There are more slots than possible values, so at least one value appears twice or more.',
    rules: ['You may not change the array: no sorting, no marking cells.', 'Use only O(1) extra memory: a few variables, no set or copy.', 'Aim for O(n) time.'],
    example: '[1, 3, 4, 2, 2] has n = 4 and 5 numbers; the duplicate is 2.',
    ask: 'Find a number that appears more than once.',
    answerIs: 'a number (the repeated value)',
    hints: ['Treat a[i] as a pointer from i to a[i].', 'Two indices point to the duplicate, which makes a cycle.', "Floyd's tortoise and hare finds where a cycle starts."],
    answer: 'Floyd: slow = a[slow], fast = a[a[fast]] until they meet; reset slow to 0 and step both by one; they meet at the duplicate.',
    why: ['Treat a[i] as an arrow from index i to index a[i]. No value is 0, so nothing points back to index 0, and following arrows from 0 must end up going round a loop.', 'The duplicate value d has two arrows pointing into it, from two different indexes: d is exactly where the path from 0 joins the loop.', 'Floyd’s method: slow follows 1 arrow per step, fast follows 2. Once both are in the loop, fast catches slow.', 'Then restart slow at 0 and move both 1 arrow per step: they meet exactly at the loop’s entrance, which is the duplicate.'],
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'linked-list', id: 'find-the-duplicate-number', title: 'Find the Duplicate Number' },
  },
  {
    id: 'peak-element', title: 'Find a peak element', cat: 'Arrays & searching', level: 'Medium', frames: peakFrames, play: peakPlay,
    statement: 'Adjacent elements differ. Find any element greater than its neighbours in O(log n).',
    setup: 'You get an array of numbers in which neighbouring elements are never equal. A peak is an element bigger than the elements right next to it.',
    rules: ['Imagine −∞ just outside both ends, so the first or last element can be a peak.', 'If there are several peaks, any one is a correct answer.', 'Use O(log n) time: you cannot look at every element.'],
    example: 'in [1, 2, 1, 3, 5, 6, 4], index 1 (value 2) and index 5 (value 6) are both peaks.',
    ask: 'Return the index of any peak.',
    answerIs: 'an index into the array',
    hints: ['Compare a[mid] with a[mid+1].', 'Going uphill always leads to a peak.'],
    answer: 'Binary search: if a[mid] > a[mid+1] keep the left half including mid, otherwise the right half.',
    why: ['Compare a[mid] with a[mid + 1]; they are never equal.', 'If a[mid] < a[mid + 1], keep walking right while it goes uphill: it cannot rise forever (the end is −∞), so a peak lies to the right of mid.', 'If a[mid] > a[mid + 1], the same argument walking left shows a peak at mid or to its left.', 'Each comparison halves the range that surely holds a peak, so after about log₂ n steps one index is left, and it is a peak.'],
    complexity: 'O(log n).',
    q: { topic: 'binary-search', id: 'find-peak-element', title: 'Find Peak Element' },
  },
  {
    id: 'histogram', title: 'Largest rectangle in a histogram', cat: 'Arrays & searching', level: 'Hard', frames: histogramFrames,
    statement: 'Given the bar heights of a histogram, find the largest rectangle made of consecutive bars.',
    setup: 'A histogram is a row of bars, each 1 unit wide, standing side by side on the ground. You get the bar heights as an array.',
    rules: ['A rectangle must stand on the ground and cover a run of neighbouring bars.', 'It can be no taller than the shortest bar it covers.', 'Its area is its height × the number of bars it covers.'],
    example: 'for heights [2, 1, 2], all three bars at height 1 give area 3; one bar at height 2 gives only 2. The answer is 3.',
    ask: 'Find the area of the largest rectangle that fits inside the histogram.',
    answerIs: 'a number (an area)',
    hints: ['For each bar: how far can it stretch left and right?', 'A monotonic stack finds the first lower bar on each side.'],
    answer: 'Keep a stack of rising heights; when a lower bar comes, pop and compute height × width for each popped bar.',
    why: ['The largest rectangle is exactly as tall as its shortest bar, call it bar j; otherwise it could be made taller.', 'So for each bar j, stretch left and right until the first bar shorter than j: that gives the best rectangle of height a[j].', 'Keep a stack of bar indexes with rising heights. When a lower bar i arrives, each taller bar popped has its right edge just before i and its left edge just after the bar below it on the stack.', 'Every bar is pushed and popped once, so the scan is O(n). For [2, 1, 5, 6, 2, 3] the best is height 5 across 2 bars: 10.'],
    complexity: 'O(n) time, O(n) space.',
    q: { topic: 'stack', id: 'largest-rectangle-in-histogram', title: 'Largest Rectangle in Histogram' },
  },
  {
    id: 'container-water', title: 'Container with most water', cat: 'Arrays & searching', level: 'Medium', frames: containerFrames, play: containerPlay,
    statement: 'n vertical lines: choose the two that, with the x-axis, hold the most water. Solve it in O(n).',
    setup: 'You get n vertical lines standing on the x-axis, one unit apart; line i has height a[i]. Any two lines, with the ground between them, form a container that holds water.',
    rules: ['The water can only reach the top of the shorter of the two lines.', 'Water held = (distance between the lines) × (height of the shorter line).', 'Aim for O(n) time; trying every pair takes O(n²).'],
    example: 'in [1, 8, 6, 2, 5, 4, 8, 3, 7], lines 0 and 8 are 8 apart, but line 0 has height 1, so they hold only 8 × 1 = 8.',
    ask: 'Find the most water that two of the lines can hold.',
    answerIs: 'a number (an area)',
    hints: ['Start with the widest pair.', 'Which line can never do better if you keep it?'],
    answer: 'Two pointers at both ends: record min(height) × width, then move the shorter line inward.',
    why: ['Start with the two outermost lines: the widest possible container.', 'Any pair further in is narrower, so it can only win by being taller.', 'The shorter of the two current lines limits the height. Any pair it forms further in is narrower and still at most its height, so it can never be part of a better pair: drop it.', 'Keep moving the shorter line inward and record each area. When the lines meet, the best area seen is the answer: one pass, O(n).'],
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'two-pointers', id: 'container-with-most-water', title: 'Container With Most Water' },
  },
  {
    id: 'rotated-search', title: 'Search a rotated sorted array', cat: 'Arrays & searching', level: 'Medium', frames: rotatedFrames, play: rotatedPlay,
    statement: 'A sorted array was rotated at an unknown pivot. Find a target in O(log n).',
    setup: 'An array of different numbers was sorted in increasing order, then rotated: a first part was cut off and moved to the end. You do not know where the cut was.',
    rules: ['Return the index of the target, or −1 if it is not in the array.', 'Use O(log n) time: you cannot check every element.'],
    example: '[0, 1, 2, 4, 5, 6, 7] cut after the 2 becomes [4, 5, 6, 7, 0, 1, 2]; the target 0 is at index 4.',
    ask: 'Given the rotated array and a target number, find the target’s index.',
    answerIs: 'an index (or −1)',
    hints: ['At least one half around mid is sorted.', 'Check whether the target lies in the sorted half.'],
    answer: 'Binary search: find the sorted half by comparing a[lo] with a[mid], then keep the half that can hold the target.',
    why: ['Split the range at mid. The cut can be in only one half, so the other half is in sorted order: if a[lo] ≤ a[mid] the left half is sorted, otherwise the right half is.', 'For a sorted half you can tell at once whether the target is inside its range, by comparing with its two ends.', 'If it is, search that half; if not, the target can only be in the other half.', 'Each step halves the range, so it takes O(log n) steps.'],
    complexity: 'O(log n).',
    q: { topic: 'binary-search', id: 'search-in-rotated-sorted-array', title: 'Search in Rotated Sorted Array' },
  },
  {
    id: 'gas-station', title: 'The circular gas station', cat: 'Greedy', level: 'Medium', frames: gasFrames, play: gasPlay,
    statement: 'n stations in a circle give gas[i]; driving to the next costs cost[i]. Find a start from which you can drive the whole loop.',
    setup: 'Five gas stations stand in a circle, numbered 0 to 4. At station i you can fill up gas[i] litres; driving from station i to the next one (from 4 back to 0) uses cost[i] litres. Here gas = [1, 2, 3, 4, 5] and cost = [3, 4, 5, 1, 2]. The car starts with an empty tank, and the tank has no limit.',
    rules: ['Choose one station to start from, with an empty tank.', 'At each station, first add its gas, then drive to the next station and pay that leg’s cost.', 'The tank may never go below 0 on the way.', 'You must get all the way round, back to where you started.'],
    example: 'start at station 0: you fill 1 litre, but the drive to station 1 costs 3, so you run dry. Station 0 does not work.',
    ask: 'Which station should you start from to drive the whole circle? (In general, find it in one pass over the two arrays.)',
    answerIs: 'a station number, and the method that finds it',
    hints: ['If the total gas is less than the total cost, no start works. Here both are 15, so one does.', 'Drive from a start with a running tank. If it goes negative at station i, could any station between the start and i have worked?', 'No: each of them reaches i with no more gas. So restart from i + 1 with an empty tank.'],
    answer: 'Start at station 3. Keep a running tank in one pass; whenever it goes negative at station i, no start up to i works, so restart from i + 1 with an empty tank.',
    why: ['Total gas 1 + 2 + 3 + 4 + 5 = 15 and total cost 3 + 4 + 5 + 1 + 2 = 15, so the trip is possible from some station.', 'From station 0 the tank is 1 − 3 = −2 after the first leg, so 0 fails. The same happens from 1 (2 − 4) and from 2 (3 − 5).', 'If you start at s and first run dry at i, every station between s and i would reach i with no more gas than you had, so they all fail too: jump to i + 1.', 'From station 3 the tank goes 3, 6, 4, 2, 0: never below zero, and back at 3. So the answer is 3.', 'Each station is looked at once: O(n) time and O(1) space.'],
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'greedy', id: 'gas-station', title: 'Gas Station' },
  },
  {
    id: 'hundred-doors', title: 'The 100 doors', cat: 'Math', level: 'Easy', frames: doorFrames, play: doorsPlay,
    statement: '100 closed doors. Person k toggles every k-th door, for k = 1 to 100. Which doors end up open?',
    setup: 'A corridor has 100 doors, numbered 1 to 100, and all start closed. 100 people walk past one after another. Person 1 toggles every door, person 2 every 2nd door (2, 4, 6, …), person 3 every 3rd door, and so on, up to person 100, who toggles only door 100.',
    rules: ['To toggle a door means to open it if it is closed and close it if it is open.', 'Person k toggles exactly the doors whose numbers are multiples of k.', 'Look at the doors only after all 100 people have passed.'],
    example: 'door 6 is toggled by persons 1, 2, 3 and 6: open, closed, open, closed. It ends closed.',
    ask: 'Which doors are open at the end, and how many are there?',
    answerIs: 'a list of door numbers and how many they are',
    hints: ['Door d is toggled once by each person k that divides d.', 'A door ends open only after an odd number of toggles. Which numbers have an odd number of divisors?', 'Divisors come in pairs a × b = d, except when a = b.'],
    answer: 'The 10 perfect squares are open: 1, 4, 9, 16, 25, 36, 49, 64, 81 and 100. Each door is toggled once per divisor, and only squares have an odd number of divisors.',
    why: ['Person k touches door d exactly when k divides d, so door d is toggled once for each divisor of d.', 'A door that starts closed ends open only after an odd number of toggles.', 'Divisors pair up: for 12 they are (1, 12), (2, 6), (3, 4), an even count, so door 12 ends closed.', 'A perfect square has one divisor with no partner, its root: 36 has (1, 36), (2, 18), (3, 12), (4, 9) and 6 alone, an odd count.', 'So the open doors are exactly the squares up to 100: 1², 2², …, 10², which is 10 doors.'],
    complexity: '⌊√n⌋ doors stay open.',
  },
  {
    id: 'monty-hall', title: 'The Monty Hall problem', cat: 'Probability', level: 'Medium', frames: montyFrames,
    statement: 'Pick one of three doors (one car, two goats). The host opens another door, showing a goat. Should you stay or switch?',
    setup: 'A game show has three closed doors, A, B and C. Behind one is a car; behind the other two are goats. You pick a door. The host, who knows where the car is, then opens one of the other two doors, always showing a goat, and offers you the chance to switch to the last closed door.',
    rules: ['The car is behind each door with the same chance, 1/3.', 'The host always opens a door you did not pick, and always one with a goat.', 'If both other doors hide goats, he picks either one.', 'You win if your final door hides the car.'],
    example: 'you pick A and the host opens C, showing a goat. Now A and B are closed: keep A, or switch to B?',
    ask: 'Should you stay or switch, and what is your chance of winning the car with each choice?',
    answerIs: 'a choice (stay or switch) and the chance of winning with each',
    hints: ['Your first pick is right 1/3 of the time. Can the host showing a goat change that?', 'List the three equally likely places for the car (you picked A) and see what staying and switching win in each.'],
    answer: 'Switch: switching wins the car 2/3 of the time, staying only 1/3. The host’s choice is forced by where the car is, so the 2/3 chance of the two doors you did not pick passes to the one he leaves closed.',
    why: ['You pick A. The car is behind A with chance 1/3, and behind B or C with chance 2/3.', 'The host can always open a goat door you did not pick, so seeing a goat tells you nothing new about A: A stays at 1/3.', 'Car behind A (chance 1/3): the host opens B or C. Staying wins, switching loses.', 'Car behind B (1/3): the host must open C, so switching to B wins. Car behind C (1/3): he must open B, so switching to C wins.', 'Switching wins in 2 of the 3 equally likely cases, 2/3; staying wins in 1, 1/3.'],
  },
  {
    id: 'twelve-coins', title: 'The 12 coins', cat: 'Logic', level: 'Hard', frames: coinFrames, play: coinPlay,
    statement: '12 coins, one fake that is heavier or lighter (you do not know which). With three weighings on a balance, find the fake and say whether it is heavy or light.',
    setup: 'You have 12 coins that look identical, numbered 1 to 12. Eleven are genuine and weigh the same; one is fake and is either a little heavier or a little lighter, and you do not know which. You have a balance scale with two pans.',
    rules: ['A weighing puts some coins on each pan and shows one of three results: left side down, right side down, or level.', 'You may use the balance only three times.', 'Each weighing may depend on what the earlier ones showed.'],
    example: 'if you weigh 1 2 3 4 against 5 6 7 8 and it is level, all eight are genuine and the fake is one of 9 to 12.',
    ask: 'Plan three weighings that always find the fake coin and tell whether it is heavier or lighter.',
    answerIs: 'a weighing plan: which coins go on each pan, for every possible result',
    hints: ['3 weighings × 3 outcomes = 27 ≥ 24 cases (12 coins × heavy or light).', 'Start with 4 against 4.', 'In weighing 2, move some coins across and bring in known-good ones.'],
    answer: 'Weigh 1 2 3 4 against 5 6 7 8. If it tips (say the right goes down), weigh 1 2 5 against 3 4 6, then one suspect against another. If it is level, weigh 9 10 11 against 1 2 3 (known genuine), then one against one. Every branch ends knowing the coin and whether it is heavy or light.',
    why: ['There are 24 possibilities: any of 12 coins, heavy or light. Three weighings with 3 results each give 27 outcomes, so three can be enough, but only if every weighing splits the possibilities into three nearly equal parts.', 'Weighing 1, 1 2 3 4 vs 5 6 7 8: level leaves 8 cases (9 to 12, heavy or light); a tilt also leaves 8 (one side’s coins light or the other’s heavy).', 'After the right side went down, weighing 2 is 1 2 5 vs 3 4 6: right down again means 1 or 2 light, or 6 heavy; left down means 3 or 4 light, or 5 heavy; level means 7 or 8 heavy. That is 3 + 3 + 2 cases.', 'Weighing 3 compares two of the remaining suspects, such as 1 vs 2: whichever way it goes names the coin and its weight.', 'The level branch works the same way with known-genuine coins: 9 10 11 vs 1 2 3, then one against one.'],
  },
  {
    id: 'birthday-paradox', title: 'The birthday paradox', cat: 'Probability', level: 'Easy', frames: birthdayFrames,
    statement: 'How many people must be in a room before the chance of a shared birthday passes 50%? Assume 365 equally likely days.',
    setup: 'Picture a room with n people. Each person’s birthday is one of the 365 days of the year, every day equally likely and independent of everyone else (ignore 29 February and twins).',
    rules: ['"A shared birthday" means at least two people in the room were born on the same day of the year; the year itself does not matter.', 'We want the chance of that happening, as a percentage.'],
    example: 'with 2 people, the chance they share a birthday is 1/365, about 0.3%.',
    ask: 'What is the smallest number of people n for which the chance of at least one shared birthday is more than 50%?',
    answerIs: 'a number of people',
    hints: ['It is easier to compute the chance that all birthdays are different, then subtract it from 1.', 'Count pairs, not people.'],
    answer: '23 people: the chance of a shared birthday is then 50.7%. With 22 people it is 47.6%.',
    why: ['Work out the opposite: the chance that all n birthdays are different.', 'Person 1 can have any day (365/365); person 2 must avoid one day (364/365); person 3 must avoid two (363/365); and so on.', 'So P(all different) = 365/365 × 364/365 × … × (365 − n + 1)/365, and P(shared) = 1 − that.', 'For n = 22 this gives 47.6%, and for n = 23 it gives 50.7%: 23 is the first n over 50%.', 'It is small because what matters is pairs: 23 people form 23 × 22 / 2 = 253 pairs, and each pair is a chance to match.'],
  },
  {
    id: 'hat-prisoners', title: 'Prisoners and hats', cat: 'Logic', level: 'Medium', frames: hatFrames,
    statement: "Three prisoners wear hats taken from 3 white and 2 black. Each sees the others' hats, not their own. After a silence, one of them knows their own colour. How?",
    setup: 'Three prisoners, A, B and C, sit facing each other. A guard takes hats from a bag of 3 white and 2 black, puts one on each head, and hides the other two. Each prisoner sees the other two hats but not their own. In fact all three wear white.',
    rules: ['A prisoner may speak only when certain of their own hat colour.', 'Everyone is perfectly logical, and everyone knows the others are too.', 'No talking to each other or signalling; a wrong guess means no release.'],
    example: 'if A saw two black hats, A would know at once that A’s own hat is white, because only two black hats exist.',
    ask: 'Everyone sees two white hats, and for a while nobody speaks. Then A says "my hat is white". Explain how A can be sure.',
    answerIs: 'A’s hat colour and the chain of reasoning behind it',
    hints: ['Suppose your hat is black. What would the others then see and do?', 'Nobody speaking is information.'],
    answer: 'A’s hat is white. A imagines it were black and shows that B or C would then have worked out their own colour quickly; since nobody spoke, A’s hat cannot be black.',
    why: ['Suppose A’s hat were black. B and C would each see one black hat (A’s) and one white.', 'B would then think: "If my hat were black too, C would see two black hats and, with only two in the bag, know at once that C’s is white."', 'C says nothing, so B would conclude "my hat is not black" and announce white. C would reason the same way about B.', 'But B and C both stay silent, so the starting assumption was false: A’s hat is not black.', 'So A’s hat is white. The silence itself carried the information.'],
  },
  {
    id: 'knight-path', title: "Knight's shortest path", cat: 'Graphs', level: 'Medium', frames: knightFrames, play: knightPlay,
    statement: 'On an 8 × 8 chessboard, find the fewest knight moves from one square to another.',
    setup: 'A knight stands on a1, one corner of an empty 8 × 8 chessboard, and wants to reach h8, the opposite corner. A knight moves in an L shape: two squares in one direction, then one square to the side.',
    rules: ['Each move is one L-shaped jump; from any square there are at most 8 of them.', 'The knight must stay on the board.', 'Every move counts the same: we count moves, not distance.'],
    example: 'from a1 the knight can only jump to b3 or c2.',
    ask: 'What is the fewest number of moves from a1 to h8, and which route achieves it?',
    answerIs: 'a number of moves, and one route that uses that many',
    hints: ['Every move costs the same.', 'Label every square with how many moves it takes to reach it: 0 for the start, 1 for its jumps, 2 for theirs, and so on.', 'That is breadth-first search, layer by layer.'],
    answer: '6 moves, for example a1 → c2 → e3 → g4 → h6 → f7 → h8. Breadth-first search labels each square with its distance from a1, and h8 first appears in layer 6.',
    why: ['Treat the squares as nodes and knight jumps as edges; every edge costs 1.', 'Breadth-first search finds squares in layers: layer 1 is everything one jump from a1, layer 2 everything new one jump from layer 1, and so on.', 'A square in layer d cannot be reached in fewer than d moves; otherwise it would have been found in an earlier layer.', 'h8 first appears in layer 6, so 6 moves is the minimum, and following each square back to the square that found it gives a route.', 'Each square is labelled once: O(N²) work for an N × N board.'],
    complexity: 'O(N²) for an N × N board.',
  },
  {
    id: 'maze', title: 'The maze escape', cat: 'Graphs', level: 'Medium', frames: mazeFrames,
    statement: 'An n × n maze of walls and open cells. Is there a path from the entrance to the exit? If so, find the shortest one.',
    setup: 'A 7 × 7 maze seen from above: some cells are walls, the others are open. You enter at the top-left cell and want to leave at the bottom-right cell.',
    rules: ['Each step moves to a neighbouring open cell: up, down, left or right (no diagonals).', 'You cannot pass through walls or leave the grid.', 'The length of a path is its number of steps.'],
    example: 'from the entrance you can only step right, because the cell below it is a wall.',
    ask: 'Is there a way out? If so, how many steps does the shortest path take, and which path is it?',
    answerIs: 'yes or no, and the length of the shortest path (with the path itself)',
    hints: ['Cells are nodes; open neighbours are edges.', 'BFS gives shortest paths in unweighted graphs; keep a parent pointer to rebuild the path.'],
    answer: 'Yes: the shortest path takes 12 steps. Breadth-first search from the entrance numbers every cell with its distance; the exit gets 12, and walking the parent pointers back gives the path.',
    why: ['Each open cell is a node; two open cells side by side are joined by an edge.', 'Breadth-first search spreads out from the entrance one step at a time, numbering each cell with its distance.', 'The first time it reaches a cell is along a shortest path, because every smaller distance was numbered first.', 'The exit gets number 12, so the shortest path has 12 steps; had the search ended without reaching the exit, there would be no path.', 'Each cell remembers the cell it was reached from, so walking back from the exit rebuilds the path. Every cell is handled once: O(n²).'],
    complexity: 'O(n²).',
    q: { topic: 'graphs', id: 'shortest-path-in-binary-matrix', title: 'Shortest Path in Binary Matrix' },
  },
  {
    id: 'n-queens', title: 'The N-Queens', cat: 'Recursion & backtracking', level: 'Hard', frames: queenFrames, play: queenPlay,
    statement: 'Place N queens on an N × N board so that no two attack each other. Find all arrangements.',
    setup: 'In chess a queen attacks every square in its row, its column and both of its diagonals, as far as the board goes. Take a 4 × 4 board and 4 queens. (The same puzzle exists for any N: N queens on an N × N board.)',
    rules: ['Place all 4 queens on the board.', 'No two queens may share a row, a column or a diagonal.', 'Two arrangements are different if any queen stands on a different square.'],
    example: 'a queen on row 0, column 0 and one on row 1, column 1 attack each other along a diagonal.',
    ask: 'Find every safe arrangement of 4 queens on the 4 × 4 board, and say how many there are.',
    answerIs: 'the number of arrangements, each written as the column of the queen in rows 0 to 3',
    hints: ['Exactly one queen per row.', 'Track used columns and both diagonals (r − c and r + c).', 'Backtrack when a row has no safe column.'],
    answer: 'There are 2 arrangements: columns [1, 3, 0, 2] and [2, 0, 3, 1] for rows 0 to 3. Place queens row by row, try each column, and back up when a row has no safe column. On an 8 × 8 board the same search finds 92.',
    why: ['Each row must hold exactly one queen: 4 queens, 4 rows, and no two in a row.', 'So go row by row: in row r try columns 0 to 3 and keep the first one no earlier queen attacks.', 'If no column in row r is safe, an earlier choice was wrong: take back the queen in row r − 1 and try its next column (backtracking).', 'Running this to the end tries every placement that could still work, and finds exactly [1, 3, 0, 2] and [2, 0, 3, 1].', 'A square is safe if its column and its two diagonals (r − c and r + c) are free, which cuts off most branches early.'],
    complexity: 'O(N!) worst case.',
    q: { topic: 'backtracking', id: 'n-queens', title: 'N-Queens' },
  },
  {
    id: 'hanoi', title: 'Tower of Hanoi', cat: 'Recursion & backtracking', level: 'Easy', frames: hanoiFrames, play: hanoiPlay,
    statement: 'Move N disks from one rod to another using a spare rod: one disk at a time, never a larger disk on a smaller one. What is the minimum number of moves?',
    setup: 'There are three rods: "from", "via" and "to". Three disks of different sizes, 1 (small), 2 (medium) and 3 (large), sit on "from" with the largest at the bottom. You want the whole stack on "to".',
    rules: ['Move one disk at a time: take the top disk of one rod and put it on another rod.', 'Never put a larger disk on top of a smaller one.', '"via" is a spare rod you may use freely.'],
    example: 'the first move can only take disk 1, because it is the only disk on top of a stack.',
    ask: 'Move all 3 disks to "to" in the fewest moves. How many moves does it take, in what order, and how many for N disks?',
    answerIs: 'a number of moves, the list of moves, and a formula for N disks',
    hints: ['Before disk 3 can move, disks 1 and 2 must both be on the spare rod.', 'Moving 2 disks out of the way is the same puzzle, one size smaller.'],
    answer: '7 moves: disk 1 → to, 2 → via, 1 → via, 3 → to, 1 → from, 2 → to, 1 → to. In general move the top N − 1 disks to "via", the largest to "to", then the N − 1 back on top: 2ᴺ − 1 moves.',
    why: ['Disk 3 has to move at least once, and when it does, disks 1 and 2 must be off "from" and off "to", so both sit on "via".', 'Getting disks 1 and 2 onto "via" is the 2-disk puzzle: 3 moves. Then disk 3 moves: 1 move. Then disks 1 and 2 go from "via" onto disk 3: 3 more moves.', 'So moves(3) = 3 + 1 + 3 = 7, and in general moves(n) = 2 × moves(n − 1) + 1.', 'Starting from moves(1) = 1 this gives 1, 3, 7, 15, …, which is 2ⁿ − 1.', 'No solution can be shorter, because every solution has to go through those three stages.'],
    complexity: 'O(2ᴺ) moves, O(N) recursion depth.',
  },
  {
    id: 'celebrity', title: 'The celebrity problem', cat: 'Graphs', level: 'Medium', frames: celebFrames,
    statement: 'At a party one person is known by everyone but knows nobody. You may only ask "does A know B?". Find the celebrity with the fewest questions.',
    setup: 'At a party of 5 guests, P0 to P4, there may be one celebrity: a guest whom every other guest knows, but who knows none of them. You cannot see who knows whom; you can only ask "does A know B?" and get a yes or no.',
    rules: ['Each question is about one pair, in one direction: "does A know B?".', 'The celebrity knows nobody; every other guest knows the celebrity.', 'Count the questions: fewer is better.'],
    example: 'if P0 knows P1, then P0 is not the celebrity. If P0 does not know P1, then P1 is not the celebrity.',
    ask: 'Find the celebrity with as few questions as possible, and say how many questions that takes in general for n guests.',
    answerIs: 'the celebrity, and a question count in terms of n',
    hints: ['Each question rules out one of the two people.', 'Keep one candidate and compare it with each next guest.', 'Verify the last candidate.'],
    answer: 'P3 is the celebrity. Keep one candidate and ask whether the candidate knows the next guest: yes rules out the candidate, no rules out the guest. After n − 1 = 4 questions one candidate is left; checking it takes at most 2(n − 1) more, so at most 3(n − 1) questions in all.',
    why: ['Every answer rules someone out: "A knows B" means A is not the celebrity; "A does not know B" means B is not.', 'So walk along the guests with one candidate: start with P0, ask whether the candidate knows each next guest, and switch to that guest when the answer is yes.', 'After n − 1 questions only one guest has never been ruled out. Here that is P3.', 'That guest might still not be a celebrity (the party may have none), so check that P3 knows nobody (n − 1 questions) and that everyone knows P3 (n − 1 more).', 'At most (n − 1) + 2(n − 1) = 3(n − 1) questions: O(n), instead of n(n − 1) to ask about every pair.'],
    complexity: 'O(n) questions.',
  },
  {
    id: 'fifteen-puzzle', title: 'The 15 puzzle', cat: 'Graphs', level: 'Hard', frames: fifteenFrames, play: fifteenPlay,
    statement: 'A 4 × 4 board holds 15 numbered tiles and a gap. Slide tiles into the gap to reach the target layout in the fewest moves.',
    setup: 'A 4 × 4 tray holds 15 sliding tiles numbered 1 to 15 and one empty gap. The tiles have been shuffled. The target is 1 to 15 in reading order (left to right, top row first) with the gap in the bottom-right corner.',
    rules: ['A move slides one tile that is next to the gap (above, below, left or right of it) into the gap.', 'Tiles cannot be lifted out or jump over each other.', 'Count the slides: fewer is better.'],
    example: 'when the gap is in a corner only 2 tiles can slide into it; when it is in the middle, 4 can.',
    ask: 'From the shuffled board, find the fewest slides that reach the target layout.',
    answerIs: 'a number of slides and the order of tiles to slide',
    hints: ['A board is a node; a slide is an edge.', 'BFS works for short distances; A* or IDA* with Manhattan distance for real ones.', 'Half of all boards are unreachable (parity of inversions).'],
    answer: 'Here 8 slides. Search the graph of boards: breadth-first search finds the fewest slides for short scrambles; for deep ones use IDA* with the Manhattan-distance heuristic.',
    why: ['Think of every possible board as a node, and of every slide as an edge to another board.', 'Breadth-first search from the shuffled board explores all boards 1 slide away, then 2, and so on, so the first time it meets the target is along a shortest route.', 'Here the target turns up at depth 8, so 8 slides is the fewest, and keeping each board’s parent gives the slides in order.', 'BFS is fine for short scrambles, but there are 16!/2 ≈ 10¹³ reachable boards; for deep scrambles A* or IDA* use the Manhattan distance (how far each tile is from home) to head for the target.', 'Half of all layouts can never be solved: every slide keeps a certain parity of the tile order and the gap’s row unchanged.'],
    complexity: 'Up to 16!/2 states; IDA* keeps memory at O(depth).',
  },
  {
    id: 'two-ropes', title: 'The two ropes', cat: 'Brain teasers', level: 'Easy', frames: ropeFrames,
    statement: 'Two ropes each burn in 60 minutes, but unevenly. Measure exactly 45 minutes.',
    setup: 'You have two ropes and a lighter, but no clock. Each rope takes exactly 60 minutes to burn from one end to the other. The ropes are uneven, though: some parts burn fast and some slowly, so half a rope does not take half the time.',
    rules: ['You may light a rope at one end or at both ends, at any moment.', 'You cannot cut a rope or measure along it: its burning speed changes along the length.', 'All you can see is when a rope has burned out completely.'],
    example: 'the first half of a rope might burn in 10 minutes and the second half in 50. Together that is still 60.',
    ask: 'Measure exactly 45 minutes: say which rope ends to light, and when.',
    answerIs: 'a plan: which ends to light at the start, and what to light when',
    hints: ['Lighting a rope at both ends makes it burn out in exactly 30 minutes, however uneven it is.', 'When the first rope goes out, how much burning time does the other rope have left?'],
    answer: "Light A at both ends and B at one end. When A burns out (30 minutes), light B's other end; B burns out 15 minutes later, at 45 minutes.",
    why: ['A rope lit at both ends burns out in 30 minutes: the two flames burn its 60 minutes between them, so they meet when half the time is gone, wherever that is along the rope.', 'So when A goes out, exactly 30 minutes have passed, and B, lit at one end, has exactly 30 minutes of burning left.', "Lighting B's other end makes those 30 minutes burn from both sides, so B goes out 15 minutes later.", '30 + 15 = 45 minutes.'],
  },
  {
    id: 'chocolate-bar', title: 'The chocolate bar', cat: 'Brain teasers', level: 'Easy', frames: chocolateFrames,
    statement: 'A 5 × 8 chocolate bar. What is the minimum number of breaks to separate every square, breaking one piece at a time?',
    setup: 'A chocolate bar is a grid of 5 rows × 8 columns: 40 small squares, all joined in one piece.',
    rules: ['A break takes one piece and snaps it along a straight groove into two pieces.', 'You may not stack pieces or break two at once.', 'Keep going until every square is a separate piece.'],
    example: 'snapping the whole bar between its first and second rows turns 1 piece into 2: an 8-square strip and a 4 × 8 block.',
    ask: 'What is the smallest number of breaks needed to separate all 40 squares?',
    answerIs: 'a number of breaks',
    hints: ['How many pieces does one break add?', 'You start with 1 piece and need 40.'],
    answer: '39 breaks, and every order of breaking gives exactly 39. Each break turns one piece into two, so it adds exactly one piece; going from 1 piece to 40 takes 39 breaks.',
    why: ['Count pieces, not breaks: at the start there is 1 piece, and at the end there must be 40.', 'A break takes one piece and makes two, so the number of pieces goes up by exactly 1 per break.', 'To go from 1 piece to 40 you need 40 − 1 = 39 breaks.', 'No clever order helps or hurts: every way of breaking the bar takes exactly 39 breaks.'],
  },
  {
    id: 'eight-balls', title: 'The 8 balls', cat: 'Logic', level: 'Easy', frames: ballFrames,
    statement: '8 identical-looking balls, one heavier. Find it with two weighings.',
    setup: 'You have 8 balls that look identical, numbered 1 to 8. Seven weigh exactly the same; one is slightly heavier. You have a balance scale with two pans.',
    rules: ['A weighing puts some balls on each pan and shows left side down, right side down, or level.', 'You may use the balance only twice.', 'You may choose the second weighing after seeing the first.'],
    example: 'weighing ball 1 against ball 2: if the left goes down, ball 1 is the heavy one; if they balance, both are normal.',
    ask: 'Find the heavy ball in two weighings, whichever ball it is.',
    answerIs: 'a weighing plan that works for every possible heavy ball',
    hints: ['A weighing has three outcomes, so split into three groups.', 'Groups of 3, 3 and 2.'],
    answer: 'Weigh 1 2 3 against 4 5 6. If they balance, weigh 7 against 8: the lower side is heavy. If one side goes down, take its three balls and weigh one against another: the lower one is heavy, or the third if they balance.',
    why: ['Each weighing has three results, so two weighings can tell apart at most 3 × 3 = 9 cases. There are 8 (which ball is heavy), so two can be enough.', 'Weighing 1 must split the 8 suspects into groups of at most 3: put 3 on each pan and leave 2 off.', 'If it balances, the heavy ball is one of the 2 left off: weigh them against each other.', 'If a side goes down, the heavy ball is one of its 3: weigh 2 of them; the lower one is heavy, or the third if they balance.', 'In every case 2 weighings name the ball.'],
    complexity: '⌈log₃ n⌉ weighings.',
  },
  {
    id: 'poisoned-chocolate', title: 'The poisoned chocolate', cat: 'Bit manipulation', level: 'Medium', frames: chocFrames,
    statement: '1,000 chocolates, one poisoned, 10 testers, results after 24 hours. Find the poisoned one in a single round.',
    setup: 'There are 1,000 chocolates, numbered 1 to 1,000, and exactly one of them is poisoned. You have 10 testers. A tester who eats any of the poison gets sick exactly 24 hours later, and there is only time for one round of tasting.',
    rules: ['A tester may taste a crumb from as many chocolates as you like.', 'Everyone tastes at the same time, before anyone shows symptoms.', 'After 24 hours you see which testers are sick, and that is all you learn.'],
    example: 'with 3 testers worth 4, 2 and 1 and chocolates 1 to 7, chocolate 6 = 110 in binary is tasted by the testers worth 4 and 2. If exactly those two get sick, it was chocolate 6.',
    ask: 'Decide which chocolates each tester tastes, so that the set of sick testers tells you the poisoned chocolate’s number.',
    answerIs: 'a tasting plan, plus how to read the poisoned number from the sick testers',
    hints: ['Same idea as the poisoned wine: one tester per binary digit.', 'Every number from 1 to 1,000 fits in 10 binary digits, because 2¹⁰ = 1,024.', 'Tester k tastes the chocolates whose binary digit k is 1.'],
    answer: "Give tester k the value 2ᵏ and have them taste every chocolate whose binary digit k is 1. The sick testers' values add up to the poisoned chocolate's number.",
    why: ['Every number from 1 to 1,000 has its own 10-digit binary form, since 2¹⁰ = 1,024 ≥ 1,000.', 'Tester k (worth 2ᵏ) tastes exactly the chocolates whose digit k is 1.', 'So the poisoned chocolate makes exactly the testers for its 1 digits sick, and nobody else.', 'Adding the sick testers’ values rebuilds its number, e.g. 512 + 128 + 64 + 32 + 8 + 1 = 745.', 'Two different chocolates differ in some digit, so they would make different testers sick: the answer is never ambiguous.'],
    complexity: '⌈log₂ n⌉ testers.',
  },
  {
    id: 'josephus', title: 'The Josephus circle', cat: 'Recursion & backtracking', level: 'Medium', frames: josephusFrames, play: josephusPlay,
    statement: 'n people stand in a circle; every k-th person leaves until one remains. Who survives?',
    setup: '7 people stand in a circle, numbered 1 to 7 clockwise. Starting from person 1, you count people round the circle: 1, 2, 3.',
    rules: ['Whoever is counted 3 leaves the circle.', 'The next count starts with the person just after the one who left.', 'People who have left are skipped when counting.', 'Keep going until only one person is left.'],
    example: 'the first count is 1, 2, 3 on persons 1, 2 and 3, so person 3 leaves first. The next count starts at person 4.',
    ask: 'With 7 people and every 3rd person leaving, which person survives?',
    answerIs: 'the number of the last person standing',
    hints: ['Act it out: track who is still in and where the next count starts.', 'After one person leaves, you have the same puzzle with 6 people, just starting at a different spot.', 'Numbering seats from 0: J(1) = 0 and J(m) = (J(m − 1) + k) mod m.'],
    answer: 'Person 4 survives. The people leave in the order 3, 6, 2, 7, 5, 1. Without acting it out: J(1) = 0, J(m) = (J(m − 1) + k) mod m, and the survivor is J(n) + 1.',
    why: ['Each round removes the person k places on from where counting starts, and the next count starts right after them.', 'Acting it out with 7 people and k = 3 removes 3, 6, 2, 7, 5, 1 in that order, leaving 4.', 'For a formula, number the seats 0 to m − 1. Once the first person leaves, the rest is the same puzzle with m − 1 people, started k seats further on.', 'So the survivor’s seat is J(m) = (J(m − 1) + k) mod m, starting from J(1) = 0.', 'For 7 people: J = 0, 1, 1, 0, 3, 0, 3, and seat 3 is person 4.'],
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'recursion', id: 'find-the-winner-of-the-circular-game', title: 'Find the Winner of the Circular Game' },
  },
  {
    id: 'river-crossing', title: 'Wolf, goat and cabbage', cat: 'Graphs', level: 'Easy', frames: riverFrames, play: riverPlay,
    statement: 'A farmer must ferry a wolf, a goat and a cabbage across a river; the boat holds him and one passenger. Left alone, the wolf eats the goat and the goat eats the cabbage.',
    setup: 'A farmer, a wolf, a goat and a cabbage are on the left bank of a river. There is one small boat, and only the farmer can row it.',
    rules: ['The boat carries the farmer plus at most one passenger.', 'If the farmer is not there, the wolf eats the goat.', 'If the farmer is not there, the goat eats the cabbage.', 'The wolf does not eat the cabbage.'],
    example: 'if the farmer takes the wolf first, the goat and the cabbage are left alone on the left bank, and the goat eats the cabbage.',
    ask: 'Get all four to the right bank with nothing eaten, using as few crossings as possible.',
    answerIs: 'the list of crossings: who goes in the boat each time, and how many crossings that is',
    hints: ['The goat cannot be left alone with either of the others. What should go first?', 'You may bring something back across.', 'List every safe arrangement and search them: there are only 16.'],
    answer: '7 crossings: goat over, back alone, wolf over, goat back, cabbage over, back alone, goat over.',
    why: ['The goat must cross first: leaving with the wolf or the cabbage would leave the goat with the other one.', 'When the farmer brings the wolf (or cabbage) over, the goat is waiting there, so the goat has to come back.', 'Then the cabbage (or wolf) goes over to join the other, since they ignore each other.', 'Finally the farmer returns and brings the goat over: 7 crossings.', 'A breadth-first search over all 16 arrangements finds no safe route with fewer crossings.'],
    complexity: 'BFS over 2⁴ = 16 states.',
  },
  {
    id: 'ants-stick', title: 'Ants on a stick', cat: 'Brain teasers', level: 'Medium', frames: antFrames,
    statement: 'Ants on a stick walk at 1 cm/s, each facing left or right, and turn around when two meet. When does the last ant fall off?',
    setup: 'A stick is 10 cm long. Five ants sit on it at 2, 3, 5, 7 and 8 cm from the left end. The ants at 2 and 5 face right; the others face left. Every ant walks at 1 cm per second.',
    rules: ['When two ants meet, both turn around at once and keep walking.', 'An ant that reaches either end falls off.', 'Turning takes no time.'],
    example: 'the ants at 2 cm (facing right) and 3 cm (facing left) meet at 2.5 cm after 0.5 s and both turn around.',
    ask: 'At what time does the last ant fall off the stick?',
    answerIs: 'a time in seconds',
    hints: ['Can you tell two ants bouncing apart from two ants passing through each other?', 'Pretend they pass through. How long does each ant then walk?'],
    answer: '8 seconds. Pretend the ants pass through each other: then each walks straight to the end it faces, and the longest such walk is 8 cm.',
    why: ['When two ants meet and turn, the picture is the same as if they had passed through each other: only their names swap.', 'So the times at which ants fall off are the same as for ants that pass through.', 'An ant passing through walks straight: 10 − x to the right end, or x to the left end.', 'The walks are 8, 3, 5, 7 and 8 s, so the last ant falls off at 8 s.'],
    complexity: 'O(n).',
  },
  {
    id: 'mutilated-chessboard', title: 'The mutilated chessboard', cat: 'Math', level: 'Medium', frames: boardFrames,
    statement: 'Remove two opposite corners of a chessboard. Can 31 dominoes cover the remaining 62 squares?',
    setup: 'A chessboard has 8 × 8 = 64 squares, coloured light and dark like a checkerboard. Two opposite corner squares are cut off, leaving 62 squares.',
    rules: ['A domino covers exactly two squares next to each other, lying either way.', 'Dominoes may not overlap or hang over the edge or the cut corners.', 'You have 31 dominoes, enough for 62 squares.'],
    ask: 'Can the 31 dominoes cover all 62 remaining squares? If yes, how; if no, why not?',
    answerIs: 'yes or no, with a reason',
    hints: ['What colour are the two removed corners?', 'What colours does every domino cover?'],
    answer: 'No. Opposite corners have the same colour, leaving 30 of one colour and 32 of the other, while each domino covers one of each.',
    why: ['Neighbouring squares always have different colours, so every domino covers one light and one dark square.', 'So 31 dominoes always cover 31 light and 31 dark squares.', 'Opposite corners have the same colour, so cutting them leaves 30 of that colour and 32 of the other.', '30 ≠ 31, so no layout can work: the answer is no.'],
  },
  {
    id: 'five-pirates', title: 'Five pirates and 100 coins', cat: 'Logic', level: 'Hard', frames: pirateFrames,
    statement: 'Five ranked pirates split 100 coins. The most senior proposes; with at least half the votes the plan passes, otherwise he is thrown overboard. What should the most senior propose?',
    setup: 'Five pirates, ranked A (most senior) to E (most junior), must share 100 gold coins.',
    rules: ['The most senior pirate still aboard proposes how to split the coins.', 'Everyone votes, the proposer included. With at least half the votes, the plan passes.', 'Otherwise the proposer is thrown overboard and the next most senior proposes.', 'Every pirate wants first to survive, then as many coins as possible, and votes no if he would get just as much later. All are perfectly logical.'],
    example: 'with only D and E left, D proposes 100 for himself; his own vote is half of 2, so it passes.',
    ask: 'What split should A propose so that it passes and A keeps as many coins as possible?',
    answerIs: 'how many coins each of A, B, C, D and E gets',
    hints: ['Solve it for 1 pirate, then 2, then 3, …', 'A pirate votes yes only if he gets more than he would in the next round.', 'The cheapest votes belong to the pirates who would get 0 next round.'],
    answer: 'A 98, B 0, C 1, D 0, E 1.',
    why: ['With E alone: E 100. With D and E: D’s own vote is half, so D 100, E 0.', 'With C, D, E: C needs one more vote; E would get 0, so 1 coin buys E. C 99, D 0, E 1.', 'With B to E: B needs one more vote; D would get 0, so 1 coin buys D. B 99, C 0, D 1, E 0.', 'With all five: A needs two more votes; C and E would get 0, so 1 coin each buys them. A 98, B 0, C 1, D 0, E 1.', 'Three yes votes (A, C, E) out of five is at least half, so the plan passes.'],
  },
  {
    id: 'domino-tiling', title: 'Tiling a 2 × n board', cat: 'Dynamic programming', level: 'Easy', frames: tilingFrames,
    statement: 'In how many ways can 2 × 1 dominoes tile a 2 × n board?',
    setup: 'A board is 2 squares tall and 6 squares long (2 × 6). Dominoes are 2 × 1: each covers two squares side by side, standing upright (filling one column) or lying flat (along a row).',
    rules: ['Every square must be covered exactly once, with no overlaps.', 'Two tilings count as different if any domino sits in a different place.'],
    example: 'a 2 × 2 board has 2 tilings: two upright dominoes, or two flat ones stacked.',
    ask: 'How many different tilings does the 2 × 6 board have?',
    answerIs: 'a number',
    hints: ['Look at how the rightmost column is covered.', 'If it is not one upright domino, it must be two flat ones covering the last two columns.', 'So ways(n) = ways(n − 1) + ways(n − 2).'],
    answer: '13. ways(n) = ways(n−1) + ways(n−2), with ways(1) = 1 and ways(2) = 2: the Fibonacci numbers 1, 2, 3, 5, 8, 13.',
    why: ['At the right end, either one domino stands upright, or two flat dominoes cover the last two columns together.', 'Upright leaves any tiling of a 2 × (n − 1) board; flat leaves any tiling of a 2 × (n − 2) board.', 'These cases never overlap, so ways(n) = ways(n − 1) + ways(n − 2).', 'Starting from ways(1) = 1 and ways(2) = 2: 3, 5, 8, 13. So a 2 × 6 board has 13 tilings.'],
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'dp-1d', id: 'climbing-stairs', title: 'Climbing Stairs' },
  },
  {
    id: 'single-number', title: 'The odd one out', cat: 'Bit manipulation', level: 'Easy', frames: singleFrames,
    statement: 'In a list, every number appears exactly twice except one. Find the loner using O(n) time and O(1) extra memory.',
    setup: 'You are given a list of whole numbers. Every number in it appears exactly twice, except one number that appears only once.',
    rules: ['Go through the list once (O(n) time).', 'Use only a fixed amount of extra memory (O(1)): no set or table of counts that grows with the list.', 'XOR (written ^) is allowed: it compares two numbers bit by bit, giving 1 where the bits differ and 0 where they match.'],
    example: '[4, 1, 2, 1, 2] → 4, because 1 and 2 each appear twice.',
    ask: 'Find the number that appears only once, in [4, 1, 2, 1, 2] and in any such list.',
    answerIs: 'a number, plus the method',
    hints: ['What is x ^ x? What is x ^ 0?', 'XOR does not care about order.', 'XOR the whole list together.'],
    answer: '4. XOR all the numbers together: each pair cancels to 0, and 0 ^ the loner is the loner.',
    why: ['x ^ x = 0 for any x: every bit matches itself.', 'x ^ 0 = x: XOR with 0 changes nothing.', 'XOR can be done in any order, so the list can be regrouped into its pairs plus the loner.', 'Each pair becomes 0, so the total is 0 ^ … ^ 0 ^ loner = loner: 4 ^ (1 ^ 1) ^ (2 ^ 2) = 4.'],
    complexity: 'O(n) time, O(1) space.',
    q: { topic: 'bit-manipulation', id: 'single-number', title: 'Single Number' },
  },
  {
    id: 'counting-bits', title: 'Count the 1 bits from 0 to n', cat: 'Bit manipulation', level: 'Easy', frames: countBitsFrames,
    statement: 'For every number from 0 to n, how many 1 bits does it have? Do better than counting each number from scratch.',
    setup: 'Every whole number can be written in binary, using only 0s and 1s: 5 is 101, 6 is 110. A number’s "1 bits" are the 1s in that form.',
    rules: ['Give the count for every number from 0 to n, here n = 8.', 'Aim for one quick step per number, reusing answers you already have.', 'i >> 1 (shift right) drops the last binary digit of i; i & 1 is that last digit.'],
    example: '5 = 101 has 2 one bits; 8 = 1000 has 1.',
    ask: 'List how many 1 bits each number from 0 to 8 has.',
    answerIs: 'a list of 9 counts, one for each of 0 to 8',
    hints: ['i >> 1 drops the last bit of i, and it is smaller than i, so its answer is already known.', 'The dropped bit is i & 1.'],
    answer: '[0, 1, 1, 2, 1, 2, 2, 3, 1]. bits[i] = bits[i >> 1] + (i & 1): the answer for i is the answer for i without its last digit, plus that digit.',
    why: ['Dropping the last binary digit of i gives i >> 1, a smaller number whose count is already in the table.', 'The digit that was dropped is i & 1: 1 if i is odd, 0 if even.', 'So i has bits[i >> 1] + (i & 1) one bits.', 'Filling i = 1 to 8 in order gives [0, 1, 1, 2, 1, 2, 2, 3, 1], one O(1) step each.'],
    complexity: 'O(n) time, one step per number.',
    q: { topic: 'bit-manipulation', id: 'counting-bits', title: 'Counting Bits' },
  },
  {
    id: 'coin-change', title: 'When greedy change fails', cat: 'Dynamic programming', level: 'Medium', frames: changeFrames, play: changePlay,
    statement: 'With coins of 1, 3 and 4, pay exactly 6 using the fewest coins. Does always taking the biggest coin work?',
    setup: 'You have coins worth 1, 3 and 4, as many of each as you like, and you must pay exactly 6.',
    rules: ['The coins must add up to exactly 6.', 'You may use any coin more than once.', 'Fewer coins is better.'],
    example: '1 + 1 + 4 = 6 is allowed, using 3 coins.',
    ask: 'What is the fewest number of coins that makes 6, and which coins? Does "always take the biggest coin that fits" find it?',
    answerIs: 'a number of coins and the coins themselves, plus yes or no for the greedy rule',
    hints: ['Try greedy: 4 first. How many coins does that cost?', 'Let dp[a] be the fewest coins for amount a. The last coin used is 1, 3 or 4.', 'dp[a] = 1 + min(dp[a − 1], dp[a − 3], dp[a − 4]), using only the coins that fit.'],
    answer: '2 coins: 3 + 3. Greedy is wrong: it takes 4 + 1 + 1, 3 coins. dp[a] = 1 + min(dp[a − c]) over the coins c ≤ a, built from 0 up.',
    why: ['Greedy takes 4 first, then must make 2 from 1s: 4 + 1 + 1 = 3 coins, but 3 + 3 uses only 2, so greedy fails.', 'Any way to pay a ends with some last coin c (1, 3 or 4), after paying a − c in the fewest coins.', 'So dp[a] = 1 + the smallest dp[a − c], starting from dp[0] = 0.', 'Filling the table: dp[1..6] = 1, 2, 1, 1, 2, 2. So 6 needs 2 coins, and following the choices back gives 3 + 3.'],
    complexity: 'O(amount × coins) time, O(amount) space.',
    q: { topic: 'dp-1d', id: 'coin-change', title: 'Coin Change' },
  },
  {
    id: 'grid-paths', title: 'Robot routes on a grid', cat: 'Dynamic programming', level: 'Easy', frames: pathFrames,
    statement: 'A robot starts at the top-left corner of a 4 × 5 grid and moves only right or down. How many routes reach the bottom-right corner?',
    setup: 'A grid has 4 rows and 5 columns of squares. A robot starts in the top-left square and wants to reach the bottom-right square.',
    rules: ['Each move goes one square right or one square down.', 'The robot never moves left or up, and never leaves the grid.', 'Two routes are different if they visit a different sequence of squares.'],
    example: 'on a 2 × 2 grid there are 2 routes: right then down, or down then right.',
    ask: 'How many different routes lead from the top-left to the bottom-right of the 4 × 5 grid?',
    answerIs: 'a number',
    hints: ['A square can only be entered from above or from the left.', 'So routes to a square = routes to the square above + routes to the square on its left.', 'Or count the moves: every route is 3 downs and 4 rights in some order.'],
    answer: '35. Each square holds above + left, and the edges hold 1. Equivalently C(7, 3) = 35: pick which 3 of the 7 moves go down.',
    why: ['Squares on the top row or left column can be reached in only 1 way: straight along the edge.', 'Any other square is entered from above or from the left, so its count is the sum of those two counts.', 'Filling the grid row by row ends with 35 in the bottom-right square.', 'Check: every route has 7 moves, 3 of them down, so there are C(7, 3) = 35 routes.'],
    complexity: 'O(m·n) time; O(n) space keeping one row.',
    q: { topic: 'dp-2d', id: 'unique-paths', title: 'Unique Paths' },
  },
{
    id: 'house-robber', title: 'The careful burglar', cat: 'Dynamic programming', level: 'Medium', frames: robberFrames,
    statement: 'Houses on a street hold 2, 7, 9, 3 and 1. Robbing two houses next to each other sets off the alarm. What is the most you can take?',
    setup: 'Five houses stand in a row. They hold 2, 7, 9, 3 and 1 coins, from house 1 on the left to house 5 on the right.',
    rules: ['If you rob two houses that are next to each other, the alarm goes off.', 'You may rob any set of houses where no two are neighbours.', 'You take everything in each house you rob.'],
    example: 'robbing houses 1 and 3 takes 2 + 9 = 11; robbing houses 2 and 3 sets off the alarm.',
    ask: 'What is the most money you can take without setting off the alarm, and from which houses?',
    answerIs: 'a total, plus which houses to rob',
    hints: ['Greedy (take the biggest first) fails on cases like 2, 3, 2.', 'For each house: either skip it, or rob it and skip the one before.', 'best[i] = max(best[i − 1], best[i − 2] + value of house i).'],
    answer: '12: rob houses 1, 3 and 5 (2 + 9 + 1). best[i] = max(best[i − 1], best[i − 2] + v[i]).',
    why: ['Let best[i] be the most you can take from houses 1 to i.', 'If you skip house i, you get best[i − 1]. If you rob it, you cannot rob house i − 1, so you get its money + best[i − 2].', 'best[i] is the larger of the two. Going left to right: 2, 7, 11, 11, 12.', 'So the most is 12, and tracing back the choices gives houses 1, 3 and 5.'],
    complexity: 'O(n) time, O(1) space with two variables.',
    q: { topic: 'dp-1d', id: 'house-robber', title: 'House Robber' },
  },
  {
    id: 'partition-subset', title: 'Split the loot fairly', cat: 'Dynamic programming', level: 'Medium', frames: partitionFrames, play: partitionPlay,
    statement: 'Can the numbers 1, 5, 11 and 5 be split into two groups with the same sum?',
    setup: 'You have four numbers: 1, 5, 11 and 5. You want to split them into two groups.',
    rules: ['Every number goes into exactly one of the two groups.', 'The two groups must add up to the same total.', 'You may not split a number.'],
    example: 'grouping 1 + 5 against 11 + 5 gives 6 against 16: not equal.',
    ask: 'Can 1, 5, 11 and 5 be split into two groups with equal sums? If yes, give the groups.',
    answerIs: 'yes or no, and the two groups if yes',
    hints: ['Both groups must sum to half the total. Is the total even?', 'So: can some of the numbers add up to exactly 11?', 'Track which sums you can make using the numbers seen so far.'],
    answer: 'Yes: 11 against 1 + 5 + 5. Keep a set of reachable sums; for each number, add it to every reachable sum (high to low, so it is used once). Ask whether half the total is reachable.',
    why: ['The total is 1 + 5 + 11 + 5 = 22, so each group must sum to 11.', 'So we only need some numbers that add up to 11; the rest form the other group.', 'Start with the sum 0. Adding 1 gives {0, 1}; adding 5 gives {0, 1, 5, 6}; adding 11 gives 11; adding 5 gives 10 and 11 again.', '11 is reachable, so the split exists: 11 against 1 + 5 + 5.'],
    complexity: 'O(n × sum) time, O(sum) space.',
    q: { topic: 'dp-2d', id: 'partition-equal-subset-sum', title: 'Partition Equal Subset Sum' },
  },
  {
    id: 'gray-code', title: 'The dial that never jumps', cat: 'Bit manipulation', level: 'Medium', frames: grayFrames, play: grayPlay,
    statement: 'List all 3-bit numbers so that each one differs from the one before it in exactly one bit.',
    setup: 'There are 8 three-bit codes: 000, 001, 010, 011, 100, 101, 110 and 111. Counting in that order, some steps change several bits at once: 011 → 100 changes all three.',
    rules: ['Use each of the 8 codes exactly once, starting from 000.', 'Each code must differ from the one before it in exactly one bit.', 'One bit changing means one 0 becomes 1, or one 1 becomes 0.'],
    example: '000 → 001 is fine (one bit changes); 001 → 010 is not (two bits change).',
    ask: 'Put the 8 three-bit codes in an order where each step changes exactly one bit.',
    answerIs: 'a list of the 8 codes',
    hints: ['Solve it for 1 bit, then build 2 bits from that.', 'Mirror the list and put a different bit in front of each half.'],
    answer: '000, 001, 011, 010, 110, 111, 101, 100. Reflect and prefix, or directly: code i = i XOR (i >> 1).',
    why: ['For 1 bit the list 0, 1 works.', 'Write the list, then the same list backwards. Inside each half, steps change one bit; at the middle the same code appears twice.', 'Put 0 in front of the first half and 1 in front of the second: now the middle step changes only the new front bit.', 'Doing this twice gives 000, 001, 011, 010, 110, 111, 101, 100, where every step changes one bit.'],
    complexity: 'O(2ⁿ): one step per code.',
    q: { topic: 'bit-manipulation', id: 'gray-code', title: 'Gray Code' },
  },
  {
    id: 'add-without-plus', title: 'Add without plus', cat: 'Bit manipulation', level: 'Medium', frames: addFrames,
    statement: 'Add two integers without using the + or − operators.',
    setup: 'Computers store numbers in binary. Here the numbers are 5 = 0101 and 3 = 0011, and you need their sum.',
    rules: ['You may not use + or −.', 'You may use XOR (^: 1 where the bits differ), AND (&: 1 where both bits are 1) and shift left (<< 1: every bit moves one place left).', 'You may repeat steps in a loop.'],
    example: '0101 ^ 0011 = 0110, 0101 & 0011 = 0001, and 0001 << 1 = 0010.',
    ask: 'Compute 5 + 3 using only XOR, AND and shifts, and say how it works for any two numbers.',
    answerIs: 'the sum, plus the repeated steps that produce it',
    hints: ['Adding bits without carrying is XOR.', 'The carries are where both bits are 1: AND, shifted one place left.', 'Then add the sum and the carries the same way, until there is no carry.'],
    answer: '8. Repeat: sum = a ^ b, carry = (a & b) << 1, until the carry is 0. Then sum is the answer.',
    why: ['Adding two bits gives a sum bit, which is their XOR, and a carry bit, which is their AND.', 'A carry belongs one place to the left, hence << 1.', 'So a + b = (a ^ b) + ((a & b) << 1), and that second addition uses the same rule.', 'Each round pushes the carries one place left, so they run out: 0101 + 0011 → 0110 + 0010 → 0100 + 0100 → 0000 + 1000 → 1000 + 0000 = 8.'],
    complexity: 'At most 32 rounds for 32-bit integers.',
    q: { topic: 'bit-manipulation', id: 'sum-of-two-integers', title: 'Sum of Two Integers' },
  },
];


