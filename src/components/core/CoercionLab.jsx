import { useMemo, useRef, useState } from 'react';
import { explainCoercion, show } from '../../core/coercion.js';

/**
 * Coercion lab (design/ui-v3 L1 + L2). Type any expression; explainCoercion evaluates it by the spec's abstract
 * operations, logs every conversion (each linked to the spec) and checks the answer against the real engine.
 * The derivation can be read as a list or stepped through with the values drawn as typed chips.
 * `full` (the /core?tab=lab tab) adds the == table, the conversions table and the true-or-false quiz underneath.
 */
const PRESETS = ['[] == ![]', '[] + {}', '"b" + "a" + + "a" + "a"', '1 < 2 < 3', '3 > 2 > 1', 'null >= 0', 'null == 0', '[1,2] == "1,2"', '"10" < "9"', 'NaN == NaN', '[0] == false', 'true + true + true'];

// the 20 values of the == table, as typed in the workbench and as real values
const LABELS = ['true', 'false', '1', '0', '-1', '"true"', '"false"', '"1"', '"0"', '""', 'null', 'undefined', 'NaN', 'Infinity', '[]', '{}', '[[]]', '[0]', '[1]', '" "'];
const VALUES = [true, false, 1, 0, -1, 'true', 'false', '1', '0', '', null, undefined, NaN, Infinity, [], {}, [[]], [0], [1], ' '];
const EQ = VALUES.map((a) => VALUES.map((b) => a == b)); // eslint-disable-line eqeqeq -- the table is about ==
const TYPE = { obj: 'object', str: 'string', num: 'number', bool: 'boolean', nil: 'nothing' };

// L2's three famous stories, hand-written so the whole expression changes on screen (from the mockup)
const STORIES = {
  '[]==![]': [
    [[['[]', 'obj'], '==', ['![]', 'bool']], 'Start: an array and a negated array.'],
    [[['[]', 'obj'], '==', ['false', 'bool']], '! makes a boolean: every object is truthy, so ![] is false.'],
    [[['[]', 'obj'], '==', ['0', 'num']], 'In ==, a boolean becomes a number first: false → 0.'],
    [[['""', 'str'], '==', ['0', 'num']], 'Object vs number: the array becomes a primitive. [].toString() is "".'],
    [[['0', 'num'], '==', ['0', 'num']], 'Now string vs number: "" becomes 0.'],
    [[['true', 'bool']], '0 == 0, so the whole thing is true.'],
  ],
  '[]+{}': [
    [[['[]', 'obj'], '+', ['{}', 'obj']], 'Start: two objects with +.'],
    [[['""', 'str'], '+', ['{}', 'obj']], '+ turns objects into primitives: [] becomes "".'],
    [[['""', 'str'], '+', ['"[object Object]"', 'str']], '{} becomes "[object Object]".'],
    [[['"[object Object]"', 'str']], 'One side is a string, so + joins strings.'],
  ],
  '"b"+"a"++"a"+"a"': [
    [[['"b"', 'str'], '+', ['"a"', 'str'], '+', ['+"a"', 'num'], '+', ['"a"', 'str']], 'Start: note the + + in the middle.'],
    [[['"ba"', 'str'], '+', ['+"a"', 'num'], '+', ['"a"', 'str']], '"b" + "a" joins to "ba".'],
    [[['"ba"', 'str'], '+', ['NaN', 'num'], '+', ['"a"', 'str']], 'The second + is a unary plus: +"a" is NaN.'],
    [[['"baNaN"', 'str'], '+', ['"a"', 'str']], 'Joining a number to a string turns it into "NaN".'],
    [[['"baNaNa"', 'str']], 'And one more "a": baNaNa.'],
  ],
};

