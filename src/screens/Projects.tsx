import { useState } from 'react';
import { Archive, ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, FolderPlus, Inbox, KanbanSquare, List, MoreHorizontal, Plus } from '../components/icons';
import { AreaFilter, Project, Status, Task } from '../types';
import { actions, AREA_LABEL, newProject, newTask, useStore } from '../store';
import { isDoneOn, matchesArea, projectProgress } from '../logic';
import { plural, todayKey } from '../date';
import { nav } from '../ui';
import { Badge, Empty, PBar, Ring, Segmented, shade } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { Icon } from '../components/Icon';
import { ProjectMark } from '../components/ProjectMark';
import { fmtSpan, lastDay, trackedMs } from '../logic';
import { AreaChips } from './Today';

export function Projects() {
  const [filter, setFilter] = useState<AreaFilter>('all');
  const [showArchived, setShowArchived] = useState(false);
  const s = useStore((s) => s);
  const projects = s.projects.filter((p) => matchesArea(p.area, filter) && p.archived === showArchived);
  const inbox = s.tasks.filter((t) => !t.date && t.status !== 'done' && matchesArea(t.area, filter));
  const archivedCount = s.projects.filter((p) => p.archived).length;

  const groups: [string, Project[]][] =
    filter === 'all'
      ? [
          ['Work', projects.filter((p) => p.area === 'work')],
          ['Personal', projects.filter((p) => p.area === 'personal')],
        ]
      : [[AREA_LABEL[filter], projects]];

  return (
    <div className="screen">
      <div className="header">
        <div>
          <div className="eyebrow">{plural(s.projects.filter((p) => !p.archived).length, 'proiect activ', 'proiecte active')}</div>
          <h1>Proiecte</h1>
        </div>
        <div className="header-actions">
          <button className="icon-btn" onClick={() => nav.open({ kind: 'project', project: newProject({ area: filter === 'personal' ? 'personal' : 'work' }), isNew: true })}>
            <FolderPlus size={19} />
          </button>
        </div>
      </div>
      <AreaChips value={filter} onChange={setFilter} />

      {!showArchived && (
        <button className="proj-card glass" style={{ marginTop: 16 }} onClick={() => nav.push({ name: 'inbox' })}>
          <div className="row">
            <Badge color="#94a3b8"><Inbox size={19} /></Badge>
            <div className="grow">
              <div style={{ fontWeight: 600 }}>Inbox</div>
              <div className="small muted">Taskuri fără dată</div>
            </div>
            <div className="mid-num" style={{ fontSize: 26 }}>{inbox.length}</div>
          </div>
        </button>
      )}

      {groups.map(([label, list]) =>
        list.length === 0 && filter === 'all' ? null : (
          <div key={label}>
            <div className="section-title"><span>{label}</span><span className="tiny">{list.length}</span></div>
            <div className="card-grid">{list.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
            {list.length === 0 && (
              <Empty icon={<FolderPlus size={24} />} title="Niciun proiect" sub="Creează primul proiect cu butonul de sus." />
            )}
          </div>
        )
      )}
      {projects.length === 0 && filter === 'all' && (
        <Empty icon={<FolderPlus size={24} />} title={showArchived ? 'Nimic arhivat' : 'Niciun proiect încă'} sub={showArchived ? undefined : 'Organizează-ți taskurile pe proiecte work și personal.'} />
      )}

      {archivedCount > 0 && (
        <button className="btn block" style={{ marginTop: 18 }} onClick={() => setShowArchived(!showArchived)}>
          <Archive size={16} /> {showArchived ? 'Înapoi la active' : `Arhivate (${archivedCount})`}
        </button>
      )}
    </div>
  );
}

function ProjectCard({ p }: { p: Project }) {
  const s = useStore((s) => s);
  const prog = projectProgress(s, p);
  const goal = p.goalId ? s.goals.find((g) => g.id === p.goalId) : undefined;
  const open = s.tasks.filter((t) => t.projectId === p.id && !isDoneOn(t, todayKey()) && t.repeat === 'none').length;
  return (
    <button className="proj-card glass" style={{ ['--hc' as string]: p.color }} onClick={() => nav.push({ name: 'project', id: p.id })}>
      <div className="glow" style={{ background: p.color }} />
      <div className="row" style={{ position: 'relative' }}>
        <ProjectMark p={p} size={42} />
        <div className="grow">
          <div style={{ fontWeight: 600, fontSize: 16 }}>{p.name}</div>
          <div className="small muted" style={{ marginTop: 2 }}>
            {open} deschise · {prog.done}/{prog.total} gata
          </div>
        </div>
        <div className="mid-num" style={{ fontSize: 26 }}>{prog.pct}<span className="small muted">%</span></div>
      </div>
      <div style={{ marginTop: 14, position: 'relative' }}>
        <PBar value={prog.pct} color={p.color} />
      </div>
      {goal && (
        <div className="tag" style={{ marginTop: 10, color: goal.color, position: 'relative' }}>
          <Icon name={goal.icon} size={11} /> {goal.title}
        </div>
      )}
    </button>
  );
}

/* ───────── Project detail ───────── */

const COLS: { s: Status; l: string; c: string }[] = [
  { s: 'todo', l: 'De făcut', c: '#94a3b8' },
  { s: 'doing', l: 'În lucru', c: '#fbbf24' },
  { s: 'done', l: 'Gata', c: '#34d399' },
];

export function ProjectDetail({ id }: { id: string }) {
  const s = useStore((s) => s);
  const p = s.projects.find((x) => x.id === id);
  const [view, setView] = useState<'list' | 'board'>('list');
  const [showDone, setShowDone] = useState(false);
  if (!p) return <div className="screen"><button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Înapoi</button></div>;
  const tasks = s.tasks.filter((t) => t.projectId === id);
  const prog = projectProgress(s, p);
  const today = todayKey();
  const open = tasks.filter((t) => !(t.repeat === 'none' && t.status === 'done')).sort(sortTasks);
  const done = tasks.filter((t) => t.repeat === 'none' && t.status === 'done').sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
  const goal = p.goalId ? s.goals.find((g) => g.id === p.goalId) : undefined;
  const overdueN = tasks.filter((t) => t.repeat === 'none' && t.status !== 'done' && t.date && lastDay(t) < today).length;

  return (
    <div className="screen">
      <div className="row between">
        <button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Proiecte</button>
        <button className="icon-btn" style={{ marginBottom: 14 }} onClick={() => nav.open({ kind: 'project', project: p, isNew: false })}><MoreHorizontal size={19} /></button>
      </div>

      <div className="ghero" style={{ ['--hc' as string]: p.color }}>
        <div className="ghero-top">
          <ProjectMark p={p} size={58} />
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 6 }}>
              <span className="tag">{AREA_LABEL[p.area]}</span>
              {p.archived && <span className="tag">Arhivat</span>}
            </div>
            <h2 className="ghero-title">{p.name}</h2>
            {p.description && <p className="ghero-desc">{p.description}</p>}
          </div>
          <Ring value={prog.pct} size={72} stroke={6} gradient={[shade(p.color, 35), p.color]}>
            <div className="ghero-pct">{prog.pct}<small>%</small></div>
          </Ring>
        </div>
        <div className="ghero-stats">
          <div><span>Deschise</span><b>{open.filter((t) => t.repeat === 'none').length}</b></div>
          <div><span>Finalizate</span><b>{done.length}</b></div>
          <div className={overdueN ? 'bad' : ''}><span>Restante</span><b>{overdueN}</b></div>
          <div><span>Timp lucrat</span><b>{fmtSpan(tasks.reduce((a, t) => a + trackedMs(t), 0))}</b></div>
        </div>
        <div className="ghero-bar"><i style={{ width: `${prog.pct}%` }} /></div>
        {goal && (
          <button className="ghero-link" onClick={() => nav.push({ name: 'goal', id: goal.id })}>
            <Icon name={goal.icon} size={14} color={goal.color} /> Contribuie la <b>{goal.title}</b> <ChevronRight size={14} />
          </button>
        )}
      </div>

      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'list', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><List size={15} /> Listă</span> },
          { value: 'board', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><KanbanSquare size={15} /> Board</span> },
        ]}
      />

      {view === 'list' ? (
        <>
          <div className="section-title"><span>De făcut · {open.length}</span></div>
          <div className="task-list">
            {open.map((t) => <TaskRow key={t.id} task={t} date={t.repeat === 'none' ? t.date : today} showDate hideProject />)}
          </div>
          <InlineAdd onAdd={(title) => actions.saveTask(newTask({ title, projectId: p.id, area: p.area, date: null }))} placeholder="Adaugă task în proiect…" />
          {done.length > 0 && (
            <>
              <div className="section-title">
                <span>Finalizate · {done.length}</span>
                <button onClick={() => setShowDone(!showDone)}>{showDone ? 'Ascunde' : 'Arată'}</button>
              </div>
              {showDone && <div className="task-list">{done.map((t) => <TaskRow key={t.id} task={t} date={t.date} showDate hideProject />)}</div>}
            </>
          )}
        </>
      ) : (
        <div className="board" style={{ marginTop: 16 }}>
          {COLS.map((c, ci) => {
            const list = tasks.filter((t) => t.repeat === 'none' && t.status === c.s).sort(sortTasks);
            return (
              <div key={c.s} className="column glass">
                <h4>
                  <span style={{ width: 8, height: 8, borderRadius: 9, background: c.c, boxShadow: `0 0 8px ${c.c}` }} />
                  {c.l} <span className="faint" style={{ fontWeight: 400 }}>{list.length}</span>
                </h4>
                <div className="task-list">
                  {list.map((t) => (
                    <div key={t.id}>
                      <TaskRow task={t} date={t.date} showDate hideProject />
                      <div className="mini-actions">
                        {ci > 0 && <button onClick={() => actions.setStatus(t.id, COLS[ci - 1].s)}><ArrowLeft size={12} /> {COLS[ci - 1].l}</button>}
                        {ci < COLS.length - 1 && <button onClick={() => actions.setStatus(t.id, COLS[ci + 1].s)}>{COLS[ci + 1].l} <ArrowRight size={12} /></button>}
                      </div>
                    </div>
                  ))}
                </div>
                {c.s !== 'done' && (
                  <InlineAdd onAdd={(title) => actions.saveTask(newTask({ title, projectId: p.id, area: p.area, date: null, status: c.s }))} placeholder="Card nou…" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function sortTasks(a: Task, b: Task) {
  const da = a.date || '9999';
  const db = b.date || '9999';
  if (da !== db) return da < db ? -1 : 1;
  if (a.priority !== b.priority) return b.priority - a.priority;
  return a.createdAt - b.createdAt;
}

export function InlineAdd({ onAdd, placeholder }: { onAdd: (title: string) => void; placeholder: string }) {
  const [v, setV] = useState('');
  return (
    <form
      className="quick-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        onAdd(v.trim());
        setV('');
      }}
    >
      <Plus size={18} color="var(--text-3)" />
      <input value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} enterKeyHint="done" />
      <button type="submit" className="qa-btn" disabled={!v.trim()} aria-label="Adaugă">
        <ArrowUp size={18} strokeWidth={2.4} />
      </button>
    </form>
  );
}

/* ───────── Inbox ───────── */
export function InboxScreen() {
  const s = useStore((s) => s);
  const [filter, setFilter] = useState<AreaFilter>('all');
  const list = s.tasks.filter((t) => !t.date && t.status !== 'done' && matchesArea(t.area, filter)).sort(sortTasks);
  return (
    <div className="screen">
      <button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Proiecte</button>
      <div className="header" style={{ marginTop: 0 }}>
        <div>
          <div className="eyebrow">Fără dată · {list.length}</div>
          <h1>Inbox</h1>
        </div>
      </div>
      <AreaChips value={filter} onChange={setFilter} />
      <div className="task-list" style={{ marginTop: 14 }}>
        {list.map((t) => <TaskRow key={t.id} task={t} date={null} />)}
      </div>
      <InlineAdd placeholder="Notează rapid o idee sau un task…" onAdd={(title) => actions.saveTask(newTask({ title, date: null, area: filter === 'work' ? 'work' : 'personal' }))} />
      {list.length === 0 && <Empty icon={<Inbox size={24} />} title="Inbox gol" sub="Tot ce notezi fără dată ajunge aici." />}
      <button className="btn block" style={{ marginTop: 18 }} onClick={() => nav.open({ kind: 'task', task: newTask({ date: null }), isNew: true })}>
        <Plus size={16} /> Task detaliat
      </button>
    </div>
  );
}
