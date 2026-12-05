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
  assert.match(last('knight-path'), /layer 6: 6 moves/);
  assert.match(last('n-queens'), /2 solutions/);
  assert.match(last('hanoi'), /^7 moves/);
  assert.match(last('josephus'), /Person 4 survives.*person 4\./);
  assert.match(last('river-crossing'), /in 7 crossings/);
  assert.match(last('gas-station'), /station 3/);
  assert.match(last('histogram'), /Largest rectangle: 10/);
  assert.match(last('container-water'), /Most water: 49/);
  assert.match(last('find-duplicate'), /duplicate is 2/);
  assert.match(last('celebrity'), /leave P3/);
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