const VAL = /^(-?(\d|Infinity)[\w.+-]*|NaN|true|false|null|undefined|"(?:[^"\\]|\\.)*"|\[.*\]|\{\})$/;
const kindOf = (t) => (t[0] === '"' ? 'str' : t[0] === '[' || t[0] === '{' ? 'obj' : t === 'true' || t === 'false' ? 'bool' : t === 'null' || t === 'undefined' ? 'nil' : 'num');
const chip = (t) => [t, kindOf(t)];
const BIN_OPS = ['===', '!==', '==', '!=', '<=', '>=', '<', '>', '+', '-', '*', '/', '%'];

/** One derivation step → the values it touches as chips: "a → b" for a conversion, "a op b → r" for an operator. */
function chipsFor(rule) {
  let m = /^To(?:Number|String|Boolean)\((.*)\) = (.*?)(?: {2}\(.*\))?$/.exec(rule);
  if (m) return [chip(m[1]), '→', chip(m[2])];
  m = /^ToPrimitive\((.*), (?:string|number|default)\): .*?(?: gives | → )(.*)$/.exec(rule);
  if (m) return [chip(m[1]), '→', chip(m[2])];
  const at = rule.lastIndexOf(' → ');
  if (at < 0 || rule.includes(': ')) return null;
  const lhs = rule.slice(0, at);
  const r = rule.slice(at + 3);
  if (!VAL.test(r)) return null;
  const u = /^(!|\+|-|typeof )(.+)$/.exec(lhs);
  if (u && VAL.test(u[2])) return [[lhs, kindOf(r)], '→', chip(r)];
  for (const op of BIN_OPS) {
    for (let i = lhs.indexOf(` ${op} `); i >= 0; i = lhs.indexOf(` ${op} `, i + 1)) {
      const a = lhs.slice(0, i);
      const b = lhs.slice(i + op.length + 2);
      if (VAL.test(a) && VAL.test(b)) return [chip(a), op, chip(b), '→', chip(r)];
    }
  }
  return null;
}

/** Frames for the stepper: a hand-written story, else one per derivation step (text-only steps keep the last chips). */
function framesFor(expr, r) {
  const story = STORIES[expr.replace(/\s/g, '')];
  if (story) return story.map(([chips, text]) => ({ chips, text }));
  if (r.error) return [];
  let last = null;
  const frames = r.steps.map((s) => {
    const chips = chipsFor(s.rule);
    if (chips) last = chips;
    return { chips: last, text: s.rule, spec: s.spec, dim: !chips };
  });
  frames.push({ chips: [chip(r.shown)], text: `So ${expr.trim()} is ${r.shown}.` });
  return frames;
}

function Chips({ chips, dim }) {
  return (
    <div className={`cx-vals${dim ? ' is-dim' : ''}`}>
      {chips.map((c, i) =>
        typeof c === 'string' ? (
          <span key={i} className="cx-op" aria-hidden={c === '→' || undefined}>
            {c}
          </span>
        ) : (
          <span key={i} className={`cx-val is-${c[1]}`}>
            {c[0]}
            <small>{TYPE[c[1]]}</small>
          </span>
        ),
      )}
    </div>
  );
}

function StepThrough({ expr, r }) {
  const frames = useMemo(() => framesFor(expr, r), [expr, r]);
  const [at, setAt] = useState({ expr, k: 0 });
  const k = at.expr === expr ? Math.min(at.k, frames.length - 1) : 0; // a new expression starts at step 1
  if (!frames.length) return <p className="cx-fine">Nothing to step through.</p>;
  const f = frames[k];
  const end = k === frames.length - 1;
  const go = (n) => setAt({ expr, k: n });
  return (
    <div className="cx-story">
      <div className="cx-story-top">
        <span className="eyebrow">
          step {k + 1} of {frames.length}
        </span>
        <span className="cx-legend" aria-hidden="true">
          {['obj', 'str', 'num', 'bool'].map((t) => (
            <span key={t} className={`is-${t}`}>
              {TYPE[t]}
            </span>
          ))}
        </span>
      </div>
      <div key={`${expr}:${k}`} className="cx-frame" aria-live="polite">
        {f.chips ? <Chips chips={f.chips} dim={f.dim} /> : <div className="cx-vals" />}
        <p className="cx-rule">
          {f.text}
          {f.spec && (
            <>
              {' '}
              <a href={f.spec} target="_blank" rel="noreferrer">
                spec ↗<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </>
          )}
        </p>
      </div>
      <div className="cx-story-nav">
        <button type="button" className="btn" disabled={k === 0} onClick={() => go(k - 1)}>
          ← Back
        </button>
        <button type="button" className="btn btn-primary" onClick={() => go(end ? 0 : k + 1)}>
          {end ? 'Replay ↺' : 'Next →'}
        </button>
      </div>
    </div>
  );
}

