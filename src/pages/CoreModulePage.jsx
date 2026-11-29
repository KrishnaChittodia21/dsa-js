import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useParams, Link } from 'react-router';
import Markdown from '../components/ui/Markdown.jsx';
import EngineRoom from '../components/core/EngineRoom.jsx';
import PredictDeck from '../components/core/PredictDeck.jsx';
import CoercionLab from '../components/core/CoercionLab.jsx';
import { useCoreContent } from '../core/useCoreContent.js';
import { useProgress } from '../state/ProgressContext.jsx';
import NotFound from './NotFound.jsx';
import '../styles/core.css';

/** One JS Core module (/core/:moduleId): the lesson, its Engine room presets, drills, and MDN sources. */
const LAB_FOR = { coercion: '[] == ![]', equality: 'null == undefined' };
// modules whose runs start in the Scene view (design/js-core-v2: S2 for scope, closures, the event loop and this)
const SCENE = new Set(['execution-context', 'hoisting', 'strict-iife', 'generators', 'scope','closures', 'this', 'call-apply-bind', 'callbacks', 'curry-debounce', 'event-loop', 'promises', 'async-await', 'memory']);

export default function CoreModulePage() {
  const { moduleId } = useParams();
  const content = useCoreContent();
  const { progress, dispatch } = useProgress();
  const { hash } = useLocation();
  const root = useRef(null);
  useEffect(() => {
    // links like /core/closures#core-drills (from Revision) land on that section. The page-enter transition and the
    // Engine room growing (its trace arrives late) both move it, so keep it pinned for 1.5 s, or until the user scrolls.
    // look inside this page: during the route transition the outgoing copy of the page is still in the document
    const el = content && hash && root.current?.querySelector(`[id="${CSS.escape(hash.slice(1))}"]`);
    if (!el) return undefined;
    const end = performance.now() + 1500;
    let raf = 0;
    const stop = () => {
      cancelAnimationFrame(raf);
      ['wheel', 'touchstart', 'keydown'].forEach((e) => removeEventListener(e, stop));
    };
    const pin = () => {
      el.scrollIntoView({ block: 'start' });
      raf = performance.now() < end ? requestAnimationFrame(pin) : 0;
    };
    ['wheel', 'touchstart', 'keydown'].forEach((e) => addEventListener(e, stop, { passive: true }));
    pin();
    return stop;
  }, [content, hash, moduleId]);
  const drills = useMemo(() => {
    const mod = content?.CORE_MODULES.find((x) => x.id === moduleId);
    return mod ? mod.drills.map((d, k) => ({ key: `drill:${mod.id}:${k}`, code: d.code, why: d.why })) : [];
  }, [content, moduleId]);
  if (!content) return <div className="page cx-fine">Loading…</div>;
  const mods = content.CORE_MODULES;
  const i = mods.findIndex((m) => m.id === moduleId);
  if (i < 0) return <NotFound />;
  const m = mods[i];
  const track = content.CORE_TRACKS.find((t) => t.id === m.track);
  const done = progress.core?.modules?.[m.id];

  return (
    // keyed by module: the Engine room and drill cards must not carry state (selected preset, guesses) into the next module
    <div key={m.id} ref={root} className="page core-page">
      <header className="set-hero rise">
        <span className="eyebrow">
          <i className="pip" />
          <Link to="/core">JS Core</Link> · {track?.title}
          {m.pdf ? ' · from your notes' : ''}
        </span>
        <h1 className="display display--s chrome">{m.title}</h1>
        <p className="lead">{m.blurb}</p>
      </header>

      <section data-guide="core-lesson" className="core-lesson" aria-label="Lesson">
        {m.lesson.map((s) => (
          <div key={s.h}>
            <h3>{s.h}</h3>
            <Markdown>{s.md}</Markdown>
          </div>
        ))}
      </section>

      <section data-guide="core-engine" className="core-section" aria-labelledby="core-engine">
        <h2 id="core-engine">Engine room</h2>
        <p className="cx-fine">Watch each snippet run step by step, edit it, or predict its output first. Every step is recorded from a real run.</p>
        <EngineRoom presets={m.presets} scene={SCENE.has(m.id)} />
      </section>

      {LAB_FOR[m.id] && (
        <section className="core-section" aria-labelledby="core-lab">
          <h2 id="core-lab">Coercion lab</h2>
          <CoercionLab initial={LAB_FOR[m.id]} />
        </section>
      )}

      <section data-guide="core-drills" className="core-section" aria-labelledby="core-drills">
        <h2 id="core-drills">Predict the output</h2>
        <PredictDeck items={drills} sceneFor={() => SCENE.has(m.id)} />
      </section>

      <section className="core-section" aria-labelledby="core-src">
        <h2 id="core-src">Read more</h2>
        <div className="core-sources">
          {m.mdn.map(([label, url]) => (
            <a key={url} className="cx-pill" href={url} target="_blank" rel="noreferrer">
              MDN: {label} ↗
            </a>
          ))}
        </div>
      </section>

      <nav className="core-nav" aria-label="Modules">
        {i > 0 ? (
          <Link className="btn btn-sm" to={`/core/${mods[i - 1].id}`}>
            ← {mods[i - 1].title}
          </Link>
        ) : (
          <span />
        )}
        <button type="button" className={`btn btn-sm${done ? '' : ' btn-primary'}`} disabled={!!done} onClick={() => dispatch({ type: 'CORE_MODULE_DONE', id: m.id })}>
          {done ? '✓ Module done' : 'Mark module done'}
        </button>
        {i < mods.length - 1 ? (
          <Link className="btn btn-sm" to={`/core/${mods[i + 1].id}`}>
            {mods[i + 1].title} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
