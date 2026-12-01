import { useState } from 'react';
import { FolderSimple, Archive, CalendarClock, Check, ChevronLeft, Clock, Flag, Gauge, Hourglass, MoreHorizontal, Plus, Repeat, Target, Timer, TrendingDown, TrendingUp, Trophy } from '../components/icons';
import { AreaFilter, Goal } from '../types';
import { actions, AREA_LABEL, newGoal, newTask, useStore } from '../store';
import { IMPACT_LABEL, fmtSpan, goalProgress, goalStats, matchesArea, metricCurrent, projectProgress } from '../logic';
import { fmtShort, plural, todayKey } from '../date';
import { useNow } from '../components/Timer';
import { fmtNum } from '../components/GoalWizard';
import { haptic, nav } from '../ui';
import { Empty, PBar, Ring, Sheet, alpha, shade } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { Icon } from '../components/Icon';
import { ProjectMark } from '../components/ProjectMark';
import { AreaChips } from './Today';
import { QuickAdd } from '../components/QuickAdd';

export function Goals() {
  const [filter, setFilter] = useState<AreaFilter>('all');
  const [archived, setArchived] = useState(false);
  const s = useStore((s) => s);
  const goals = s.goals.filter((g) => matchesArea(g.area, filter) && g.archived === archived);
  const active = s.goals.filter((g) => !g.archived);
  const avg = active.length ? Math.round(active.reduce((a, g) => a + goalProgress(s, g).pct, 0) / active.length) : 0;

  return (
    <div className="screen">
      <div className="header">
        <div>
          <div className="eyebrow">{plural(active.length, 'obiectiv activ', 'obiective active')} · progres mediu {avg}%</div>
          <h1>Obiective</h1>
        </div>
        <div className="header-actions">
          <button className="icon-btn" onClick={() => nav.open({ kind: 'goal', goal: newGoal({ area: filter === 'work' ? 'work' : 'personal' }), isNew: true })}>
            <Plus size={20} />
          </button>
        </div>
      </div>
      <AreaChips value={filter} onChange={setFilter} />
      <div className="card-grid wide" style={{ marginTop: 16 }}>
        {goals.map((g) => <GoalCard key={g.id} g={g} />)}
      </div>
      {goals.length === 0 && (
        <Empty
          icon={<Target size={26} />}
          title={archived ? 'Nimic arhivat' : 'Setează primul obiectiv'}
          sub={archived ? undefined : 'Leagă taskuri și proiecte de el și urmărește procentul cum crește la fiecare bifă.'}
        />
      )}
      {!archived && goals.length === 0 && (
        <button className="btn primary block" onClick={() => nav.open({ kind: 'goal', goal: newGoal(), isNew: true })}>
          <Plus size={17} /> Obiectiv nou
        </button>
      )}
      {s.goals.some((g) => g.archived) && (
        <button className="btn block" style={{ marginTop: 14 }} onClick={() => setArchived(!archived)}>
          <Archive size={16} /> {archived ? 'Înapoi la active' : 'Arhivate'}
        </button>
      )}
    </div>
  );
}

const PACE: Record<string, { label: string; color: string; icon: typeof TrendingUp }> = {
  ahead: { label: 'Înaintea planului', color: '#34d399', icon: TrendingUp },
  on: { label: 'Conform planului', color: '#60a5fa', icon: Flag },
  behind: { label: 'În urmă', color: '#fb7185', icon: TrendingDown },
};

