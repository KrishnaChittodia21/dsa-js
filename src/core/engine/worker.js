// Runs traceCode off the page thread; the client (client.js) kills the worker if a run never finishes.
import { traceCode } from './run.js';

self.onmessage = (e) => {
  const { id, code } = e.data;
  let res;
  try {
    res = traceCode(code);
  } catch (err) {
    res = { steps: [], output: [], error: `Engine error: ${err && err.message ? err.message : err}` };
  }
  self.postMessage({ id, ...res });
};
