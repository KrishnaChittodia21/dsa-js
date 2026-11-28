import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import Markdown from '../components/ui/Markdown.jsx';
import CodeBlock from '../components/ui/CodeBlock.jsx';
import Icon from '../components/ui/Icon.jsx';
import { useProgress } from '../state/ProgressContext.jsx';
import { patternStats, recommendations } from '../state/selectors.js';
import { allPatterns, stages, topicById } from '../content/index.js';
import { useTopicContent } from '../content/useContent.js';
import PatternVisual, { hasVisual } from '../components/PatternVisual.jsx';

const shortName = (name) => name.replace(/^.*?—\s*/, '');
const DIFF_LETTER = { Easy: 'E', Medium: 'M', Hard: 'H' };
const DIFF_CLS = { Easy: 't-easy', Medium: 't-med', Hard: 't-hard' };
const STATUS_LABEL = { solved: 'Solved', attempted: 'Attempted' };
const hashId = (hash) => {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return '';
  }
};
const haystack = Object.fromEntries(
  allPatterns.map((p) => [p.id, [p.name, p.summary, ...(p.clues || []), topicById[p.topicId].title].join(' ').toLowerCase()]),
);
const railStages = stages.map((s) => ({ ...s, topics: s.topics.filter((t) => t.patterns.length) })).filter((s) => s.topics.length);