function Tabs({ tabs, label, children }) {
  const [tab, setTab] = useState(tabs[0][0]);
  const refs = useRef({});
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t[0] === tab);
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    const id = tabs[(n + tabs.length) % tabs.length][0];
    setTab(id);
    refs.current[id]?.focus();
  };
  return (
    <div className="cx-more">
      <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
        {tabs.map(([id, text]) => (
          <button
            key={id}
            ref={(el) => (refs.current[id] = el)}
            id={`cx-tab-${id}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === id}
            aria-controls={`cx-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {text}
          </button>
        ))}
      </div>
      <div id={`cx-panel-${tab}`} role="tabpanel" aria-labelledby={`cx-tab-${tab}`}>
        {children(tab)}
      </div>
    </div>
  );
}

function EqTable({ onPick }) {
  const [cell, setCell] = useState('');
  return (
    <>
      <p className="cx-fine">
        Filled: <code>a == b</code> is true. Hover or focus a square to read it, click to explain it above. The outlined diagonal is each value with itself (look at NaN).
      </p>
      <div className="cx-eqbox">
        <div className="cx-eqgrid" style={{ '--n': LABELS.length }} onMouseLeave={() => setCell('')}>
          <span />
          {LABELS.map((l) => (
            <span key={`col-${l}`} className="cx-eqh is-v">
              {l}
            </span>
          ))}
          {LABELS.map((a, i) => [
            <span key={`row-${i}`} className="cx-eqh is-r">
              {a}
            </span>,
            ...LABELS.map((b, j) => {
              const text = `${a} == ${b} → ${EQ[i][j]}`;
              return (
                <button
                  key={`${i}-${j}`}
                  type="button"
                  className={`${EQ[i][j] ? 'is-t' : ''}${i === j ? ' is-same' : ''}`}
                  aria-label={`${a} == ${b} is ${EQ[i][j]}. Explain it`}
                  onMouseEnter={() => setCell(text)}
                  onFocus={() => setCell(text)}
                  onClick={() => onPick(`${a} == ${b}`)}
                />
              );
            }),
          ])}
        </div>
      </div>
      <p className="cx-cell" aria-hidden="true">
        {cell || ' '}
      </p>
    </>
  );
}

