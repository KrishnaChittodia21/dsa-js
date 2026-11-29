import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import EnginePlayer from './EnginePlayer.jsx';
import { splitGuess, traceInWorker } from '../../core/engine/client.js';

const CodeEditor = lazy(() => import('../editor/CodeEditor.jsx'));

/**
 * The Engine room: pick a preset or write your own code, then either watch the engine run it or predict the console
 * output first and watch the run check your answer line by line. Every run is recorded in a worker (client.js).
 * presets: [{ title, code, notes?: { [line]: text } }]
 */
// one shared empty list: a fresh `[]` default would be a new value every render and re-run the code forever
const NO_PRESETS = [];

export default function EngineRoom({ presets = NO_PRESETS, starter = '', onPredict, scene = false }) {
  const [pi, setPi] = useState(presets.length ? 0 : -1);
  const [code, setCode] = useState(presets[0]?.code ?? starter);
  const [trace, setTrace] = useState(null);
  const [ranCode, setRanCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!presets.length);
  const [mode, setMode] = useState('watch');
  const [guessText, setGuessText] = useState('');
  const [guess, setGuess] = useState(null);
  const [lastRun, setLastRun] = useState(null); // what the last Run in engine produced, so a click always shows something
  const room = useRef(null);

  const run = useCallback(async (c) => {
    setBusy(true);
    const t = await traceInWorker(c);
    setTrace(t);
    setRanCode(c);
    setBusy(false);
    return t;
  }, []);
  useEffect(() => {
    if (presets.length) run(presets[0].code);
    else if (starter) run(starter);
  }, [presets, starter, run]);

  const pick = (i) => {
    setPi(i);
    setGuess(null);
    setGuessText('');
    if (i < 0) {
      setEditing(true);
      return;
    }
    setCode(presets[i].code);
    setEditing(false);
    run(presets[i].code);
  };
  const stale = code !== ranCode;
  const notes = pi >= 0 && presets[pi].code === code ? presets[pi].notes : undefined;
  const runNow = async () => {
    setGuess(null);
    const t = await run(code);
    setLastRun({ steps: t.steps.length, lines: t.output.length, error: t.steps.length ? '' : t.error, at: new Date().toLocaleTimeString() });
    const box = room.current?.querySelector('.cx-stagebox');
    if (box && box.getBoundingClientRect().top > innerHeight - 120) box.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!guessText.trim()) return;
    const t = stale ? await run(code) : trace;
    setGuess(splitGuess(guessText, t.output));
  };
  const switchMode = (m) => {
    setMode(m);
    setGuess(null);
  };

  return (
    <div className="cx-room" ref={room}>
      <div className="cx-room-bar">
        <div className="cx-pills" role="group" aria-label="Snippet">
          {presets.map((p, i) => (
            <button key={p.title} type="button" className="cx-pill" aria-pressed={pi === i} onClick={() => pick(i)}>
              {p.title}
            </button>
          ))}
          <button type="button" className="cx-pill" aria-pressed={pi === -1} onClick={() => pick(-1)}>
            {presets.length ? '✎ Your own code' : 'Your code'}
          </button>
        </div>
        <div data-guide="core-mode" className="cx-seg" role="group" aria-label="Mode">
          <button type="button" aria-pressed={mode === 'watch'} onClick={() => switchMode('watch')}>
            Watch it run
          </button>
          <button type="button" aria-pressed={mode === 'predict'} onClick={() => switchMode('predict')}>
            Predict &amp; play
          </button>
        </div>
      </div>

      {editing && (
        <div className="cx-editor">
          <Suspense fallback={<div className="cx-fine">Loading the editor…</div>}>
            <CodeEditor value={code} onChange={setCode} onRun={mode === 'watch' ? runNow : undefined} height="240px" label="Code for the engine" />
          </Suspense>
        </div>
      )}
      <div className="cx-room-actions">
        {editing ? (
          mode === 'watch' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={runNow} disabled={busy || !code.trim()} aria-busy={busy}>
              {busy ? 'Running…' : '▶ Run in engine'}
            </button>
          )
        ) : (
          <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>
            ✎ Edit this code
          </button>
        )}
        <span className="cx-runstate" role="status">
          {busy ? (
            <>
              <i className="cx-spin" aria-hidden="true" /> The engine is running your code…
            </>
          ) : lastRun ? (
            lastRun.error ? (
              <span className="is-bad">✗ {lastRun.error}</span>
            ) : (
              <span className="is-good">
                ✓ Ran at {lastRun.at}: {lastRun.steps} steps, {lastRun.lines} line{lastRun.lines === 1 ? '' : 's'} printed. Step through it below.
              </span>
            )
          ) : null}
        </span>
        {mode === 'watch' && editing && stale && ranCode !== null && !busy && <span className="cx-fine">The stage shows the last run. Press Run to replay your edits.</span>}
      </div>

      {mode === 'predict' && (
        <form className="cx-predict" onSubmit={submit}>
          <label htmlFor="cx-guess">What will the console print? One line per row (or one line separated by spaces).</label>
          <textarea id="cx-guess" rows={3} value={guessText} onChange={(e) => setGuessText(e.target.value)} spellCheck={false} placeholder={'1\n4\n3\n2'} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !guessText.trim()}>
            Submit &amp; play
          </button>
        </form>
      )}

      {mode === 'watch' && trace && <EnginePlayer code={ranCode} trace={trace} notes={notes} scene={scene} showCode={!editing} />}
      {mode === 'predict' &&
        (guess && trace ? (
          <EnginePlayer code={ranCode} trace={trace} notes={notes} guess={guess} onChecked={onPredict} autoPlay scene={scene} showCode={!editing} />
        ) : (
          <div className="cx-wait">The engine stays still until you submit, so it can’t give the answer away.</div>
        ))}
    </div>
  );
}
