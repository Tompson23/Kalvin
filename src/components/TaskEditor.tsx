import { useEffect, useRef, useState } from 'react';
import {
  Ban, Briefcase, Calendar, CalendarDays, CalendarRange, CircleDot, Clock, Flag, Folder, ListChecks, Plus, Repeat as RepeatIcon,
  Sun, Sunrise, Tag, Target, Trash2, User, X, Sofa, TrendingUp, Timer, Play, Square, ArrowRight, FolderSimple,
} from './icons';
import { GoalRole, Impact, Priority, Repeat, Status, Task } from '../types';
import { actions, AREA_COLOR, getState, newTask, uid, useStore } from '../store';
import { IMPACT_LABEL, actionWeight, allEntries, fmtClock, fmtSpan, goalStats, logMs, runningEntry, trackedMs } from '../logic';
import { useNow } from './Timer';
import { SubtaskLine } from './SubtaskLine';
import { TagPicker, tagPath } from './TagPicker';
import { addDays, diffDays, fmtDuration, fmtShort, minToTime, relativeLabel, timeToMin, todayKey, weekday, WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT } from '../date';
import { nav } from '../ui';
import { Segmented, Sheet } from './ui';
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

type Page = null | 'section' | 'end' | 'date' | 'time' | 'repeat' | 'priority' | 'project' | 'goal' | 'category' | 'status' | 'role' | 'track';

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
  const goal = goals.find((g) => g.id === (t.goalId || project?.goalId));
  const goalColor = goal?.color || 'var(--accent)';
  const liveTask = useStore((s) => s.tasks.find((x) => x.id === t.id));
  const nowTick = useNow(!!liveTask && !!runningEntry(liveTask));
  // ponderea estimată a acestui task în obiectiv (cu valorile din editor)
  const shareInfo = useStore((s) => {
    if (!goal || t.goalRole !== 'action') return 0;
    const others = goalStats(s, goal).actions.filter((a) => a.task.id !== t.id);
    const w = actionWeight(t);
    const total = others.reduce((a, x) => a + x.weight, 0) + w;
    const metricW = goal.metric ? 0.5 : 1;
    return total ? (w / total) * 100 * metricW : 0;
  });
  const category = categories.find((c) => c.id === t.categoryId);
  const accent = AREA_COLOR[t.area];

  const save = () => {
    if (!t.title.trim()) return;
    const final = { ...t, title: t.title.trim() };
    if (final.repeat === 'weekly' && !final.repeatDays.length && final.date) final.repeatDays = [weekday(final.date)];
    if (final.repeat !== 'none' && !final.date) final.date = today;
    if (final.repeat !== 'none' || !final.date || (final.endDate && final.endDate <= final.date)) final.endDate = null;
    if (final.repeat === 'none' && final.status === 'done' && !final.completedAt) final.completedAt = Date.now();
    if (final.status !== 'done') final.completedAt = null;
    // sesiunile de cronometru se iau din starea curentă (pot fi pornite/oprite cât editorul e deschis)
    const live = getState().tasks.find((x) => x.id === final.id);
    if (live) {
      final.timeLog = live.timeLog;
      final.subtasks = final.subtasks.map((st) => {
        const ls = live.subtasks.find((x) => x.id === st.id);
        return ls?.timeLog ? { ...st, timeLog: ls.timeLog } : st;
      });
    }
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
  const isMulti = t.repeat === 'none' && !!t.date && !!t.endDate && t.endDate > t.date;
  /** schimbă data de start păstrând durata intervalului */
  const setDate = (date: string | null) => {
    const span = isMulti ? diffDays(t.date!, t.endDate!) : 0;
    up({ date, endDate: date && span ? addDays(date, span) : null });
  };
  const timeValue = t.time ? `${t.time} – ${minToTime(timeToMin(t.time) + t.duration)}` : 'Oricând';

  /* ───────── Sub-pages ───────── */
  if (page) {
    let content;
    if (page === 'date') {
      content = (
        <>
          <QuickGrid
            value={t.date}
            onSelect={(date) => { setDate(date); back(); }}
            items={[
              { value: today, label: 'Azi', sub: fmtShort(today), icon: <Sun size={20} /> },
              { value: addDays(today, 1), label: 'Mâine', sub: fmtShort(addDays(today, 1)), icon: <Sunrise size={20} /> },
              { value: nextSat, label: 'Weekend', sub: fmtShort(nextSat), icon: <Sofa size={20} /> },
              { value: nextMon, label: 'Săpt. viitoare', sub: fmtShort(nextMon), icon: <CalendarRange size={20} /> },
              { value: null, label: 'Fără dată', sub: 'Inbox', icon: <Ban size={20} /> },
            ]}
          />
          <MiniCalendar value={t.date} onChange={(date) => { setDate(date); back(); }} />
        </>
      );
    } else if (page === 'end') {
      const start = t.date || today;
      const multi = !!t.endDate && t.endDate > start;
      content = (
        <>
          <div className="wiz-note" style={{ marginTop: 0, marginBottom: 14 }}>
            <CalendarRange size={15} /> Pentru lucruri care durează: taskul apare în fiecare zi din interval, iar termenul e ultima zi.
          </div>
          <QuickGrid
            value={multi ? t.endDate : null}
            onSelect={(endDate) => { up({ endDate, date: start }); back(); }}
            items={[
              { value: null, label: 'O zi', sub: fmtShort(start), icon: <Calendar size={20} /> },
              { value: addDays(start, 1), label: '2 zile', sub: `până ${fmtShort(addDays(start, 1))}`, icon: <CalendarRange size={20} /> },
              { value: addDays(start, 2), label: '3 zile', sub: `până ${fmtShort(addDays(start, 2))}`, icon: <CalendarRange size={20} /> },
              { value: addDays(start, 6), label: 'O săptămână', sub: `până ${fmtShort(addDays(start, 6))}`, icon: <CalendarRange size={20} /> },
              { value: addDays(start, 13), label: '2 săptămâni', sub: `până ${fmtShort(addDays(start, 13))}`, icon: <CalendarRange size={20} /> },
            ]}
          />
          <div className="prop-group-title">Sau alege ziua în care se termină</div>
          <MiniCalendar value={t.endDate || start} onChange={(endDate) => { up({ date: start, endDate: endDate > start ? endDate : null }); back(); }} />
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
              up({
                repeat,
                repeatDays: repeat === 'weekly' && !t.repeatDays.length ? [weekday(t.date || today)] : t.repeatDays,
                goalRole: (repeat === 'none') !== (t.repeat === 'none') ? (repeat === 'none' ? 'action' : 'support') : t.goalRole,
              });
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
    } else if (page === 'role') {
      content = (
        <>
          <OptionList<GoalRole>
            value={t.goalRole}
            onSelect={(goalRole) => up({ goalRole })}
            options={[
              { value: 'action', label: 'Acțiune', hint: 'Bifarea crește procentul obiectivului', icon: <TrendingUp size={18} />, color: goalColor },
              { value: 'support', label: 'Rutină de susținere', hint: 'Ține de obiectiv, dar nu schimbă procentul', icon: <RepeatIcon size={18} />, color: 'var(--text-3)' },
            ]}
          />
          {t.goalRole === 'action' && (
            <>
              <div className="prop-group-title" style={{ marginTop: 18 }}>Impact asupra obiectivului</div>
              <div className="impact-pick">
                {([1, 2, 3] as Impact[]).map((i) => (
                  <button type="button" key={i} className={t.impact === i ? 'on' : ''} style={t.impact === i ? { borderColor: goalColor, background: `color-mix(in srgb, ${goalColor} 18%, transparent)` } : undefined} onClick={() => up({ impact: i })}>
                    <span className="bars">{[1, 2, 3].map((b) => <i key={b} style={{ opacity: b <= i ? 1 : 0.2, background: goalColor }} />)}</span>
                    {IMPACT_LABEL[i]}
                  </button>
                ))}
              </div>
              <div className="prop-group-title" style={{ marginTop: 18 }}>Efort estimat</div>
              <div className="dur-grid">
                {[null, 30, 60, 120, 240, 480, 960, 1920].map((m) => (
                  <button type="button" key={m ?? 0} className={`dur ${t.estimate === m ? 'on' : ''}`} onClick={() => up({ estimate: m })}>
                    {m ? fmtDuration(m) : 'Nu știu'}
                  </button>
                ))}
              </div>
              {shareInfo && (
                <div className="wiz-note" style={{ marginTop: 16 }}>
                  <TrendingUp size={15} /> Această acțiune valorează ~{Math.round(shareInfo)}% din „{goal?.title}”.
                </div>
              )}
            </>
          )}
          <button type="button" className="btn primary block" style={{ marginTop: 18 }} onClick={back}>Gata</button>
        </>
      );
    } else if (page === 'track') {
      const lt = liveTask || t;
      const running = !!runningEntry(lt);
      const sessions = [
        ...lt.timeLog.map((e, i) => ({ e, i, sub: null as null | (typeof lt.subtasks)[number] })),
        ...lt.subtasks.flatMap((x) => (x.timeLog || []).map((e, i) => ({ e, i, sub: x }))),
      ].sort((a, b) => b.e.s - a.e.s);
      content = (
        <>
          <div className="track-hero">
            <div className="tiny muted">Timp lucrat</div>
            <div className="big-num" style={{ fontSize: 52 }}>{fmtClock(trackedMs(lt, nowTick))}</div>
            {t.estimate ? <div className="small muted">din ~{fmtDuration(t.estimate)} estimate</div> : null}
            {t.estimate ? (
              <div className="pbar" style={{ marginTop: 10, height: 6 }}>
                <i style={{ width: `${Math.min(100, (trackedMs(lt, nowTick) / (t.estimate * 60000)) * 100)}%`, background: trackedMs(lt, nowTick) > t.estimate * 60000 ? 'var(--bad)' : 'var(--accent)' }} />
              </div>
            ) : null}
            {!isNew && (
              <button
                type="button"
                className={`btn block ${running ? 'danger' : 'primary'}`}
                style={{ marginTop: 16 }}
                onClick={() => (running ? actions.stopTimer(t.id) : actions.startTimer(t.id))}
              >
                {running ? <><Square size={15} fill="currentColor" /> Oprește</> : <><Play size={15} fill="currentColor" /> Pornește cronometrul</>}
              </button>
            )}
            {isNew && <p className="small faint" style={{ marginTop: 10 }}>Salvează taskul ca să pornești cronometrul.</p>}
          </div>
          {!isNew && (
            <>
              <div className="prop-group-title" style={{ marginTop: 18 }}>Adaugă timp manual</div>
              <div className="dur-grid">
                {[15, 30, 60, 120].map((m) => (
                  <button type="button" key={m} className="dur" onClick={() => { actions.addTimeEntry(t.id, m); nav.toast(`+${fmtDuration(m)} adăugat`); }}>+{fmtDuration(m)}</button>
                ))}
              </div>
            </>
          )}
          {sessions.length > 0 && (
            <>
              <div className="prop-group-title" style={{ marginTop: 18 }}>Sesiuni · {sessions.length}</div>
              <div className="prop-group">
                {sessions.map(({ e, i, sub }) => (
                  <div className="opt-row session-row" key={`${sub?.id || 't'}-${i}`}>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="opt-label">{fmtSession(e.s)} · {e.e ? fmtSpan(e.e - e.s, true) : 'în desfășurare…'}</span>
                      <span className="opt-hint ellipsis">{sub ? `Subtask: ${sub.title}` : 'Pe task (general)'}</span>
                    </span>
                    {e.e && lt.subtasks.length > 0 && (
                      <label className="move-sel" title="Mută sesiunea">
                        <select
                          value={sub?.id || ''}
                          onChange={(ev) => {
                            const to = ev.target.value || null;
                            actions.moveTimeEntry(t.id, sub?.id || null, i, to);
                            nav.toast(to ? 'Timp mutat pe subtask ✓' : 'Timp mutat pe task ✓');
                          }}
                        >
                          <option value="">Pe task</option>
                          {lt.subtasks.map((x) => <option key={x.id} value={x.id}>↳ {x.title}</option>)}
                        </select>
                        <ArrowRight size={13} />
                      </label>
                    )}
                    {e.e && (
                      <button type="button" className="faint" aria-label="Șterge sesiunea" onClick={() => (sub ? actions.removeSubTimeEntry(t.id, sub.id, i) : actions.removeTimeEntry(t.id, i))}>
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {lt.subtasks.length > 0 && <p className="tiny faint" style={{ margin: '8px 6px 0' }}>Alege din listă subtaskul pe care ai lucrat efectiv — timpul taskului rămâne suma tuturor.</p>}
            </>
          )}
          {lt.subtasks.some((x) => (x.timeLog || []).length) && (
            <>
              <div className="prop-group-title" style={{ marginTop: 18 }}>Pe subtaskuri</div>
              <div className="prop-group">
                {lt.subtasks.filter((x) => (x.timeLog || []).length).map((x) => (
                  <div className="opt-row" key={x.id}>
                    <span className="grow opt-label">↳ {x.title}</span>
                    <span className="opt-hint">{fmtSpan(logMs(x.timeLog, nowTick))}</span>
                  </div>
                ))}
                {lt.timeLog.length > 0 && (
                  <div className="opt-row">
                    <span className="grow opt-label">Direct pe task</span>
                    <span className="opt-hint">{fmtSpan(logMs(lt.timeLog, nowTick))}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      );
    } else if (page === 'section') {
      content = (
        <OptionList<string | null>
          value={t.sectionId || null}
          onSelect={(sectionId) => {
            const sec = (project?.sections || []).find((x) => x.id === sectionId);
            up({ sectionId, ...(sec?.tagId && !t.categoryId ? { categoryId: sec.tagId } : {}) });
            back();
          }}
          options={[
            { value: null, label: 'General', icon: <FolderSimple size={18} />, color: 'var(--text-3)' },
            ...(project?.sections || []).map((x) => ({ value: x.id as string | null, label: x.name, icon: <FolderSimple size={18} />, color: x.color })),
          ]}
        />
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
        <TagPicker value={t.categoryId} onSelect={(categoryId) => { up({ categoryId }); back(); }} />
      );
    }
    const titles: Record<Exclude<Page, null>, string> = {
      section: 'Folder', end: 'Durată pe mai multe zile', date: 'Data', time: 'Ora și durata', repeat: 'Repetă', priority: 'Prioritate', status: 'Status', project: 'Proiect', goal: 'Obiectiv', category: 'Tag', role: 'Rol în obiectiv', track: 'Cronometru',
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
        <PropRow icon={<Calendar size={16} />} color="linear-gradient(135deg,#fb7185,#e11d48)" label={isMulti ? 'Începe' : 'Data'} value={dateValue} muted={!t.date} onClick={() => setPage('date')} />
        {t.repeat === 'none' && t.date && (
          <PropRow
            icon={<CalendarRange size={16} />}
            color="linear-gradient(135deg,#fbbf24,#d97706)"
            label="Durează"
            value={isMulti ? <>{diffDays(t.date, t.endDate!) + 1} zile <span className="faint">· până {fmtShort(t.endDate!)}</span></> : 'O zi'}
            muted={!isMulti}
            onClick={() => setPage('end')}
          />
        )}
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
        {project && (project.sections || []).length > 0 && (
          <PropRow
            icon={<FolderSimple size={16} />}
            color={(project.sections || []).find((x) => x.id === t.sectionId)?.color || '#8b93a7'}
            label="Folder"
            value={(project.sections || []).find((x) => x.id === t.sectionId)?.name || 'General'}
            muted={!t.sectionId}
            onClick={() => setPage('section')}
          />
        )}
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
          label="Tag"
          value={category ? tagPath(category, categories) : 'Niciunul'}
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

      {goal && (
        <PropGroup title="Contribuție la obiectiv">
          <PropRow
            icon={t.goalRole === 'action' ? <TrendingUp size={16} /> : <RepeatIcon size={16} />}
            color={t.goalRole === 'action' ? goalColor : 'linear-gradient(135deg,#94a3b8,#64748b)'}
            label={t.goalRole === 'action' ? 'Acțiune' : 'Rutină'}
            value={t.goalRole === 'action' ? <>Impact {IMPACT_LABEL[t.impact].toLowerCase()}{shareInfo ? <span style={{ color: goalColor, fontWeight: 600 }}> · ~{Math.round(shareInfo)}%</span> : null}</> : 'nu crește %'}
            onClick={() => setPage('role')}
          />
        </PropGroup>
      )}

      <PropGroup title="Timp">
        <PropRow
          icon={<Timer size={16} />}
          color="linear-gradient(135deg,#ff5b8a,#e11d48)"
          label="Cronometru"
          value={allEntries(liveTask || t).length ? <>{fmtSpan(trackedMs(liveTask || t, nowTick))}{t.estimate ? <span className="faint"> / ~{fmtDuration(t.estimate)}</span> : null}</> : t.estimate ? `~${fmtDuration(t.estimate)} estimat` : 'Nepornit'}
          muted={!allEntries(liveTask || t).length}
          onClick={() => setPage('track')}
        />
      </PropGroup>

      <PropGroup title={`Subtaskuri${t.subtasks.length ? ` · ${subDone}/${t.subtasks.length}` : ''}`}>
        {t.subtasks.map((s) => (
          <SubtaskLine
            key={s.id}
            st={s}
            taskId={isNew ? undefined : t.id}
            color={accent}
            onToggle={() => up({ subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })}
            onChange={(p) => up({ subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, ...p } : x)) })}
            onDelete={() => up({ subtasks: t.subtasks.filter((x) => x.id !== s.id) })}
            onMove={(dir) => {
              const i = t.subtasks.findIndex((x) => x.id === s.id);
              const j = i + dir;
              if (j < 0 || j >= t.subtasks.length) return;
              const arr = [...t.subtasks];
              [arr[i], arr[j]] = [arr[j], arr[i]];
              up({ subtasks: arr });
            }}
            onPromote={isNew ? undefined : () => {
              up({ subtasks: t.subtasks.filter((x) => x.id !== s.id) });
              actions.saveTask(newTask({ title: s.title, notes: s.notes || '', date: s.date ?? t.date, time: s.time ?? null, priority: s.priority ?? 0, area: t.area, projectId: t.projectId, sectionId: t.sectionId, goalId: t.goalId, categoryId: t.categoryId, timeLog: s.timeLog || [] }));
              nav.toast('Subtask transformat în task ✓');
            }}
          />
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
          <input placeholder="Adaugă un subtask…" value={sub} onChange={(e) => setSub(e.target.value)} enterKeyHint="enter" />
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

function fmtSession(ts: number) {
  const d = new Date(ts);
  const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${fmtShort(k)} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
