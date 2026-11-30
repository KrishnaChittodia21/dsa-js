import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Highlight } from 'prism-react-renderer';
import { useReducedMotion } from 'motion/react';
import { varTheme } from '../ui/CodeBlock.jsx';
import IsoStage from './iso/IsoStage.jsx';
import { stepTitle } from './iso/iso.js';
import { factoryWorlds, drawFactory } from './iso/factory.js';
import { officeWorlds, drawOffice } from './iso/office.js';
import { sameLine } from '../../core/engine/client.js';

/**
 * Plays a recorded run (src/core/engine/run.js) on the isometric 3D stage (design/js-core-v2): Step by step (Next,
 * →, or a step in the strip) or Auto, Board or Scene view, the code with the current line lit, and the console.
 * With `guess` (predict the output) it plays on its own and checks each console line as it appears: at the first line
 * that differs it stops on the step that printed it, drawn red, and Keep watching carries on. `onChecked(ok)` fires
 * once per guess. `scene` picks the Scene view first (for scope, closures, the event loop and this).
 */
const SPEEDS = [['Slow', 1900], ['Normal', 1100], ['Fast', 450]];
const PHASE = { creation: 'creation', execution: 'execution', loop: 'event loop' };
const LOOPY = new Set(['timer', 'queue', 'micro', 'task', 'due', 'drain']); // runs worth opening on the Event loop view
const MILESTONE = new Set(['log', 'error', 'micro', 'task', 'drain', 'due', 'pause', 'resume', 'block', 'done', 'end', 'create']);

export function CodeView({ code, line, hoist, bad }) {
  const box = useRef(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const b = box.current;
    const el = b?.querySelector('.is-on, .is-bad, .is-hoist');
    if (el) b.scrollTo({ top: el.offsetTop - b.clientHeight / 2, behavior: reduce ? 'auto' : 'smooth' });
  }, [line, hoist, reduce]);
  return (
    <div className="cx-code" ref={box}>
      <Highlight code={code.replace(/\n$/, '')} language="javascript" theme={varTheme}>
        {({ tokens, getTokenProps }) =>
          tokens.map((ln, i) => (
            <div key={i} className={`cx-ln${line === i + 1 ? (bad ? ' is-bad' : ' is-on') : ''}${hoist === i + 1 ? ' is-hoist' : ''}`}>
              <span className="cx-lnum" aria-hidden="true">{i + 1}</span>
              <span>
                {ln.map((t, k) => (
                  <span key={k} {...getTokenProps({ token: t })} />
                ))}
              </span>
            </div>
          ))
        }
      </Highlight>
    </div>
  );
}

/**
 * showCode: draw the code (with the running line lit) under the stage; off when the page already shows the code.
 * The stage flashes briefly whenever a new run arrives, so a click on Run always visibly does something.
 */
// a phone: the Context view stands its call stack above the cabinets, and the stage takes that tall shape
const NARROW = '(max-width: 560px)';
const onNarrow = (cb) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const isNarrow = () => window.matchMedia(NARROW).matches;

