// "Animate my run" → Call stack view (recursion Step B): a recursive run's frames drawn with the JS Core Context view
// (components/core/iso/office.js): one card per call on the in-tray tower, one cabinet per recent call with its
// arguments. The recorder keeps only the top 4 calls (runner/recorder.js), so deeper calls are placeholders that the
// office view folds into "+N below" on the bottom card.
import { officeWorlds } from '../../components/core/iso/office.js';

const argsOf = (call) => {
  const i = call.indexOf('(');
  return i < 0 ? '' : call.slice(i + 1).replace(/\)$/, '');
};

// one recorded frame ({ calls, depth }) as an office step ({ stack, heap, phase })
export function callStep(f) {
  const calls = f.calls || [];
  const depth = f.depth || 0;
  const hidden = depth - calls.length;
  const stack = [];
  for (let d = 1; d <= depth; d++) {
    const label = d > hidden ? calls[d - hidden - 1] : '…';
    const [call, memo] = label.split(' · ');
    const parent = stack.at(-1)?.name;
    // no outerId: a call's scope chain is where its function was written, not its caller, so no tube between them
    stack.push({ id: `c${d}`, name: call, title: call, fit: true, tone: 'fn', note: memo ? 'looks up memo' : parent ? `called by ${parent}` : 'first call', vars: d > hidden ? [['args', argsOf(call) || '—']] : [] });
  }
  return { stack, heap: [], phase: 'execution' };
}

/** one office world per Visualizer frame of a recursive run */
export const callStackWorlds = (frames, narrow = false) => officeWorlds(frames.map(callStep), [], narrow);
