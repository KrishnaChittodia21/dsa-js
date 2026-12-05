// JS Core → Puzzles (src/content/core/puzzles.js): every puzzle's 3D frames must be drawable by IsoStage, and the
// algorithmic walkthroughs must land on the answer the text claims.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PUZZLES, PUZZLE_CATS } from '../src/content/core/puzzles.js';
import { puzzleOfTheDay } from '../src/content/core/loadPuzzles.js';

const NUM = ['x', 'y', 'z', 'w', 'd', 'h'];

test('every puzzle is complete and its frames are drawable', () => {
  assert.equal(new Set(PUZZLES.map((p) => p.id)).size, PUZZLES.length, 'ids are unique');
  for (const p of PUZZLES) {
    assert.ok(PUZZLE_CATS.includes(p.cat), `${p.id}: category ${p.cat}`);
    assert.ok(['Easy', 'Medium', 'Hard'].includes(p.level), `${p.id}: level`);
    assert.ok(p.statement && p.answer && p.hints.length, `${p.id}: text`);
    if (p.q) assert.ok(existsSync(`src/content/topics/${p.q.topic}/questions/${p.q.id}.js`), `${p.id}: linked question ${p.q.topic}/${p.q.id}`);
    const frames = p.frames();
    assert.ok(frames.length >= 2, `${p.id}: has steps`);
    frames.forEach((f, i) => drawable(f, `${p.id} frame ${i}`));
  }
});

function drawable(f, at, caption = true) {
  if (caption) assert.ok(f.say, `${at}: caption`);
  const keys = new Set();
  for (const b of f.blocks) {
    assert.ok(!keys.has(b.key), `${at}: duplicate key ${b.key}`);
    keys.add(b.key);
    for (const n of NUM) assert.ok(Number.isFinite(b[n]), `${at}: ${b.key}.${n} = ${b[n]}`);
    assert.ok(b.w > 0 && b.d > 0 && b.h > 0, `${at}: ${b.key} has a size`);
  }
  for (const c of f.callouts) {
    assert.ok(keys.has(c.at), `${at}: callout points at ${c.at}`);
    assert.ok(!keys.has(c.key), `${at}: callout key ${c.key} clashes with a block`);
  }
  for (const l of f.links) assert.ok(keys.has(l.from) && keys.has(l.to), `${at}: link ${l.from} → ${l.to}`);
}

// play a list of move labels (or move indexes) from the start; returns the final state and every world drawn
function playThrough(id, picks, start) {
  const { play } = PUZZLES.find((p) => p.id === id);
  let s = start ?? play.start();
  drawable(play.world(s), `${id} play start`, false);
  picks.forEach((pick, i) => {
    const m = play.moves(s).find((x, k) => x.label === pick || k === pick) ?? play.actions?.(s).find((x) => x.label === pick);
    assert.ok(m?.next, `${id} move ${i}: ${pick} is allowed`);
    s = m.next;
    drawable(play.world(s), `${id} play move ${i}`, false);
  });
  return { play, s, done: play.done(s, picks.length), lost: play.lost?.(s) };
}

