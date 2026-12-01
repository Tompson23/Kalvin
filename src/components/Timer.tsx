import { useEffect, useState } from 'react';
import { Check, Pause, Play, Square } from './icons';
import { Task } from '../types';
import { actions, AREA_COLOR, useStore } from '../store';
import { fmtClock, fmtSpan, isDoneOn, isRunning, runningEntry, runningSub, trackedMs } from '../logic';
import { todayKey } from '../date';
import { haptic, nav } from '../ui';

/** Re-render la fiecare secundă cât timp `active` e adevărat */
export function useNow(active: boolean, every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(i);
  }, [active, every]);
  return now;
}

export function useRunningTask(): Task | null {
  return useStore((s) => s.tasks.find((t) => isRunning(t)) || null);
}

/** Buton ▶ / ■ pe rândul unui task */
export function TimerButton({ task, date }: { task: Task; date: string | null }) {
  const running = !!runningEntry(task);
  const now = useNow(running);
  const done = isDoneOn(task, date);
  if (done && !running) return null;
  return (
    <button
      type="button"
      className={`timer-btn ${running ? 'on' : ''}`}
      aria-label={running ? 'Oprește cronometrul' : 'Pornește cronometrul'}
      onClick={(e) => {
        e.stopPropagation();
        haptic(12);
        if (running) actions.stopTimer(task.id);
        else {
          actions.startTimer(task.id);
          nav.toast('Cronometru pornit ▶');
        }
      }}
    >
      {running ? (
        <>
          <span className="tb-time">{fmtClock(trackedMs(task, now))}</span>
          <Pause size={13} fill="currentColor" />
        </>
      ) : (
        <Play size={13} fill="currentColor" />
      )}
    </button>
  );
}

/** Bandou flotant cu taskul în lucru */
export function TimerBar() {
  const task = useRunningTask();
  const now = useNow(!!task);
  const project = useStore((s) => (task?.projectId ? s.projects.find((p) => p.id === task.projectId) : undefined));
  if (!task) return null;
  const entry = runningEntry(task)!;
  const sub = runningSub(task);
  const color = project?.color || AREA_COLOR[task.area];
  return (
    <div className="timer-bar" style={{ ['--tc' as string]: color }}>
      <button type="button" className="tbar-main" onClick={() => nav.open({ kind: 'task', task, isNew: false })}>
        <span className="tbar-dot" />
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="tbar-title">{sub ? <><span className="tbar-parent">{task.title} ›</span> {sub.title}</> : task.title}</span>
          <span className="tbar-sub">Sesiune {fmtClock(now - entry.s)} · total {fmtSpan(trackedMs(task, now))}</span>
        </span>
        <span className="tbar-clock">{fmtClock(now - entry.s)}</span>
      </button>
      <button type="button" className="tbar-btn" aria-label="Pauză" onClick={() => { haptic(); actions.stopTimer(task.id); nav.toast('Cronometru oprit'); }}>
        <Square size={15} fill="currentColor" />
      </button>
      <button
        type="button"
        className="tbar-btn done"
        aria-label="Gata"
        onClick={() => {
          haptic(20);
          actions.stopTimer(task.id, true, todayKey());
          nav.toast(`Gata ✓ · ${fmtSpan(trackedMs(task, Date.now()))} lucrate`);
        }}
      >
        <Check size={18} strokeWidth={3} />
      </button>
    </div>
  );
}
