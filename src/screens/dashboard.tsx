/** Secțiunile Dashboard-ului */
import { useMemo, useState } from 'react';
import {
  Briefcase, CalendarClock, CaretDown, CaretLeft, CaretRight, Check, Fire, FolderSimple, Pause, Play, Plus, Rows, SkipForward, Sparkle, Target, Timer, TrendDown, TrendUp, User, ArrowCounterClockwise,
} from '../components/icons';
import { Area, Task } from '../types';
import { SubtaskLine } from '../components/SubtaskLine';
import { actions, AREA_COLOR, AREA_LABEL, newGoal, newTask, useStore } from '../store';
import { Scope, fmtSpan, goalStats, isDoneOn, isRunning, occurrencesOn, overdue, runningSub, scopeTasks, seriesFor, trackedInRange, trackedMs } from '../logic';
import { addDays, fmtShort, fromKey, startOfWeek, todayKey, WEEKDAYS_SHORT } from '../date';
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
    { l: 'Task nou', i: <Plus size={22} />, c: 'var(--text)', f: () => nav.open({ kind: 'task', isNew: true, task: newTask() }) },
    { l: 'Obiectiv', i: <Target size={22} />, c: '#a855f7', f: () => nav.open({ kind: 'goal', isNew: true, goal: newGoal() }) },
    { l: 'Pomodoro', i: <Timer size={22} />, c: '#ff5b8a', f: () => document.getElementById('pomodoro')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) },
    { l: 'Insights', i: <Sparkle size={22} />, c: '#42f5a7', f: () => kalvinPanel.open() },
    { l: 'Istoric', i: <Check size={22} />, c: '#75d7ff', f: () => nav.push({ name: 'history' }) },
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

/* ═════════ Work / Personal — pe zi, cu navigare ═════════ */
export function AreaSplit({ today }: { today: string }) {
  return (
    <div className="area-split">
      <AreaDay area="work" today={today} />
      <AreaDay area="personal" today={today} />
    </div>
  );
}

