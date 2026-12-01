/** Secțiunile Dashboard-ului */
import { useMemo, useState } from 'react';
import {
  Briefcase, CalendarClock, CaretDown, Check, Fire, FolderSimple, Pause, Play, Plus, Rows, SkipForward, Sparkle, Target, Timer, TrendDown, TrendUp, User, ArrowCounterClockwise,
} from '../components/icons';
import { Area } from '../types';
import { actions, AREA_COLOR, AREA_LABEL, newGoal, newTask, useStore } from '../store';
import { Scope, fmtSpan, goalStats, isDoneOn, occurrencesOn, overdue, scopeTasks, seriesFor, trackedInRange } from '../logic';
import { addDays, fmtShort, fromKey, todayKey, WEEKDAYS_SHORT } from '../date';
import { haptic, nav } from '../ui';
import { Check as CheckBox, Ring, shade } from '../components/ui';
import { Icon } from '../components/Icon';
import { ProjectMark } from '../components/ProjectMark';
import { AreaChart, BarChart, DonutChart } from '../components/charts';
import { useNow } from '../components/Timer';
import { MOOD_COLOR } from '../kalvin/engine';
import { kalvinPanel, useKalvin } from '../kalvin/state';
import { fmtMin, relDue, dueAt } from '../kalvin/engine';
import { pomo, phaseMinutes, remainingMs, usePomo } from '../pomodoro';
import { fmtNum } from '../components/GoalWizard';

/* ═════════ KPI + acțiuni rapide ═════════ */
export function KpiRow({ today }: { today: string }) {
  const s = useStore((s) => s);
  const occ = occurrencesOn(s.tasks, today);
  const done = occ.filter((o) => o.done).length;
  const pct = occ.length ? Math.round((done / occ.length) * 100) : 0;
  const late = overdue(s.tasks, today).length;
  const focus = trackedInRange(s.tasks, today, today);
  const goals = s.goals.filter((g) => !g.archived && !g.achievedAt);
  const gAvg = goals.length ? Math.round(goals.reduce((a, g) => a + goalStats(s, g).pct, 0) / goals.length) : null;
  const pomoCount = usePomo((p) => (p.today.date === new Date().toDateString() ? p.today.count : 0));
  const mood = MOOD_COLOR[useKalvin((k) => k.display)];
  return (
    <div className="kpis">
      <div className="kpi2">
        <Ring value={pct} size={46} stroke={5} gradient={[shade(mood, 30), mood]}><b className="kpi2-in">{pct}</b></Ring>
        <div><span>Progres azi</span><b>{done}<small>/{occ.length}</small></b></div>
      </div>
      <div className="kpi2">
        <span className="kpi2-ico" style={{ ['--ic' as string]: '#ff5b8a' }}><Timer size={20} /></span>
        <div><span>Focus azi</span><b>{focus ? fmtSpan(focus) : '0m'}</b>{pomoCount > 0 && <small className="kpi2-sub">🍅 {pomoCount}</small>}</div>
      </div>
      <div className={`kpi2 ${late ? 'bad' : ''}`}>
        <span className="kpi2-ico" style={{ ['--ic' as string]: late ? '#ff454f' : '#42f5a7' }}>{late ? <Fire size={20} /> : <Check size={20} />}</span>
        <div><span>Restante</span><b>{late}</b></div>
      </div>
      <div className="kpi2">
        <span className="kpi2-ico" style={{ ['--ic' as string]: '#a855f7' }}><Target size={20} /></span>
        <div><span>Obiective</span><b>{gAvg === null ? '—' : `${gAvg}%`}</b>{goals.length > 0 && <small className="kpi2-sub">{goals.length} active</small>}</div>
      </div>
    </div>
  );
}

