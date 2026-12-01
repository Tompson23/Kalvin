import { useEffect, useRef, useState } from 'react';
import {
  Ban, Briefcase, Calendar, CalendarDays, CalendarRange, CircleDot, Clock, Flag, Folder, ListChecks, Plus, Repeat as RepeatIcon,
  Sun, Sunrise, Tag, Target, Trash2, User, X, Sofa,
} from 'lucide-react';
import { Priority, Repeat, Status, Task } from '../types';
import { actions, AREA_COLOR, uid, useStore } from '../store';
import { addDays, fmtDuration, fmtShort, minToTime, relativeLabel, timeToMin, todayKey, weekday, WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT } from '../date';
import { nav } from '../ui';
import { Check, Segmented, Sheet } from './ui';
import { Icon } from './Icon';
import { PRIO_COLOR } from './TaskRow';
import { MiniCalendar, OptionList, PropGroup, PropRow, QuickGrid, SubPage } from './forms';

const REPEAT_LABEL: Record<Repeat, string> = {
  none: 'Niciodată',
  daily: 'Zilnic',
  weekdays: 'Zile lucrătoare',
  weekly: 'Săptămânal',
  monthly: 'Lunar',
};
const PRIO_LABEL = ['Fără', 'Scăzută', 'Medie', 'Mare'];
const STATUS_LABEL: Record<Status, string> = { todo: 'De făcut', doing: 'În lucru', done: 'Gata' };
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];

type Page = null | 'date' | 'time' | 'repeat' | 'priority' | 'project' | 'goal' | 'category' | 'status';

