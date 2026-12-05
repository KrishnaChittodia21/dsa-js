// The dashboard's "Puzzle of the day": one JS Core puzzle per day, picked from the ones not solved yet.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Puzzle } from 'lucide-react';
import { useProgress } from '../../state/ProgressContext.jsx';
import { loadPuzzles, loadedPuzzles, puzzleOfTheDay } from '../../content/core/loadPuzzles.js';

export default function PuzzleOfTheDay() {
  const { progress } = useProgress();
  const [mod, setMod] = useState(loadedPuzzles);
  useEffect(() => {
    let live = true;
    loadPuzzles().then((m) => live && setMod(m));
    return () => {
      live = false;
    };
  }, []);
  if (!mod) return null;
  const solved = progress.core?.puzzles || {};
  const p = puzzleOfTheDay(mod.PUZZLES, solved);
  const count = mod.PUZZLES.filter((x) => solved[x.id]).length;
  return (
    <Link to={`/core?tab=puzzles&p=${p.id}`} className="tile tile--raised sh-today rise" aria-label={`Puzzle of the day: ${p.title}`}>
      <Puzzle size={18} aria-hidden="true" />
      <span className="sh-today-txt">
        <small className="lbl-mono">Puzzle of the day · {p.cat}</small>
        <b>{p.title}</b>
        <small>
          {p.level}
          {p.play ? ' · playable' : ''} · {solved[p.id] ? 'solved, try it again' : 'think first, hints one at a time'} · {count} of {mod.PUZZLES.length} solved
        </small>
      </span>
    </Link>
  );
}