export default function EnginePlayer({ code, trace, notes, guess = null, onChecked, autoPlay = false, scene = false, showCode = true }) {
  const steps = trace?.steps || [];
  const output = trace?.output || [];
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(autoPlay);
  const [speed, setSpeed] = useState(guess ? 450 : 1100);
  const [mode, setMode] = useState(() => (steps.some((st) => LOOPY.has(st.kind)) ? 'loop' : scene ? 'scene' : 'board'));
  // Event loop → the factory floor; Context → the office (execution contexts and environments); Board → the plain board
  const narrow = useSyncExternalStore(onNarrow, isNarrow, () => false);
  const worlds = useMemo(() => (mode === 'loop' ? factoryWorlds(steps, output, narrow) : mode === 'scene' ? officeWorlds(steps, output, narrow) : null), [mode, steps, output, narrow]);
  const w0 = narrow && worlds?.[0];
  const tall = w0 && (w0.frame || [w0.box[2] - w0.box[0], w0.box[3] - w0.box[1]]); // the stage's shape on a phone
  const [watching, setWatching] = useState(false);
  const reported = useRef(null);
  const strip = useRef(null);
  const reduce = useReducedMotion();

  // predict the output: the first console line that differs, and the step that prints (or would print) it
  const check = useMemo(() => {
    if (!guess) return null;
    const n = Math.max(guess.length, output.length);
    let mm = -1;
    for (let i = 0; i < n; i++) {
      if (!sameLine(guess[i], output[i])) {
        mm = i;
        break;
      }
    }
    const stopAt = mm === -1 || mm >= output.length ? steps.length - 1 : Math.max(0, steps.findIndex((st) => st.logN > mm));
    return { mm, stopAt, ok: mm === -1 };
  }, [guess, output, steps]);
  const titles = useMemo(() => steps.map((st) => stepTitle(st, output)), [steps, output]);
  // the strip lists milestones (prints, what the event loop runs, awaits, top-level calls…); the steps in between
  // (lines, inner calls and returns, queueing) fold into the milestone before them and are reached with Next
  const events = useMemo(() => steps.map((st, i) => (i === 0 || MILESTONE.has(st.kind) || (st.kind === 'enter' && st.stack.length === 2) ? i : -1)).filter((i) => i >= 0), [steps]);

  const [flash, setFlash] = useState(false);
  useEffect(() => {
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 900);
    return () => clearTimeout(t);
  }, [trace]);
  useEffect(() => {
    setIdx(0);
    setWatching(false);
    setAuto(autoPlay && steps.length > 0);
    reported.current = null;
  }, [trace, guess, autoPlay, steps.length]);

  const s = steps[idx];
  const atEnd = idx >= steps.length - 1;
  const stopped = !!check && !watching && idx >= check.stopAt;
  const verdictShown = !!check && (stopped || atEnd);
  const failed = !!check && !check.ok && verdictShown;
  const badStep = failed && idx === check.stopAt;

  useEffect(() => {
    if (!auto || !s) return undefined;
    if (atEnd || stopped) {
      setAuto(false);
      return undefined;
    }
    const t = setTimeout(() => setIdx((i) => Math.min(steps.length - 1, i + 1)), s.kind === 'line' ? speed * 0.55 : speed);
    return () => clearTimeout(t);
  }, [auto, idx, speed, s, atEnd, stopped, steps.length]);

  useEffect(() => {
    if (check && verdictShown && reported.current !== guess) {
      reported.current = guess;
      onChecked?.(check.ok);
    }
  }, [check, verdictShown, guess, onChecked]);

  // the strip item for this step: the step itself, or the last event before a "Line n" step
  let curEv = 0;
  for (let k = 0; k < events.length && events[k] <= idx; k++) curEv = k;
  // keep the current step in view inside the strip (scrolls the strip only, never the page)
  useEffect(() => {
    const ol = strip.current;
    const li = ol?.children[curEv];
    if (!li) return;
    // measure against the strip itself (offsetLeft would count from an outer box and overshoot to the right)
    const left = ol.scrollLeft + li.getBoundingClientRect().left - ol.getBoundingClientRect().left;
    ol.scrollTo({ left: Math.max(0, left - ol.clientWidth / 2 + li.offsetWidth / 2), behavior: reduce ? 'auto' : 'smooth' });
  }, [curEv, reduce]);

  if (trace?.error && !steps.length) return <div className="cx-error" role="alert">{trace.error}</div>;
  if (!s) return null;

  const go = (i) => {
    setAuto(false);
    setIdx(Math.max(0, Math.min(steps.length - 1, i)));
  };
  const next = () => {
    if (atEnd) return go(0);
    if (stopped) setWatching(true);
    return go(idx + 1);
  };
  const play = (on) => {
    if (on && atEnd) setIdx(0);
    if (on && stopped) setWatching(true);
    setAuto(on);
  };
  const onKey = (e) => {
    if (e.target.closest('textarea, input, select')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(idx - 1);
    } else if (e.key === ' ' && !e.target.closest('button, a')) {
      e.preventDefault();
      play(!auto);
    }
  };
  const say = (s.kind === 'line' && notes?.[s.line]) || s.say;
  const logs = output.slice(0, s.logN);
  const rows = check ? Array.from({ length: Math.max(guess.length, atEnd ? output.length : s.logN) }, (_, i) => i) : [];
  const nextLabel = atEnd ? 'Replay' : stopped ? 'Keep watching' : `Next: ${titles[idx + 1]}`;
  const nextOf = (kinds) => steps.findIndex((st, k) => k > idx && kinds.includes(st.kind));
  const nextPrint = nextOf(['log', 'error']);
  const nextCall = nextOf(['enter', 'micro', 'task', 'resume']);

  return (
    <div className="cx-player" onKeyDown={onKey}>
      <div className="cx-ptop">
        <div className="cx-seg" role="group" aria-label="View">
          <button type="button" aria-pressed={mode === 'loop'} onClick={() => setMode('loop')}>
            Event loop
          </button>
          <button type="button" aria-pressed={mode === 'scene'} onClick={() => setMode('scene')}>
            Context
          </button>
          <button type="button" aria-pressed={mode === 'board'} onClick={() => setMode('board')}>
            Board
          </button>
        </div>
        <div className="cx-seg" role="group" aria-label="Play">
          <button type="button" aria-pressed={!auto} onClick={() => play(false)}>
            Step by step
          </button>
          <button type="button" aria-pressed={auto} onClick={() => play(true)}>
            ▶ Auto
          </button>
        </div>
        <div className="cx-jumps" role="group" aria-label="Jump ahead">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(nextPrint)} disabled={nextPrint < 0}>
            Next print ⤳
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(nextCall)} disabled={nextCall < 0}>
            Next call ⤳
          </button>
        </div>
        <select className="cx-speed" value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Auto speed">
          {SPEEDS.map(([l, ms]) => (
            <option key={ms} value={ms}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div className={`cx-pmain${showCode ? ' has-code' : ''}`}>
      <div className={`cx-stagebox${failed ? ' is-fail' : verdictShown && check?.ok ? ' is-pass' : ''}${flash ? ' is-new' : ''}`} style={tall ? { aspectRatio: `${tall[0]} / ${tall[1]}`, minHeight: 0 } : undefined} tabIndex={0} aria-label="3D stage: arrow keys step, space plays, drag to turn the view, pinch or Ctrl+scroll to zoom">
        <IsoStage
          step={s}
          output={output}
          mode={mode}
          bad={badStep}
          label={`${titles[idx]}. ${say}`}
          {...(worlds?.[idx] ? { world: worlds[idx], render: mode === 'loop' ? drawFactory : drawOffice } : {})}
        />
        <div className="cx-stage-chip" key={idx} aria-live="polite">
          <b>
            Step {idx + 1} <span>of {steps.length}</span>
          </b>
          <span className="cx-stage-title">{titles[idx]}</span>
          <span className={`cx-phase is-${s.phase}`}>{PHASE[s.phase]}</span>
        </div>
        <div className="cx-stage-nav">
          <button type="button" className="cx-navbtn" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous step">
            ←
          </button>
          <button type="button" className={`cx-navbtn is-next${stopped ? ' is-keep' : ''}`} onClick={next}>
            <span>{nextLabel}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <span className="cx-hint" aria-hidden="true">
          ← → step · space play · drag turns · +/− zoom
        </span>
      </div>

      <div className={`cx-pbelow${showCode ? ' has-code' : ''}`}>
        <div className={`cx-stepcard${badStep ? ' is-bad' : ''}`}>
          <p>{say}</p>
          {check && (
            <div className={`cx-verdict${verdictShown ? (check.ok ? ' is-good' : ' is-bad') : ''}`} aria-live="assertive">
              {!verdictShown && 'Playing… each console line is checked as it appears.'}
              {verdictShown && check.ok && <b>✓ The engine agrees: all {output.length} lines match.</b>}
              {failed && check.mm < output.length && (
                <>
                  <b>✗ Your answer went wrong at line {check.mm + 1}.</b> You said {guess[check.mm] === undefined ? <i>nothing more</i> : <code>{guess[check.mm]}</code>}, the engine printed <code>{output[check.mm]}</code>. This step is where it happened.
                </>
              )}
              {failed && check.mm >= output.length && (
                <b>
                  ✗ The code prints {output.length} line{output.length === 1 ? '' : 's'}, you predicted {guess.length}.
                </b>
              )}
            </div>
          )}
          {check && !verdictShown && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(check.stopAt)}>
              Skip to the answer
            </button>
          )}
          {trace.truncated && <p className="cx-fine">Showing the first {steps.length} steps; the console shows the whole run.</p>}
          {trace.note && <p className="cx-fine">{trace.note}</p>}
        </div>
        {showCode && <CodeView code={code} line={s.line} hoist={s.hoist} bad={badStep} />}
        <div className="cx-outbox">
          <div className="cx-console" aria-label="Console">
            {logs.map((l, i) => {
              const st = check ? (sameLine(guess[i], l) ? 'good' : 'bad') : i === logs.length - 1 && s.kind === 'log' ? 'new' : '';
              return (
                <div key={i} className={`cx-log ${st}`}>
                  {l}
                  {st === 'bad' && <span className="cx-said"> ← you said {guess[i] === undefined ? 'nothing' : guess[i]}</span>}
                </div>
              );
            })}
            {!logs.length && <span className="cx-empty">console is empty</span>}
          </div>
          {check && rows.length > 0 && (
            <table className="cx-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>You said</th>
                  <th>Printed</th>
                  <th aria-label="Result" />
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => {
                  const got = i < s.logN ? output[i] : undefined;
                  const want = guess[i];
                  const st = got !== undefined ? (sameLine(want, got) ? 'good' : 'bad') : atEnd && want !== undefined ? 'bad' : '';
                  return (
                    <tr key={i} className={st}>
                      <td>{i + 1}</td>
                      <td>{want === undefined ? <i className="cx-fine">(nothing)</i> : want}</td>
                      <td>{got === undefined ? <i className="cx-fine">{atEnd ? 'never printed' : '…'}</i> : got}</td>
                      <td>{st === 'good' ? '✓' : st === 'bad' ? '✗' : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      </div>

      <div className="cx-stepper">
        <button type="button" className="cx-iconbtn" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous step">
          ‹
        </button>
        <ol ref={strip} aria-label="Steps">
          {events.map((i, k) => (
            <li key={i} className={`${k < curEv ? 'done' : k === curEv ? 'cur' : ''}${badStep && k === curEv ? ' stop' : ''}`}>
              <button type="button" onClick={() => go(i)} aria-label={`Step ${i + 1}: ${titles[i]}`} aria-current={k === curEv ? 'step' : undefined}>
                {i + 1}
              </button>
              <span>
                {titles[i]}
                {(events[k + 1] ?? steps.length) - i > 1 && <small> +{(events[k + 1] ?? steps.length) - i - 1}</small>}
              </span>
            </li>
          ))}
        </ol>
        <button type="button" className="cx-iconbtn" onClick={next} aria-label="Next step">
          ›
        </button>
      </div>
    </div>
  );
}
