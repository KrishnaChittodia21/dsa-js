// Every puzzle explains itself: a brief that says what the situation is and exactly what to find, a reasoned answer,
// and a walkthrough whose every frame is titled, from the setup to the answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES } from '../src/content/core/puzzles.js';

const filled = (s) => typeof s === 'string' && s.trim().length > 0;

test('every puzzle has a full brief and a reasoned answer', () => {
  for (const p of PUZZLES) {
    assert.ok(filled(p.setup), `${p.id}: setup`);
    assert.ok(Array.isArray(p.rules) && p.rules.length >= 2 && p.rules.every(filled), `${p.id}: at least 2 rules`);
    assert.ok(filled(p.ask), `${p.id}: ask`);
    assert.ok(filled(p.answerIs), `${p.id}: answerIs`);
    assert.ok(filled(p.answer), `${p.id}: answer`);
    assert.ok(Array.isArray(p.why) && p.why.length >= 3 && p.why.every(filled), `${p.id}: at least 3 why steps`);
    assert.ok(p.hints.length >= 2, `${p.id}: at least 2 hints`);
  }
});

test('every walkthrough frame is titled and runs from the setup to the answer', () => {
  for (const p of PUZZLES) {
    const frames = p.frames();
    assert.ok(frames.length >= 6, `${p.id}: at least 6 frames, got ${frames.length}`);
    frames.forEach((f, i) => assert.ok(filled(f.title) && filled(f.say), `${p.id} frame ${i + 1}: title and say`));
    assert.match(frames[0].title, /setup/i, `${p.id}: opens with the setup`);
    assert.ok(frames.some((f) => /answer/i.test(f.title)), `${p.id}: has an answer frame`);
  }
});
