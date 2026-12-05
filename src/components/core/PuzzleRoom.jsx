import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import IsoStage from './iso/IsoStage.jsx';
import { DifficultyBadge } from '../ui/primitives.jsx';
import { useProgress } from '../../state/ProgressContext.jsx';
import { loadPuzzles, loadedPuzzles } from '../../content/core/loadPuzzles.js';

/** JS Core → Puzzles (/core?tab=puzzles&p=<id>): classic puzzles, hints one at a time, and a 3D walkthrough. */

function PuzzlePlayer({ frames, title }) {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const last = frames.length - 1;
  useEffect(() => {
    if (!auto) return undefined;
    const t = setTimeout(() => (i >= last ? setAuto(false) : setI(i + 1)), 2600);
    return () => clearTimeout(t);
  }, [auto, i, last]);
  const go = (n) => {
    setAuto(false);
    setI(Math.max(0, Math.min(last, n)));
  };
  const play = () => {
    if (i >= last) setI(0);
    setAuto(!auto || i >= last);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') go(i + 1);
    else if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === ' ' && !e.target.closest('button, a')) play();
    else return;
    e.preventDefault();
  };
  const f = frames[i];
  return (
    <div className="pz-player" onKeyDown={onKey}>
      <div className="cx-stagebox" tabIndex={0} aria-label="3D walkthrough: arrow keys step, space plays, drag to turn the view, pinch or Ctrl+scroll to zoom">
        <IsoStage world={f} className="cx-iso pz-iso" label={`${title}, step ${i + 1} of ${frames.length}: ${f.say}`} />
        <div className="cx-stage-chip" aria-live="polite">
          <b>
            Step {i + 1} <span>of {frames.length}</span>
          </b>
        </div>
        <div className="cx-stage-nav">
          <button type="button" className="cx-navbtn" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step">
            ←
          </button>
          <button type="button" className="cx-navbtn" onClick={play} aria-label={auto ? 'Pause' : 'Play'}>
            {auto ? '❚❚' : '▶'}
          </button>
          <button type="button" className="cx-navbtn is-next" onClick={() => go(i >= last ? 0 : i + 1)}>
            <span>{i >= last ? 'Replay' : 'Next step'}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <div className="cx-stepcard">
        <p>{f.say}</p>
      </div>
    </div>
  );
}