export function AreaDay({ area: a, today }: { area: Area; today: string }) {
  const s = useStore((s) => s);
  const [day, setDay] = useState(today);
  const [showDone, setShowDone] = useState(false);
  const anyRunning = s.tasks.some((t) => isRunning(t));
  const now = useNow(anyRunning);
  const isToday = day === today;
  const occ = occurrencesOn(s.tasks, day, a);
  const done = occ.filter((o) => o.done).length;
  const late = isToday ? overdue(s.tasks, today, a) : [];
  const seen = new Set<string>();
  const items: { task: Task; date: string | null; late: boolean; done: boolean }[] = [];
  const push = (task: Task, date: string | null, l: boolean) => {
    if (seen.has(task.id)) return;
    seen.add(task.id);
    items.push({ task, date, late: l, done: isDoneOn(task, date) });
  };
  if (isToday) s.tasks.filter((t) => t.area === a && isRunning(t)).forEach((t) => push(t, t.repeat === 'none' ? t.date : today, false));
  late.forEach((t) => push(t, t.date, true));
  occ.forEach((o) => push(o.task, day, false));
  s.tasks
    .filter((t) => t.area === a && t.subtasks.some((st) => st.date === day || (isToday && st.date && st.date < today && !st.done)))
    .forEach((t) => push(t, t.repeat === 'none' ? t.date : day, false));
  const todo = items.filter((x) => !x.done);
  const finished = items.filter((x) => x.done);
  const subsAll = items.flatMap((x) => x.task.subtasks.filter((st) => st.date === day));
  const subsDone = subsAll.filter((st) => st.done).length;
  const pct = occ.length ? Math.round((done / occ.length) * 100) : 0;
  const focus = trackedInRange(s.tasks.filter((t) => t.area === a), day, day, 'all', now);
  const c = AREA_COLOR[a];
  const label = isToday ? 'Azi' : day === addDays(today, 1) ? 'Mâine' : day === addDays(today, -1) ? 'Ieri' : `${WEEKDAYS_SHORT[fromKey(day).getDay()]} ${fmtShort(day)}`;
  return (
    <div className={`area-card area-${a}`} style={{ ['--ac' as string]: c }}>
      <div className="area-head">
        <span className="area-ico">{a === 'work' ? <Briefcase size={18} /> : <User size={18} />}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          <b>{AREA_LABEL[a]}</b>
          <small>
            {done}/{occ.length} taskuri{subsAll.length ? ` · ${subsDone}/${subsAll.length} subtaskuri` : ''}{late.length ? ` · ${late.length} restante` : ''}{focus > 0 ? ` · ${fmtSpan(focus)} lucrat` : ''}
          </small>
        </div>
        <div className="day-nav">
          <button type="button" onClick={() => setDay(addDays(day, -1))} aria-label="Ziua anterioară"><CaretLeft size={15} /></button>
          <button type="button" className={`day-lbl ${isToday ? '' : 'off'}`} onClick={() => setDay(today)} title="Înapoi la azi">{label}</button>
          <button type="button" onClick={() => setDay(addDays(day, 1))} aria-label="Ziua următoare"><CaretRight size={15} /></button>
        </div>
        <Ring value={pct} size={42} stroke={4} color={c}><span className="tiny">{pct}%</span></Ring>
      </div>
      <div className="area-list">
        {todo.map(({ task, date, late: l }) => <AreaTask key={task.id} task={task} date={date} late={l} color={c} now={now} day={day} />)}
        {items.length === 0 && <div className="area-empty">Nimic planificat {isToday ? 'azi' : label.toLowerCase().startsWith('mâine') ? 'mâine' : 'în această zi'}.</div>}
        {todo.length === 0 && finished.length > 0 && <div className="area-empty">Totul bifat ✓</div>}
        {finished.length > 0 && (
          <>
            <button type="button" className="area-done-toggle" onClick={() => setShowDone(!showDone)}>
              <Check size={13} /> Făcute · {finished.length} {showDone ? '▴' : '▾'}
            </button>
            {showDone && finished.map(({ task, date }) => <AreaTask key={task.id} task={task} date={date} late={false} color={c} now={now} day={day} />)}
            {showDone && <button type="button" className="area-done-toggle" onClick={() => nav.push({ name: 'history' })}>Tot istoricul →</button>}
          </>
        )}
      </div>
      <div className="area-foot">
        <span><FolderSimple size={13} /> {s.projects.filter((p) => p.area === a && !p.archived).length} proiecte</span>
        <span><Target size={13} /> {s.goals.filter((g) => g.area === a && !g.archived && !g.achievedAt).length} obiective</span>
        <button type="button" onClick={() => nav.open({ kind: 'task', isNew: true, task: newTask({ area: a, date: day }) })}><Plus size={14} /> Task {isToday ? '' : label.toLowerCase()}</button>
      </div>
    </div>
  );
}

