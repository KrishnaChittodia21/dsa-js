import { useEffect, useId, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { draw, layout, viewOf, P, setCamera, DEFAULT_CAM } from './iso.js';

/**
 * The isometric 3D stage for one recorded step (iso.js). Between steps every block tweens: new ones drop in, gone ones
 * lift off, moved ones slide, and the scene's camera glides to where the step happens. Reduced motion jumps instead.
 * mode: 'board' (S1) | 'scene' (S2); bad: the step where a prediction went wrong (drawn red).
 * Other worlds (the Visualizer): pass `world` ({ blocks, links, callouts, box? }) instead of a step, with its own
 * `render` (same signature as iso.js draw), tween length `dur` (ms) and `className`. A world with `flow: true` tweens at
 * an even pace (a rope burning, a clock running) instead of easing out, so a played sequence reads as one motion.
 */
const NUM = ['x', 'y', 'z', 'w', 'd', 'h', 'op', 'dx', 'dy', 'ang', 'dial', 'n']; // ang, dial: the event loop's arm (factory.js); n: a counter in a callout's text
const ease = (t) => 1 - (1 - t) ** 3;
const isDefault = (c) => c[0] === DEFAULT_CAM[0] && c[1] === DEFAULT_CAM[1];

// the bounds of everything drawn except the defs and the floor (the first, huge rect), plus room for the step chip
// above and the nav buttons below, which sit over the stage
function drawnBox(el) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  let floorSkipped = false;
  for (const c of el.children) {
    if (c.tagName === 'defs') continue;
    if (!floorSkipped && c.tagName === 'rect') {
      floorSkipped = true;
      continue;
    }
    const r = c.getBBox?.();
    if (!r || (!r.width && !r.height)) continue;
    b = [Math.min(b[0], r.x), Math.min(b[1], r.y), Math.max(b[2], r.x + r.width), Math.max(b[3], r.y + r.height)];
  }
  if (!Number.isFinite(b[0])) return null;
  return [b[0] - 20, b[1] - 80, b[2] - b[0] + 40, b[3] - b[1] + 170];
}

// The view box for a turned camera: the 3D box around every block on stage, seen from the camera, plus room for the
// upright labels beside things. It only changes when the step does, so the frame stays still while you turn.
function turnedView(view, c, map) {
  if (isDefault(c)) return view;
  let b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const o of map.values()) {
    if (o.w == null || !Number.isFinite(o.x) || o.op <= 0.01) continue;
    b = [Math.min(b[0], o.x), Math.min(b[1], o.y), Math.min(b[2], o.z || 0), Math.max(b[3], o.x + o.w), Math.max(b[4], o.y + (o.d || 0)), Math.max(b[5], (o.z || 0) + (o.h || 0))];
  }
  if (!Number.isFinite(b[0])) return view;
  setCamera(...c);
  const pts = [];
  for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) pts.push(P(x, y, z));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [padX, padTop, padBottom] = [150, 130, 70]; // labels stand beside blocks; callouts and the step chip above
  return [Math.min(...xs) - padX, Math.min(...ys) - padTop, Math.max(...xs) - Math.min(...xs) + padX * 2, Math.max(...ys) - Math.min(...ys) + padTop + padBottom];
}

