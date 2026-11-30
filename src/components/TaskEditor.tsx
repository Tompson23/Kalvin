import { useState } from 'react';
import { Briefcase, Calendar, Clock, Flag, Plus, Repeat as RepeatIcon, Trash2, User, X } from 'lucide-react';
import { Priority, Repeat, Status, Task } from '../types';
import { actions, AREA_COLOR, uid, useStore } from '../store';
import { addDays, todayKey, WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT, fmtDuration } from '../date';
import { nav } from '../ui';
import { Check, Segmented, Sheet } from './ui';
import { Icon } from './Icon';
import { PRIO_COLOR } from './TaskRow';

const REPEATS: { v: Repeat; l: string }[] = [
  { v: 'none', l: 'Niciodată' },
  { v: 'daily', l: 'Zilnic' },
  { v: 'weekdays', l: 'Zile lucrătoare' },
  { v: 'weekly', l: 'Săptămânal' },
  { v: 'monthly', l: 'Lunar' },
];
const DURATIONS = [15, 30, 45, 60, 90, 120, 180];

export function TaskEditor({ initial, isNew }: { initial: Task; isNew: boolean }) {
  const [t, setT] = useState<Task>(initial);
  const [sub, setSub] = useState('');
  const projects = useStore((s) => s.projects.filter((p) => !p.archived));
  const goals = useStore((s) => s.goals.filter((g) => !g.archived));
  const categories = useStore((s) => s.categories);
  const up = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }));
  const today = todayKey();

  const save = () => {
    if (!t.title.trim()) return;
    const final = { ...t, title: t.title.trim() };
    if (final.repeat === 'weekly' && !final.repeatDays.length && final.date) final.repeatDays = [new Date(final.date + 'T00:00').getDay()];
    if (final.repeat !== 'none' && !final.date) final.date = today;
    if (final.repeat === 'none' && final.status === 'done' && !final.completedAt) final.completedAt = Date.now();
    if (final.status !== 'done') final.completedAt = null;
    actions.saveTask(final);
    nav.toast(isNew ? 'Task adăugat' : 'Salvat');
  };

  const areaProjects = projects.filter((p) => p.area === t.area);
  const areaGoals = goals.filter((g) => g.area === t.area);

  return (
    <Sheet title={isNew ? 'Task nou' : 'Detalii task'} onClose={nav.close} onDone={() => { save(); nav.close(); }} doneLabel={isNew ? 'Adaugă' : 'Salvează'} doneDisabled={!t.title.trim()}>
      <input
        className="title-input"
        placeholder="Ce ai de făcut?"
        value={t.title}
        autoFocus={isNew}
        onChange={(e) => up({ title: e.target.value })}
        enterKeyHint="done"
      />

      <div className="field">
        <Segmented
          value={t.area}
          onChange={(area) => up({ area, projectId: null, goalId: null })}
          options={[
            { value: 'work', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><Briefcase size={15} /> Work</span> },
            { value: 'personal', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><User size={15} /> Personal</span> },
          ]}
        />
      </div>

      {/* Date & time */}
      <div className="field">
        <label>Când</label>
        <div className="chips" style={{ marginBottom: 10 }}>
          {[
            { l: 'Azi', v: today },
            { l: 'Mâine', v: addDays(today, 1) },
            { l: 'Săpt. viitoare', v: addDays(today, 7) },
            { l: 'Fără dată', v: null },
          ].map((o) => (
            <button key={o.l} className={`chip ${t.date === o.v ? 'on' : ''}`} onClick={() => up({ date: o.v })}>
              {o.l}
            </button>
          ))}
        </div>
        <div className="group">
          <label className="group-row">
            <span className="lead" style={{ background: 'linear-gradient(135deg,#fb7185,#e11d48)' }}><Calendar size={16} /></span>
            <span className="grow">Data</span>
            <input type="date" className="bare" style={{ textAlign: 'right', flex: '0 0 auto', color: 'var(--text-2)' }} value={t.date || ''} onChange={(e) => up({ date: e.target.value || null })} />
          </label>
          <label className="group-row">
            <span className="lead" style={{ background: 'linear-gradient(135deg,#60a5fa,#2563eb)' }}><Clock size={16} /></span>
            <span className="grow">Ora</span>
            {t.time && (
              <button className="icon-btn sm" style={{ width: 26, height: 26 }} onClick={(e) => { e.preventDefault(); up({ time: null }); }}>
                <X size={13} />
              </button>
            )}
            <input type="time" className="bare" style={{ textAlign: 'right', flex: '0 0 auto', color: t.time ? 'var(--text)' : 'var(--text-3)' }} value={t.time || ''} onChange={(e) => up({ time: e.target.value || null })} />
          </label>
          {t.time && (
            <div className="group-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <span className="small muted">Durată · {fmtDuration(t.duration)}</span>
              <div className="chips" style={{ margin: '0 -14px', padding: '0 14px' }}>
                {DURATIONS.map((d) => (
                  <button key={d} className={`chip ${t.duration === d ? 'on' : ''}`} onClick={() => up({ duration: d })}>
                    {fmtDuration(d)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="group-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <span className="row small muted"><RepeatIcon size={14} /> Repetă</span>
            <div className="chips" style={{ margin: '0 -14px', padding: '0 14px' }}>
              {REPEATS.map((r) => (
                <button key={r.v} className={`chip ${t.repeat === r.v ? 'on' : ''}`} onClick={() => up({ repeat: r.v })}>
                  {r.l}
                </button>
              ))}
            </div>
            {t.repeat === 'weekly' && (
              <div className="row" style={{ gap: 6, marginTop: 4 }}>
                {WEEKDAYS_MON_FIRST.map((d) => {
                  const on = t.repeatDays.includes(d);
                  return (
                    <button
                      key={d}
                      className={`chip ${on ? 'on' : ''}`}
                      style={{ padding: '8px 0', flex: 1, justifyContent: 'center' }}
                      onClick={() => up({ repeatDays: on ? t.repeatDays.filter((x) => x !== d) : [...t.repeatDays, d] })}
                    >
                      {WEEKDAYS_SHORT[d]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Status (kanban) */}
      {t.repeat === 'none' && (
        <div className="field">
          <label>Status</label>
          <Segmented<Status>
            value={t.status}
            onChange={(status) => up({ status })}
            options={[
              { value: 'todo', label: 'De făcut' },
              { value: 'doing', label: 'În lucru' },
              { value: 'done', label: 'Gata' },
            ]}
          />
        </div>
      )}

      {/* Priority */}
      <div className="field">
        <label>Prioritate</label>
        <div className="row" style={{ gap: 8 }}>
          {(['Fără', 'Scăzută', 'Medie', 'Mare'] as const).map((l, i) => (
            <button
              key={l}
              className={`chip ${t.priority === i ? 'on' : ''}`}
              style={{ flex: 1, justifyContent: 'center', padding: '9px 4px' }}
              onClick={() => up({ priority: i as Priority })}
            >
              {i > 0 && <Flag size={12} color={PRIO_COLOR[i]} fill={PRIO_COLOR[i]} />}
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Project */}
      <div className="field">
        <label>Proiect</label>
        <div className="chips">
          <button className={`chip ${!t.projectId ? 'on' : ''}`} onClick={() => up({ projectId: null })}>Niciunul</button>
          {areaProjects.map((p) => (
            <button key={p.id} className={`chip ${t.projectId === p.id ? 'on' : ''}`} onClick={() => up({ projectId: p.id, goalId: t.goalId })}>
              <Icon name={p.icon} size={14} color={t.projectId === p.id ? 'currentColor' : p.color} />
              {p.name}
            </button>
          ))}
          {areaProjects.length === 0 && <span className="small faint" style={{ alignSelf: 'center' }}>Niciun proiect {t.area === 'work' ? 'work' : 'personal'} încă</span>}
        </div>
      </div>

      {/* Goal */}
      <div className="field">
        <label>Obiectiv</label>
        <div className="chips">
          <button className={`chip ${!t.goalId ? 'on' : ''}`} onClick={() => up({ goalId: null })}>Niciunul</button>
          {areaGoals.map((g) => (
            <button key={g.id} className={`chip ${t.goalId === g.id ? 'on' : ''}`} onClick={() => up({ goalId: g.id })}>
              <Icon name={g.icon} size={14} color={t.goalId === g.id ? 'currentColor' : g.color} />
              {g.title}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <div className="field">
        <label>Categorie</label>
        <div className="chips">
          <button className={`chip ${!t.categoryId ? 'on' : ''}`} onClick={() => up({ categoryId: null })}>Niciuna</button>
          {categories.map((c) => (
            <button key={c.id} className={`chip ${t.categoryId === c.id ? 'on' : ''}`} onClick={() => up({ categoryId: c.id })}>
              <Icon name={c.icon} size={14} color={t.categoryId === c.id ? 'currentColor' : c.color} />
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Subtasks */}
      <div className="field">
        <label>Checklist {t.subtasks.length > 0 && `· ${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length}`}</label>
        <div className="group">
          {t.subtasks.map((s) => (
            <div className="subtask" key={s.id}>
              <Check on={s.done} size={22} color={AREA_COLOR[t.area]} onToggle={() => up({ subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />
              <input
                value={s.title}
                style={{ textDecoration: s.done ? 'line-through' : undefined, color: s.done ? 'var(--text-3)' : undefined }}
                onChange={(e) => up({ subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) })}
              />
              <button className="faint" onClick={() => up({ subtasks: t.subtasks.filter((x) => x.id !== s.id) })}>
                <X size={16} />
              </button>
            </div>
          ))}
          <form
            className="subtask"
            onSubmit={(e) => {
              e.preventDefault();
              if (!sub.trim()) return;
              up({ subtasks: [...t.subtasks, { id: uid(), title: sub.trim(), done: false }] });
              setSub('');
            }}
          >
            <Plus size={20} color="var(--text-3)" />
            <input placeholder="Adaugă pas…" value={sub} onChange={(e) => setSub(e.target.value)} enterKeyHint="enter" />
          </form>
        </div>
      </div>

      <div className="field">
        <label>Notițe</label>
        <textarea className="textarea" placeholder="Detalii, linkuri, idei…" value={t.notes} onChange={(e) => up({ notes: e.target.value })} />
      </div>

      {!isNew && (
        <button
          className="btn danger block"
          style={{ marginTop: 8 }}
          onClick={() => {
            if (confirm('Ștergi acest task?')) {
              actions.deleteTask(t.id);
              nav.close();
              nav.toast('Task șters');
            }
          }}
        >
          <Trash2 size={17} /> Șterge task
        </button>
      )}
    </Sheet>
  );
}