function GoalCard({ g }: { g: Goal }) {
  const s = useStore((s) => s);
  const st = goalStats(s, g);
  const nextAction = st.actions
    .filter((a) => a.fraction < 1)
    .sort((a, b) => b.weight - a.weight)[0];
  const pace = st.pace ? PACE[st.pace] : null;
  return (
    <button
      className="goal-card"
      style={{
        ['--hc' as string]: g.color,
        background: `radial-gradient(130% 130% at 100% 0%, ${alpha(g.color, 0.45)}, transparent 55%), linear-gradient(160deg, rgba(255,255,255,.08), rgba(255,255,255,.025))`,
        border: '1px solid rgba(255,255,255,.1)',
        boxShadow: `inset 0 1px 0 rgba(255,255,255,.1), 0 24px 50px -30px ${g.color}`,
        backdropFilter: 'blur(28px)',
        WebkitBackdropFilter: 'blur(28px)',
      }}
      onClick={() => nav.push({ name: 'goal', id: g.id })}
    >
      <div className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
        <Ring value={st.pct} size={78} stroke={7} gradient={[shade(g.color, 30), g.color]}>
          {st.achieved ? <Trophy size={24} color={g.color} /> : <div style={{ fontWeight: 300, fontSize: 21, letterSpacing: '-0.03em' }}>{st.pct}<span style={{ fontSize: 11, opacity: 0.6 }}>%</span></div>}
        </Ring>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="tag" style={{ color: g.color }}><Icon name={g.icon} size={11} /> {AREA_LABEL[g.area]}</span>
            {st.achieved ? (
              <span className="tag" style={{ color: '#34d399' }}><Trophy size={11} /> Atins în {fmtSpan(st.elapsedMs)}</span>
            ) : pace ? (
              <span className="tag" style={{ color: pace.color }}><pace.icon size={11} /> {pace.label}</span>
            ) : null}
            {st.remainingMs !== null && !st.achieved && (
              <span className="tag" style={{ color: st.remainingMs < 0 ? 'var(--bad)' : undefined }}>
                <CalendarClock size={11} /> {st.remainingMs < 0 ? 'termen depășit' : `${Math.ceil(st.remainingMs / 86400000)} zile`}
              </span>
            )}
          </div>
          <div style={{ fontWeight: 650, fontSize: 18, marginTop: 8, letterSpacing: '-0.01em' }}>{g.title}</div>
          {g.metric ? (
            <div className="small muted" style={{ marginTop: 3 }}>
              {g.metric.name}: <b style={{ color: 'var(--text)' }}>{fmtNum(metricCurrent(g)!)}</b> / {fmtNum(g.metric.target)} {g.metric.unit}
            </div>
          ) : (
            <div className="small muted" style={{ marginTop: 3 }}>{st.done} din {st.total === 1 ? '1 acțiune' : `${st.total} acțiuni`}</div>
          )}
          {nextAction && !st.achieved && (
            <div className="small" style={{ marginTop: 10, color: 'var(--text-2)' }}>
              <span className="faint">Următorul pas → </span>{nextAction.task.title}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

export function GoalDetail({ id }: { id: string }) {
  const s = useStore((s) => s);
  const g = s.goals.find((x) => x.id === id);
  const [showDone, setShowDone] = useState(true);
  const [logOpen, setLogOpen] = useState(false);
  const live = !!g && !g.achievedAt && fromStart(g) >= 0;
  const now = useNow(live, 1000);
  const st = g ? goalStats(s, g, now) : null;


  const gp = g ? s.projects.find((p) => p.id === (g.projectId || s.projects.find((x) => x.goalId === g.id)?.id)) : undefined;
  const unlinked = g && gp ? s.tasks.filter((t) => t.goalId === g.id && !t.projectId).length : 0;
  if (!g || !st) return <div className="screen"><button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Înapoi</button></div>;
  const today = todayKey();
  const openActions = st.actions.filter((a) => !(a.task.repeat === 'none' && a.task.status === 'done')).sort((a, b) => b.share - a.share);
  const doneActions = st.actions.filter((a) => a.task.repeat === 'none' && a.task.status === 'done');
  const projects = s.projects.filter((p) => p.goalId === g.id);
  const pace = st.pace ? PACE[st.pace] : null;
  const notStarted = fromStart(g) < 0;

  return (
    <div className="screen">
      <div className="row between">
        <button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Obiective</button>
        <button className="icon-btn" style={{ marginBottom: 14 }} onClick={() => nav.open({ kind: 'goal', goal: g, isNew: false })}><MoreHorizontal size={19} /></button>
      </div>

      <div className="goal-layout">
        <div className="goal-side">
          <div
            className="hero tinted"
            style={{
              ['--hc' as string]: g.color,
              textAlign: 'center',
              background: `radial-gradient(90% 80% at 50% 0%, ${alpha(g.color, 0.65)}, transparent 70%), linear-gradient(170deg, #14161d, #0a0b10)`,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,.18), 0 30px 60px -30px ${g.color}`,
            }}
          >
            <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div className="row" style={{ gap: 6 }}>
                <span className="tag" style={{ background: 'rgba(0,0,0,.25)', color: '#fff' }}><Icon name={g.icon} size={12} /> {AREA_LABEL[g.area]}</span>
                <span className="tag" style={{ background: 'rgba(0,0,0,.25)', color: '#fff' }}>SMART</span>
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', margin: '10px 0 4px' }}>{g.title}</div>
              {g.description && <div className="small" style={{ color: 'rgba(255,255,255,.75)', marginBottom: 14 }}>{g.description}</div>}
              <Ring value={st.pct} size={170} stroke={12} gradient={['#ffffff', shade(g.color, 40)]} track="rgba(255,255,255,.12)">
                <div>
                  {st.achieved ? <Trophy size={40} color="#fff" /> : <div className="big-num" style={{ fontSize: 54 }}>{st.pct}<small>%</small></div>}
                  <div className="small" style={{ color: 'rgba(255,255,255,.75)', marginTop: 4 }}>{st.achieved ? 'Atins!' : st.expectedPct !== null ? `plan: ${st.expectedPct}%` : `${st.done}/${st.total}`}</div>
                </div>
              </Ring>
              {pace && !st.achieved && (
                <span className="pace-pill" style={{ ['--pc' as string]: pace.color }}><pace.icon size={14} /> {pace.label}</span>
              )}
              {st.metricPct !== null && st.actionsPct !== null && (
                <div className="split-bars">
                  <div><span>Indicator</span><b>{st.metricPct}%</b><div className="pbar" style={{ height: 4 }}><i style={{ width: `${st.metricPct}%`, background: '#fff' }} /></div></div>
                  <div><span>Acțiuni</span><b>{st.actionsPct}%</b><div className="pbar" style={{ height: 4 }}><i style={{ width: `${st.actionsPct}%`, background: '#fff' }} /></div></div>
                </div>
              )}
            </div>
          </div>

          {/* Timp */}
          <div className="time-stats">
            <div className="ts">
              <Hourglass size={16} />
              <span className="ts-l">{st.achieved ? 'Durată totală' : notStarted ? 'Începe în' : 'Timp scurs'}</span>
              <b className={live ? 'live' : ''}>{notStarted ? fmtSpan(-fromStart(g)) : live ? fmtLive(st.elapsedMs) : fmtSpan(st.elapsedMs)}</b>
              <small>de la {fmtShort(g.startDate)}</small>
            </div>
            <div className="ts">
              <CalendarClock size={16} />
              <span className="ts-l">{st.achieved ? 'Estimat' : 'Rămas'}</span>
              <b style={{ color: st.remainingMs !== null && st.remainingMs < 0 ? 'var(--bad)' : undefined }}>
                {st.achieved ? (st.plannedMs ? fmtSpan(st.plannedMs) : '—') : st.remainingMs === null ? '—' : st.remainingMs < 0 ? `+${fmtSpan(-st.remainingMs)}` : fmtSpan(st.remainingMs)}
              </b>
              <small>{g.deadline ? `termen ${fmtShort(g.deadline)}` : 'fără termen'}</small>
            </div>
            <div className="ts">
              <Timer size={16} />
              <span className="ts-l">Lucrat efectiv</span>
              <b>{fmtSpan(st.trackedMs)}</b>
              <small>cronometrat</small>
            </div>
            {st.consistency !== null && (
              <div className="ts">
                <Repeat size={16} />
                <span className="ts-l">Consecvență</span>
                <b>{st.consistency}%</b>
                <small>rutine</small>
              </div>
            )}
          </div>

          {g.metric && <MetricCard g={g} onLog={() => setLogOpen(true)} />}

          {(g.why || g.obstacles) && (
            <div className="glass card why-card">
              {g.why && <><div className="prop-group-title" style={{ margin: '0 0 6px' }}>De ce contează</div><p>“{g.why}”</p></>}
              {g.obstacles && <><div className="prop-group-title" style={{ margin: '12px 0 6px' }}>Obstacole & resurse</div><p className="muted">{g.obstacles}</p></>}
            </div>
          )}

          <button
            className={`btn block ${st.achieved ? '' : 'primary'}`}
            style={{ marginTop: 4 }}
            onClick={() => {
              haptic(20);
              actions.setGoalAchieved(g.id, !st.achieved);
              if (!st.achieved) {
                nav.celebrate();
                nav.toast(`Obiectiv atins în ${fmtSpan(st.elapsedMs)} 🏆`);
              }
            }}
          >
            {st.achieved ? 'Redeschide obiectivul' : <><Check size={17} /> Marchează ca atins</>}
          </button>
        </div>

        <div className="goal-main">
          <div className="section-title" style={{ marginTop: 6 }}>
            <span>Acțiuni · {openActions.length}</span>
            <span className="tiny">pondere în obiectiv</span>
          </div>
          <div className="task-list">
            {openActions.map((a) => (
              <div key={a.task.id} className="weighted">
                <TaskRow task={a.task} date={a.task.repeat === 'none' ? a.task.date : today} showDate />
                <div className="weight-line">
                  <span className="wl-bar"><i style={{ width: `${a.fraction * 100}%`, background: g.color }} /></span>
                  <span>{IMPACT_LABEL[a.task.impact]} · <b style={{ color: g.color }}>{Math.round(a.share * (g.metric ? 0.5 : 1))}%</b></span>
                </div>
              </div>
            ))}
          </div>
          {openActions.length === 0 && <p className="small faint" style={{ margin: '4px 6px 10px' }}>Nicio acțiune deschisă. Adaugă pașii care te duc la obiectiv.</p>}
          <QuickAdd area={g.area} goalId={g.id} projectId={gp?.id || null} goalRole="action" placeholder="Acțiune nouă (crește %)…" />
          {gp ? (
            <div className="goal-proj-link">
              <FolderSimple size={14} /> Acțiunile apar și în proiectul <button type="button" onClick={() => nav.push({ name: 'project', id: gp.id })}><b>{gp.name}</b></button>
              {unlinked > 0 && <button type="button" className="chip" style={{ marginLeft: 'auto', padding: '5px 10px' }} onClick={() => { actions.linkGoalProject(g.id, gp.id); nav.toast('Acțiuni sincronizate în proiect ✓'); }}>Sincronizează {unlinked}</button>}
            </div>
          ) : (
            <button type="button" className="goal-proj-link" onClick={() => nav.open({ kind: 'goal', goal: g, isNew: false })}>
              <FolderSimple size={14} /> Leagă obiectivul de un proiect ca acțiunile să apară și acolo →
            </button>
          )}

          <div className="section-title">
            <span>Rutine de susținere · {st.supports.length}</span>
            <span className="tiny">nu cresc %</span>
          </div>
          <div className="task-list">
            {st.supports.map((t) => <TaskRow key={t.id} task={t} date={t.repeat === 'none' ? t.date : today} />)}
          </div>
          <button className="btn block" style={{ marginTop: 8 }} onClick={() => nav.open({ kind: 'task', task: newTask({ goalId: g.id, projectId: gp?.id || null, area: g.area, repeat: 'daily', date: today, goalRole: 'support' }), isNew: true })}>
            <Repeat size={16} /> Rutină nouă (zilnică / periodică)
          </button>

          {projects.length > 0 && (
            <>
              <div className="section-title"><span>Proiecte legate</span></div>
              {projects.map((p) => {
                const pp = projectProgress(s, p);
                return (
                  <button key={p.id} className="proj-card glass" style={{ padding: 14 }} onClick={() => nav.push({ name: 'project', id: p.id })}>
                    <div className="row">
                      <ProjectMark p={p} size={34} />
                      <div className="grow">
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={{ marginTop: 8 }}><PBar value={pp.pct} color={p.color} height={4} /></div>
                      </div>
                      <span className="small muted">{pp.pct}%</span>
                    </div>
                  </button>
                );
              })}
            </>
          )}

          {doneActions.length > 0 && (
            <>
              <div className="section-title">
                <span>Realizate · {doneActions.length}</span>
                <button onClick={() => setShowDone(!showDone)}>{showDone ? 'Ascunde' : 'Arată'}</button>
              </div>
              {showDone && <p className="tiny faint" style={{ margin: '-4px 6px 8px' }}>Bifat din greșeală? Apasă pe bifă ca să debifezi, sau pe task ca să-l editezi.</p>}
              {showDone && <div className="task-list">{doneActions.map((a) => <TaskRow key={a.task.id} task={a.task} date={a.task.date} showDate />)}</div>}
            </>
          )}
        </div>
      </div>
      {logOpen && g.metric && <MetricSheet g={g} onClose={() => setLogOpen(false)} />}
    </div>
  );
}

function fromStart(g: Goal) {
  return Date.now() - new Date(g.startDate + 'T00:00').getTime();
}

/** Contor live: 12z 04:31:08 */
function fmtLive(ms: number) {
  const sec = Math.floor(ms / 1000);
  const d = Math.floor(sec / 86400);
  const h = String(Math.floor((sec % 86400) / 3600)).padStart(2, '0');
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return d ? `${d}z ${h}:${m}:${s}` : `${h}:${m}:${s}`;
}

function MetricCard({ g, onLog }: { g: Goal; onLog: () => void }) {
  const m = g.metric!;
  const cur = metricCurrent(g)!;
  const pts = [{ t: new Date(g.startDate + 'T00:00').getTime(), value: m.start }, ...m.log];
  const W = 300;
  const H = 90;
  const vals = [...pts.map((p) => p.value), m.target];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const t0 = pts[0].t;
  const t1 = Math.max(Date.now(), g.deadline ? new Date(g.deadline + 'T23:59').getTime() : Date.now());
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const y = (v: number) => H - 8 - ((v - min) / Math.max(1e-9, max - min)) * (H - 16);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const remaining = m.target - cur;
  return (
    <div className="glass card metric-card">
      <div className="row between">
        <div>
          <div className="prop-group-title" style={{ margin: 0 }}>{m.name}</div>
          <div className="mid-num" style={{ marginTop: 6 }}>{fmtNum(cur)} <span className="small muted">/ {fmtNum(m.target)} {m.unit}</span></div>
          <div className="tiny muted" style={{ marginTop: 4 }}>
            {Math.abs(remaining) < 1e-9 ? 'Țintă atinsă!' : `mai ${remaining > 0 ? 'ai de crescut' : 'ai de scăzut'} ${fmtNum(Math.abs(remaining))} ${m.unit}`}
          </div>
        </div>
        <button className="btn primary" style={{ padding: '10px 14px' }} onClick={onLog}><Gauge size={16} /> Actualizează</button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="metric-chart" preserveAspectRatio="none">
        <line x1={0} x2={W} y1={y(m.target)} y2={y(m.target)} stroke={g.color} strokeDasharray="4 4" strokeOpacity={0.6} />
        {g.deadline && <line x1={x(t0)} y1={y(m.start)} x2={x(new Date(g.deadline + 'T23:59').getTime())} y2={y(m.target)} stroke="var(--text-3)" strokeDasharray="2 4" />}
        <path d={path} fill="none" stroke={g.color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, i) => <circle key={i} cx={x(p.t)} cy={y(p.value)} r={i === pts.length - 1 ? 4 : 2.5} fill={g.color} />)}
      </svg>
      <div className="row between tiny faint"><span>start {fmtNum(m.start)}</span><span>— — linie ideală</span><span>țintă {fmtNum(m.target)}</span></div>
    </div>
  );
}

function MetricSheet({ g, onClose }: { g: Goal; onClose: () => void }) {
  const m = g.metric!;
  const [v, setV] = useState(String(metricCurrent(g) ?? ''));
  const valid = v.trim() !== '' && !isNaN(Number(v));
  const save = () => {
    if (!valid) return;
    actions.logMetric(g.id, Number(v));
    nav.toast(`${m.name}: ${fmtNum(Number(v))} ${m.unit} ✓`);
    onClose();
  };
  return (
    <Sheet title={m.name} onClose={onClose} onDone={save} doneLabel="Salvează" doneDisabled={!valid}>
      <div className="time-hero">
        <input className="time-input" inputMode="decimal" type="number" value={v} onChange={(e) => setV(e.target.value)} autoFocus />
        <span className="small muted">{m.unit} · țintă {fmtNum(m.target)}</span>
      </div>
      {m.log.length > 0 && (
        <>
          <div className="prop-group-title">Istoric</div>
          <div className="prop-group">
            {[...m.log].reverse().slice(0, 8).map((e, i) => (
              <div className="opt-row" key={i}>
                <Clock size={15} className="faint" />
                <span className="grow opt-label">{fmtNum(e.value)} {m.unit}</span>
                <span className="opt-hint">{new Date(e.t).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })}</span>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="editor-actions"><button className="btn primary block" disabled={!valid} onClick={save}>Salvează valoarea</button></div>
    </Sheet>
  );
}


