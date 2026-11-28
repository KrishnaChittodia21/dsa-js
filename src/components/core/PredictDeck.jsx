import { useCallback, useMemo, useState } from 'react';
import CodeBlock from '../ui/CodeBlock.jsx';
import EnginePlayer from './EnginePlayer.jsx';
import { useProgress } from '../../state/ProgressContext.jsx';
import { splitGuess, traceInWorker } from '../../core/engine/client.js';

/**
 * Predict the output, one question at a time (design/js-core-v2, option B). Categories on the left (with `cats`),
 * the code and your answer side by side, and the 3D run under them once you answer: it plays against your answer and
 * stops on the step that printed your first wrong line. J / K move between questions, ⌘/Ctrl + Enter checks.
 * items: [{ key, code, why, cat? }] — key is the progress key (progress.core.predict[key]).
 * sceneFor(item): start the run in the Scene view.
 */
export default function PredictDeck({ items, cats = false, sceneFor = () => false }) {
  const { progress, dispatch } = useProgress();
  const predict = progress.core?.predict || {};
  const catList = useMemo(() => [...new Set(items.map((x) => x.cat).filter(Boolean))], [items]);
  const [cat, setCat] = useState('All');
  const list = cat === 'All' ? items : items.filter((x) => x.cat === cat);
  const [i, setI] = useState(0);
  const [texts, setTexts] = useState({});
  const [run, setRun] = useState({ key: null, trace: null, guess: null, watch: false, result: null });
  const [busy, setBusy] = useState(false);
  const at = Math.min(i, list.length - 1);
  const item = list[at];
  const mine = run.key === item?.key ? run : { key: item?.key, trace: null, guess: null, watch: false, result: null };
  const text = texts[item?.key] || '';

  const goTo = (k) => setI(Math.max(0, Math.min(list.length - 1, k)));
  const pickCat = (c) => {
    setCat(c);
    setI(0);
  };
  const load = async () => {
    if (mine.trace) return mine.trace;
    setBusy(true);
    const t = await traceInWorker(item.code);
    setBusy(false);
    return t;
  };
  const submit = async (e) => {
    e?.preventDefault();
    if (!text.trim() || busy) return;
    const t = await load();
    setRun({ key: item.key, trace: t, guess: splitGuess(text, t.output), watch: false, result: null });
  };
  const showMe = async () => {
    const t = await load();
    setRun({ key: item.key, trace: t, guess: null, watch: true, result: null });
  };
  const key = item?.key;
  const onChecked = useCallback(
    (ok) => {
      setRun((r) => (r.key === key ? { ...r, result: ok } : r));
      dispatch({ type: 'CORE_PREDICT', key, ok });
    },
    [dispatch, key],
  );
  const onKey = (e) => {
    if (e.target.closest('textarea')) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
      return;
    }
    if (e.target.closest('input, select, .cx-player')) return;
    if (e.key === 'j' || e.key === 'J') goTo(at + 1);
    if (e.key === 'k' || e.key === 'K') goTo(at - 1);
  };

  if (!item) return <p className="cx-fine">No questions here yet.</p>;
  const open = (mine.guess || mine.watch) && mine.trace;
  const st = predict[item.key];
  const stat = (x) => (predict[x.key]?.ok ? 'ok' : predict[x.key] ? 'no' : '');

  return (
    <div className={`cx-deck${cats ? '' : ' is-single'}`}>
      {cats && (
        <nav className="cx-deck-cats" aria-label="Categories">
          {['All', ...catList].map((c) => {
            const of = c === 'All' ? items : items.filter((x) => x.cat === c);
            const solved = of.filter((x) => predict[x.key]?.ok).length;
            return (
              <button key={c} type="button" aria-current={cat === c ? 'true' : undefined} onClick={() => pickCat(c)}>
                <span>{c}</span>
                <small>
                  {solved}/{of.length}
                </small>
                <span className="cx-bar" aria-hidden="true">
                  <i style={{ width: `${(solved / of.length) * 100}%` }} />
                </span>
              </button>
            );
          })}
        </nav>
      )}

      <section className="cx-deck-main" onKeyDown={onKey} aria-label="Question">
        <div className="cx-deck-head">
          <div className="cx-deck-id">
            {item.cat && <span className="cx-tag">{item.cat}</span>}
            <span className="cx-count">
              question {at + 1} of {list.length}
            </span>
            {st && <span className={`cx-chip-status${st.ok ? ' is-good' : ''}`}>{st.ok ? '✓ solved' : `tried ${st.tries}×`}</span>}
          </div>
          <div className="cx-deck-nav">
            <button type="button" className="btn btn-sm" onClick={() => goTo(at - 1)} disabled={at === 0}>
              ‹ Previous
            </button>
            <button type="button" className="btn btn-sm" onClick={() => goTo(at + 1)} disabled={at >= list.length - 1}>
              Next ›
            </button>
          </div>
        </div>
        <div className="cx-dots" aria-label="Questions">
          {list.map((x, k) => (
            <button key={x.key} type="button" className={`${stat(x)}${k === at ? ' cur' : ''}`} onClick={() => goTo(k)} aria-label={`Question ${k + 1}${stat(x) === 'ok' ? ', solved' : stat(x) === 'no' ? ', missed' : ''}`} aria-current={k === at ? 'true' : undefined} />
          ))}
        </div>

        <div className="cx-q">
          <CodeBlock code={item.code} copy={false} />
          <form className="cx-predict" onSubmit={submit}>
            <label htmlFor={`ans-${item.key}`}>What does it print? One line per console.log</label>
            <textarea id={`ans-${item.key}`} rows={Math.min(8, Math.max(3, item.code.split('\n').length - 2))} value={text} onChange={(e) => setTexts((t) => ({ ...t, [item.key]: e.target.value }))} spellCheck={false} placeholder="type each line" />
            <div className="cx-predict-actions">
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>
                Check &amp; play
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={showMe} disabled={busy}>
                Just show me
              </button>
              {busy && <span className="cx-fine">Running…</span>}
              <span className="cx-keys" aria-hidden="true">
                <kbd>⌘ ↵</kbd> check · <kbd>J</kbd> <kbd>K</kbd> next / previous
              </span>
            </div>
            {mine.result !== null && <div className={`cx-verdict ${mine.result ? 'is-good' : 'is-bad'}`}>{mine.result ? <b>✓ Right.</b> : <b>✗ Not quite: the run below stopped where your answer went wrong.</b>}</div>}
            {(mine.result !== null || mine.watch) && item.why && (
              <p className="cx-why">
                <b>Why: </b>
                {item.why}
              </p>
            )}
          </form>
        </div>

        {open ? (
          <EnginePlayer key={`${item.key}:${mine.watch ? 'w' : 'g'}`} code={item.code} trace={mine.trace} guess={mine.guess} onChecked={mine.guess ? onChecked : undefined} autoPlay={!!mine.guess} scene={sceneFor(item)} showCode={false} />
        ) : (
          <div className="cx-wait">The 3D run stays hidden until you answer, so it can’t give the answer away.</div>
        )}
      </section>
    </div>
  );
}
