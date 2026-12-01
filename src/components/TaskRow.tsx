import { useRef, useState } from 'react';
import { Ban, CalendarBlank, PencilSimple, SlidersHorizontal, Sun, Sunrise, CalendarArrowUp, CalendarRange, Clock, Flag, ListChecks, Plus, Repeat, Trash2, AlignLeft, Timer } from './icons';
import { Task } from '../types';
import { actions, AREA_COLOR, useStore } from '../store';
import { fmtSpan, goalStats, isDoneOn, isRunning, lastDay, spanInfo, trackedMs } from '../logic';
import { TimerButton } from './Timer';
import { SubtaskLine } from './SubtaskLine';
import { tagPath } from './TagPicker';
import { addDays, fmtDuration, relativeLabel, todayKey } from '../date';
import { haptic, nav } from '../ui';
import { Check } from './ui';
import { Icon } from './Icon';

export const PRIO_COLOR = ['', '#60a5fa', '#fbbf24', '#fb7185'];

export function PrioFlag({ p }: { p: number }) {
  if (!p) return null;
  return (
    <span style={{ color: PRIO_COLOR[p] }}>
      <Flag size={11} fill={PRIO_COLOR[p]} />
    </span>
  );
}

export function TaskRow({
  task, date, showDate, hideProject, compact,
}: { task: Task; date: string | null; showDate?: boolean; hideProject?: boolean; compact?: boolean }) {
  const project = useStore((s) => (task.projectId ? s.projects.find((p) => p.id === task.projectId) : undefined));
  const category = useStore((s) => (task.categoryId ? s.categories.find((c) => c.id === task.categoryId) : undefined));
  const allCats = useStore((s) => s.categories);
  const goal = useStore((s) => {
    const gid = task.goalId || (task.projectId ? s.projects.find((p) => p.id === task.projectId)?.goalId : null);
    return gid ? s.goals.find((g) => g.id === gid) : undefined;
  });
  const done = isDoneOn(task, date);
  // cât crește obiectivul când bifezi acest task
  const goalShare = useStore((s) => {
    if (!goal || task.goalRole === 'support') return 0;
    const st = goalStats(s, goal);
    const a = st.actions.find((x) => x.task.id === task.id);
    if (!a) return 0;
    const metricW = st.metricPct !== null ? 0.5 : 1;
    return a.share * (1 - a.fraction) * metricW;
  });
  const color = project?.color || category?.color || AREA_COLOR[task.area];

  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const start = useRef<{ x: number; y: number; locked: null | 'x' | 'y' } | null>(null);
  const openW = 152;

  const onToggle = () => {
    const wasDone = done;
    actions.toggleTask(task.id, date);
    if (!wasDone) {
      if (goal && goalShare >= 1) nav.toast(`+${Math.round(goalShare)}% · ${goal.title} ✦`);
      else if (task.goalId || project?.goalId) nav.toast('Progres obiectiv actualizat ✦');
    }
  };

  const subDone = task.subtasks.filter((s) => s.done).length;
  const span = spanInfo(task, date);
  const [showSubs, setShowSubs] = useState(false);
  const [quick, setQuick] = useState(false);
  const [newSub, setNewSub] = useState('');
  const today = todayKey();
  const overdue = task.repeat === 'none' && task.date && lastDay(task) < today && !done;

  return (
    <div className={`task-wrap ${showSubs ? 'open' : ''}`}>
    <div className="swipe">
      <div className="swipe-actions" style={{ visibility: dx < 0 ? 'visible' : 'hidden' }}>
        <button
          style={{ background: 'linear-gradient(135deg,#6366f1,#4338ca)' }}
          onClick={() => {
            if (task.repeat === 'none') actions.moveTask(task.id, addDays(date && date >= today ? date : today, 1));
            setDx(0);
            nav.toast(task.repeat === 'none' ? 'Mutat pe mâine' : 'Taskurile recurente nu se mută');
          }}
        >
          <CalendarArrowUp size={20} />
          Mâine
        </button>
        <button
          style={{ background: 'linear-gradient(135deg,#fb7185,#e11d48)' }}
          onClick={() => {
            haptic(20);
            actions.deleteTask(task.id);
            nav.toast('Task șters');
          }}
        >
          <Trash2 size={20} />
          Șterge
        </button>
      </div>
      <div
        className={`task ${done ? 'done' : ''} ${drag ? 'dragging' : ''}`}
        style={{ transform: `translateX(${dx}px)` }}
        onTouchStart={(e) => {
          start.current = { x: e.touches[0].clientX - dx, y: e.touches[0].clientY, locked: null };
        }}
        onTouchMove={(e) => {
          const s = start.current;
          if (!s) return;
          const x = e.touches[0].clientX - s.x;
          const y = e.touches[0].clientY - s.y;
          if (!s.locked) {
            if (Math.abs(x) > 8 || Math.abs(y) > 8) s.locked = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
            else return;
          }
          if (s.locked === 'x') {
            setDrag(true);
            setDx(Math.max(-openW - 30, Math.min(0, x)));
          }
        }}
        onTouchEnd={() => {
          if (start.current?.locked === 'x') {
            setDx(dx < -openW / 2 ? -openW : 0);
            if (dx < -openW / 2) haptic();
          }
          setDrag(false);
          start.current = null;
        }}
        onClick={() => {
          if (dx !== 0) {
            setDx(0);
            return;
          }
          nav.open({ kind: 'task', task, isNew: false });
        }}
      >
        <div className="bar" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
        <Check on={done} color={color} onToggle={onToggle} />
        <div className="grow">
          <div className="title">{task.title || 'Fără titlu'}</div>
          {!compact && (
            <div className="meta">
              {task.time && (
                <span>
                  <Clock size={11} /> {task.time} · {fmtDuration(task.duration)}
                </span>
              )}
              {span && (
                <span className="span-tag" style={{ ['--sc' as string]: color }}>
                  <CalendarRange size={11} /> {span.day ? `Ziua ${span.day}/${span.total}` : `${span.total} zile`} · până {relativeLabel(task.endDate).toLowerCase()}
                </span>
              )}
              {showDate && !span && (task.date || task.repeat !== 'none') && (
                <span style={overdue ? { color: 'var(--bad)' } : undefined}>{relativeLabel(task.date)}</span>
              )}
              {project && !hideProject && (
                <span>
                  {project.image ? <img className="pm-mini" src={project.image} alt="" /> : <Icon name={project.icon} size={11} color={project.color} />} {project.name}
                </span>
              )}
              {category && (
                <span>
                  <Icon name={category.icon} size={11} color={category.color} /> {tagPath(category, allCats)}
                </span>
              )}
              {goal && (
                <span style={{ color: goal.color }}>
                  <Icon name={goal.icon} size={11} /> {goal.title}
                </span>
              )}
              {task.repeat !== 'none' && (
                <span>
                  <Repeat size={11} />
                </span>
              )}
              {task.subtasks.length > 0 && (
                <button
                  type="button"
                  className={`sub-chip ${showSubs ? 'on' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    haptic();
                    setShowSubs(!showSubs);
                  }}
                >
                  <ListChecks size={12} /> {subDone}/{task.subtasks.length}
                  <i className="sub-chip-bar"><b style={{ width: `${(subDone / task.subtasks.length) * 100}%`, background: color }} /></i>
                </button>
              )}
              {task.subtasks.length === 0 && !done && !compact && (
                <button
                  type="button"
                  className="add-sub"
                  onClick={(e) => {
                    e.stopPropagation();
                    haptic();
                    setShowSubs(true);
                  }}
                >
                  <Plus size={11} /> Subtask
                </button>
              )}
              {task.notes && (
                <span>
                  <AlignLeft size={11} />
                </span>
              )}
              {trackedMs(task) > 0 && !isRunning(task) && (
                <span>
                  <Timer size={11} /> {fmtSpan(trackedMs(task))}
                </span>
              )}
              {goal && task.goalRole !== 'support' && !done && (
                <span className="gain" style={{ color: goal.color, fontWeight: 600 }}>+{Math.round(goalShare)}%</span>
              )}
              {task.status === 'doing' && task.repeat === 'none' && !done && (
                <span style={{ color: '#fbbf24' }}>● În lucru</span>
              )}
            </div>
          )}
        </div>
        <PrioFlag p={task.priority} />
        {!compact && (
          <button
            type="button"
            className={`mini-edit row-edit ${quick ? 'on' : ''}`}
            aria-label="Editare rapidă"
            onClick={(e) => {
              e.stopPropagation();
              haptic();
              setQuick(!quick);
            }}
          >
            <PencilSimple size={15} />
          </button>
        )}
        <TimerButton task={task} date={date} />
      </div>
    </div>
    {quick && <QuickEditPanel task={task} color={color} onClose={() => setQuick(false)} />}
    {showSubs && (
      <div className="subs-panel" style={{ ['--sc' as string]: color }}>
        {task.subtasks.map((st) => (
          <SubtaskLine
            key={st.id}
            st={st}
            taskId={task.id}
            color={color}
            onToggle={() => actions.toggleSubtask(task.id, st.id)}
            onChange={(p) => actions.updateSubtask(task.id, st.id, p)}
            onDelete={() => actions.deleteSubtask(task.id, st.id)}
          />
        ))}
        <form
          className="subs-add"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newSub.trim()) return;
            actions.addSubtask(task.id, newSub.trim());
            setNewSub('');
          }}
        >
          <Plus size={16} />
          <input
            value={newSub}
            autoFocus={task.subtasks.length === 0}
            onChange={(e) => setNewSub(e.target.value)}
            onBlur={() => { if (!newSub.trim() && task.subtasks.length === 0) setShowSubs(false); }}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setShowSubs(false); } }}
            placeholder="Adaugă subtask…"
            enterKeyHint="enter"
          />
        </form>
      </div>
    )}
    </div>
  );
}

/** Editare rapidă sub task: titlu, dată, prioritate — fără să deschizi editorul complet */
function QuickEditPanel({ task, color, onClose }: { task: Task; color: string; onClose: () => void }) {
  const [title, setTitle] = useState(task.title);
  const today = todayKey();
  const tomorrow = addDays(today, 1);
  const saveTitle = () => {
    if (title.trim() && title.trim() !== task.title) actions.patchTask(task.id, { title: title.trim() });
  };
  const setDate = (d: string | null) => {
    if (task.repeat !== 'none') actions.patchTask(task.id, { date: d || today });
    else actions.moveTask(task.id, d);
  };
  const custom = task.date && task.date !== today && task.date !== tomorrow;
  return (
    <div className="quick-edit" style={{ ['--sc' as string]: color }}>
      <input
        className="qe-title"
        value={title}
        autoFocus
        onChange={(e) => setTitle(e.target.value)}
        onBlur={saveTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { saveTitle(); onClose(); }
          if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
        }}
      />
      <div className="qe-row">
        <button type="button" className={`stl-chip ${task.date === today ? 'on' : ''}`} onClick={() => setDate(today)}><Sun size={13} /> Azi</button>
        <button type="button" className={`stl-chip ${task.date === tomorrow ? 'on' : ''}`} onClick={() => setDate(tomorrow)}><Sunrise size={13} /> Mâine</button>
        <label className={`stl-chip ${custom ? 'on' : ''}`}>
          <CalendarBlank size={13} /> {custom ? relativeLabel(task.date) : 'Dată'}
          <input type="date" value={task.date || ''} onChange={(e) => setDate(e.target.value || null)} />
        </label>
        {task.repeat === 'none' && <button type="button" className={`stl-chip ${!task.date ? 'on' : ''}`} onClick={() => setDate(null)}><Ban size={13} /> Fără</button>}
      </div>
      <div className="qe-row">
        <span className="qe-l">Prioritate</span>
        {[0, 1, 2, 3].map((p) => (
          <button key={p} type="button" className={`qe-prio ${task.priority === p ? 'on' : ''}`} style={{ ['--pc' as string]: p ? PRIO_COLOR[p] : 'var(--text-3)' }} onClick={() => actions.patchTask(task.id, { priority: p as Task['priority'] })}>
            {p ? <Flag size={13} fill={PRIO_COLOR[p]} /> : '—'}
          </button>
        ))}
        <span className="grow" />
        <button type="button" className="stl-chip" onClick={() => { saveTitle(); onClose(); nav.open({ kind: 'task', task, isNew: false }); }}>
          <SlidersHorizontal size={13} /> Editor complet
        </button>
        <button type="button" className="stl-chip on" onClick={() => { saveTitle(); onClose(); }}>Gata</button>
      </div>
    </div>
  );
}
