import { useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import EngineRoom from '../components/core/EngineRoom.jsx';
import PredictDeck from '../components/core/PredictDeck.jsx';
import CoercionLab from '../components/core/CoercionLab.jsx';
import PuzzleRoom from '../components/core/PuzzleRoom.jsx';
import { useCoreContent } from '../core/useCoreContent.js';
import { useProgress } from '../state/ProgressContext.jsx';
import '../styles/core.css';

/** JS Core (/core?tab=concepts|weird|engine|lab|puzzles): how the JavaScript engine really runs your code. */
const TABS = [
  { id: 'concepts', label: 'Concepts' },
  { id: 'weird', label: 'Weird parts' },
  { id: 'engine', label: 'Engine playground' },
  { id: 'lab', label: 'Coercion lab' },
  { id: 'puzzles', label: 'Puzzles' },
];
const TRACK_COLOR = { runs: 'var(--plasma)', functions: 'var(--uv)', objects: 'var(--ice)', types: 'var(--acid)', async: 'var(--volt)' };
const STARTER = `// Paste any JavaScript and press Run in engine.
function makeCounter() {
  let count = 0;
  return () => ++count;
}
const next = makeCounter();
setTimeout(() => console.log('timer', next()), 0);
Promise.resolve().then(() => console.log('promise', next()));
console.log('sync', next());`;

function Concepts({ content, progress }) {
  const done = progress.core?.modules || {};
  const predict = progress.core?.predict || {};
  const solved = (m) => m.drills.filter((_, i) => predict[`drill:${m.id}:${i}`]?.ok).length;
  const lines = content.CORE_TRACKS.map((t) => ({ ...t, mods: content.CORE_MODULES.filter((m) => m.track === t.id) }));
  const ordered = lines.flatMap((l) => l.mods);
  const next = ordered.find((m) => !done[m.id]); // first module not done, in track order
  const doneCount = ordered.filter((m) => done[m.id]).length;
  return (
    <>
      <div className="k-next">
        {next ? (
          <>
            <div>
              <span className="eyebrow">continue · {lines.find((l) => l.id === next.track).title}</span>
              <h2>{next.title}</h2>
              <p className="cx-fine">
                {next.blurb} · {solved(next)}/{next.drills.length} drills solved
              </p>
            </div>
            <div className="k-next-go">
              <Link className="btn btn-primary" to={`/core/${next.id}`}>
                Continue →
              </Link>
              <span className="cx-fine">
                {doneCount} / {ordered.length} modules done
              </span>
            </div>
          </>
        ) : (
          <div>
            <span className="eyebrow">all done</span>
            <h2>
              {doneCount} / {ordered.length} modules done
            </h2>
            <p className="cx-fine">Every module is done. Try the Weird parts tab next.</p>
          </div>
        )}
      </div>
      <div className="k-metro">
        {lines.map((l) => {
          const lastDone = l.mods.findLastIndex((m) => done[m.id]);
          return (
            <section key={l.id} className="k-line" style={{ '--c': TRACK_COLOR[l.id] }} aria-labelledby={`k-line-${l.id}`}>
              <header>
                <h2 id={`k-line-${l.id}`}>
                  <i className="core-cube" aria-hidden="true" />
                  {l.title}
                </h2>
                <span className="cx-fine">
                  {l.mods.filter((m) => done[m.id]).length}/{l.mods.length} done
                </span>
              </header>
              <ol className="k-stations">
                {l.mods.map((m, i) => (
                  <li key={m.id} className={i <= lastDone ? 'is-lit' : ''}>
                    <Link
                      to={`/core/${m.id}`}
                      className={`k-station${done[m.id] ? ' is-done' : ''}${m === next ? ' is-cur' : ''}`}
                      title={m.blurb}
                      aria-current={m === next ? 'step' : undefined}
                    >
                      <i aria-hidden="true" />
                      <span>{m.title}</span>
                      <small>
                        {done[m.id] && <span className="sr-only">done · </span>}
                        {solved(m)}/{m.drills.length} drills{m.pdf ? ' · your notes' : ''}
                      </small>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </>
  );
}

// categories whose runs start in the Scene view (closures drawn as lines to the environment they remember)
const SCENE_CATS = new Set(['Hoisting', 'Scoping','Closures', 'Event loop', 'this', 'Promises']);
function Weird({ content }) {
  const items = useMemo(() => content.WEIRD.map((w) => ({ key: `weird:${w.id}`, code: w.code, why: w.why, cat: w.cat })), [content]);
  return (
    <>
      <p className="lead">Snippets only JavaScript can explain. Predict what each one prints, then watch the engine run it in 3D against your answer.</p>
      <PredictDeck items={items} cats sceneFor={(x) => SCENE_CATS.has(x.cat)} />
    </>
  );
}

export default function CorePage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'concepts';
  const content = useCoreContent();
  const { progress } = useProgress();
  const tabRefs = useRef({});
  const select = (id) => setParams({ tab: id }, { replace: true });
  const onTabKey = (e) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const id = TABS[(next + TABS.length) % TABS.length].id;
    select(id);
    tabRefs.current[id]?.focus();
  };

  return (
    <div className="page core-page">
      <header className="set-hero rise">
        <span className="eyebrow">
          <i className="pip" />
          ~/journey/js-core
        </span>
        <h1 className="display display--s chrome">JS Core</h1>
        <p className="lead">How the JavaScript engine really runs your code: execution contexts, hoisting, closures, this, prototypes, coercion and the event loop. Every lesson runs in the Engine room, where you can watch the call stack, memory and queues step by step, for any code you paste.</p>
      </header>
      <div data-guide="core-tabs" className="tabs" role="tablist" aria-label="JS Core" onKeyDown={onTabKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            ref={(el) => (tabRefs.current[t.id] = el)}
            id={`core-tab-${t.id}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === t.id}
            aria-controls="core-panel"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => select(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <section id="core-panel" role="tabpanel" aria-labelledby={`core-tab-${tab}`} className="core-section">
        {!content && <p className="cx-fine">Loading…</p>}
        {content && tab === 'concepts' && <Concepts content={content} progress={progress} />}
        {content && tab === 'weird' && <Weird content={content} />}
        {tab === 'engine' && <EngineRoom starter={STARTER} />}
        {tab === 'lab' && <CoercionLab full />}
        {tab === 'puzzles' && <PuzzleRoom />}
      </section>
    </div>
  );
}