export function TaskEditor({ initial, isNew }: { initial: Task; isNew: boolean }) {
  const [t, setT] = useState<Task>(initial);
  const [page, setPage] = useState<Page>(null);
  const [sub, setSub] = useState('');
  const projects = useStore((s) => s.projects.filter((p) => !p.archived));
  const goals = useStore((s) => s.goals.filter((g) => !g.archived));
  const categories = useStore((s) => s.categories);
  const up = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }));
  const back = () => setPage(null);
  const today = todayKey();
  const titleRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = titleRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
    }
  }, [t.title, page]);

  const project = projects.find((p) => p.id === t.projectId);
  const goal = goals.find((g) => g.id === t.goalId);
  const category = categories.find((c) => c.id === t.categoryId);
  const accent = AREA_COLOR[t.area];

  const save = () => {
    if (!t.title.trim()) return;
    const final = { ...t, title: t.title.trim() };
    if (final.repeat === 'weekly' && !final.repeatDays.length && final.date) final.repeatDays = [weekday(final.date)];
    if (final.repeat !== 'none' && !final.date) final.date = today;
    if (final.repeat === 'none' && final.status === 'done' && !final.completedAt) final.completedAt = Date.now();
    if (final.status !== 'done') final.completedAt = null;
    actions.saveTask(final);
    nav.toast(isNew ? 'Task adăugat ✓' : 'Salvat');
  };
  const done = () => {
    save();
    nav.close();
  };

  const nextSat = (() => {
    const wd = weekday(today);
    return addDays(today, wd === 6 ? 7 : (6 - wd + 7) % 7 || 7);
  })();
  const nextMon = (() => {
    const wd = weekday(today);
    return addDays(today, ((8 - wd) % 7) || 7);
  })();

  const dateValue = t.date ? relativeLabel(t.date) : 'Fără dată';
  const timeValue = t.time ? `${t.time} – ${minToTime(timeToMin(t.time) + t.duration)}` : 'Oricând';

  /* ───────── Sub-pages ───────── */
  if (page) {
    let content;
    if (page === 'date') {
      content = (
        <>
          <QuickGrid
            value={t.date}
            onSelect={(date) => { up({ date }); back(); }}
            items={[
              { value: today, label: 'Azi', sub: fmtShort(today), icon: <Sun size={20} /> },
              { value: addDays(today, 1), label: 'Mâine', sub: fmtShort(addDays(today, 1)), icon: <Sunrise size={20} /> },
              { value: nextSat, label: 'Weekend', sub: fmtShort(nextSat), icon: <Sofa size={20} /> },
              { value: nextMon, label: 'Săpt. viitoare', sub: fmtShort(nextMon), icon: <CalendarRange size={20} /> },
              { value: null, label: 'Fără dată', sub: 'Inbox', icon: <Ban size={20} /> },
            ]}
          />
          <MiniCalendar value={t.date} onChange={(date) => { up({ date }); back(); }} />
        </>
      );
    } else if (page === 'time') {
      content = (
        <>
          <div className="time-hero">
            <input
              type="time"
              className="time-input"
              value={t.time || ''}
              onChange={(e) => up({ time: e.target.value || null })}
            />
            <span className="small muted">{t.time ? `până la ${minToTime(timeToMin(t.time) + t.duration)}` : 'Alege ora de început'}</span>
          </div>
          {!t.time && (
            <div className="row wrap" style={{ gap: 8, marginBottom: 16, justifyContent: 'center' }}>
              {['08:00', '09:00', '12:00', '14:00', '18:00', '20:00'].map((h) => (
                <button type="button" key={h} className="chip" onClick={() => up({ time: h })}>{h}</button>
              ))}
            </div>
          )}
          <div className="prop-group-title">Durată</div>
          <div className="dur-grid">
            {DURATIONS.map((d) => (
              <button type="button" key={d} className={`dur ${t.duration === d ? 'on' : ''}`} onClick={() => up({ duration: d })}>
                {fmtDuration(d)}
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 10, marginTop: 18 }}>
            {t.time && (
              <button type="button" className="btn grow" onClick={() => { up({ time: null }); back(); }}>
                <X size={16} /> Fără oră
              </button>
            )}
            <button type="button" className="btn primary grow" onClick={back}>Gata</button>
          </div>
        </>
      );
    } else if (page === 'repeat') {
      content = (
        <>
          <OptionList<Repeat>
            value={t.repeat}
            onSelect={(repeat) => {
              up({ repeat, repeatDays: repeat === 'weekly' && !t.repeatDays.length ? [weekday(t.date || today)] : t.repeatDays });
              if (repeat !== 'weekly') back();
            }}
            options={(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => ({
              value: r,
              label: REPEAT_LABEL[r],
              hint: r === 'weekdays' ? 'Luni – vineri' : r === 'monthly' && t.date ? `În fiecare lună pe ${new Date(t.date + 'T00:00').getDate()}` : undefined,
            }))}
          />
          {t.repeat === 'weekly' && (
            <>
              <div className="prop-group-title" style={{ marginTop: 18 }}>În zilele</div>
              <div className="wd-pick">
                {WEEKDAYS_MON_FIRST.map((d) => {
                  const on = t.repeatDays.includes(d);
                  return (
                    <button
                      type="button"
                      key={d}
                      className={on ? 'on' : ''}
                      onClick={() => up({ repeatDays: on ? t.repeatDays.filter((x) => x !== d) : [...t.repeatDays, d] })}
                    >
                      {WEEKDAYS_SHORT[d]}
                    </button>
                  );
                })}
              </div>
              <button type="button" className="btn primary block" style={{ marginTop: 18 }} onClick={back} disabled={!t.repeatDays.length}>Gata</button>
            </>
          )}
        </>
      );
    } else if (page === 'priority') {
      content = (
        <OptionList<number>
          value={t.priority}
          onSelect={(p) => { up({ priority: p as Priority }); back(); }}
          options={PRIO_LABEL.map((l, i) => ({
            value: i,
            label: l,
            icon: <Flag size={18} fill={i ? PRIO_COLOR[i] : 'none'} />,
            color: i ? PRIO_COLOR[i] : 'var(--text-3)',
          }))}
        />
      );
    } else if (page === 'status') {
      content = (
        <OptionList<Status>
          value={t.status}
          onSelect={(status) => { up({ status }); back(); }}
          options={[
            { value: 'todo', label: 'De făcut', icon: <CircleDot size={18} />, color: '#94a3b8' },
            { value: 'doing', label: 'În lucru', icon: <CircleDot size={18} />, color: '#fbbf24' },
            { value: 'done', label: 'Gata', icon: <CircleDot size={18} />, color: '#34d399' },
          ]}
        />
      );
    } else if (page === 'project') {
      const groups = (['work', 'personal'] as const).map((a) => [a, projects.filter((p) => p.area === a)] as const).filter(([, l]) => l.length);
      content = (
        <>
          <OptionList<string | null> value={t.projectId} onSelect={() => { up({ projectId: null }); back(); }} options={[{ value: null, label: 'Fără proiect', icon: <Ban size={18} />, color: 'var(--text-3)' }]} />
          {groups.map(([a, list]) => (
            <div key={a} style={{ marginTop: 16 }}>
              <div className="prop-group-title">{a === 'work' ? 'Work' : 'Personal'}</div>
              <OptionList<string | null>
                value={t.projectId}
                onSelect={(projectId) => {
                  const p = projects.find((x) => x.id === projectId)!;
                  up({ projectId, area: p.area, goalId: t.goalId || p.goalId });
                  back();
                }}
                options={list.map((p) => ({ value: p.id, label: p.name, icon: <Icon name={p.icon} size={18} />, color: p.color }))}
              />
            </div>
          ))}
          {projects.length === 0 && <p className="small faint" style={{ textAlign: 'center', marginTop: 18 }}>Nu ai proiecte încă. Le creezi din tabul Proiecte.</p>}
        </>
      );
    } else if (page === 'goal') {
      content = (
        <>
          <OptionList<string | null>
            value={t.goalId}
            onSelect={(goalId) => {
              const g = goals.find((x) => x.id === goalId);
              up({ goalId, area: g ? g.area : t.area });
              back();
            }}
            options={[
              { value: null, label: 'Fără obiectiv', icon: <Ban size={18} />, color: 'var(--text-3)' },
              ...goals.map((g) => ({ value: g.id as string | null, label: g.title, hint: g.area === 'work' ? 'Work' : 'Personal', icon: <Icon name={g.icon} size={18} />, color: g.color })),
            ]}
          />
          {goals.length === 0 && <p className="small faint" style={{ textAlign: 'center', marginTop: 18 }}>Nu ai obiective încă. Le creezi din tabul Obiective.</p>}
        </>
      );
    } else {
      content = (
        <OptionList<string | null>
          value={t.categoryId}
          onSelect={(categoryId) => { up({ categoryId }); back(); }}
          options={[
            { value: null, label: 'Fără categorie', icon: <Ban size={18} />, color: 'var(--text-3)' },
            ...categories.map((c) => ({ value: c.id as string | null, label: c.name, icon: <Icon name={c.icon} size={18} />, color: c.color })),
          ]}
        />
      );
    }
    const titles: Record<Exclude<Page, null>, string> = {
      date: 'Data', time: 'Ora și durata', repeat: 'Repetă', priority: 'Prioritate', status: 'Status', project: 'Proiect', goal: 'Obiectiv', category: 'Categorie',
    };
    return (
      <Sheet title={isNew ? 'Task nou' : 'Task'} onClose={nav.close} onDone={done} doneLabel={isNew ? 'Adaugă' : 'Salvează'} doneDisabled={!t.title.trim()}>
        <SubPage title={titles[page]} onBack={back}>{content}</SubPage>
      </Sheet>
    );
  }

  /* ───────── Main page ───────── */
  const subDone = t.subtasks.filter((s) => s.done).length;

  return (
    <Sheet title={isNew ? 'Task nou' : 'Task'} onClose={nav.close} onDone={done} doneLabel={isNew ? 'Adaugă' : 'Salvează'} doneDisabled={!t.title.trim()}>
      <div className="compose" style={{ ['--acc' as string]: accent }}>
        <textarea
          ref={titleRef}
          className="compose-title"
          placeholder="Ce ai de făcut?"
          value={t.title}
          rows={1}
          autoFocus={isNew}
          onChange={(e) => up({ title: e.target.value.replace(/\n/g, ' ') })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (t.title.trim()) done();
            }
          }}
          enterKeyHint="done"
        />
        <textarea className="compose-notes" placeholder="Notițe" rows={1} value={t.notes} onChange={(e) => up({ notes: e.target.value })} />
        <div className="compose-foot">
          <Segmented
            value={t.area}
            onChange={(area) => {
              const pr = projects.find((p) => p.id === t.projectId);
              const gl = goals.find((g) => g.id === t.goalId);
              up({ area, projectId: pr && pr.area !== area ? null : t.projectId, goalId: gl && gl.area !== area ? null : t.goalId });
            }}
            options={[
              { value: 'work', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><Briefcase size={14} /> Work</span> },
              { value: 'personal', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><User size={14} /> Personal</span> },
            ]}
          />
        </div>
      </div>

      {/* Shortcuts pentru dată */}
      <div className="date-shortcuts">
        {[
          { l: 'Azi', v: today, i: <Sun size={15} /> },
          { l: 'Mâine', v: addDays(today, 1), i: <Sunrise size={15} /> },
          { l: 'Fără dată', v: null, i: <Ban size={15} /> },
        ].map((o) => (
          <button type="button" key={o.l} className={t.date === o.v ? 'on' : ''} onClick={() => up({ date: o.v })}>
            {o.i} {o.l}
          </button>
        ))}
        <button type="button" className={t.date && t.date !== today && t.date !== addDays(today, 1) ? 'on' : ''} onClick={() => setPage('date')}>
          <CalendarDays size={15} /> {t.date && t.date !== today && t.date !== addDays(today, 1) ? fmtShort(t.date) : 'Alege'}
        </button>
      </div>

      <PropGroup title="Când">
        <PropRow icon={<Calendar size={16} />} color="linear-gradient(135deg,#fb7185,#e11d48)" label="Data" value={dateValue} muted={!t.date} onClick={() => setPage('date')} />
        <PropRow icon={<Clock size={16} />} color="linear-gradient(135deg,#60a5fa,#2563eb)" label="Ora" value={t.time ? <>{timeValue} <span className="faint">· {fmtDuration(t.duration)}</span></> : 'Oricând'} muted={!t.time} onClick={() => setPage('time')} />
        <PropRow icon={<RepeatIcon size={16} />} color="linear-gradient(135deg,#a78bfa,#7c3aed)" label="Repetă" value={t.repeat === 'weekly' && t.repeatDays.length ? WEEKDAYS_MON_FIRST.filter((d) => t.repeatDays.includes(d)).map((d) => WEEKDAYS_SHORT[d]).join(', ') : REPEAT_LABEL[t.repeat]} muted={t.repeat === 'none'} onClick={() => setPage('repeat')} />
      </PropGroup>

      <PropGroup title="Organizare">
        <PropRow
          icon={project ? <Icon name={project.icon} size={16} /> : <Folder size={16} />}
          color={project ? project.color : 'linear-gradient(135deg,#94a3b8,#64748b)'}
          label="Proiect"
          value={project?.name || 'Niciunul'}
          muted={!project}
          onClick={() => setPage('project')}
        />
        <PropRow
          icon={goal ? <Icon name={goal.icon} size={16} /> : <Target size={16} />}
          color={goal ? goal.color : 'linear-gradient(135deg,#34d399,#059669)'}
          label="Obiectiv"
          value={goal?.title || 'Niciunul'}
          muted={!goal}
          onClick={() => setPage('goal')}
        />
        <PropRow
          icon={category ? <Icon name={category.icon} size={16} /> : <Tag size={16} />}
          color={category ? category.color : 'linear-gradient(135deg,#fbbf24,#d97706)'}
          label="Categorie"
          value={category?.name || 'Niciuna'}
          muted={!category}
          onClick={() => setPage('category')}
        />
        <PropRow
          icon={<Flag size={16} />}
          color={t.priority ? PRIO_COLOR[t.priority] : 'linear-gradient(135deg,#f472b6,#db2777)'}
          label="Prioritate"
          value={PRIO_LABEL[t.priority]}
          muted={!t.priority}
          onClick={() => setPage('priority')}
        />
        {t.repeat === 'none' && !isNew && (
          <PropRow icon={<CircleDot size={16} />} color="linear-gradient(135deg,#2dd4bf,#0d9488)" label="Status" value={STATUS_LABEL[t.status]} onClick={() => setPage('status')} />
        )}
      </PropGroup>

      <PropGroup title={`Checklist${t.subtasks.length ? ` · ${subDone}/${t.subtasks.length}` : ''}`}>
        {t.subtasks.map((s) => (
          <div className="subtask" key={s.id}>
            <Check on={s.done} size={22} color={accent} onToggle={() => up({ subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />
            <input
              value={s.title}
              style={{ textDecoration: s.done ? 'line-through' : undefined, color: s.done ? 'var(--text-3)' : undefined }}
              onChange={(e) => up({ subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) })}
            />
            <button type="button" className="faint" onClick={() => up({ subtasks: t.subtasks.filter((x) => x.id !== s.id) })} aria-label="Șterge pasul">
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
          {t.subtasks.length ? <Plus size={20} color="var(--text-3)" /> : <ListChecks size={20} color="var(--text-3)" />}
          <input placeholder="Adaugă un pas…" value={sub} onChange={(e) => setSub(e.target.value)} enterKeyHint="enter" />
        </form>
      </PropGroup>

      <div className="editor-actions">
        <button type="button" className="btn primary block" disabled={!t.title.trim()} onClick={done}>
          {isNew ? 'Adaugă task' : 'Salvează modificările'}
        </button>
        {!isNew && (
          <button
            type="button"
            className="btn danger block"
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
      </div>
    </Sheet>
  );
}
