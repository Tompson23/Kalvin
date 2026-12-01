import { useState } from 'react';
import { Archive, CalendarClock, ChevronLeft, MoreHorizontal, Plus, Target } from 'lucide-react';
import { AreaFilter, Goal } from '../types';
import { actions, AREA_LABEL, newGoal, newTask, useStore } from '../store';
import { daysLeft, goalProgress, goalTasks, isDoneOn, matchesArea, projectProgress } from '../logic';
import { fmtShort, plural, todayKey } from '../date';
import { nav } from '../ui';
import { Badge, Empty, PBar, Ring, alpha, shade } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { Icon } from '../components/Icon';
import { AreaChips } from './Today';
import { InlineAdd, sortTasks } from './Projects';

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

function GoalCard({ g }: { g: Goal }) {
  const s = useStore((s) => s);
  const prog = goalProgress(s, g);
  const dl = daysLeft(g.deadline);
  const nextAction = goalTasks(s, g)
    .filter((t) => !isDoneOn(t, t.repeat === 'none' ? t.date : todayKey()))
    .sort(sortTasks)[0];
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
        <Ring value={prog.pct} size={78} stroke={7} gradient={[shade(g.color, 30), g.color]}>
          <div style={{ fontWeight: 300, fontSize: 21, letterSpacing: '-0.03em' }}>{prog.pct}<span style={{ fontSize: 11, opacity: 0.6 }}>%</span></div>
        </Ring>
        <div className="grow">
          <div className="row" style={{ gap: 6 }}>
            <span className="tag" style={{ color: g.color }}><Icon name={g.icon} size={11} /> {AREA_LABEL[g.area]}</span>
            {dl !== null && (
              <span className="tag" style={{ color: dl < 0 ? 'var(--bad)' : dl < 8 ? 'var(--warn)' : undefined }}>
                <CalendarClock size={11} /> {dl < 0 ? `depășit ${-dl}z` : dl === 0 ? 'azi' : dl === 1 ? '1 zi' : `${dl} zile`}
              </span>
            )}
          </div>
          <div style={{ fontWeight: 650, fontSize: 18, marginTop: 8, letterSpacing: '-0.01em' }}>{g.title}</div>
          <div className="small muted" style={{ marginTop: 3 }}>{prog.done} din {prog.total === 1 ? '1 acțiune bifată' : `${prog.total} acțiuni bifate`}</div>
          {nextAction && (
            <div className="small" style={{ marginTop: 10, color: 'var(--text-2)' }}>
              <span className="faint">Următorul pas → </span>{nextAction.title}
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
  const [showDone, setShowDone] = useState(false);
  if (!g) return <div className="screen"><button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Înapoi</button></div>;
  const prog = goalProgress(s, g);
  const tasks = goalTasks(s, g);
  const today = todayKey();
  const open = tasks.filter((t) => !(t.repeat === 'none' && t.status === 'done')).sort(sortTasks);
  const done = tasks.filter((t) => t.repeat === 'none' && t.status === 'done');
  const projects = s.projects.filter((p) => p.goalId === g.id);
  const dl = daysLeft(g.deadline);
  const recurring = tasks.filter((t) => t.repeat !== 'none');

  return (
    <div className="screen">
      <div className="row between">
        <button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Obiective</button>
        <button className="icon-btn" style={{ marginBottom: 14 }} onClick={() => nav.open({ kind: 'goal', goal: g, isNew: false })}><MoreHorizontal size={19} /></button>
      </div>

      <div
        className="hero tinted"
        style={{
          ['--hc' as string]: g.color,
          textAlign: 'center',
          background: `radial-gradient(90% 80% at 50% 0%, ${alpha(g.color, 0.65)}, transparent 70%), linear-gradient(170deg, #1d1840, #0f0c24)`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,.18), 0 30px 60px -30px ${g.color}`,
        }}
      >
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span className="tag" style={{ background: 'rgba(0,0,0,.25)', color: '#fff' }}><Icon name={g.icon} size={12} /> {AREA_LABEL[g.area]}</span>
          <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', margin: '10px 0 18px' }}>{g.title}</div>
          <Ring value={prog.pct} size={170} stroke={12} gradient={['#ffffff', shade(g.color, 40)]} track="rgba(255,255,255,.12)">
            <div>
              <div className="big-num" style={{ fontSize: 54 }}>{prog.pct}<small>%</small></div>
              <div className="small" style={{ color: 'rgba(255,255,255,.7)', marginTop: 4 }}>{prog.done}/{prog.total}</div>
            </div>
          </Ring>
          {g.why && <p className="small" style={{ color: 'rgba(255,255,255,.78)', margin: '18px 0 0', lineHeight: 1.45 }}>“{g.why}”</p>}
          <div className="row" style={{ gap: 8, marginTop: 14 }}>
            {g.deadline && (
              <span className="tag" style={{ background: 'rgba(0,0,0,.25)', color: '#fff' }}>
                <CalendarClock size={11} /> {fmtShort(g.deadline)} · {dl! < 0 ? `depășit` : dl === 1 ? '1 zi rămasă' : `${dl} zile rămase`}
              </span>
            )}
            <span className="tag" style={{ background: 'rgba(0,0,0,.25)', color: '#fff' }}>{open.length === 1 ? '1 acțiune deschisă' : `${open.length} acțiuni deschise`}</span>
          </div>
        </div>
      </div>

      {projects.length > 0 && (
        <>
          <div className="section-title"><span>Proiecte legate</span></div>
          {projects.map((p) => {
            const pp = projectProgress(s, p);
            return (
              <button key={p.id} className="proj-card glass" style={{ padding: 14 }} onClick={() => nav.push({ name: 'project', id: p.id })}>
                <div className="row">
                  <Badge color={p.color} size={34}><Icon name={p.icon} size={16} /></Badge>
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

      {recurring.length > 0 && (
        <>
          <div className="section-title"><span>Rutine pentru obiectiv</span></div>
          <div className="task-list">
            {recurring.map((t) => <TaskRow key={t.id} task={t} date={today} />)}
          </div>
        </>
      )}

      <div className="section-title"><span>Acțiuni · {open.length - recurring.length}</span></div>
      <div className="task-list">
        {open.filter((t) => t.repeat === 'none').map((t) => <TaskRow key={t.id} task={t} date={t.date} showDate />)}
      </div>
      <InlineAdd
        placeholder="Adaugă o acțiune pentru obiectiv…"
        onAdd={(title) => actions.saveTask(newTask({ title, goalId: g.id, area: g.area, date: null }))}
      />
      <button className="btn block" style={{ marginTop: 10 }} onClick={() => nav.open({ kind: 'task', task: newTask({ goalId: g.id, area: g.area }), isNew: true })}>
        <Plus size={16} /> Acțiune cu dată / rutină
      </button>

      {done.length > 0 && (
        <>
          <div className="section-title">
            <span>Bifate · {done.length}</span>
            <button onClick={() => setShowDone(!showDone)}>{showDone ? 'Ascunde' : 'Arată'}</button>
          </div>
          {showDone && <div className="task-list">{done.map((t) => <TaskRow key={t.id} task={t} date={t.date} showDate />)}</div>}
        </>
      )}
    </div>
  );
}
