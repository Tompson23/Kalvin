import { useState } from 'react';
import { Pause, Play, Ban, CalendarBlank, Check as CheckI, PencilSimple as PenNib, Sun, Sunrise, Trash2 } from './icons';
import { Subtask } from '../types';
import { actions, useStore } from '../store';
import { fmtClock, fmtSpan, logMs } from '../logic';
import { useNow } from './Timer';
import { addDays, relativeLabel, todayKey } from '../date';
import { haptic } from '../ui';
import { Check } from './ui';

/** Un subtask: bifă, titlu, termen și creion pentru editare rapidă în linie */
export function SubtaskLine({
  st, color, onToggle, onChange, onDelete, editable = true, taskId,
}: {
  st: Subtask;
  /** id-ul taskului părinte — activează cronometrul pe subtask */
  taskId?: string;
  color: string;
  onToggle: () => void;
  onChange: (p: Partial<Subtask>) => void;
  onDelete: () => void;
  editable?: boolean;
}) {
  const [edit, setEdit] = useState(false);
  // timpul se citește din starea salvată (editorul lucrează pe o copie locală)
  const live = useStore((s) => (taskId ? s.tasks.find((t) => t.id === taskId)?.subtasks.find((x) => x.id === st.id) : undefined));
  const log = live?.timeLog || st.timeLog || [];
  const running = log.some((e) => e.e === null);
  const now = useNow(running);
  const ms = logMs(log, now);
  const [title, setTitle] = useState(st.title);
  const today = todayKey();
  const overdue = !!st.date && st.date < today && !st.done;
  const save = () => {
    if (title.trim() && title.trim() !== st.title) onChange({ title: title.trim() });
    setEdit(false);
  };
  return (
    <div className={`stl ${st.done ? 'done' : ''} ${edit ? 'editing' : ''}`}>
      <div className="stl-row">
        <Check on={st.done} size={20} color={color} onToggle={onToggle} />
        {edit ? (
          <input
            className="stl-input"
            value={title}
            autoFocus
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); save(); }
              if (e.key === 'Escape') { e.stopPropagation(); setTitle(st.title); setEdit(false); }
            }}
          />
        ) : (
          <span className="grow stl-title" onClick={() => editable && setEdit(true)}>{st.title}</span>
        )}
        {!edit && st.date && <span className={`stl-date ${overdue ? 'bad' : ''}`}>{relativeLabel(st.date)}</span>}
        {!edit && taskId && live && (!st.done || ms > 0) && (
          <button
            type="button"
            className={`stl-timer ${running ? 'on' : ''}`}
            aria-label={running ? 'Oprește cronometrul subtaskului' : 'Pornește cronometrul pe subtask'}
            disabled={st.done && !running}
            onClick={(e) => {
              e.stopPropagation();
              haptic(12);
              if (running) actions.stopTimer(taskId);
              else actions.startTimer(taskId, st.id);
            }}
          >
            {running ? <><span>{fmtClock(ms)}</span><Pause size={11} fill="currentColor" /></> : <>{ms > 0 && <span>{fmtSpan(ms)}</span>}{!st.done && <Play size={11} fill="currentColor" />}</>}
          </button>
        )}
        {editable && (
          <button type="button" className={`mini-edit ${edit ? 'on' : ''}`} aria-label={edit ? 'Gata' : 'Editează subtaskul'} onClick={(e) => { e.stopPropagation(); haptic(); edit ? save() : setEdit(true); }}>
            {edit ? <CheckI size={14} /> : <PenNib size={14} />}
          </button>
        )}
      </div>
      {edit && (
        <div className="stl-tools">
          {[
            { l: 'Azi', v: today, i: <Sun size={13} /> },
            { l: 'Mâine', v: addDays(today, 1), i: <Sunrise size={13} /> },
          ].map((o) => (
            <button key={o.l} type="button" className={`stl-chip ${st.date === o.v ? 'on' : ''}`} onClick={() => onChange({ date: st.date === o.v ? null : o.v })}>
              {o.i} {o.l}
            </button>
          ))}
          <label className={`stl-chip ${st.date && st.date !== today && st.date !== addDays(today, 1) ? 'on' : ''}`}>
            <CalendarBlank size={13} /> {st.date && st.date !== today && st.date !== addDays(today, 1) ? relativeLabel(st.date) : 'Dată'}
            <input type="date" value={st.date || ''} onChange={(e) => onChange({ date: e.target.value || null })} />
          </label>
          {st.date && (
            <button type="button" className="stl-chip" onClick={() => onChange({ date: null })}>
              <Ban size={13} /> Fără
            </button>
          )}
          <button type="button" className="stl-chip danger" onClick={onDelete} aria-label="Șterge subtaskul">
            <Trash2 size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
