// puzzles.js is big (every walkthrough), so it loads on demand in its own chunk; one shared promise for every caller.
let pending = null;
let loaded = null; // the module once it has arrived, so a second visit renders at once instead of showing Loading…
export const loadPuzzles = () => (pending ||= import('./puzzles.js').then((m) => (loaded = m)));
export const loadedPuzzles = () => loaded;

/** today's puzzle: a fixed pick per local day, from the ones not solved yet (all of them once every one is solved) */
export function puzzleOfTheDay(puzzles, solved = {}, now = new Date()) {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
  const open = puzzles.filter((p) => !solved[p.id]);
  const list = open.length ? open : puzzles;
  return list[day % list.length];
}
