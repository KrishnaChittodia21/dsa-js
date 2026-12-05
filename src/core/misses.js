/**
 * JS Core predict-the-output answers for the Revision queue, grouped by module (drills) and for the weird parts:
 * { modules: { [moduleId]: group }, weird: group | null }, group = { wrong, recheck, due } where `wrong` are still
 * wrong (due now), `recheck` were right only after a miss and come back RECHECK_DAYS after first coming right, and
 * `due` is the soonest, in days. Progress keys: drill:<module>:<k>, weird:<id> (entries from progressReducer CORE_PREDICT).
 */
export const RECHECK_DAYS = 7;
const DAY = 86400000;

export function coreMisses(progress, now = Date.now()) {
  const out = { modules: {}, weird: null };
  for (const [key, e] of Object.entries(progress.core?.predict || {})) {
    const [kind, id] = key.split(':');
    if (kind !== 'drill' && kind !== 'weird') continue;
    if (e.ok && (e.tries < 2 || e.reviewed)) continue; // right first time, or the re-check passed
    const due = e.ok ? Math.max(0, Math.ceil(((e.okAt ?? e.at) + RECHECK_DAYS * DAY - now) / DAY)) : 0;
    const g = kind === 'drill' ? (out.modules[id] ||= { wrong: 0, recheck: 0, due: Infinity }) : (out.weird ||= { wrong: 0, recheck: 0, due: Infinity });
    g[e.ok ? 'recheck' : 'wrong'] += 1;
    g.due = Math.min(g.due, due);
  }
  return out;
}

export const PUZZLE_RETRY_DAYS = 3;
/**
 * Playable JS Core puzzles whose answer was opened but whose game was never won: back in the Revision queue
 * PUZZLE_RETRY_DAYS after the answer was opened, to play from scratch (progressReducer CORE_PUZZLE entries).
 * Puzzles with no game are solved by reading the answer, so they never come back. → [{ id, title, due }]
 */
export function puzzleMisses(progress, now = Date.now()) {
  return Object.entries(progress.core?.puzzles || {})
    .filter(([, e]) => e.playable && !e.won)
    .map(([id, e]) => ({ id, title: e.title || id, due: Math.max(0, Math.ceil((e.at + PUZZLE_RETRY_DAYS * DAY - now) / DAY)) }));
}
