import { useEffect, useId, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { draw, layout, viewOf } from './iso.js';

/**
 * The isometric 3D stage for one recorded step (iso.js). Between steps every block tweens: new ones drop in, gone ones
 * lift off, moved ones slide, and the scene's camera glides to where the step happens. Reduced motion jumps instead.
 * mode: 'board' (S1) | 'scene' (S2); bad: the step where a prediction went wrong (drawn red).
 * Other worlds (the Visualizer): pass `world` ({ blocks, links, callouts, box? }) instead of a step, with its own
 * `render` (same signature as iso.js draw), tween length `dur` (ms) and `className`.
 */
const NUM = ['x', 'y', 'z', 'w', 'd', 'h', 'op', 'dx', 'dy', 'ang', 'dial']; // ang, dial: the event loop's arm (factory.js)
const ease = (t) => 1 - (1 - t) ** 3;

export default function IsoStage({ step, output, mode = 'board', bad = false, label, world: given, render = draw, dur: ms = 620, className = 'cx-iso' }) {
  const svg = useRef(null);
  const st = useRef({ cur: new Map(), view: null, raf: 0, mode });
  const id = `iso${useId().replace(/[^a-z0-9]/gi, '')}`;
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = svg.current;
    if (!el || !(step || given)) return undefined;
    const s = st.current;
    if (s.mode !== mode) {
      s.cur = new Map(); // a different layout: build it fresh instead of sliding everything across
      s.view = null;
      s.mode = mode;
    }
    const world = given || layout(step, { mode, output, bad });
    const target = new Map();
    for (const b of world.blocks) target.set(b.key, { ...b, op: b.fade ?? 1 });
    for (const c of world.callouts) target.set(c.key, { ...c, op: 1 });
    const v1 = viewOf(world, world.blocks);
    const v0 = s.view || v1;
    const from = s.cur;
    const keys = new Set([...from.keys(), ...target.keys()]);
    const dur = reduce || !from.size ? 0 : ms;
    const t0 = performance.now();
    cancelAnimationFrame(s.raf);
    const frame = (now) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      const e = ease(k);
      const map = new Map();
      for (const key of keys) {
        const a = from.get(key);
        const b = target.get(key);
        if (a && b) {
          const o = { ...b };
          for (const p of NUM) if (typeof a[p] === 'number' && typeof b[p] === 'number') o[p] = a[p] + (b[p] - a[p]) * e;
          map.set(key, o);
        } else if (b) map.set(key, { ...b, z: b.z != null ? b.z + 2.2 * (1 - e) : b.z, op: b.op * e });
        else if (a && k < 1) map.set(key, { ...a, z: a.z != null ? a.z + 1.4 * e : a.z, op: a.op * (1 - e) });
      }
      const view = v0.map((n, j) => n + (v1[j] - n) * e);
      el.innerHTML = render(id, map, world.links, view); // every text in draw() / render is escaped (iso.js esc)
      el.setAttribute('viewBox', view.map((n) => n.toFixed(1)).join(' '));
      s.cur = map; // a step change mid-tween starts from what is on screen
      s.view = view;
      if (k < 1) s.raf = requestAnimationFrame(frame);
      else {
        s.cur = target;
        s.view = v1;
      }
    };
    s.raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(s.raf);
  }, [step, output, mode, bad, reduce, id, given, render, ms]);

  return (
    <div className={`${className}${bad ? ' is-bad' : ''}`}>
      <svg ref={svg} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label={label || 'The engine, drawn in 3D: call stack, memory, Web APIs and queues for this step'} />
    </div>
  );
}
