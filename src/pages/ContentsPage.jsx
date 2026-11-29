import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronRight, Lock, PlayCircle, Search, X } from 'lucide-react';
import CoachTip from '../components/guide/CoachTip.jsx';
import { hasVisual } from '../components/PatternVisual.jsx';
import { TAB_META } from '../components/guide/studyLoop.js';
import { useProgress } from '../state/ProgressContext.jsx';
import { mistakeQuestions, recommendations, topicStats, topicStatus } from '../state/selectors.js';
import { allPatterns, allQuestions, companies, companiesForQuestion, companyById, companyQuestions, companyQuestionsForTopic, EVIDENCE_LEVELS, getCheckpoints, stages, toolkit, topics } from '../content/index.js';

const pad2 = (n) => String(n).padStart(2, '0');
/** 150 → "2h30", 420 → "7h", 45 → "45m" */
function fmtH(min) {
  const m = Math.round(min / 10) * 10;
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h${pad2(r)}` : `${h}h`;
}

/** Stage roll-up: { state: done|cur|part|lock, done, open, solved, total, mastery, minutes, steps } */
function stageSummary(stage, progress, currentId) {
  let done = 0;
  let open = 0;
  let solved = 0;
  let total = 0;
  let mastery = 0;
  let minutes = 0;
  let steps = 0;
  for (const t of stage.topics) {
    const st = topicStatus(t, progress);
    const s = topicStats(t, progress);
    if (st === 'completed') done++;
    if (st !== 'locked') open++;
    solved += s.solved;
    total += s.total;
    mastery += s.mastery;
    minutes += t.estMinutes || 0;
    steps += t.lesson.sections.length;
  }
  const n = stage.topics.length;
  const state = done === n ? 'done' : stage.topics.some((t) => t.id === currentId) ? 'cur' : open > 0 ? 'part' : 'lock';
  return { state, done, open, solved, total, mastery: Math.round(mastery / Math.max(1, n)), minutes, steps };
}

/** Highlights every case-insensitive occurrence of `q` in `text`. */
function Hl({ text, q }) {
  if (!q) return text;
  const lower = text.toLowerCase();
  const parts = [];
  let i = 0;
  for (let at = lower.indexOf(q); at !== -1; at = lower.indexOf(q, i)) {
    if (at > i) parts.push(text.slice(i, at));
    parts.push(<mark key={at}>{text.slice(at, at + q.length)}</mark>);
    i = at + q.length;
  }
  parts.push(text.slice(i));
  return <>{parts}</>;
}

const has = (s, q) => String(s || '').toLowerCase().includes(q);
const shortPattern = (name) => name.replace(/^.*?—\s*/, '');
const DIFF_LETTER = { Easy: 'E', Medium: 'M', Hard: 'H' };
const DIFF_CLS = { Easy: 't-easy', Medium: 't-med', Hard: 't-hard' };

// Filter facets: [URL value, label]. URL params: q, status, diff, company, has (lists are comma-separated).
const STATUS = [['todo', 'To do'], ['attempted', 'Attempted'], ['missed', 'Missed'], ['solved', 'Solved']];
const DIFFS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
const HAS = [['anim', 'Animation'], ['lesson', 'Lesson']];
const FILTER_KEYS = ['q', 'status', 'diff', 'company', 'has'];
/** question id → Set of company ids that asked it */
const COMPANIES_OF = new Map();
for (const cq of companyQuestions) if (cq.questionId) (COMPANIES_OF.get(cq.questionId) || COMPANIES_OF.set(cq.questionId, new Set()).get(cq.questionId)).add(cq.company);
const COMPANY_OPTIONS = companies.filter((c) => allQuestions.some((x) => COMPANIES_OF.get(x.id)?.has(c.id))).sort((a, b) => a.name.localeCompare(b.name));
const topicHasLesson = (t) => t.lesson.sections.length > 0;
const topicHasAnim = (t) => t.patterns.some(hasVisual);

/** Everything in the course on one page: stages → topics → lesson steps, patterns, questions, plus every other page. */
export default function ContentsPage() {
  const { progress } = useProgress();
  const { hash } = useLocation();
  const [params, setParams] = useSearchParams();
  const pick = (k, opts) => (params.get(k) || '').split(',').filter((v) => opts.some(([id]) => id === v));
  const query = params.get('q') || '';
  const fStatus = pick('status', STATUS);
  const fDiff = pick('diff', DIFFS);
  const fHas = pick('has', HAS);
  const fCompany = COMPANY_OPTIONS.some((c) => c.id === params.get('company')) ? params.get('company') : '';
  const setParam = (k, v) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (Array.isArray(v) ? v.length : v) n.set(k, Array.isArray(v) ? v.join(',') : v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );
  const toggle = (k, cur, v) => setParam(k, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
  const clearAll = () =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        FILTER_KEYS.forEach((k) => n.delete(k));
        return n;
      },
      { replace: true },
    );
  const [collapsed, setCollapsed] = useState({});
  // per-topic open state; undefined → default (closed, or open when a search hits inside it)
  const [openTopics, setOpenTopics] = useState({});
  const q = query.trim().toLowerCase();
  const probFiltering = fStatus.length > 0 || fDiff.length > 0 || !!fCompany;
  const filtering = !!q || probFiltering || fHas.length > 0;
  const currentId = recommendations(progress).current?.id;

  const totals = useMemo(
    () => ({
      steps: topics.reduce((a, t) => a + t.lesson.sections.length, 0),
      checkpoints: topics.reduce((a, t) => a + getCheckpoints(t).length, 0),
      animations: allPatterns.filter(hasVisual).length,
    }),
    [],
  );

  // A problem matches when it is in any picked status (Missed = mistakeQuestions: a failed submission, a wrong pattern guess
  // or the solution viewed before solving; it can overlap Attempted/Solved), any picked difficulty and the picked company.
  const { qMatch, counts } = useMemo(() => {
    const missed = new Set(mistakeQuestions(progress).map((x) => x.id));
    const statusIs = (x, s) => (s === 'missed' ? missed.has(x.id) : (['solved', 'attempted'].includes(progress.questions[x.id]?.status) ? progress.questions[x.id].status : 'todo') === s);
    const count = (f) => allQuestions.filter(f).length;
    return {
      qMatch: (x) => (!fStatus.length || fStatus.some((s) => statusIs(x, s))) && (!fDiff.length || fDiff.includes(x.difficulty.toLowerCase())) && (!fCompany || !!COMPANIES_OF.get(x.id)?.has(fCompany)),
      counts: {
        status: Object.fromEntries(STATUS.map(([s]) => [s, count((x) => statusIs(x, s))])),
        diff: Object.fromEntries(DIFFS.map(([d]) => [d, count((x) => x.difficulty.toLowerCase() === d)])),
        has: { anim: topics.filter(topicHasAnim).length, lesson: topics.filter(topicHasLesson).length },
      },
    };
  }, [progress, fStatus.join(), fDiff.join(), fCompany]);

  // stage id → visible topic views ({ topic, sections, patterns, questions, deep })
  const views = useMemo(() => {
    const out = new Map();
    for (const st of stages) {
      const stageHit = !!q && has(st.title, q);
      const list = [];
      for (const t of st.topics) {
        if (fHas.includes('anim') && !topicHasAnim(t)) continue;
        if (fHas.includes('lesson') && !topicHasLesson(t)) continue;
        const topicHit = !q || stageHit || [t.title, t.description, t.category].some((s) => has(s, q));
        let sections = t.lesson.sections.map((_, i) => i);
        let patterns = t.patterns;
        let questions = t.questions;
        if (fHas.includes('anim')) patterns = patterns.filter(hasVisual);
        let deep = false;
        if (q && !topicHit) {
          sections = sections.filter((i) => has(t.lesson.sections[i].title, q));
          patterns = patterns.filter((p) => has(p.name, q) || has(p.summary, q));
          questions = questions.filter((x) => has(x.title, q) || (x.tags || []).some((g) => has(g, q)));
          deep = true;
        }
        questions = questions.filter(qMatch);
        if (probFiltering && !questions.length) continue; // topics with no matching problem hide
        if (q && !topicHit && !sections.length && !patterns.length && !questions.length) continue;
        list.push({ topic: t, sections, patterns, questions, deep });
      }
      if (list.length) out.set(st.id, list);
    }
    return out;
  }, [progress, q, qMatch, probFiltering, fHas.join()]);

  // deep links: /contents#stage-<id>
  useEffect(() => {
    if (!hash) return undefined;
    const id = decodeURIComponent(hash.slice(1));
    const m = /^stage-(.+)$/.exec(id);
    if (m) setCollapsed((c) => ({ ...c, [m[1]]: false }));
    const raf = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(raf);
  }, [hash]);

  const setAll = (open) => {
    setCollapsed(Object.fromEntries(stages.map((s) => [s.id, !open])));
    setOpenTopics(Object.fromEntries(topics.map((t) => [t.id, open])));
  };
  const shown = [...views.values()].flat();
  const shownProblems = shown.reduce((a, v) => a + v.questions.length, 0);
  const label = (opts, v) => opts.find(([id]) => id === v)[1];
  const active = [
    ...(query.trim() ? [['q', `“${query.trim()}”`, () => setParam('q', '')]] : []),
    ...fStatus.map((v) => [`s-${v}`, label(STATUS, v), () => toggle('status', fStatus, v)]),
    ...fDiff.map((v) => [`d-${v}`, label(DIFFS, v), () => toggle('diff', fDiff, v)]),
    ...(fCompany ? [['co', companyById[fCompany].name, () => setParam('company', '')]] : []),
    ...fHas.map((v) => [`h-${v}`, `Has ${label(HAS, v).toLowerCase()}`, () => toggle('has', fHas, v)]),
  ];

  return (
    <div className="page cx">
      <div className="section-head cx-head rise">
        <div>
          <span className="eyebrow">
            <i className="pip" />
            Contents · everything in DSA Journey
          </span>
          <h1 className="h1 cx-title">stages → topics → lessons → problems</h1>
        </div>
        <div className="row">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAll(true)}>
            Expand all
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAll(false)}>
            Collapse all
          </button>
        </div>
      </div>
      <div data-guide="cx-totals" className="cx-tot rise" style={{ '--i': 1 }}>
        {[
          [stages.length, 'stages'],
          [topics.length, 'topics'],
          [totals.steps, 'lesson steps'],
          [totals.checkpoints, 'checkpoints'],
          [allPatterns.length, 'patterns'],
          [totals.animations, 'animated'],
          [allQuestions.length, 'problems'],
          [toolkit.length, 'toolkit structures'],
        ].map(([n, l]) => (
          <span key={l}>
            <b>{n}</b> {l}
          </span>
        ))}
      </div>

      <CoachTip id="page:contents" title="Find anything.">
        Search and filter every stage, topic, lesson step, pattern and problem below; the link keeps your filters. Press <kbd className="kbd">⌘</kbd>/<kbd className="kbd">Ctrl</kbd> <kbd className="kbd">K</kbd> anywhere to jump straight to one.
      </CoachTip>

      <div data-guide="cx-filters" className="cx-filters rise" style={{ '--i': 2 }} role="search" aria-label="Filter the contents">
        <label className="search-in">
          <Search aria-hidden="true" />
          <input className="input" type="search" placeholder="Search topics, lesson steps, patterns, questions…" aria-label="Search the contents" value={query} onChange={(e) => setParam('q', e.target.value)} />
        </label>
        <ChipRow id="cx-f-status" title="Status" opts={STATUS} on={fStatus} counts={counts.status} onToggle={(v) => toggle('status', fStatus, v)} />
        <ChipRow
          id="cx-f-diff"
          title="Difficulty"
          opts={DIFFS}
          on={fDiff}
          counts={counts.diff}
          onToggle={(v) => toggle('diff', fDiff, v)}
          lead={(v) => (
            <span className={DIFF_CLS[label(DIFFS, v)]} aria-hidden="true">
              {DIFF_LETTER[label(DIFFS, v)]}
            </span>
          )}
        />
        <div className="cx-frow">
          <label className="cx-flabel" htmlFor="cx-f-company">
            Company
          </label>
          <select id="cx-f-company" className="select cx-sel" value={fCompany} onChange={(e) => setParam('company', e.target.value)}>
            <option value="">Any company</option>
            {COMPANY_OPTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <ChipRow id="cx-f-has" title="Has" opts={HAS} on={fHas} counts={counts.has} unit="topics" onToggle={(v) => toggle('has', fHas, v)} />
        <div className="cx-active">
          <span className="cx-active-n" role="status">
            <b>{shownProblems}</b> problem{shownProblems === 1 ? '' : 's'} · <b>{shown.length}</b> topic{shown.length === 1 ? '' : 's'}
            {filtering ? ' match' : ''}
          </span>
          {active.map(([k, l, rm]) => (
            <button key={k} type="button" className="chip cx-rm" onClick={rm} aria-label={`Remove filter ${l}`}>
              {l} <X aria-hidden="true" />
            </button>
          ))}
          {active.length > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={clearAll}>
              Clear all
            </button>
          )}
        </div>
      </div>

      <div data-guide="cx-list" className="cx-list">
        {stages.map((st, si) => {
          const list = views.get(st.id);
          if (!list) return null;
          const m = stageSummary(st, progress, currentId);
          const open = filtering || collapsed[st.id] === false; // closed by default
          return (
            <section key={st.id} id={`stage-${st.id}`} className={`cx-st cx-st--${m.state}`}>
              <button type="button" className="cx-st-head" aria-expanded={open} onClick={() => setCollapsed((c) => ({ ...c, [st.id]: open }))}>
                <span className="cx-st-n">{pad2(si + 1)}</span>
                <span className="cx-st-title">
                  <span className="cx-st-h">
                    <Hl text={st.title} q={q} />
                  </span>
                  <span className="cx-st-d">{st.description}</span>
                </span>
                <span className="cx-st-sum">
                  {m.state === 'done' ? (
                    <span className="chip chip--heat">
                      {m.done} / {st.topics.length} done
                    </span>
                  ) : m.state === 'cur' ? (
                    <span className="chip chip--uv">
                      {m.done} / {st.topics.length} · {m.mastery}%
                    </span>
                  ) : m.state === 'part' ? (
                    <span className="chip chip--ice">{m.open} unlocked</span>
                  ) : (
                    <span className="chip">
                      <Lock aria-hidden="true" /> locked
                    </span>
                  )}
                  <span className="tag">{m.steps} steps</span>
                </span>
                <span className="cx-st-cnt">
                  <b>{m.solved}</b> / {m.total} solved
                  <br />
                  {fmtH(m.minutes)}
                </span>
                <ChevronRight aria-hidden="true" className="cx-chev" />
              </button>
              <Collapse open={open} className="cx-st-body">
                {list.map((v) => (
                  <TopicEntry
                    key={v.topic.id}
                    view={v}
                    q={q}
                    filtering={filtering}
                    current={v.topic.id === currentId}
                    open={openTopics[v.topic.id] ?? v.deep}
                    onToggle={(o) => setOpenTopics((s) => ({ ...s, [v.topic.id]: o }))}
                  />
                ))}
              </Collapse>
            </section>
          );
        })}
        {filtering && !views.size && <p className="cx-nohit">Nothing matches. Try another word or remove a filter.</p>}
      </div>

    </div>
  );
}

/** One labelled row of toggle chips, each with its count. */
function ChipRow({ id, title, opts, on, counts, onToggle, lead, unit = 'problems' }) {
  return (
    <div className="cx-frow" role="group" aria-labelledby={id}>
      <span className="cx-flabel" id={id}>
        {title}
      </span>
      {opts.map(([v, l]) => (
        <button key={v} type="button" className="chip" aria-pressed={on.includes(v)} onClick={() => onToggle(v)} aria-label={`${l}, ${counts[v]} ${unit}`}>
          {lead?.(v)}
          {l} <span className="cx-n">{counts[v]}</span>
        </button>
      ))}
    </div>
  );
}

/** Height-animated disclosure body (instant with reduced motion). */
function Collapse({ open, className, children }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div className={className} style={{ overflow: 'hidden' }} initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function TopicEntry({ view, q, filtering, current, open, onToggle }) {
  const { progress } = useProgress();
  const { topic: t, sections, patterns, questions } = view;
  const status = topicStatus(t, progress);
  const s = topicStats(t, progress);
  const tp = progress.topics[t.id] || {};
  const company = companyQuestionsForTopic(t.id).length;
  const animated = t.patterns.some(hasVisual);
  const cells = 10;
  const on = s.total ? Math.round((s.solved / s.total) * cells) : s.lessonCompleted ? cells : 0;
  const uvTone = current || status === 'in-progress';
  const chips = [
    ['visualize', t.patterns.filter(hasVisual).length],
    ['practice', t.questions.length],
    ['review', undefined],
    ['company', company],
    ['cheatsheet', undefined],
  ];
  const chipCls = status === 'completed' ? 'chip--solved' : s.solved > 0 || s.attempted > 0 ? 'chip--attempted' : 'chip--todo';
  return (
    <article className={`cx-tp cx-tp--${status} ${current ? 'cx-tp--cur' : ''}`} id={`contents-${t.id}`}>
      <button type="button" className="cx-tp-head" aria-expanded={open} onClick={() => onToggle(!open)}>
        <span className="cx-ix">{pad2(t.index + 1)}</span>
        <span className="cx-tt">
          <Hl text={t.title} q={q} />
          <small>
            {t.lesson.sections.length} steps · {t.patterns.length} pattern{t.patterns.length === 1 ? '' : 's'}
            {animated ? ' · ▶ animated' : ''}
            {status === 'locked' ? ' · locked' : ''}
          </small>
          {filtering && (
            <span className="cx-hit">
              {questions.length} of {t.questions.length} match
              {['Easy', 'Medium', 'Hard'].map((d) => (
                <span key={d} className={DIFF_CLS[d]}>
                  {DIFF_LETTER[d]} {questions.filter((x) => x.difficulty === d).length}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="cx-mini" style={{ '--c': uvTone ? 'var(--uv)' : undefined }} role="img" aria-label={`${s.mastery}% mastery`}>
          {Array.from({ length: cells }, (_, i) => (
            <i key={i} className={i < on ? 'on' : ''} />
          ))}
        </span>
        <span className={`chip ${chipCls}`}>
          {s.solved}/{s.total}
        </span>
        <ChevronRight aria-hidden="true" className="cx-chev" />
      </button>
      <Collapse open={open} className="cx-tp-wrap">
        <div className="cx-tp-body">
          <div className="cx-col">
            <h5>
              <span>Lesson · {t.lesson.sections.length} steps</span>
              <span>
                {s.checkpointsPassed} / {s.checkpointsTotal} checkpoints
              </span>
            </h5>
            {sections.length === 0 && <p className="cx-none">{t.lesson.sections.length ? 'Every step read.' : 'This lesson is being written.'}</p>}
            {sections.map((i) => {
              const sec = t.lesson.sections[i];
              const cur = !tp.lessonCompleted && status === 'in-progress' && i === (tp.sectionIndex || 0);
              const read = !cur && (tp.lessonCompleted || i < (tp.maxSectionIndex || 0));
              const checks = (sec.blocks || []).filter((b) => b.type === 'checkpoint').length;
              return (
                <Link key={sec.id} to={`/topic/${t.id}?s=${i}`} className={`cx-chap ${read ? 'cx-chap--done' : ''} ${cur ? 'cx-chap--cur' : ''}`} aria-current={cur ? 'step' : undefined}>
                  <span className="cx-chap-s">{i + 1}</span>
                  <span>
                    <Hl text={sec.title} q={q} />
                    {checks > 0 && (
                      <small>
                        {checks} checkpoint{checks === 1 ? '' : 's'}
                      </small>
                    )}
                  </span>
                  <span className="cx-chap-i" aria-label={read ? 'read' : cur ? 'reading' : 'not read'}>
                    {read && <Check aria-hidden="true" />}
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="cx-col">
            <h5>
              <span>
                Problems · {questions.length === t.questions.length ? t.questions.length : `${questions.length} of ${t.questions.length}`}
              </span>
              <span>
                E {s.byDiff.Easy.solved}/{s.byDiff.Easy.total} · M {s.byDiff.Medium.solved}/{s.byDiff.Medium.total} · H {s.byDiff.Hard.solved}/{s.byDiff.Hard.total}
              </span>
            </h5>
            {questions.length === 0 && <p className="cx-none">{t.questions.length ? 'Every problem solved.' : 'Questions are on their way.'}</p>}
            {questions.map((x) => {
              const st = progress.questions[x.id]?.status;
              // one tag per company (a company can have several entries for the same question)
              const cos = [...new Map(companiesForQuestion(x.id).map((c) => [c.company, c])).values()];
              return (
                <Link key={x.id} to={`/topic/${t.id}/q/${x.id}`} className={`cx-prob ${st === 'solved' ? 'cx-prob--solved' : ''}`}>
                  <i className={`cx-d cx-d--${st === 'solved' ? 's' : st === 'attempted' ? 'a' : 't'}`} aria-label={st || 'to do'} />
                  <span className="cx-prob-t">
                    <span className="cx-prob-n">
                      <Hl text={x.title} q={q} />
                    </span>
                    {cos.length > 0 && (
                      <span className="cx-cos" aria-label={`Asked at ${cos.map((c) => companyById[c.company]?.name || c.company).join(', ')}`}>
                        {cos.map((c) => (
                          <span key={c.company} className="tag cx-co" title={EVIDENCE_LEVELS[c.evidence]?.label}>
                            {companyById[c.company]?.name || c.company}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className={`cx-df ${DIFF_CLS[x.difficulty]}`} title={x.difficulty}>
                    {DIFF_LETTER[x.difficulty]}
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="cx-tp-foot">
            {patterns.length > 0 && (
              <div className="cx-chips">
                <span className="cx-k">patterns</span>
                {patterns.map((p) => (
                  <Link key={p.id} to={hasVisual(p) ? `/topic/${t.id}?tab=visualize` : `/patterns#${p.id}`} className="chip" title={p.summary}>
                    {hasVisual(p) && <PlayCircle aria-label="animated" />}
                    <Hl text={shortPattern(p.name)} q={q} />
                  </Link>
                ))}
              </div>
            )}
            <div className="cx-chips">
              <span className="cx-k">open</span>
              <Link to={`/topic/${t.id}`} className="chip chip--uv">
                <TabIcon id="learn" /> {TAB_META.learn.label}
              </Link>
              {chips
                .filter(([, n]) => n !== 0)
                .map(([id, n]) => (
                  <Link key={id} to={id === 'practice' ? `/topic/${t.id}#questions` : `/topic/${t.id}?tab=${id}`} className="chip">
                    <TabIcon id={id} /> {TAB_META[id].label}
                    {n !== undefined && <span className="cx-n">{n}</span>}
                  </Link>
                ))}
            </div>
          </div>
        </div>
      </Collapse>
    </article>
  );
}

function TabIcon({ id }) {
  const I = TAB_META[id].icon;
  return <I aria-hidden="true" />;
}