/** Un task în cardul Work/Personal: proiect, titlu, timp, subtaskurile deschise */
function AreaTask({ task, date, late, color, now, day }: { task: Task; date: string | null; late: boolean; color: string; now: number; day: string }) {
  const project = useStore((s) => (task.projectId ? s.projects.find((p) => p.id === task.projectId) : undefined));
  const goal = useStore((s) => (task.goalId ? s.goals.find((g) => g.id === task.goalId) : undefined));
  const running = isRunning(task);
  const sub = runningSub(task);
  const ms = trackedMs(task, now);
  const tdone = isDoneOn(task, date);
  // doar subtaskurile planificate în ziua selectată (+ restante dacă e azi, + cel care rulează)
  const isTodayView = day === todayKey();
  const dayAll = task.subtasks.filter((st) => st.date === day || (isTodayView && !!st.date && st.date < day && !st.done) || st.timeLog?.some((e) => e.e === null));
  const open = dayAll;
  const subDone = task.subtasks.filter((st) => st.done).length;
  const daySubDone = dayAll.filter((st) => st.done).length;
  const undated = task.subtasks.filter((st) => !st.date && !st.done).length;
  const shown = open
    .slice()
    .sort((x, y) => Number(!!y.timeLog?.some((e) => e.e === null)) - Number(!!x.timeLog?.some((e) => e.e === null)) || Number(x.done) - Number(y.done) || (x.date || '9').localeCompare(y.date || '9'))
    .slice(0, 8);
  const accent = project?.color || color;
  return (
    <div className={`atask ${running ? 'running' : ''} ${tdone ? 'tdone' : ''}`} style={{ ['--tc' as string]: accent }}>
      <div className="atask-top" onClick={() => nav.open({ kind: 'task', task, isNew: false })}>
        <CheckBox on={tdone} size={21} color={accent} onToggle={() => actions.toggleTask(task.id, date)} />
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="atask-ctx">
            {project ? (
              <span className="atask-proj"><ProjectMark p={project} size={14} /> {project.name}</span>
            ) : goal ? (
              <span className="atask-proj" style={{ color: goal.color }}><Icon name={goal.icon} size={12} /> {goal.title}</span>
            ) : (
              <span className="atask-proj faint">Fără proiect</span>
            )}
            {late && <span className="atask-late">restant</span>}
            {!late && task.time && <span className="atask-time">{task.time}</span>}
          </div>
          <div className="atask-title ellipsis">{task.title}</div>
          {running && <div className="atask-now">● Lucrezi acum{sub ? ` la „${sub.title}”` : ''}</div>}
        </div>
        <button
          type="button"
          className={`atask-timer ${running ? 'on' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            haptic(12);
            running ? actions.stopTimer(task.id) : actions.startTimer(task.id);
          }}
          aria-label={running ? 'Oprește' : 'Pornește cronometrul'}
        >
          {running ? <><span>{fmtSpan(ms, true)}</span><Pause size={11} fill="currentColor" /></> : <>{ms > 0 && <span>{fmtSpan(ms)}</span>}<Play size={11} fill="currentColor" /></>}
        </button>
      </div>
      {task.subtasks.length > 0 && (dayAll.length > 0 || undated > 0) && (
        <div className="atask-subs">
          <div className="atask-subbar">
            <span className="atask-track"><i style={{ width: `${dayAll.length ? (daySubDone / dayAll.length) * 100 : 0}%`, background: accent }} /></span>
            <span>{dayAll.length ? `${daySubDone}/${dayAll.length} ${isTodayView ? 'azi' : 'în ziua asta'}` : 'nimic planificat în ziua asta'} · {subDone}/{task.subtasks.length} total{undated ? ` · ${undated} fără dată` : ''}</span>
          </div>
          {shown.map((st) => (
            <SubtaskLine
              key={st.id}
              st={st}
              taskId={task.id}
              color={accent}
              editable={false}
              onToggle={() => actions.toggleSubtask(task.id, st.id)}
              onChange={(p) => actions.updateSubtask(task.id, st.id, p)}
              onDelete={() => actions.deleteSubtask(task.id, st.id)}
            />
          ))}
          {open.length > shown.length && <button type="button" className="area-more" style={{ paddingLeft: 30 }} onClick={() => nav.open({ kind: 'task', task, isNew: false })}>+{open.length - shown.length} subtaskuri</button>}
        </div>
      )}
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
          : scope.kind === 'tag' ? s.categories.find((c) => c.id === scope.id)?.color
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
    ...s.categories.filter((c) => !c.parentId).flatMap((c) => [c, ...s.categories.filter((k) => k.parentId === c.id)]).map((c) => ({ v: `tag:${c.id}`, l: `🏷 ${c.parentId ? '   ' + (s.categories.find((x) => x.id === c.parentId)?.name || '') + ' › ' : ''}${c.name}` })),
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
              setScope(k === 'all' ? { kind: 'all' } : k === 'area' ? { kind: 'area', area: id as Area } : { kind: k as 'goal' | 'project' | 'tag', id });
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

/* ═════════ Timp pe taguri (cu comparație față de perioada anterioară) ═════════ */
export function TagTimeCard() {
  const s = useStore((s) => s);
  const [rng, setRng] = useState<'7' | '30' | '90'>('7');
  const [open, setOpen] = useState<string | null>(null);
  const n = +rng;
  const today = todayKey();
  const from = addDays(today, -(n - 1));
  const pFrom = addDays(from, -n);
  const pTo = addDays(from, -1);
  const cats = s.categories;
  const roots = cats.filter((c) => !c.parentId);
  const doneIn = (ts: Task[], a: string, b: string) =>
    ts.reduce((acc, t) => acc + (t.repeat === 'none' ? (t.status === 'done' && t.completedAt && keyOf(t.completedAt) >= a && keyOf(t.completedAt) <= b ? 1 : 0) : t.doneDates.filter((d) => d >= a && d <= b).length), 0);
  const stat = (ids: (string | null)[]) => {
    const ts = s.tasks.filter((t) => ids.includes(t.categoryId));
    const cur = trackedInRange(ts, from, today);
    const prev = trackedInRange(ts, pFrom, pTo);
    return { cur, prev, done: doneIn(ts, from, today), avg: 0 };
  };
  const rows = [
    ...roots.map((r) => {
      const kids = cats.filter((c) => c.parentId === r.id);
      const st = stat([r.id, ...kids.map((k) => k.id)]);
      return { id: r.id, name: r.name, color: r.color, icon: r.icon, ...st, kids: kids.map((k) => ({ id: k.id, name: k.name, color: k.color, ...stat([k.id]) })) };
    }),
    { id: 'none', name: 'Fără tag', color: '#8b93a7', icon: 'tag', ...stat([null]), kids: [] as { id: string; name: string; color: string; cur: number; prev: number; done: number }[] },
  ].filter((r) => r.cur > 0 || r.prev > 0 || r.done > 0);
  rows.sort((a, b) => b.cur - a.cur);
  const max = Math.max(1, ...rows.map((r) => Math.max(r.cur, r.prev)));
  const total = rows.reduce((a, r) => a + r.cur, 0);
  const totalPrev = rows.reduce((a, r) => a + r.prev, 0);
  const delta = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);
  const D = ({ cur, prev }: { cur: number; prev: number }) => {
    const d = delta(cur, prev);
    if (d === null) return cur ? <em className="tt-delta new">nou</em> : null;
    return <em className={`tt-delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}`}>{d > 0 ? '▲' : d < 0 ? '▼' : '='} {Math.abs(d)}%</em>;
  };
  return (
    <div className="dcard">
      <div className="dcard-h">
        <span className="dcard-t"><Timer size={16} /> Timp pe taguri</span>
        <div className="seg-mini">
          {(['7', '30', '90'] as const).map((r) => <button key={r} type="button" className={rng === r ? 'on' : ''} onClick={() => setRng(r)}>{r}z</button>)}
        </div>
      </div>
      <div className="tt-sum">
        <div><span>Total lucrat</span><b>{fmtSpan(total)}</b><D cur={total} prev={totalPrev} /></div>
        <div><span>Perioada anterioară</span><b className="faint-b">{fmtSpan(totalPrev)}</b></div>
      </div>
      {rows.length === 0 && <div className="area-empty">Pune taguri pe taskuri și pornește cronometrul ca să vezi unde merge timpul.</div>}
      <div className="tt-list">
        {rows.map((r) => (
          <div key={r.id} className="tt-row" style={{ ['--tg' as string]: r.color }}>
            <button type="button" className="tt-head" onClick={() => setOpen(open === r.id ? null : r.id)} disabled={!r.kids.length}>
              <span className="tp-ico"><Icon name={r.icon} size={15} /></span>
              <span className="grow ellipsis">{r.name}{r.kids.length > 0 && <small className="faint"> · {r.kids.length} subtaguri</small>}</span>
              <b>{fmtSpan(r.cur)}</b>
              <D cur={r.cur} prev={r.prev} />
            </button>
            <div className="tt-bars">
              <i className="cur" style={{ width: `${(r.cur / max) * 100}%` }} />
              <i className="prev" style={{ width: `${(r.prev / max) * 100}%` }} />
            </div>
            <div className="tt-meta">{r.done} bifate · înainte {fmtSpan(r.prev)}{r.done ? ` · ~${fmtSpan(r.cur / r.done)}/task` : ''}</div>
            {open === r.id && (
              <div className="tt-kids">
                {r.kids.filter((k) => k.cur || k.prev || k.done).map((k) => (
                  <div key={k.id} className="tt-kid" style={{ ['--tg' as string]: k.color }}>
                    <span className="tp-dot" />
                    <span className="grow ellipsis">{k.name}</span>
                    <span className="tiny faint">{k.done} bifate</span>
                    <b>{fmtSpan(k.cur)}</b>
                    <D cur={k.cur} prev={k.prev} />
                  </div>
                ))}
                {!r.kids.some((k) => k.cur || k.prev || k.done) && <div className="tiny faint">Niciun subtag cu activitate în perioadă.</div>}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="tiny faint" style={{ marginTop: 10 }}>Bara plină = perioada curentă, bara subțire = perioada anterioară ({n} zile). ▼ verde = lucrezi mai repede.</div>
    </div>
  );
}

/* ═════════ Plan pe săptămână ═════════ */
export function WeekCard({ today }: { today: string }) {
  const s = useStore((s) => s);
  const [start, setStart] = useState(startOfWeek(today));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const thisWeek = start === startOfWeek(today);
  let total = 0;
  let totalDone = 0;
  const cols = days.map((k) => {
    const occ = occurrencesOn(s.tasks, k);
    const subs = s.tasks.flatMap((t) => t.subtasks.filter((st) => st.date === k).map((st) => ({ t, st })));
    total += occ.length + subs.length;
    totalDone += occ.filter((o) => o.done).length + subs.filter((x) => x.st.done).length;
    const mins = occ.reduce((a, o) => a + (o.task.time ? o.task.duration : o.task.estimate ?? 0), 0);
    return { k, occ, subs, mins };
  });
  const maxLoad = Math.max(1, ...cols.map((c) => c.occ.length + c.subs.length));
  return (
    <div className="dcard week">
      <div className="dcard-h">
        <span className="dcard-t"><CalendarClock size={16} /> {thisWeek ? 'Săptămâna asta' : `Săptămâna ${fmtShort(days[0])} – ${fmtShort(days[6])}`}</span>
        <div className="row" style={{ gap: 6 }}>
          <span className="tiny faint">{totalDone}/{total} gata</span>
          <div className="day-nav">
            <button type="button" onClick={() => setStart(addDays(start, -7))} aria-label="Săptămâna anterioară"><CaretLeft size={15} /></button>
            <button type="button" className={`day-lbl ${thisWeek ? '' : 'off'}`} onClick={() => setStart(startOfWeek(today))}>Acum</button>
            <button type="button" onClick={() => setStart(addDays(start, 7))} aria-label="Săptămâna următoare"><CaretRight size={15} /></button>
          </div>
        </div>
      </div>
      <div className="week-grid">
        {cols.map(({ k, occ, subs, mins }) => {
          const d = fromKey(k);
          const load = occ.length + subs.length;
          const doneN = occ.filter((o) => o.done).length + subs.filter((x) => x.st.done).length;
          return (
            <div key={k} className={`wk-day ${k === today ? 'today' : ''} ${k < today ? 'past' : ''}`}>
              <div className="wk-head">
                <span className="wk-wd">{WEEKDAYS_SHORT[d.getDay()]}</span>
                <span className="wk-n">{d.getDate()}</span>
                <span className="wk-cnt">{load ? `${doneN}/${load}` : '—'}</span>
              </div>
              <div className="wk-load"><i style={{ width: `${(load / maxLoad) * 100}%` }} /></div>
              <div className="wk-items">
                {occ.slice(0, 5).map((o) => (
                  <button key={o.task.id} type="button" className={`wk-item ${o.done ? 'done' : ''}`} style={{ ['--ac' as string]: AREA_COLOR[o.task.area] }} onClick={() => nav.open({ kind: 'task', task: o.task, isNew: false })}>
                    <i />{o.task.time && <small>{o.task.time}</small>}<span className="ellipsis">{o.task.title}</span>
                  </button>
                ))}
                {subs.slice(0, 4).map(({ t, st }) => (
                  <button key={st.id} type="button" className={`wk-item sub ${st.done ? 'done' : ''}`} style={{ ['--ac' as string]: AREA_COLOR[t.area] }} onClick={() => nav.open({ kind: 'task', task: t, isNew: false })}>
                    <span className="ellipsis">↳ {st.title}</span>
                  </button>
                ))}
                {occ.length + subs.length > 9 && <small className="faint">+{occ.length + subs.length - 9}</small>}
                {load === 0 && <span className="wk-free">liber</span>}
              </div>
              {mins > 0 && <div className="wk-mins">~{fmtMin(mins)}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