test('the "Try it yourself" games accept the optimal solutions and refuse illegal moves', () => {
  const h = playThrough('hanoi', ['from → to', 'from → via', 'to → via', 'from → to', 'via → from', 'via → to', 'from → to']);
  assert.match(h.done, /Solved in 7 moves\. That is the minimum/);
  assert.equal(h.play.moves(h.play.start()).find((m) => m.label === 'via → to').next, null, 'empty rod cannot move');
  assert.equal(h.play.moves([[3, 2], [1], []]).find((m) => m.label === 'from → via').next, null, 'no big disk on a small one');
  const j = playThrough('water-jugs', ['Fill the 5', 'Pour 5 → 3', 'Empty the 3', 'Pour 5 → 3', 'Fill the 5', 'Pour 5 → 3']);
  assert.match(j.done, /4 litres in 6 moves\. That is the minimum/);
  const q = playThrough('n-queens', [0, 7, 14, 16, 23]); // columns 0, 2, 4, 1, 3
  assert.match(q.done, /Solved: 5 queens/);
  assert.equal(q.play.done([0, 6, 14, 16, 23]), null, 'diagonal attack is not solved');
  assert.ok(q.play.world([0, 6]).blocks.filter((b) => b.hot === 'bad').length === 2, 'attacking queens are marked');
  const r = playThrough('river-crossing', ['Take the goat', 'Cross alone', 'Take the wolf', 'Take the goat', 'Take the cabbage', 'Cross alone', 'Take the goat']);
  assert.match(r.done, /across in 7 crossings\. That is the minimum/);
  assert.match(playThrough('river-crossing', ['Take the wolf']).lost, /goat ate the cabbage/);
  const f = playThrough('fifteen-puzzle', [6, 10, 14, 13, 9, 10, 11, 15]); // tap the tile next to the gap, undoing the scramble
  assert.match(f.done, /Solved in 8 slides\. That is the minimum/);
  assert.equal(f.play.moves(f.play.start())[0].next, null, 'a tile away from the gap cannot slide');
  const coin = PUZZLES.find((p) => p.id === 'twelve-coins').play;
  const rnd = [5.5 / 12, 0.1]; // fake coin 6, heavy
  const fresh = () => coin.start(() => rnd.shift() ?? 0);
  const load = [1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8].map((n) => n - 1); // one tap = left pan, two taps = right pan
  const c = playThrough('twelve-coins', [...load, 'Weigh (1 of 3)', 5, 'Coin 6 is heavy'], fresh());
  assert.equal(c.s.log[0].tilt, 'R', '5 6 7 8 holds the heavy coin, so the right side goes down');
  assert.match(c.done, /coin 6 is heavy, after 1 weighing/);
  assert.match(playThrough('bridge-torch', ['1 + 2 over (2 min)', '1 back (1 min)', '7 + 10 over (10 min)', '2 back (2 min)', '1 + 2 over (2 min)']).done, /across in 17 minutes\. That is the minimum/);
  assert.match(playThrough('bridge-torch', ['1 + 10 over (10 min)', '1 back (1 min)', '1 + 7 over (7 min)', '1 back (1 min)', '1 + 2 over (2 min)']).done, /21 minutes\. The best is 17/);
  assert.match(playThrough('josephus', [2, 5, 1, 6, 4, 0]).done, /Person 4 is the survivor/); // 3, 6, 2, 7, 5, 1 leave
  assert.match(playThrough('josephus', [2, 3]).lost, /Not 4/);
  const six = () => PUZZLES.find((p) => p.id === 'coin-change').play.start(() => 0); // amount 6
  assert.match(playThrough('coin-change', ['Add a 3', 'Add a 3'], six()).done, /6 paid with 2 coins\. That is the fewest/);
  const greedy = playThrough('coin-change', ['Add a 4', 'Add a 1', 'Add a 1'], six());
  assert.match(greedy.done, /3 coins\. The fewest is 2/);
  assert.equal(greedy.play.moves({ T: 6, coins: [4] }).find((m) => m.label === 'Add a 4').next, null, 'cannot pay past the amount');
  assert.match(playThrough('knight-path', ['c2', 'e3', 'g4', 'h6', 'f7', 'h8']).done, /h8 in 6 moves\. That is the fewest/);
  assert.match(playThrough('knight-path', ['c2', 'e3', 'g4', 'h6', 'f7', 'g5', 'f7', 'h8']).done, /8 moves\. The fewest is 6/);
  const g = playThrough('gray-code', ['001', '011', '010', '110', '111', '101', '100']);
  assert.match(g.done, /All 8 codes.*wraps round/);
  assert.equal(g.play.moves([0, 1]).find((m) => m.label === '000').next, null, 'a used code cannot be visited again');
  assert.match(playThrough('gray-code', ['001', '011', '111', '110', '100', '101']).lost, /Stuck at 101.*010 is left/);
  assert.match(playThrough('partition-subset', [2, 3]).done, /Fair: 2 \+ 3 \+ 10 = 7 \+ 8 = 15/);
  assert.equal(playThrough('partition-subset', [4, 0]).done, null, '18 | 12 is not fair');
  // three switches: bulb A is S1, B is S2, C is S3; tap a bulb n times to guess S(n)
  const sw = { ...PUZZLES.find((p) => p.id === 'three-switches').play.start(), wire: [0, 1, 2] };
  const heat = [0, 'Wait 10 minutes', 0, 1, 'Walk in'];
  assert.match(playThrough('three-switches', [...heat, 0, 1, 1, 2, 2, 2, 'Check'], sw).done, /^Right: A is S1, B is S2, C is S3\. Lit, warm and cold/);
  assert.match(playThrough('three-switches', [1, 'Walk in', 0, 1, 1, 2, 2, 2, 'Check'], sw).done, /Lucky/, 'no heat: a right guess is luck');
  assert.match(playThrough('three-switches', [...heat, 0, 0, 1, 1, 2, 2, 2, 'Check'], sw).lost, /Not quite: A is S1/);
  // mislabelled boxes: APPLES holds oranges, ORANGES holds mixed, MIXED holds apples; guesses cycle apples → oranges → mixed
  const bx = { ...PUZZLES.find((p) => p.id === 'mislabelled-boxes').play.start(), content: ['oranges', 'mixed', 'apples'] };
  const relabel = [0, 0, 1, 1, 1, 2, 'Check'];
  const box = playThrough('mislabelled-boxes', [2, ...relabel], bx);
  assert.match(box.done, /Right\. Drawing from MIXED makes it certain/);
  assert.match(box.play.status(box.s), /drew an apple/);
  assert.match(playThrough('mislabelled-boxes', [0, ...relabel], bx).done, /Lucky/);
  assert.match(playThrough('mislabelled-boxes', [2, 0, 1, 2, 'Check'], bx).lost, /Not quite/);
  // peak: [1, 2, 1, 3, 5, 6, 4]; spot 3 sees a higher right neighbour (lo → 4), spot 5 is a peak
  const pk = { a: [1, 2, 1, 3, 5, 6, 4], looks: [], lo: 0, hi: 6 };
  const peak = playThrough('peak-element', [3, 5], pk);
  assert.match(peak.done, /Spot 5 \(height 6\) is a peak, found in 2 looks\.$/);
  assert.equal(peak.play.moves(peak.s)[0].next, null, 'no more looks once a peak is found');
  assert.deepEqual([playThrough('peak-element', [3], pk).s.lo, playThrough('peak-element', [5 - 1], pk).s.lo], [4, 5]);
  const rnd2 = PUZZLES.find((p) => p.id === 'peak-element').play.start();
  assert.ok(rnd2.a.every((v, i) => i === 0 || v !== rnd2.a[i - 1]), 'neighbours always differ');
  // 25 horses: rank = index, so A1 > A2 > … ; rows are groups
  const hs = { ...PUZZLES.find((p) => p.id === 'twenty-five-horses').play.start(), rank: Array.from({ length: 25 }, (_, i) => i) };
  const race = (...h) => [...h, 'Race these 5'];
  const groups = ['ABCDE'].flatMap((G) => [...G].flatMap((g) => race(...[1, 2, 3, 4, 5].map((n) => `${g}${n}`))));
  const seven = [...groups, ...race('A1', 'B1', 'C1', 'D1', 'E1'), ...race('A2', 'A3', 'B1', 'B2', 'C1')];
  assert.match(playThrough('twenty-five-horses', [...seven, 'A1', 'A2', 'A3', 'Answer: these 3 are 1st, 2nd, 3rd'], hs).done, /Right: A1, A2, A3, after 7 races\. 7 is the fewest/);
  assert.match(playThrough('twenty-five-horses', [...groups, 'A1', 'B1', 'C1', 'Answer: these 3 are 1st, 2nd, 3rd'], hs).lost, /top 3 are A1, A2, A3/);
  // right but unproven: after the group races alone, B1 could still beat A1
  const guess = playThrough('twenty-five-horses', [...groups, 'A1', 'A2', 'A3', 'Answer: these 3 are 1st, 2nd, 3rd'], hs);
  assert.equal(guess.done, null);
  assert.match(guess.lost, /^Right, but the races don't prove it yet: nothing so far rules out B1 beating A1/);
  // 6 races (no final) still leave B1 against A2 open
  assert.match(playThrough('twenty-five-horses', [...groups, ...race('A1', 'B1', 'C1', 'D1', 'E1'), 'A1', 'A2', 'A3', 'Answer: these 3 are 1st, 2nd, 3rd'], hs).lost, /rules out B1 beating A2/);
  assert.match(playThrough('hundred-doors', [0, 3, 8, 15, 'Check']).done, /^Right: 1, 4, 9 and 16/);
  assert.match(playThrough('hundred-doors', [0, 1, 'Check']).lost, /Not quite/);
  const egg = PUZZLES.find((p) => p.id === 'egg-drop').play;
  const at = (F) => egg.start(() => F / 37 + 0.001); // a start state with the secret floor F
  const plan = [8, 15, 21, 26, 30, 33, 35, 36];
  for (const F of [0, 7, 20, 36]) {
    // the 8-drop plan: jump while it survives, then walk up one floor at a time
    let s = at(F);
    assert.equal(s.F, F);
    for (const f of plan) {
      if (egg.done(s) || s.eggs < 2) break;
      s = egg.moves(s)[f - 1].next;
    }
    while (!egg.done(s)) s = egg.moves(s)[s.safe].next;
    assert.match(egg.done(s), new RegExp(`F = ${F}, found in [1-8] drops`), `F = ${F}`);
  }
  const fp = PUZZLES.find((p) => p.id === 'fifteen-puzzle').play;
  const s0 = fp.start(); // gap at cell 7 (end of row 2): ArrowLeft has no tile to its right, ArrowUp brings 12's cell up
  assert.equal(fp.key(s0, 'ArrowLeft'), null);
  assert.equal(fp.key(s0, 'ArrowUp').indexOf(0), 11);
  assert.equal(fp.key(s0, 'ArrowRight').indexOf(0), 6);
  let blind = at(5);
  for (const f of [20, 10]) blind = egg.moves(blind)[f - 1].next; // two breaks, F unknown between 0 and 9
  assert.match(egg.lost(blind), /Out of eggs/);
  rnd.push(5.5 / 12, 0.1);
  assert.match(playThrough('twelve-coins', [5, 'Coin 6 is light'], fresh()).lost, /coin 6 was heavy/);
});

test('the computed walkthroughs reach the stated answers', () => {
  const last = (id) => PUZZLES.find((p) => p.id === id).frames().at(-1).say;
  assert.match(last('water-jugs'), /exactly 4 litres, after 6 moves/);
  const said = (id) => PUZZLES.find((p) => p.id === id).frames().map((f) => f.say).join(' ');
  assert.match(said('knight-path'), /layer 6: 6 moves/);
  assert.match(last('n-queens'), /2 solutions/);
  assert.match(last('hanoi'), /^7 moves/);
  assert.match(last('josephus'), /Person 4 survives.*person 4\./);
  assert.match(last('river-crossing'), /in 7 crossings/);
  assert.match(last('gas-station'), /station 3/);
  assert.match(last('histogram'), /Largest rectangle: 10/);
  assert.match(last('container-water'), /Most water: 49/);
  assert.match(last('find-duplicate'), /duplicate is 2/);
  assert.match(said('celebrity'), /leave P3/);
  assert.match(last('ants-stick'), /falls at 8 s/);
  assert.match(last('fifteen-puzzle'), /Solved in \d+ slides/);
  assert.match(last('single-number'), /single number is 4/);
  assert.match(last('counting-bits'), /bits = \[0, 1, 1, 2, 1, 2, 2, 3, 1\]/);
  assert.match(last('coin-change'), /dp\[6\] = 2: 2 coins \(3 \+ 3\)/);
  assert.match(last('grid-paths'), /^35 paths/);
  assert.match(last('house-robber'), /The most is 12: rob houses 1, 3, 5/);
  assert.match(last('partition-subset'), /11 is reachable/);
  assert.match(last('gray-code'), /000, 001, 011, 010, 110, 111, 101, 100/);
  assert.match(last('add-without-plus'), /1000 = 8/);
  const doors = PUZZLES.find((p) => p.id === 'hundred-doors').frames().at(-1).blocks.filter((b) => b.h > 0.5).map((b) => b.top);
  assert.deepEqual(doors, [1, 4, 9, 16, 25, 36, 49, 64, 81, 100]);
});

test('puzzle of the day: the same pick all day, never a solved one while unsolved ones remain', () => {
  const a = puzzleOfTheDay(PUZZLES, {}, new Date(2026, 11, 5, 8));
  assert.equal(puzzleOfTheDay(PUZZLES, {}, new Date(2026, 11, 5, 23)), a);
  const solved = Object.fromEntries(PUZZLES.slice(0, -1).map((p) => [p.id, { won: true }]));
  assert.equal(puzzleOfTheDay(PUZZLES, solved, new Date(2026, 11, 5)), PUZZLES.at(-1));
  const all = Object.fromEntries(PUZZLES.map((p) => [p.id, { won: true }]));
  assert.ok(PUZZLES.includes(puzzleOfTheDay(PUZZLES, all)));
});

test('rotated search, container, gas station and prisoners games', () => {
  // rotated at 7: target 13 sits at spot 10; the halving looks 7, 11, 9, 10 find it in 4
  const rs = { a: [25, 27, 30, 33, 35, 38, 40, 44, 8, 10, 13, 15, 17, 20, 22], t: 13, looks: [], lo: 0, hi: 14 };
  const rot = playThrough('rotated-search', [7, 11, 9, 10], rs);
  assert.match(rot.done, /^Found 13 at spot 10 in 4 looks\.$/);
  assert.equal(playThrough('rotated-search', [7], rs).play.moves(playThrough('rotated-search', [7], rs).s)[0].next, null, 'a ruled-out spot cannot be looked at');
  assert.match(playThrough('rotated-search', Array.from({ length: 11 }, (_, i) => i), rs).done, /in 11 looks\. Binary search never needs more than 4/);
  // container: moving the lower wall finds 49; always moving the right wall never does
  const cw = PUZZLES.find((p) => p.id === 'container-water').play;
  const H = [1, 8, 6, 2, 5, 4, 8, 3, 7];
  const rule = [];
  for (let l = 0, r = 8; r - l > 1; ) rule.push(H[l] <= H[r] ? (l++, 0) : (r--, 1));
  assert.match(playThrough('container-water', rule).done, /^Best container: 49\. You always moved the lower wall/);
  assert.match(playThrough('container-water', [0, 0, 0, 0, 0, 0, 0]).done, /moved a higher wall at least once and got lucky/);
  assert.match(playThrough('container-water', [1, 1, 1, 1, 1, 1, 1]).lost, /best of 8, but 49 was possible/);
  assert.equal(cw.moves({ l: 3, r: 4, best: 49, ruleKept: true })[0].next, null, 'the walls cannot cross');
  // gas: only station 3 makes it round
  assert.match(playThrough('gas-station', [3, ...Array(5).fill('Fill up and drive on')]).done, /^Round the loop from station 3\./);
  assert.match(playThrough('gas-station', [0, 'Fill up and drive on']).lost, /^Out of gas between station 0 and 1/);
  // prisoners: two loops of 4, everyone picks boxes 1-4 at random
  const two4 = { box: [1, 2, 3, 0, 5, 6, 7, 4], picks: Array(8).fill([0, 1, 2, 3]), plan: null };
  assert.match(playThrough('hundred-prisoners', ['Everyone follows the loop'], two4).done, /^Everyone found their number\. Following the loop wins/);
  const rnd = playThrough('hundred-prisoners', ['Everyone opens boxes at random'], two4);
  assert.match(rnd.lost, /^4 of 8 missed their number/);
  assert.match(rnd.play.status(rnd.s), /Loops in the boxes: 4 \+ 4\. Found their number: 1, 2, 3, 4\./);
  assert.match(playThrough('hundred-prisoners', ['Everyone follows the loop'], { ...two4, box: [1, 2, 3, 4, 5, 0, 6, 7] }).lost, /A loop longer than 4 sank them/);
});