// "Try it yourself": the learner's own moves on the same 3D stage; play = { goal, start, moves, world, done, cols? }
function PuzzlePlay({ play, title, onWin }) {
  const [hist, setHist] = useState(() => [play.start()]);
  const s = hist.at(-1);
  const n = hist.length - 1;
  const won = play.done(s, n);
  useEffect(() => {
    if (won) onWin();
  }, [won]); // eslint-disable-line react-hooks/exhaustive-deps -- once per win
  const lost = play.lost?.(s);
  const over = won || lost;
  const moves = play.moves(s);
  const status = play.status?.(s);
  const onKey = (e) => {
    const next = !over && play.key?.(s, e.key);
    if (!next) return;
    e.preventDefault();
    setHist([...hist, next]);
  };
  return (
    <div className="pz-player">
      <div className="cx-stagebox" tabIndex={play.key ? 0 : undefined} aria-label={play.key ? 'Game board: arrow keys play' : undefined} onKeyDown={onKey}>
        <IsoStage world={play.world(s)} className="cx-iso pz-iso" label={`${title}, your board after ${n} moves`} />
        <div className="cx-stage-chip" aria-live="polite">
          <b>{won ? 'Solved' : (play.count?.(s) ?? `${n} move${n === 1 ? '' : 's'}`)}</b>
        </div>
      </div>
      <div className="cx-stepcard">
        <p aria-live="polite" className={lost ? 'pz-lost' : undefined}>
          {over || play.goal}
        </p>
        {status && <p className="cx-fine">{status}</p>}
        <div className={`pz-moves${play.cols ? ' is-grid' : ''}`} style={play.cols ? { '--cols': play.cols } : undefined}>
          {moves.map((m, k) => (
            <button
              key={k}
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!m.next || !!lost || (won && !play.cols)}
              aria-label={m.aria}
              aria-pressed={play.cols ? !!m.on : undefined}
              onClick={() => setHist([...hist, m.next])}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="pz-actions">
          {play.actions?.(s).map((m) => (
            <button key={m.label} type="button" className="btn btn-primary btn-sm" disabled={!m.next || !!over} onClick={() => setHist([...hist, m.next])}>
              {m.label}
            </button>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" disabled={!n} onClick={() => setHist(hist.slice(0, -1))}>
            Undo
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!n} onClick={() => setHist([play.start()])}>
            Start over
          </button>
        </div>
      </div>
    </div>
  );
}

function Puzzle({ p, list }) {
  const { progress, dispatch } = useProgress();
  const solved = progress.core?.puzzles?.[p.id];
  const mark = (won) => dispatch({ type: 'CORE_PUZZLE', id: p.id, won, title: p.title, playable: !!p.play });
  const [hints, setHints] = useState(0);
  const [shown, setShown] = useState(false);
  const frames = useMemo(() => p.frames(), [p]);
  const next = list[(list.indexOf(p) + 1) % list.length];
  return (
    <article className="pz-one">
      <nav className="pz-crumbs">
        <Link to="?tab=puzzles">← All puzzles</Link>
        <Link to={`?tab=puzzles&p=${next.id}`}>Next: {next.title} →</Link>
      </nav>
      <header className="pz-head">
        <span className="eyebrow">{p.cat}</span>
        <h2>{p.title}</h2>
        <DifficultyBadge difficulty={p.level} />
        {solved && <span className="pz-done">{solved.won ? '✓ You won this one' : '✓ Answer seen'}</span>}
      </header>
      <p className="lead">{p.statement}</p>
      <div className="pz-hints">
        {p.hints.slice(0, hints).map((h, k) => (
          <p key={k} className="pz-hint">
            <b>Hint {k + 1}.</b> {h}
          </p>
        ))}
        <div className="pz-actions">
          {hints < p.hints.length && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHints(hints + 1)}>
              Show hint {hints + 1} of {p.hints.length}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={shown} onClick={() => (setShown(!shown), shown || mark(false))}>
            {shown ? 'Hide the answer' : 'Reveal the answer'}
          </button>
        </div>
        {shown && (
          <div className="pz-answer">
            <p>
              <b>Answer.</b> {p.answer}
            </p>
            {p.complexity && <p className="cx-fine">Complexity: {p.complexity}</p>}
          </div>
        )}
      </div>
      {p.play && (
        <>
          <h3 className="pz-sub">Try it yourself</h3>
          <PuzzlePlay key={p.id} play={p.play} title={p.title} onWin={() => mark(true)} />
        </>
      )}
      <h3 className="pz-sub">Watch it step by step</h3>
      <PuzzlePlayer key={p.id} frames={frames} title={p.title} />
      {p.q && (
        <p className="cx-fine">
          Practise it as code: <Link to={`/topic/${p.q.topic}/q/${p.q.id}`}>{p.q.title}</Link>
        </p>
      )}
    </article>
  );
}

const PLAYABLE = 'Playable'; // a filter chip beside the categories: the puzzles with a "Try it yourself" game

export default function PuzzleRoom() {
  const { progress } = useProgress();
  const done = progress.core?.puzzles || {};
  const [data, setData] = useState(loadedPuzzles);
  const [params] = useSearchParams();
  const [cat, setCat] = useState(null);
  useEffect(() => {
    let live = true;
    loadPuzzles().then((m) => live && setData(m));
    return () => {
      live = false;
    };
  }, []);
  if (!data) return <p className="cx-fine">Loading…</p>;
  const cur = data.PUZZLES.find((p) => p.id === params.get('p'));
  if (cur) return <Puzzle key={cur.id} p={cur} list={data.PUZZLES} />;
  const shown = data.PUZZLES.filter((p) => (cat === PLAYABLE ? p.play : !cat || p.cat === cat));
  return (
    <>
      <p className="lead">Classic interview and logic puzzles. Think first, open hints one at a time, then watch the solution play out in 3D. A puzzle counts as solved when you win its game or open its answer: {data.PUZZLES.filter((p) => done[p.id]).length} of {data.PUZZLES.length} so far.</p>
      <div className="pz-cats" role="group" aria-label="Category">
        <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat(null)}>
          All {data.PUZZLES.length}
        </button>
        <button type="button" className="chip" aria-pressed={cat === PLAYABLE} onClick={() => setCat(cat === PLAYABLE ? null : PLAYABLE)}>
          ▶ Playable {data.PUZZLES.filter((p) => p.play).length}
        </button>
        {data.PUZZLE_CATS.map((c) => (
          <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>
            {c} {data.PUZZLES.filter((p) => p.cat === c).length}
          </button>
        ))}
      </div>
      <ul className="pz-grid">
        {shown.map((p) => (
          <li key={p.id}>
            <Link className="pz-card" to={`?tab=puzzles&p=${p.id}`}>
              <span className="eyebrow">{p.cat}</span>
              <b>
                {p.title}
                {done[p.id] && <span className="pz-done" aria-label={done[p.id].won ? 'solved: game won' : 'solved: answer opened'}>{done[p.id].won ? ' ✓ won' : ' ✓'}</span>}
              </b>
              <span className="pz-blurb">{p.statement}</span>
              <span className="pz-card-foot">
                <DifficultyBadge difficulty={p.level} />
                {p.play && <span className="pz-tag">▶ playable</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