export default function IsoStage({ step, output, mode = 'board', bad = false, label, world: given, render = draw, dur: ms = 620, className = 'cx-iso' }) {
  const svg = useRef(null);
  const st = useRef({ cur: new Map(), view: null, raf: 0, mode, cam: DEFAULT_CAM, zoom: { k: 1, px: 0, py: 0 }, links: [], render });
  const id = `iso${useId().replace(/[^a-z0-9]/gi, '')}`;
  const reduce = useReducedMotion();
  const [moved, setMoved] = useState(false); // turned, zoomed or panned: show Reset view

  // draw what is on screen with the stage's camera; the default camera is put back for everyone else
  const paint = (map, view) => {
    const s = st.current;
    const el = svg.current;
    if (!el || !view) return;
    let v = turnedView(view, s.cam, s.frameOf || map);
    setCamera(...s.cam);
    try {
      el.innerHTML = s.render(id, map, s.links, v); // every text in draw() / render is escaped (iso.js esc)
    } finally {
      setCamera();
    }
    if (!isDefault(s.cam)) v = drawnBox(el) || v; // turned: frame what was really drawn, labels included
    s.base = v;
    showView();
  };

  // zoom and pan only move the view box over what is drawn: k = magnification, (px, py) = the centre's offset as a
  // fraction of the unzoomed view, so it holds while steps change the frame
  const zoomed = (v, z) => {
    const w = v[2] / z.k;
    const h = v[3] / z.k;
    return [v[0] + v[2] / 2 + z.px * v[2] - w / 2, v[1] + v[3] / 2 + z.py * v[3] - h / 2, w, h];
  };
  const showView = () => {
    const s = st.current;
    if (s.base) svg.current?.setAttribute('viewBox', zoomed(s.base, s.zoom).map((n) => n.toFixed(1)).join(' '));
  };
  const changed = () => setMoved(!isDefault(st.current.cam) || st.current.zoom.k !== 1 || st.current.zoom.px !== 0 || st.current.zoom.py !== 0);
  // zoom by `factor`, keeping the point under (clientX, clientY) where it is (the stage's centre when none)
  const zoomAt = (factor, clientX, clientY) => {
    const s = st.current;
    const el = svg.current;
    if (!s.base || !el) return;
    const z = s.zoom;
    const k = Math.max(0.5, Math.min(6, z.k * factor));
    const cur = zoomed(s.base, z);
    let p = [cur[0] + cur[2] / 2, cur[1] + cur[3] / 2];
    const m = clientX != null && el.getScreenCTM?.();
    if (m) {
      const q = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
      p = [q.x, q.y];
    }
    const c = [cur[0] + cur[2] / 2, cur[1] + cur[3] / 2];
    const n = [p[0] + ((c[0] - p[0]) * z.k) / k, p[1] + ((c[1] - p[1]) * z.k) / k];
    s.zoom = { k, px: (n[0] - (s.base[0] + s.base[2] / 2)) / s.base[2], py: (n[1] - (s.base[1] + s.base[3] / 2)) / s.base[3] };
    showView();
    changed();
  };
  // move the view by screen pixels
  const panBy = (dx, dy) => {
    const s = st.current;
    const el = svg.current;
    if (!s.base || !el || !el.clientWidth) return;
    const cur = zoomed(s.base, s.zoom);
    const u = Math.max(cur[2] / el.clientWidth, cur[3] / el.clientHeight); // view units per css px (meet)
    s.zoom = { ...s.zoom, px: s.zoom.px - (dx * u) / s.base[2], py: s.zoom.py - (dy * u) / s.base[3] };
    showView();
    changed();
  };

  // drag turns the world all the way round (up/down tilts); Shift+drag pans; two fingers pinch-zoom and pan;
  // Ctrl/⌘ + wheel (a trackpad pinch) zooms; double-click or Reset view puts it all back
  const drag = useRef(null);
  const touches = useRef(new Map());
  const pinch = useRef(null);
  const twoFingers = () => {
    const [a, b] = [...touches.current.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] };
  };
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      drag.current = null;
      pinch.current = twoFingers();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, cam: st.current.cam, moved: false, id: e.pointerId, pan: e.shiftKey };
  };
  const onPointerMove = (e) => {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && touches.current.size === 2) {
      const now = twoFingers();
      if (pinch.current.dist > 0) zoomAt(now.dist / pinch.current.dist, ...now.mid);
      panBy(now.mid[0] - pinch.current.mid[0], now.mid[1] - pinch.current.mid[1]);
      pinch.current = now;
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 5) return; // a click stays a click
      d.moved = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (d.pan) {
      panBy(e.clientX - d.lx, e.clientY - d.ly);
      d.lx = e.clientX;
      d.ly = e.clientY;
      return;
    }
    const yaw = (((d.cam[0] - dx * 0.5) % 360) + 360) % 360;
    const pitch = Math.max(20, Math.min(75, d.cam[1] + dy * 0.3));
    st.current.cam = [yaw, pitch];
    paint(st.current.cur, st.current.view);
    changed();
  };
  const onPointerUp = (e) => {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    drag.current = null;
  };
  const reset = () => {
    st.current.cam = DEFAULT_CAM;
    st.current.zoom = { k: 1, px: 0, py: 0 };
    paint(st.current.cur, st.current.view);
    setMoved(false);
  };
  // the wheel listener must not be passive, to keep a Ctrl/⌘ + wheel from zooming the whole page
  const wrap = useRef(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // a plain wheel scrolls the page
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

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
    s.links = world.links;
    s.render = render;
    const target = new Map();
    for (const b of world.blocks) target.set(b.key, { ...b, op: b.fade ?? 1 });
    for (const c of world.callouts) target.set(c.key, { ...c, op: 1 });
    s.frameOf = target; // a turned camera frames where this step ends up, not each tween frame
    const v1 = viewOf(world, world.blocks);
    const v0 = s.view || v1;
    const from = s.cur;
    const keys = new Set([...from.keys(), ...target.keys()]);
    const dur = reduce || !from.size ? 0 : ms;
    const curve = given?.flow ? (t) => t : ease;
    const t0 = performance.now();
    cancelAnimationFrame(s.raf);
    const frame = (now) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      const e = curve(k);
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
      paint(map, view);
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
    <div ref={wrap} className={`${className}${bad ? ' is-bad' : ''} iso-turnable`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onDoubleClick={reset} title="Drag to turn · Shift+drag to move · Ctrl/⌘+scroll or pinch to zoom · double-click to reset">
      <svg ref={svg} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label={label || 'The engine, drawn in 3D: call stack, memory, Web APIs and queues for this step'} />
      <div className="iso-tools" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <button type="button" className="iso-tool" onClick={() => zoomAt(1 / 1.25)} aria-label="Zoom out">−</button>
        <button type="button" className="iso-tool" onClick={() => zoomAt(1.25)} aria-label="Zoom in">+</button>
        {moved && (
          <button type="button" className="iso-tool" onClick={reset}>
            ⟲ Reset view
          </button>
        )}
      </div>
    </div>
  );
}
