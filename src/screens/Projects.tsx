import { useState } from 'react';
import { Archive, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, FolderPlus, FolderOpen, CheckCircle2 as CheckCircle, X, Inbox, KanbanSquare, List, MoreHorizontal, Plus } from '../components/icons';
import { AreaFilter, Project, Status, Task } from '../types';
import { uid, actions, AREA_LABEL, newProject, newTask, useStore } from '../store';
import { isDoneOn, matchesArea, projectProgress } from '../logic';
import { plural, todayKey } from '../date';
import { nav } from '../ui';
import { Badge, Empty, PBar, Ring, Segmented, Sheet, shade } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { Icon } from '../components/Icon';
import { ProjectMark } from '../components/ProjectMark';
import { QuickAdd } from '../components/QuickAdd';
import { fmtSpan, lastDay, occursOn, sectionOf, trackedMs } from '../logic';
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
  if (!p) return <div className="screen"><button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Înapoi</button></div>;
  const tasks = s.tasks.filter((t) => t.projectId === id);
  const prog = projectProgress(s, p);
  const today = todayKey();
  const open = tasks.filter((t) => !(t.repeat === 'none' && t.status === 'done'));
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
        <ProjectFolders p={p} tasks={tasks} today={today} />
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
                  <QuickAdd area={p.area} projectId={p.id} goalId={p.goalId} status={c.s} when="none" placeholder="Card nou…" />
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

export { QuickAdd as InlineAdd } from '../components/QuickAdd';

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
      <QuickAdd area={filter === 'work' ? 'work' : 'personal'} when="none" placeholder="Notează o idee…" />
      {list.length === 0 && <Empty icon={<Inbox size={24} />} title="Inbox gol" sub="Tot ce notezi fără dată ajunge aici." />}
      <button className="btn block" style={{ marginTop: 18 }} onClick={() => nav.open({ kind: 'task', task: newTask({ date: null }), isNew: true })}>
        <Plus size={16} /> Task detaliat
      </button>
    </div>
  );
}

/* ───────── Foldere în proiect ───────── */
const FOLDER_SETS: { label: string; items: string[] }[] = [
  { label: 'Business', items: ['Vânzări', 'Development', 'Marketing', 'Afiliați'] },
  { label: 'Social media', items: ['Planificare', 'Grafică', 'Video', 'Texte'] },
];
const FOLDER_COLORS = ['#60a5fa', '#a78bfa', '#ec4899', '#f97316', '#34d399', '#fbbf24', '#06b6d4', '#ef4444'];

function ProjectFolders({ p, tasks, today }: { p: Project; tasks: Task[]; today: string }) {
  const cats = useStore((s) => s.categories);
  const [active, setActive] = useState<string>('all');
  const [manage, setManage] = useState(false);
  const [hist, setHist] = useState<Record<string, boolean>>({});
  const secs = p.sections || [];
  const isDoneT = (t: Task) => t.repeat === 'none' && t.status === 'done';
  const dateOf = (t: Task) => (t.repeat === 'none' ? t.date : today);
  // azi: taskuri din azi / restante / cu subtaskuri azi
  const todayTasks = tasks.filter(
    (t) => !isDoneT(t) && ((t.date && occursOn(t, today)) || (t.repeat === 'none' && t.date && lastDay(t) < today) || t.subtasks.some((st) => !st.done && st.date && st.date <= today))
  ).sort(sortTasks);
  const groups: { id: string | null; name: string; color: string; tagId?: string | null }[] = [...secs.map((x) => ({ ...x })), { id: null, name: secs.length ? 'General' : 'Toate taskurile', color: '#8b93a7' }];
  const visible = active === 'all' ? groups : groups.filter((g) => (g.id || 'general') === active);
  const tagFor = (g: { tagId?: string | null }) => g.tagId || null;

  return (
    <>
      {todayTasks.length > 0 && (
        <div className="pf-today">
          <div className="section-title" style={{ marginTop: 14 }}><span>Azi în proiect · {todayTasks.length}</span></div>
          <div className="task-list">{todayTasks.map((t) => <TaskRow key={t.id} task={t} date={dateOf(t)} showDate hideProject />)}</div>
        </div>
      )}

      <div className="pf-tabs">
        <button type="button" className={`chip ${active === 'all' ? 'on' : ''}`} onClick={() => setActive('all')}>Toate foldere</button>
        {groups.filter((g) => g.id || secs.length).map((g) => {
          const n = tasks.filter((t) => !isDoneT(t) && sectionOf(t, p, cats) === g.id).length;
          return (
            <button key={g.id || 'general'} type="button" className={`chip ${active === (g.id || 'general') ? 'on' : ''}`} onClick={() => setActive(g.id || 'general')}>
              <span className="dot" style={{ background: g.color }} /> {g.name} {n > 0 && <span className="pf-n">{n}</span>}
            </button>
          );
        })}
        <button type="button" className="chip" onClick={() => setManage(true)}><FolderPlus size={14} /> Foldere</button>
      </div>

      {visible.map((g) => {
        const list = tasks.filter((t) => sectionOf(t, p, cats) === g.id);
        const open = list.filter((t) => !isDoneT(t));
        const planned = open.filter((t) => t.date && t.date > today && t.repeat === 'none').sort(sortTasks);
        const current = open.filter((t) => !planned.includes(t)).sort(sortTasks);
        const done = list.filter(isDoneT).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
        const key = g.id || 'general';
        const tag = g.tagId ? cats.find((c) => c.id === g.tagId) : undefined;
        if (!g.id && secs.length && list.length === 0 && active === 'all') return null;
        return (
          <div key={key} className="pf-folder" style={{ ['--fc' as string]: g.color }}>
            <div className="pf-head">
              <span className="pf-ico"><FolderOpen size={17} /></span>
              <div className="grow" style={{ minWidth: 0 }}>
                <b>{g.name}</b>
                <small>{open.length} de făcut · {planned.length} planificate · {done.length} realizate{tag ? ` · tag ${tag.name}` : ''}</small>
              </div>
            </div>
            {current.length > 0 && <div className="task-list">{current.map((t) => <TaskRow key={t.id} task={t} date={dateOf(t)} showDate hideProject />)}</div>}
            {planned.length > 0 && (
              <>
                <div className="pf-sub">Planificate</div>
                <div className="task-list">{planned.map((t) => <TaskRow key={t.id} task={t} date={t.date} showDate hideProject />)}</div>
              </>
            )}
            <QuickAdd area={p.area} projectId={p.id} goalId={p.goalId} extra={{ sectionId: g.id, ...(tagFor(g) ? { categoryId: tagFor(g) } : {}) }} placeholder={`Task nou în ${g.name}…`} />
            {done.length > 0 && (
              <>
                <button type="button" className="pf-hist" onClick={() => setHist({ ...hist, [key]: !hist[key] })}>
                  <CheckCircle size={14} /> Istoric · {done.length} realizate {hist[key] ? '▴' : '▾'}
                </button>
                {hist[key] && <div className="task-list">{done.map((t) => <TaskRow key={t.id} task={t} date={t.date} showDate hideProject />)}</div>}
              </>
            )}
          </div>
        );
      })}
      {manage && <FolderManager p={p} onClose={() => setManage(false)} />}
    </>
  );
}