function Conversions() {
  return (
    <div className="cx-eqbox">
      <table className="cx-conv">
        <thead>
          <tr>
            <th scope="col">value</th>
            <th scope="col">Number(v)</th>
            <th scope="col">String(v)</th>
            <th scope="col">Boolean(v)</th>
          </tr>
        </thead>
        <tbody>
          {VALUES.map((v, i) => (
            <tr key={LABELS[i]}>
              <th scope="row">{LABELS[i]}</th>
              <td>{show(Number(v))}</td>
              <td>{show(String(v))}</td>
              <td className={Boolean(v) ? 'is-t' : 'is-f'}>{String(Boolean(v))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const pair = () => [Math.floor(Math.random() * LABELS.length), Math.floor(Math.random() * LABELS.length)];
function Quiz({ onPick }) {
  const [q, setQ] = useState(pair);
  const [said, setSaid] = useState(null);
  const [score, setScore] = useState([0, 0]);
  const truth = EQ[q[0]][q[1]];
  const expr = `${LABELS[q[0]]} == ${LABELS[q[1]]}`;
  const answer = (v) => {
    setSaid(v);
    setScore(([a, b]) => [a + (v === truth), b + 1]);
  };
  return (
    <div className="cx-quiz">
      <span className="eyebrow">is it true?</span>
      <div className="cx-quiz-q">{expr}</div>
      <div className="cx-quiz-a">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" className="btn btn-lg" disabled={said !== null} aria-pressed={said === v} onClick={() => answer(v)}>
            {String(v)}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="cx-quiz-fb">
        {said !== null && (
          <>
            {said === truth ? <b className="cx-ok">✓ right</b> : <b className="cx-error">✗ it’s {String(truth)}</b>}
            <button type="button" className="btn btn-sm" onClick={() => onPick(expr)}>
              Why?
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setQ(pair());
                setSaid(null);
              }}
            >
              Next pair →
            </button>
          </>
        )}
      </div>
      <span className="cx-fine">
        score {score[0]} / {score[1]}
      </span>
    </div>
  );
}

export default function CoercionLab({ initial = '[] == ![]', full = false }) {
  const [expr, setExpr] = useState(initial);
  const [view, setView] = useState('list');
  const inputRef = useRef(null);
  const r = useMemo(() => {
    try {
      return explainCoercion(expr);
    } catch (e) {
      return { error: e.message };
    }
  }, [expr]);
  const pick = (x) => {
    setExpr(x);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    inputRef.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <div className={`cx-lab${full ? ' is-full' : ''}`}>
      <div className="cx-bench">
        <div className="cx-lab-in">
          <label className="eyebrow" htmlFor="cx-expr">
            Expression
          </label>
          <input ref={inputRef} id="cx-expr" className="cx-expr" value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} autoComplete="off" />
          <div className="cx-lab-result" aria-live="polite">
            {r.error ? (
              <span className="cx-error">{r.error}</span>
            ) : (
              <>
                <b>{r.shown}</b>
                {r.ok ? <span className="cx-ok">✓ matches the real engine</span> : <span className="cx-error">✗ differs from the engine</span>}
              </>
            )}
          </div>
          <div className="cx-pills">
            {(full ? PRESETS : PRESETS.slice(0, 6)).map((p) => (
              <button key={p} type="button" className="cx-pill cx-pill--mono" aria-pressed={expr === p} onClick={() => setExpr(p)}>
                {p}
              </button>
            ))}
          </div>
          <p className="cx-fine">Literals, [ ], {'{ }'}, ! + - typeof, + - * / %, &lt; &gt; &lt;= &gt;=, == != === !==.</p>
        </div>
        <div className="cx-how">
          <div className="cx-how-top">
            <span className="eyebrow">how JavaScript gets there</span>
            <div className="cx-seg" role="group" aria-label="Show the derivation as">
              <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
                All steps
              </button>
              <button type="button" aria-pressed={view === 'step'} onClick={() => setView('step')}>
                Step through
              </button>
            </div>
          </div>
          {view === 'step' ? (
            <StepThrough expr={expr} r={r} />
          ) : (
            <ol className="cx-pipe">
              {!r.error &&
                r.steps.map((s, i) => (
                  <li key={`${expr}:${i}`} style={{ '--i': i }}>
                    <span className="cx-no" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div>
                      <code>{s.rule}</code>{' '}
                      <a href={s.spec} target="_blank" rel="noreferrer">
                        spec ↗<span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </div>
                  </li>
                ))}
              {!r.error && !r.steps.length && <li className="cx-fine">No conversion needed: the values are used as they are.</li>}
            </ol>
          )}
        </div>
      </div>
      {full && (
        <Tabs
          label="More coercion"
          tabs={[
            ['eq', '== table'],
            ['conv', 'Conversions'],
            ['quiz', 'True or false?'],
          ]}
        >
          {(t) => (t === 'eq' ? <EqTable onPick={pick} /> : t === 'conv' ? <Conversions /> : <Quiz onPick={pick} />)}
        </Tabs>
      )}
    </div>
  );
}
