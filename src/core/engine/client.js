// JS Core: record a run in a fresh Web Worker (worker.js). An endless loop with no statements inside (`while (true) {}`)
// is never seen by the recorder, so the worker is terminated after `timeoutMs`.
let seq = 0;

export function traceInWorker(code, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    const id = ++seq;
    const end = (res) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(res);
    };
    const timer = setTimeout(() => end({ steps: [], output: [], error: `Stopped after ${timeoutMs / 1000}s: the code never finished (an endless loop?).` }), timeoutMs);
    worker.onmessage = (e) => e.data.id === id && end(e.data);
    worker.onerror = (e) => end({ steps: [], output: [], error: e.message || 'Worker error' });
    worker.postMessage({ id, code });
  });
}

/** compare a learner's predicted console lines with the real ones: quotes, brackets, commas and spacing don't count */
export const sameLine = (a, b) => {
  if (a == null || b == null) return false;
  const n = (s) => String(s).replace(/["'`[\]{},]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  return n(a) === n(b);
};

/** split a typed prediction into lines; a one-line answer is split on spaces when no real line contains a space */
export function splitGuess(raw, expected) {
  const text = raw.trim();
  if (!text) return [];
  if (text.includes('\n') || expected.some((l) => /\s/.test(l))) return text.split('\n').map((l) => l.trim()).filter(Boolean);
  return text.split(/[\s,]+/).filter(Boolean);
}