function FolderManager({ p, onClose }: { p: Project; onClose: () => void }) {
  const cats = useStore((s) => s.categories);
  const live = useStore((s) => s.projects.find((x) => x.id === p.id)) || p;
  const secs = live.sections || [];
  const [name, setName] = useState('');
  const add = (n: string, i = secs.length) => actions.saveSection(p.id, { id: uid(), name: n, color: FOLDER_COLORS[i % FOLDER_COLORS.length], tagId: null });
  const tagOptions = cats.filter((c) => !c.parentId).flatMap((r) => [r, ...cats.filter((c) => c.parentId === r.id)]);
  return (
    <Sheet title="Foldere în proiect" onClose={onClose} closeLabel="Închide" onDone={() => { if (name.trim()) add(name.trim()); onClose(); }} doneLabel="Gata">
      <div className="wiz-note" style={{ marginTop: 0, marginBottom: 14 }}>
        <FolderOpen size={15} /> Împarte proiectul în foldere. Leagă un folder de un tag și taskurile cu acel tag (sau subtagurile lui) apar automat acolo.
      </div>
      <div className="prop-group">
        {secs.map((x, i) => (
          <div key={x.id} className="pf-edit">
            <button type="button" className="pf-color" style={{ background: x.color }} onClick={() => actions.saveSection(p.id, { ...x, color: FOLDER_COLORS[(FOLDER_COLORS.indexOf(x.color) + 1) % FOLDER_COLORS.length] })} aria-label="Schimbă culoarea" />
            <input value={x.name} onChange={(e) => actions.saveSection(p.id, { ...x, name: e.target.value })} />
            <label className="pf-tagsel">
              <select value={x.tagId || ''} onChange={(e) => actions.saveSection(p.id, { ...x, tagId: e.target.value || null })}>
                <option value="">Fără tag</option>
                {tagOptions.map((c) => <option key={c.id} value={c.id}>{c.parentId ? `  ${cats.find((r) => r.id === c.parentId)?.name} › ${c.name}` : c.name}</option>)}
              </select>
            </label>
            <button type="button" className="faint" onClick={() => confirm(`Ștergi folderul „${x.name}”? Taskurile rămân în proiect.`) && actions.deleteSection(p.id, x.id)} aria-label="Șterge"><X size={16} /></button>
            {void i}
          </div>
        ))}
        <form className="pf-edit" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { add(name.trim()); setName(''); } }}>
          <span className="pf-color" style={{ background: 'var(--track)' }} />
          <input placeholder="Folder nou (ex: Vânzări)…" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => { if (name.trim()) { add(name.trim()); setName(''); } }} enterKeyHint="done" />
          <button type="submit" className="tp-save" disabled={!name.trim()}>Adaugă</button>
        </form>
      </div>
      <div className="prop-group-title" style={{ marginTop: 18 }}>Seturi rapide</div>
      <div className="col" style={{ gap: 8 }}>
        {FOLDER_SETS.map((set) => (
          <button
            key={set.label}
            type="button"
            className="btn block"
            onClick={() => {
              const existing = new Set(secs.map((x) => x.name.toLowerCase()));
              // leagă automat de subtagurile cu același nume, dacă există
              const toAdd = set.items.filter((n) => !existing.has(n.toLowerCase())).map((n, k) => ({
                id: uid(),
                name: n,
                color: FOLDER_COLORS[(secs.length + k) % FOLDER_COLORS.length],
                tagId: cats.find((c) => c.name.toLowerCase() === n.toLowerCase())?.id || null,
              }));
              if (toAdd.length) actions.addSections(p.id, toAdd);
            }}
          >
            <FolderPlus size={15} /> {set.label}: {set.items.join(' · ')}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
