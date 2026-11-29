// The Visualizer's 3D stage (src/visualizations/iso/panels3d.js): for every frame of every scene (the 426 "Animate my
// run" scenes, recorded the way scripts/qa-scenes.mjs does, and the Visualize page's scenarios), panelsWorld must give
// finite numbers, unique keys, links and pills that point at real blocks, and no two blocks overlapping.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { panelsWorld, drawPanels, KINDS_3D } from '../src/visualizations/iso/panels3d.js';
import { SCENARIOS } from '../src/visualizations/scenarios/index.js';
import { recordRun } from '../src/runner/recorder.js';
import { buildRunFrames } from '../src/visualizations/runFrames.js';

const NUMS = ['x', 'y', 'z', 'w', 'd', 'h'];
const E = 1e-6;
const overlap = (a, b) =>
  a.x < b.x + b.w - E && b.x < a.x + a.w - E && a.y < b.y + b.d - E && b.y < a.y + a.d - E && a.z < b.z + b.h - E && b.z < a.z + a.h - E;

/** problems with one frame's world, as strings */
function check(panels, bars) {
  const w = panelsWorld(panels, { bars });
  const bad = [];
  const keys = new Set();
  for (const o of [...w.blocks, ...w.callouts]) {
    if (keys.has(o.key)) bad.push(`duplicate key ${o.key}`);
    keys.add(o.key);
  }
  for (const b of w.blocks) {
    for (const k of NUMS) if (!Number.isFinite(b[k])) bad.push(`${b.key}.${k} = ${b[k]}`);
    if (b.fade !== undefined && !Number.isFinite(b.fade)) bad.push(`${b.key}.fade`);
    if (b.w < 0 || b.d < 0 || b.h < 0) bad.push(`${b.key}: negative size`);
  }
  for (const c of w.callouts) {
    if (!Number.isFinite(c.dx) || !Number.isFinite(c.dy)) bad.push(`${c.key}: dx/dy`);
    if (!w.blocks.some((b) => b.key === c.at)) bad.push(`${c.key}: anchor ${c.at} missing`);
  }
  for (const l of w.links) if (!keys.has(l.from) || !keys.has(l.to)) bad.push(`link ${l.from} → ${l.to} to a missing block`);
  if (!w.box.every(Number.isFinite)) bad.push(`box ${w.box}`);
  const solid = w.blocks.filter((b) => b.w > 0 && b.d > 0 && b.h > 0);
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) if (overlap(solid[i], solid[j])) bad.push(`${solid[i].key} overlaps ${solid[j].key}`);
  return bad;
}

function sweep(frames, at, bars, seen, bad) {
  frames.forEach((f, k) => {
    for (const p of f.panels || []) seen.add(p.kind);
    for (const e of check(f.panels || [], bars)) if (bad.length < 40) bad.push(`${at} frame ${k + 1}: ${e}`);
  });
}

test('every scenario frame (Visualize page) makes a sound 3D world, bars on and off', () => {
  const seen = new Set();
  const bad = [];
  for (const [id, sc] of Object.entries(SCENARIOS))
    for (const input of [sc.defaultInput, ...(sc.testInputs || [])]) {
      const frames = sc.generate(structuredClone(input));
      sweep(frames, id, false, seen, bad);
      sweep(frames, `${id} (bars)`, true, seen, bad);
    }
  assert.deepEqual(bad, []);
  for (const k of KINDS_3D) assert.ok(seen.has(k), `no scenario exercises ${k}`);
});

test('every "Animate my run" scene frame makes a sound 3D world', async () => {
  const root = path.resolve('src');
  const qs = new Map();
  for (const t of fs.readdirSync(path.join(root, 'content/topics'))) {
    const dir = path.join(root, 'content/topics', t, 'questions');
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) qs.set(f.slice(0, -3), path.join(dir, f));
  }
  const dir = path.join(root, 'visualizations/scenes');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'index.js' && f !== 'util.js');
  const seen = new Set();
  const bad = [];
  let frames = 0;
  for (const f of files) {
    const id = f.slice(0, -3);
    const scene = (await import(pathToFileURL(path.join(dir, f)).href)).default;
    const q = (await import(pathToFileURL(qs.get(id)).href)).default;
    for (const t of (q.tests || []).slice(0, 3)) {
      const run = recordRun(q.solution.code, q, t);
      if (!run.passed) continue; // qa-scenes reports these
      const fr = buildRunFrames(run, q.solution.code, scene, q.harness ? [] : q.paramNames || []);
      frames += fr.length;
      sweep(fr, id, scene.bars ?? true, seen, bad); // AnimateRun's default: bars on
    }
  }
  assert.ok(files.length >= 400 && frames > 1000, `${files.length} scenes, ${frames} frames`);
  assert.deepEqual(bad, []); // every kind is exercised by the scenario test above (only scenarios use intervals)
});

test('keys are stable: a moved pointer keeps its key, a slice keeps real indexes, text is escaped', () => {
  const a = panelsWorld([{ kind: 'array', values: [1, 2, 3], pointers: [{ label: 'i', index: 0 }] }]);
  const b = panelsWorld([{ kind: 'array', values: [1, 2, 3], pointers: [{ label: 'i', index: 2 }] }]);
  const pa = a.blocks.find((x) => x.key.endsWith(':pa:i'));
  const pb = b.blocks.find((x) => x.key === pa.key);
  assert.ok(pb && pb.x > pa.x, 'the pointer anchor slides right under one key');
  const s = panelsWorld([
    { kind: 'array', label: 'nums', values: [1, 2] },
    { kind: 'array', values: [3, 4], indexBase: 2 },
  ]);
  assert.ok(s.blocks.some((x) => x.key === 'array:nums:c3'), 'slice cells keep the real index');
  const map = new Map(panelsWorld([{ kind: 'array', values: ['<b>'] }]).blocks.map((o) => [o.key, { ...o, op: 1 }]));
  assert.ok(!drawPanels('t', map, [], [0, 0, 10, 10]).includes('<b>'));
});