/** Template, not-when and mistakes: loads the topic's full content only when asked for. */
function TemplatePanel({ summary }) {
  const { data, loading } = useTopicContent(summary.topicId);
  const [play, setPlay] = useState(false);
  const full = { ...summary, ...(data?.patterns?.find((p) => p.id === summary.id) || {}) };
  const visual = hasVisual(full);
  return (
    <div className="pt-tpl">
      {loading && <p className="pt-none mono">loading the template…</p>}
      {full.whyItExists && (
        <div className="pt-blk">
          <h4>Why it exists</h4>
          <Markdown className="pt-md">{full.whyItExists}</Markdown>
        </div>
      )}
      {(full.whenToUse || []).length > 0 && (
        <div className="pt-blk">
          <h4>Use it when…</h4>
          <ul className="pt-list">
            {full.whenToUse.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {(full.whenNotToUse || []).length > 0 && (
        <div className="pt-blk">
          <h4>Not when…</h4>
          <ul className="pt-list pt-list--no">
            {full.whenNotToUse.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {full.evolution && (
        <div className="pt-blk">
          <h4>How it escalates</h4>
          <div className="pt-evo">
            {[
              ['easy', 't-easy'],
              ['medium', 't-med'],
              ['hard', 't-hard'],
            ].map(([d, cls]) => (
              <div key={d}>
                <b className={cls}>{d.toUpperCase()}</b>
                <Markdown className="pt-md">{full.evolution[d]}</Markdown>
              </div>
            ))}
          </div>
        </div>
      )}
      {full.variations?.length > 0 && full.variations[0].description && (
        <div className="pt-blk">
          <h4>Variations</h4>
          <div className="pt-vars">
            {full.variations.map((v) => (
              <div key={v.name}>
                <b>{v.name}</b>
                <Markdown className="pt-md">{v.description}</Markdown>
              </div>
            ))}
          </div>
        </div>
      )}
      {visual && (
        <div className="pt-blk">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPlay((v) => !v)} aria-pressed={play}>
            <Icon name={play ? 'pause' : 'play'} size={15} /> {play ? 'Hide animation' : 'See it move'}
          </button>
          {play && (
            <div className="pt-visual">
              <PatternVisual pattern={full} />
            </div>
          )}
        </div>
      )}
      {full.template && (
        <div className="pt-blk">
          <CodeBlock code={full.template} title={`template · ${shortName(full.name)}`} />
        </div>
      )}
      {full.mistakes?.length > 0 && (
        <div className="pt-blk">
          <h4>Mistakes to avoid</h4>
          <ul className="pt-list pt-list--warn">
            {full.mistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PatternDetail({ pattern, st, progress }) {
  const [tpl, setTpl] = useState(false);
  const attempted = st.questions.filter((q) => progress.questions[q.id]?.status === 'attempted').length;
  return (
    <div className="pt-detail" id={`${pattern.id}-detail`}>
      <div>
        <h4>What it does</h4>
        <p className="pt-sum">{pattern.summary}</p>
        {pattern.clues?.length > 0 && (
          <>
            <h4>You’ll see</h4>
            <div className="pt-clues">
              {pattern.clues.map((c) => (
                <span key={c} className="pt-clue">
                  {c}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
      <div>
        <h4>
          Problems · {st.solved}/{st.total} solved{attempted ? ` · ${attempted} attempted` : ''}
        </h4>
        {st.questions.length ? (
          <div className="pt-exs">
            {st.questions.map((q) => {
              const status = progress.questions[q.id]?.status;
              const label = STATUS_LABEL[status] || 'To do';
              return (
                <Link key={q.id} to={`/topic/${q.topicId}/q/${q.id}`} className="pt-ex">
                  <i className={`pt-d pt-d--${status === 'solved' ? 's' : status === 'attempted' ? 'a' : 't'}`} role="img" aria-label={label} title={label} />
                  <span className="pt-ex-t">{q.title}</span>
                  <span className={`pt-ex-d ${DIFF_CLS[q.difficulty]}`} title={q.difficulty}>
                    {DIFF_LETTER[q.difficulty]}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="pt-none">No practice questions for this pattern yet.</p>
        )}
        <div className="pt-acts">
          <Link to={`/topic/${pattern.topicId}`} className="btn btn--plasma btn--sm">
            Open the lesson <Icon name="arrowRight" size={15} />
          </Link>
          <button type="button" className="btn btn--ghost btn--sm" aria-expanded={tpl} aria-controls={`${pattern.id}-tpl`} onClick={() => setTpl((v) => !v)}>
            <Icon name="code" size={15} /> Template
          </button>
          <Link to={`/topic/${pattern.topicId}#questions`} className="btn btn--ghost btn--sm">
            Practice set
          </Link>
        </div>
      </div>
      <div id={`${pattern.id}-tpl`} className="pt-tpl-wrap" hidden={!tpl}>
        {tpl && <TemplatePanel summary={pattern} />}
      </div>
    </div>
  );
}

function PatternRow({ pattern, st, progress, open, current, onToggle }) {
  const pctSolved = st.total ? Math.round((st.solved / st.total) * 100) : 0;
  return (
    <article className={`pt-row${open ? ' pt-row--open' : ''}`} id={pattern.id}>
      <h3 className="pt-row-h">
        <button type="button" className="pt-row-btn" aria-expanded={open} aria-controls={`${pattern.id}-detail`} onClick={onToggle}>
          <span className="pt-row-name">
            <b>{shortName(pattern.name)}</b>
            <span className="pt-row-sub">
              {topicById[pattern.topicId].title}
              {current && <span className="pt-cur"> · current</span>}
            </span>
          </span>
          <span className="pt-row-clues">
            {(pattern.clues || []).slice(0, 2).map((c) => (
              <span key={c} className="pt-clue">
                {c}
              </span>
            ))}
          </span>
          <span className="pt-row-pr">
            <span className="mono">
              {st.solved}/{st.total}
            </span>
            <span className="meter" aria-hidden="true">
              <i style={{ '--v': `${pctSolved}%` }} />
            </span>
            <span className="sr-only">solved</span>
          </span>
          <Icon name="chevronRight" size={18} className="pt-chev" />
        </button>
      </h3>
      {open && <PatternDetail pattern={pattern} st={st} progress={progress} />}
    </article>
  );
}

export default function PatternsPage() {
  const { progress } = useProgress();
  const location = useLocation();
  const currentId = useMemo(() => recommendations(progress).currentPattern?.id, [progress]);
  const statsOf = useMemo(() => Object.fromEntries(allPatterns.map((p) => [p.id, patternStats(p, progress)])), [progress]);
  const practised = useMemo(() => Object.values(statsOf).filter((s) => s.solved > 0).length, [statsOf]);

  const initialId = hashId(location.hash);
  const [topic, setTopic] = useState(() => topicById[allPatterns.find((p) => p.id === initialId)?.topicId]?.id || 'all');
  const [open, setOpen] = useState(() => new Set(initialId ? [initialId] : []));
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query.toLowerCase().trim());

  // /patterns#<pattern-id> (from lessons, problems, search): filter to its topic, open its row, scroll to it.
  useEffect(() => {
    const id = hashId(location.hash);
    const hp = allPatterns.find((p) => p.id === id);
    if (!hp) return undefined;
    setTopic(hp.topicId);
    setQuery('');
    setOpen((s) => new Set([...s, id]));
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' }), 80);
    return () => clearTimeout(t);
  }, [location.hash]);

  const shown = useMemo(() => allPatterns.filter((p) => (topic === 'all' || p.topicId === topic) && (!q || haystack[p.id].includes(q))), [topic, q]);

  const toggle = (id) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const railBtn = (id, label, n) => (
    <button key={id} type="button" className="pt-rail-btn" aria-current={topic === id ? 'true' : undefined} onClick={() => setTopic(id)}>
      <span>{label}</span>
      <small>{n}</small>
    </button>
  );

  return (
    <div className="page pt-page">
      <header data-guide="pt-head" className="pt-head rise">
        <div>
          <span className="eyebrow">
            <i className="pip" />
            patterns
          </span>
          <h1 className="pt-title">Pattern library</h1>
          <p className="pt-lead">Learn a pattern once, then spot it from the problem’s wording.</p>
        </div>
        <div className="pt-stats">
          <div>
            <span className="num">{allPatterns.length}</span>
            <span className="eyebrow">patterns</span>
          </div>
          <div>
            <span className="num">{practised}</span>
            <span className="eyebrow">practised</span>
          </div>
          <Link className="btn btn--plasma btn--sm" to="/finder">
            Open Pattern Finder <Icon name="target" size={15} />
          </Link>
        </div>
      </header>

      <div className="pt-layout rise" style={{ '--i': 1 }}>
        <nav data-guide="pt-rail" className="pt-rail" aria-label="Topics">
          {railBtn('all', 'All patterns', allPatterns.length)}
          {railStages.map((s) => (
            <div key={s.id} className="pt-rail-g" role="group" aria-labelledby={`pt-st-${s.id}`}>
              <span className="pt-rail-st" id={`pt-st-${s.id}`}>
                {s.title}
              </span>
              {s.topics.map((t) => railBtn(t.id, t.title, t.patterns.length))}
            </div>
          ))}
        </nav>

        <div className="pt-main">
          <div data-guide="pt-search" className="pt-search">
            <label className="search-in">
              <Icon name="search" size={17} />
              <input
                className="input"
                type="search"
                placeholder="Search patterns, clues — e.g. “sorted”, “top k”"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search patterns by name, summary, clue or topic"
              />
            </label>
            <span className="pt-count mono" aria-live="polite">
              {shown.length} pattern{shown.length === 1 ? '' : 's'}
              {topic !== 'all' ? ` in ${topicById[topic].title}` : ''}
            </span>
          </div>

          <div data-guide="pt-list" className="pt-rows">
            {shown.map((p) => (
              <PatternRow key={p.id} pattern={p} st={statsOf[p.id]} progress={progress} open={open.has(p.id)} current={p.id === currentId} onToggle={() => toggle(p.id)} />
            ))}
            {shown.length === 0 && (
              <div className="pt-empty">
                No pattern matches “{query}”{topic !== 'all' ? ` in ${topicById[topic].title}` : ''}.{' '}
                {topic !== 'all' && (
                  <button type="button" className="pt-linkbtn" onClick={() => setTopic('all')}>
                    Search all topics
                  </button>
                )}{' '}
                Or let the <Link to="/finder">Pattern Finder</Link> ask you questions.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