export function QuickActions() {
  const items = [
    { l: 'Task nou', i: <Plus size={22} />, c: '#e6eeff', f: () => nav.open({ kind: 'task', isNew: true, task: newTask() }) },
    { l: 'Obiectiv', i: <Target size={22} />, c: '#a855f7', f: () => nav.open({ kind: 'goal', isNew: true, goal: newGoal() }) },
    { l: 'Pomodoro', i: <Timer size={22} />, c: '#ff5b8a', f: () => document.getElementById('pomodoro')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) },
    { l: 'Insights', i: <Sparkle size={22} />, c: '#42f5a7', f: () => kalvinPanel.open() },
  ];
  return (
    <div className="qactions">
      {items.map((x) => (
        <button key={x.l} type="button" className="qaction" style={{ ['--ic' as string]: x.c }} onClick={() => { haptic(); x.f(); }}>
          <span>{x.i}</span>
          {x.l}
        </button>
      ))}
    </div>
  );
}

/* ═════════ Work / Personal ═════════ */
export function AreaSplit({ today }: { today: string }) {
  const s = useStore((s) => s);
  return (
    <div className="area-split">
      {(['work', 'personal'] as Area[]).map((a) => {
        const occ = occurrencesOn(s.tasks, today, a);
        const done = occ.filter((o) => o.done).length;
        const late = overdue(s.tasks, today, a);
        const open = [...late.map((t) => ({ task: t, date: t.date, late: true })), ...occ.filter((o) => !o.done).map((o) => ({ task: o.task, date: today, late: false }))];
        const projects = s.projects.filter((p) => p.area === a && !p.archived).length;
        const goals = s.goals.filter((g) => g.area === a && !g.archived && !g.achievedAt).length;
        const pct = occ.length ? Math.round((done / occ.length) * 100) : 0;
        const c = AREA_COLOR[a];
        return (
          <div key={a} className="area-card" style={{ ['--ac' as string]: c }}>
            <div className="area-head">
              <span className="area-ico">{a === 'work' ? <Briefcase size={18} /> : <User size={18} />}</span>
              <div className="grow">
                <b>{AREA_LABEL[a]}</b>
                <small>{done}/{occ.length} azi{late.length ? ` · ${late.length} restante` : ''}</small>
              </div>
              <Ring value={pct} size={42} stroke={4} color={c}><span className="tiny">{pct}%</span></Ring>
            </div>
            <div className="area-list">
              {open.slice(0, 4).map(({ task, date, late: l }) => (
                <div key={task.id} className="area-item" onClick={() => nav.open({ kind: 'task', task, isNew: false })}>
                  <CheckBox on={isDoneOn(task, date)} size={20} color={c} onToggle={() => actions.toggleTask(task.id, date)} />
                  <span className="grow ellipsis">{task.title}</span>
                  {l ? <small className="bad">restant</small> : task.time ? <small>{task.time}</small> : null}
                </div>
              ))}
              {open.length === 0 && <div className="area-empty">{occ.length ? 'Totul bifat ✓' : 'Nimic planificat azi'}</div>}
              {open.length > 4 && <div className="area-more">+{open.length - 4} în listă</div>}
            </div>
            <div className="area-foot">
              <span><FolderSimple size={13} /> {projects} proiecte</span>
              <span><Target size={13} /> {goals} obiective</span>
              <button type="button" onClick={() => nav.open({ kind: 'task', isNew: true, task: newTask({ area: a }) })}><Plus size={14} /> Task</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ═════════ Pomodoro ═════════ */
export function PomodoroCard({ today }: { today: string }) {
  const p = usePomo((x) => x);
  const running = !!p.endsAt;
  const now = useNow(running, 500);
  const tasks = useStore((s) => occurrencesOn(s.tasks, today).filter((o) => !o.done).map((o) => o.task));
  const task = useStore((s) => s.tasks.find((t) => t.id === p.taskId));
  const left = remainingMs(p, now);
  const phase = p.phase === 'idle' ? 'focus' : p.phase;
  const total = phaseMinutes(phase, p) * 60000;
  const pct = p.phase === 'idle' ? 0 : Math.round(((total - left) / total) * 100);
  const color = phase === 'focus' ? '#ff5b8a' : '#75d7ff';
  const mm = String(Math.floor(left / 60000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  const label = p.phase === 'idle' ? 'Gata de focus' : p.phase === 'focus' ? 'Focus' : p.phase === 'short' ? 'Pauză scurtă' : 'Pauză lungă';
  return (
    <div className="dcard pomo" id="pomodoro" style={{ ['--pc' as string]: color }}>
      <div className="dcard-h">
        <span className="dcard-t"><Timer size={16} /> Pomodoro</span>
        <span className="tiny faint">sesiunea {(p.round % 4) + 1}/4</span>
      </div>
      <div className="pomo-body">
        <Ring value={pct} size={148} stroke={8} gradient={[shade(color, 35), color]}>
          <div>
            <div className="pomo-time">{mm}:{ss}</div>
            <div className="tiny" style={{ color }}>{label}</div>
          </div>
        </Ring>
        <div className="pomo-side">
          <div className="pomo-dots">{[0, 1, 2, 3].map((i) => <i key={i} className={i < p.round % 4 || (p.round > 0 && p.round % 4 === 0 && p.phase === 'long') ? 'on' : ''} />)}</div>
          <label className="pomo-task">
            <span>Lucrez la</span>
            <select value={p.taskId || ''} onChange={(e) => pomo.setTask(e.target.value || null)} disabled={running && p.phase === 'focus'}>
              <option value="">Fără task</option>
              {task && !tasks.some((t) => t.id === task.id) && <option value={task.id}>{task.title}</option>}
              {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <CaretDown size={14} />
          </label>
          <div className="pomo-dur">
            {[15, 25, 45, 50].map((m) => (
              <button key={m} type="button" className={p.focusMin === m ? 'on' : ''} disabled={p.phase !== 'idle'} onClick={() => pomo.setDurations({ focusMin: m, shortMin: m >= 45 ? 10 : 5, longMin: m >= 45 ? 20 : 15 })}>{m}′</button>
            ))}
          </div>
        </div>
      </div>
      <div className="pomo-ctrl">
        <button type="button" className="icon-btn" aria-label="Resetează" onClick={() => pomo.reset()} disabled={p.phase === 'idle'}><ArrowCounterClockwise size={18} /></button>
        <button
          type="button"
          className="pomo-main"
          onClick={() => {
            haptic(14);
            if (running) pomo.pause();
            else if (p.pausedLeft !== null) pomo.resume();
            else pomo.start();
          }}
        >
          {running ? <><Pause size={18} fill="currentColor" /> Pauză</> : <><Play size={18} fill="currentColor" /> {p.pausedLeft !== null ? 'Continuă' : p.phase === 'idle' ? 'Start focus' : 'Start'}</>}
        </button>
        <button type="button" className="icon-btn" aria-label="Sari peste" onClick={() => pomo.skip()} disabled={p.phase === 'idle'}><SkipForward size={18} /></button>
      </div>
    </div>
  );
}

/* ═════════ Obiective ═════════ */
export function GoalsCard() {
  const s = useStore((s) => s);
  const goals = s.goals.filter((g) => !g.archived).map((g) => ({ g, st: goalStats(s, g) })).sort((a, b) => Number(a.st.achieved) - Number(b.st.achieved) || (a.g.deadline || '9') .localeCompare(b.g.deadline || '9'));
  const PACE: Record<string, [string, string]> = { ahead: ['Înainte', '#42f5a7'], on: ['La timp', '#75d7ff'], behind: ['În urmă', '#ff454f'] };
  return (
    <div className="dcard">
      <div className="dcard-h">
        <span className="dcard-t"><Target size={16} /> Obiective</span>
        <button type="button" className="dcard-link" onClick={() => nav.open({ kind: 'goal', isNew: true, goal: newGoal() })}><Plus size={14} /> Nou</button>
      </div>
      {goals.length === 0 ? (
        <button type="button" className="goal-empty" onClick={() => nav.open({ kind: 'goal', isNew: true, goal: newGoal() })}>
          <Target size={26} />
          <b>Setează primul obiectiv SMART</b>
          <span>Îl urmărești aici în procente, cu ritm și timp.</span>
        </button>
      ) : (
        <div className="goal-strip">
          {goals.map(({ g, st }) => {
            const next = st.actions.filter((a) => a.fraction < 1).sort((a, b) => b.weight - a.weight)[0];
            const pace = st.pace ? PACE[st.pace] : null;
            return (
              <button key={g.id} type="button" className="goal-mini" style={{ ['--hc' as string]: g.color }} onClick={() => { nav.tab('goals'); nav.push({ name: 'goal', id: g.id }); }}>
                <div className="row" style={{ gap: 10 }}>
                  <Ring value={st.pct} size={48} stroke={5} gradient={[shade(g.color, 30), g.color]}><span className="tiny" style={{ fontWeight: 600 }}>{st.pct}%</span></Ring>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <b className="ellipsis" style={{ display: 'block' }}>{g.title}</b>
                    <small className="faint">
                      {st.achieved ? 'Atins 🏆' : g.metric ? `${fmtNum(g.metric.log[g.metric.log.length - 1]?.value ?? g.metric.start)} / ${fmtNum(g.metric.target)} ${g.metric.unit}` : `${st.done}/${st.total} acțiuni`}
                    </small>
                  </div>
                </div>
                <div className="goal-mini-foot">
                  {pace && !st.achieved && <span style={{ color: pace[1] }}>● {pace[0]}</span>}
                  {st.remainingMs !== null && !st.achieved && <span>{st.remainingMs < 0 ? 'depășit' : `${Math.ceil(st.remainingMs / 86400000)}z`}</span>}
                </div>
                {next && !st.achieved && <div className="goal-mini-next ellipsis">→ {next.task.title}</div>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═════════ Analytics ═════════ */
type RangeKey = '7' | '14' | '30' | '90';

export function AnalyticsCard() {
  const s = useStore((s) => s);
  const [scope, setScope] = useState<Scope>({ kind: 'all' });
  const [rng, setRng] = useState<RangeKey>('14');
  const [metric, setMetric] = useState<'done' | 'focus' | 'rate'>('done');
  const today = todayKey();
  const n = +rng;
  const from = addDays(today, -(n - 1));
  const tasks = useMemo(() => scopeTasks(s, scope), [s, scope]);
  const series = useMemo(() => seriesFor(tasks, from, today), [tasks, from, today]);
  const prev = useMemo(() => seriesFor(tasks, addDays(from, -n), addDays(from, -1)), [tasks, from, n]);
  const sum = (a: typeof series, k: 'done' | 'planned' | 'focus') => a.reduce((x, p) => x + p[k], 0);
  const done = sum(series, 'done');
  const planned = sum(series, 'planned');
  const focus = sum(series, 'focus');
  const prevDone = sum(prev, 'done');
  const trend = prevDone ? Math.round(((done - prevDone) / prevDone) * 100) : null;
  const rate = planned ? Math.min(100, Math.round((done / planned) * 100)) : null;
  const best = series.reduce((b, p) => (p.done > b.done ? p : b), series[0]);
  const labels = series.map((p) => (n <= 7 ? WEEKDAYS_SHORT[fromKey(p.date).getDay()] : String(fromKey(p.date).getDate())));
  const mood = MOOD_COLOR[useKalvin((k) => k.display)];

  const scopeColor =
    scope.kind === 'area' ? AREA_COLOR[scope.area]
      : scope.kind === 'goal' ? s.goals.find((g) => g.id === scope.id)?.color
        : scope.kind === 'project' ? s.projects.find((p) => p.id === scope.id)?.color
          : mood;
  const color = scopeColor || mood;

  // breakdown pe categorii (bifate în interval)
  const catMap = new Map<string | null, number>();
  for (const t of tasks) {
    const c = t.repeat === 'none' ? (t.status === 'done' && t.completedAt && keyOf(t.completedAt) >= from ? 1 : 0) : t.doneDates.filter((d) => d >= from).length;
    if (c) catMap.set(t.categoryId, (catMap.get(t.categoryId) || 0) + c);
  }
  const cats = [...catMap.entries()].map(([id, v]) => {
    const c = s.categories.find((x) => x.id === id);
    return { label: c?.name || 'Fără categorie', color: c?.color || '#8b93a7', value: v };
  }).sort((a, b) => b.value - a.value).slice(0, 5);

  const goal = scope.kind === 'goal' ? s.goals.find((g) => g.id === scope.id) : undefined;
  const gst = goal ? goalStats(s, goal) : null;

  const scopeOptions: { v: string; l: string }[] = [
    { v: 'all', l: 'Toate' },
    { v: 'area:work', l: 'Work' },
    { v: 'area:personal', l: 'Personal' },
    ...s.goals.filter((g) => !g.archived).map((g) => ({ v: `goal:${g.id}`, l: `🎯 ${g.title}` })),
    ...s.projects.filter((p) => !p.archived).map((p) => ({ v: `project:${p.id}`, l: `📁 ${p.name}` })),
  ];
  const scopeValue = scope.kind === 'all' ? 'all' : scope.kind === 'area' ? `area:${scope.area}` : `${scope.kind}:${scope.id}`;

  return (
    <div className="dcard analytics" style={{ ['--hc' as string]: color }}>
      <div className="dcard-h">
        <span className="dcard-t"><TrendUp size={16} /> Evoluție</span>
        <div className="seg-mini">
          {(['7', '14', '30', '90'] as RangeKey[]).map((r) => <button key={r} type="button" className={rng === r ? 'on' : ''} onClick={() => setRng(r)}>{r}z</button>)}
        </div>
      </div>
      <div className="an-filters">
        <label className="an-select">
          <select
            value={scopeValue}
            onChange={(e) => {
              const [k, id] = e.target.value.split(':');
              setScope(k === 'all' ? { kind: 'all' } : k === 'area' ? { kind: 'area', area: id as Area } : { kind: k as 'goal' | 'project', id });
            }}
          >
            {scopeOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
          <CaretDown size={14} />
        </label>
        <div className="seg-mini">
          <button type="button" className={metric === 'done' ? 'on' : ''} onClick={() => setMetric('done')}>Bifate</button>
          <button type="button" className={metric === 'focus' ? 'on' : ''} onClick={() => setMetric('focus')}>Focus</button>
          <button type="button" className={metric === 'rate' ? 'on' : ''} onClick={() => setMetric('rate')}>Rată</button>
        </div>
      </div>

      <div className="an-kpis">
        <div><span>Bifate</span><b>{done}</b>{trend !== null && <em className={trend >= 0 ? 'up' : 'down'}>{trend >= 0 ? <TrendUp size={12} /> : <TrendDown size={12} />}{trend > 0 ? '+' : ''}{trend}%</em>}</div>
        <div><span>Finalizare</span><b>{rate === null ? '—' : `${rate}%`}</b><em className="muted-e">{done}/{planned}</em></div>
        <div><span>Focus</span><b>{fmtMin(focus)}</b><em className="muted-e">{n}z</em></div>
        <div><span>Cea mai bună zi</span><b className="small-b">{best && best.done ? fmtShort(best.date) : '—'}</b><em className="muted-e">{best?.done || 0} bifate</em></div>
      </div>

      {metric === 'done' && (
        <AreaChart
          labels={labels}
          series={[
            { values: series.map((p) => p.done), color, label: 'Bifate' },
            { values: series.map((p) => p.planned), color: '#8b93a7', label: 'Planificate', dashed: true },
          ]}
        />
      )}
      {metric === 'focus' && <BarChart values={series.map((p) => p.focus)} labels={labels} color={color} height={150} highlight={series.length - 1} format={(v) => fmtMin(v)} />}
      {metric === 'rate' && (
        <AreaChart labels={labels} series={[{ values: series.map((p) => (p.planned ? Math.min(100, Math.round((p.done / p.planned) * 100)) : 0)), color, label: 'Finalizare' }]} format={(v) => `${v}%`} />
      )}

      <div className="an-bottom">
        <div className="an-donut">
          <DonutChart
            size={120}
            parts={cats.length ? cats : [{ label: '—', value: 0, color: '#555' }]}
            center={<><b>{done}</b><small>bifate</small></>}
          />
          <div className="an-legend">
            {cats.length ? cats.map((c) => <span key={c.label}><i style={{ background: c.color }} />{c.label}<b>{c.value}</b></span>) : <span className="faint">Încă nimic bifat în interval.</span>}
          </div>
        </div>
        {gst && goal && (
          <div className="an-goal">
            <div className="prop-group-title" style={{ margin: '0 0 8px' }}>Obiectiv</div>
            <div className="row" style={{ gap: 12 }}>
              <Ring value={gst.pct} size={64} stroke={6} gradient={[shade(goal.color, 30), goal.color]}><b>{gst.pct}%</b></Ring>
              <div className="small" style={{ lineHeight: 1.5 }}>
                <div>Plan: <b>{gst.expectedPct ?? '—'}%</b></div>
                <div>Lucrat: <b>{fmtSpan(gst.trackedMs)}</b></div>
                <div>Timp scurs: <b>{fmtSpan(gst.elapsedMs)}</b></div>
              </div>
            </div>
          </div>
        )}
        {scope.kind === 'project' && (() => {
          const p = s.projects.find((x) => x.id === scope.id);
          if (!p) return null;
          const open = tasks.filter((t) => t.repeat === 'none' && t.status !== 'done').length;
          return (
            <div className="an-goal">
              <div className="prop-group-title" style={{ margin: '0 0 8px' }}>Proiect</div>
              <div className="row" style={{ gap: 12 }}>
                <ProjectMark p={p} size={48} />
                <div className="small" style={{ lineHeight: 1.5 }}>
                  <div><b>{p.name}</b></div>
                  <div>{open} deschise · {tasks.length - open} gata</div>
                  <div>Lucrat: <b>{fmtSpan(trackedInRange(tasks, from, today))}</b></div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

function keyOf(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ═════════ Termene următoare ═════════ */
export function UpcomingCard({ today }: { today: string }) {
  const s = useStore((s) => s);
  const limit = addDays(today, 7);
  const items = s.tasks
    .filter((t) => t.repeat === 'none' && t.status !== 'done' && t.date && t.date >= today && t.date <= limit && (t.priority >= 1 || t.goalId || t.time))
    .sort((a, b) => dueAt(a)! - dueAt(b)!)
    .slice(0, 6);
  const goalDl = s.goals.filter((g) => !g.archived && !g.achievedAt && g.deadline && g.deadline >= today && g.deadline <= addDays(today, 30));
  const now = Date.now();
  return (
    <div className="dcard">
      <div className="dcard-h">
        <span className="dcard-t"><CalendarClock size={16} /> Termene următoare</span>
        <button type="button" className="dcard-link" onClick={() => nav.tab('calendar')}><Rows size={14} /> Calendar</button>
      </div>
      <div className="upcoming">
        {items.map((t) => {
          const due = dueAt(t)!;
          const hrs = (due - now) / 3600000;
          const proj = t.projectId ? s.projects.find((p) => p.id === t.projectId) : undefined;
          return (
            <button key={t.id} type="button" className={`up-item ${hrs < 24 ? 'soon' : ''}`} onClick={() => nav.open({ kind: 'task', task: t, isNew: false })}>
              <span className="up-date"><b>{fromKey(t.date!).getDate()}</b><small>{WEEKDAYS_SHORT[fromKey(t.date!).getDay()]}</small></span>
              <span className="grow" style={{ minWidth: 0 }}>
                <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{t.title}</span>
                <small className="faint">{t.time ? `${t.time} · ` : ''}{proj ? proj.name : AREA_LABEL[t.area]}</small>
              </span>
              <small className="up-rel">{relDue(due, now)}</small>
            </button>
          );
        })}
        {goalDl.map((g) => (
          <button key={g.id} type="button" className="up-item goal" style={{ ['--hc' as string]: g.color }} onClick={() => { nav.tab('goals'); nav.push({ name: 'goal', id: g.id }); }}>
            <span className="up-date" style={{ color: g.color }}><Icon name={g.icon} size={18} /></span>
            <span className="grow" style={{ minWidth: 0 }}>
              <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{g.title}</span>
              <small className="faint">termen obiectiv · {fmtShort(g.deadline!)}</small>
            </span>
          </button>
        ))}
        {items.length === 0 && goalDl.length === 0 && <div className="area-empty">Niciun termen important în următoarele 7 zile.</div>}
      </div>
    </div>
  );
}
