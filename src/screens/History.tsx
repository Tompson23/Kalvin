import { useMemo, useState } from 'react';
import { ArrowCounterClockwise, CheckCircle2, ChevronLeft, PencilSimple } from '../components/icons';
import { AreaFilter, Task } from '../types';
import { actions, AREA_COLOR, useStore } from '../store';
import { keyOfTs, matchesArea, trackedMs, fmtSpan, logMs } from '../logic';
import { fmtLong, todayKey, addDays } from '../date';
import { haptic, nav } from '../ui';
import { Empty } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { ProjectMark } from '../components/ProjectMark';
import { AreaChips } from './Today';

type Entry =
  | { kind: 'task'; at: number; date: string; task: Task; occ: string | null }
  | { kind: 'sub'; at: number; date: string; task: Task; subId: string; title: string; ms: number };

/** Istoric: tot ce ai bifat, pe zile — poți debifa sau edita complet */
export function HistoryScreen() {
  const s = useStore((s) => s);
  const [filter, setFilter] = useState<AreaFilter>('all');
  const [project, setProject] = useState<string>('');
  const [days, setDays] = useState(14);
  const today = todayKey();
  const from = addDays(today, -(days - 1));

  const entries = useMemo(() => {
    const out: Entry[] = [];
    for (const t of s.tasks) {
      if (!matchesArea(t.area, filter)) continue;
      if (project && t.projectId !== project) continue;
      if (t.repeat === 'none') {
        if (t.status === 'done') {
          const at = t.completedAt || t.createdAt;
          const d = keyOfTs(at);
          if (d >= from) out.push({ kind: 'task', at, date: d, task: t, occ: t.date });
        }
      } else {
        for (const d of t.doneDates) if (d >= from && d <= today) out.push({ kind: 'task', at: new Date(d + 'T23:59').getTime(), date: d, task: t, occ: d });
      }
      for (const st of t.subtasks) {
        if (!st.done) continue;
        const at = st.doneAt || st.timeLog?.[st.timeLog.length - 1]?.e || t.completedAt || null;
        const d = at ? keyOfTs(at) : st.date || null;
        if (!d || d < from) continue;
        out.push({ kind: 'sub', at: at || new Date(d + 'T12:00').getTime(), date: d, task: t, subId: st.id, title: st.title, ms: logMs(st.timeLog) });
      }
    }
    return out.sort((a, b) => b.at - a.at);
  }, [s.tasks, filter, project, from, today]);

  const byDay = new Map<string, Entry[]>();
  for (const e of entries) byDay.set(e.date, [...(byDay.get(e.date) || []), e]);
  const projects = s.projects.filter((p) => !p.archived);
  const totalMs = entries.reduce((a, e) => a + (e.kind === 'task' ? (e.task.repeat === 'none' ? trackedMs(e.task) : 0) : e.ms), 0);

  return (
    <div className="screen">
      <button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Înapoi</button>
      <div className="header" style={{ marginTop: 0 }}>
        <div>
          <div className="eyebrow">{entries.length} realizate în ultimele {days} zile{totalMs ? ` · ${fmtSpan(totalMs)} lucrat` : ''}</div>
          <h1>Istoric</h1>
        </div>
      </div>
      <AreaChips value={filter} onChange={setFilter} />
      <div className="hist-filters">
        <label className="an-select" style={{ minWidth: 0 }}>
          <select value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">Toate proiectele</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div className="seg-mini">
          {[7, 14, 30, 90].map((d) => <button key={d} type="button" className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d}z</button>)}
        </div>
      </div>
      <div className="wiz-note" style={{ marginTop: 12 }}>
        <ArrowCounterClockwise size={15} /> Ai bifat ceva din greșeală? Apasă pe bifă ca să-l debifezi, sau pe ✎ / pe titlu ca să-l editezi complet.
      </div>

      {[...byDay.entries()].map(([d, list]) => (
        <div key={d}>
          <div className="day-group-title">
            <b>{d === today ? 'Azi' : d === addDays(today, -1) ? 'Ieri' : fmtLong(d)}</b>
            <span className="small faint">{list.length} realizate</span>
          </div>
          <div className="task-list">
            {list.map((e) =>
              e.kind === 'task' ? (
                <TaskRow key={`t-${e.task.id}-${e.date}`} task={e.task} date={e.occ} showDate />
              ) : (
                <SubDone key={`s-${e.subId}`} task={e.task} subId={e.subId} title={e.title} ms={e.ms} />
              )
            )}
          </div>
        </div>
      ))}
      {entries.length === 0 && <Empty icon={<CheckCircle2 size={24} />} title="Nimic realizat în perioada asta" sub="Ce bifezi apare aici, grupat pe zile." />}
    </div>
  );
}

function SubDone({ task, subId, title, ms }: { task: Task; subId: string; title: string; ms: number }) {
  const project = useStore((s) => (task.projectId ? s.projects.find((p) => p.id === task.projectId) : undefined));
  const color = project?.color || AREA_COLOR[task.area];
  return (
    <div className="hist-sub" style={{ ['--tc' as string]: color }}>
      <button
        type="button"
        className="check on"
        style={{ background: `linear-gradient(135deg, ${color}, ${color})`, color }}
        aria-label="Debifează subtaskul"
        onClick={() => {
          haptic(12);
          actions.toggleSubtask(task.id, subId);
          nav.toast('Subtask debifat');
        }}
      >
        <CheckCircle2 size={14} color="#fff" />
      </button>
      <div className="grow" style={{ minWidth: 0 }} onClick={() => nav.open({ kind: 'task', task, isNew: false })}>
        <div className="hist-sub-title ellipsis">↳ {title}</div>
        <div className="hist-sub-meta">
          {project && <><ProjectMark p={project} size={13} /> {project.name} · </>}subtask în „{task.title}”{ms ? ` · ${fmtSpan(ms)}` : ''}
        </div>
      </div>
      <button type="button" className="mini-edit" aria-label="Editează" onClick={() => nav.open({ kind: 'task', task, isNew: false })}><PencilSimple size={14} /></button>
    </div>
  );
}
