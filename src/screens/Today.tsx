import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowUp, CalendarClock, ListTodo, Plus, Settings2, SlidersHorizontal, Sun, Sunrise } from 'lucide-react';
import { Area, AreaFilter } from '../types';
import { actions, AREA_COLOR, newHabit, newTask, useStore } from '../store';
import { habitActiveOn, habitCount, habitStreak, occurrencesOn, overdue } from '../logic';
import { fmtLong, greeting, todayKey } from '../date';
import { haptic, nav } from '../ui';
import { Empty, PBar, Ring, Segmented } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { Icon } from '../components/Icon';
import { Timeline } from '../components/Timeline';
import { KalvinDashboardWidget } from '../kalvin/KalvinWidgets';

export function useToday() {
  const [k, setK] = useState(todayKey());
  useEffect(() => {
    const i = setInterval(() => setK(todayKey()), 30000);
    const v = () => setK(todayKey());
    document.addEventListener('visibilitychange', v);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', v);
    };
  }, []);
  return k;
}

export function AreaChips({ value, onChange }: { value: AreaFilter; onChange: (v: AreaFilter) => void }) {
  return (
    <div className="chips">
      {(
        [
          ['all', 'Toate', null],
          ['work', 'Work', AREA_COLOR.work],
          ['personal', 'Personal', AREA_COLOR.personal],
        ] as const
      ).map(([v, l, c]) => (
        <button key={v} className={`chip ${value === v ? 'on' : ''}`} onClick={() => { haptic(); onChange(v); }}>
          {c && <span className="dot" style={{ background: c }} />}
          {l}
        </button>
      ))}
    </div>
  );
}

export function Today() {
  const today = useToday();
  const [filter, setFilter] = useState<AreaFilter>('all');
  const [mode, setMode] = useState<'list' | 'timeline'>('list');
  const s = useStore((s) => s);
  const occ = occurrencesOn(s.tasks, today, filter);
  const late = overdue(s.tasks, today, filter);
  const done = occ.filter((o) => o.done).length;
  const total = occ.length;
  const pctDay = total ? Math.round((done / total) * 100) : 0;
  const workOcc = occurrencesOn(s.tasks, today, 'work');
  const persOcc = occurrencesOn(s.tasks, today, 'personal');
  const habits = s.habits.filter((h) => !h.archived && habitActiveOn(h, today) && (filter === 'all' || h.area === filter));
  const scheduled = occ.filter((o) => o.task.time);
  const anytime = occ.filter((o) => !o.task.time);
  const firstName = s.settings.name.split(' ')[0];

  const allDone = total > 0 && done === total;
  const prevAllDone = useRef(allDone);
  useEffect(() => {
    // confetti doar când ultima bifă a zilei e pusă acum, nu la deschiderea ecranului
    if (allDone && !prevAllDone.current) nav.celebrate();
    prevAllDone.current = allDone;
  }, [allDone]);

  return (
    <div className="screen">
      <div className="header">
        <div>
          <div className="eyebrow">{fmtLong(today)}</div>
          <h1>{greeting()}{firstName ? `, ${firstName}` : ''}</h1>
        </div>
        <div className="header-actions">
          <button className="icon-btn" onClick={() => nav.open({ kind: 'settings' })} aria-label="Setări">
            <Settings2 size={19} />
          </button>
        </div>
      </div>

      <div className="today-grid">
      <div className="today-side">
      <KalvinDashboardWidget />
      {/* Hero */}
      <div className="hero">
        <div className="row between" style={{ alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
          <div>
            <div className="small" style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>Progresul zilei</div>
            <div className="big-num" style={{ marginTop: 10 }}>
              {pctDay}
              <small>%</small>
            </div>
            <div className="small" style={{ color: 'rgba(255,255,255,0.7)', marginTop: 6 }}>
              {total === 0 ? 'Nimic planificat — zi liberă ✦' : allDone ? 'Totul bifat. Bravo! 🎉' : `${done} din ${total === 1 ? '1 task gata' : `${total} taskuri gata`}`}
            </div>
          </div>
          <Ring value={pctDay} size={92} stroke={9} gradient={['#ffffff', '#c9b8ff']} track="rgba(255,255,255,0.15)">
            <Sun size={26} color="#fff" />
          </Ring>
        </div>
        <div className="grid2" style={{ marginTop: 20, position: 'relative', zIndex: 1 }}>
          {(
            [
              ['Work', workOcc, AREA_COLOR.work],
              ['Personal', persOcc, AREA_COLOR.personal],
            ] as const
          ).map(([l, list, c]) => {
            const d = list.filter((o) => o.done).length;
            return (
              <div key={l} style={{ background: 'rgba(0,0,0,0.18)', borderRadius: 18, padding: '12px 14px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="row between small">
                  <span style={{ color: 'rgba(255,255,255,0.75)' }}>{l}</span>
                  <b style={{ fontWeight: 600 }}>{d}/{list.length}</b>
                </div>
                <div style={{ marginTop: 8 }}>
                  <PBar value={list.length ? (d / list.length) * 100 : 0} color={c} height={5} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Habits */}
      <div className="section-title">
        <span>Obiceiuri</span>
        <button onClick={() => nav.open({ kind: 'habit', habit: newHabit(), isNew: true })}>+ Nou</button>
      </div>
      {habits.length === 0 ? (
        <button className="inline-add" style={{ width: '100%' }} onClick={() => nav.open({ kind: 'habit', habit: newHabit(), isNew: true })}>
          <Plus size={18} color="var(--text-3)" />
          <span className="faint small">Adaugă obiceiuri zilnice: apă, gym, meditație…</span>
        </button>
      ) : (
        <div className="habits">
          {habits.map((h) => {
            const c = habitCount(h, today);
            const full = c >= h.perDay;
            const r = 29;
            const circ = 2 * Math.PI * r;
            const streak = habitStreak(h, today);
            return (
              <div key={h.id} className={`habit ${full ? 'full' : ''}`}>
                <button
                  className="orb"
                  style={{ ['--c' as string]: h.color }}
                  onClick={() => {
                    haptic(12);
                    actions.tapHabit(h.id, today);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    nav.open({ kind: 'habit', habit: h, isNew: false });
                  }}
                >
                  <svg className="ring" width="64" height="64">
                    <circle cx="32" cy="32" r={r} fill="none" style={{ stroke: 'var(--track)' }} strokeWidth="3" />
                    <circle
                      cx="32" cy="32" r={r} fill="none" stroke={h.color} strokeWidth="3" strokeLinecap="round"
                      strokeDasharray={circ} strokeDashoffset={circ - (circ * Math.min(c, h.perDay)) / h.perDay}
                      style={{ transition: 'stroke-dashoffset .5s cubic-bezier(.2,.8,.2,1)', filter: `drop-shadow(0 0 4px ${h.color})` }}
                    />
                  </svg>
                  <span className="bubble" />
                  <span className="ico"><Icon name={h.icon} size={22} color="#fff" /></span>
                </button>
                <span className="name" onClick={() => nav.open({ kind: 'habit', habit: h, isNew: false })}>{h.name}</span>
                <span className="tiny faint" style={{ marginTop: -4 }}>
                  {h.perDay > 1 ? `${c}/${h.perDay}` : streak > 0 ? `🔥 ${streak}` : '—'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      </div>
      <div className="today-main">
      {/* Tasks */}
      <div className="row between" style={{ marginTop: 22, marginBottom: 12, gap: 12 }}>
        <Segmented
          value={mode}
          onChange={setMode}
          style={{ flex: 1 }}
          options={[
            { value: 'list', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><ListTodo size={15} /> Listă</span> },
            { value: 'timeline', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><CalendarClock size={15} /> Timeline</span> },
          ]}
        />
      </div>
      <AreaChips value={filter} onChange={setFilter} />
      <QuickAdd date={today} area={filter === 'work' ? 'work' : 'personal'} />

      {late.length > 0 && (
        <>
          <div className="section-title" style={{ color: 'var(--bad)' }}>
            <span className="row" style={{ gap: 6 }}><AlertCircle size={14} /> Restante · {late.length}</span>
            <button onClick={() => { late.forEach((t) => actions.moveTask(t.id, today)); nav.toast('Mutate pe azi'); }}>Mută pe azi</button>
          </div>
          <div className="task-list">
            {late.map((t) => <TaskRow key={t.id} task={t} date={t.date} showDate />)}
          </div>
        </>
      )}

      {mode === 'list' ? (
        <>
          {scheduled.length > 0 && (
            <>
              <div className="section-title"><span>Programate</span><span className="tiny">{scheduled.filter((o) => o.done).length}/{scheduled.length}</span></div>
              <div className="task-list">
                {scheduled.map((o) => <TaskRow key={o.task.id} task={o.task} date={today} />)}
              </div>
            </>
          )}
          {anytime.length > 0 && (
            <>
              <div className="section-title"><span>Oricând azi</span><span className="tiny">{anytime.filter((o) => o.done).length}/{anytime.length}</span></div>
              <div className="task-list">
                {anytime.map((o) => <TaskRow key={o.task.id} task={o.task} date={today} />)}
              </div>
            </>
          )}
          {occ.length === 0 && late.length === 0 && (
            <Empty icon={<Sunrise size={26} />} title="Nimic pentru azi" sub="Apasă + ca să planifici ziua." />
          )}
        </>
      ) : (
        <div style={{ marginTop: 16 }}>
          <Timeline date={today} filter={filter} />
        </div>
      )}
      </div>
      </div>
    </div>
  );
}

/** Adăugare rapidă: scrii și apeși Enter — taskul apare azi. ⚙ deschide editorul complet. */
export function QuickAdd({ date, area, projectId = null, goalId = null, placeholder }: { date: string | null; area: Area; projectId?: string | null; goalId?: string | null; placeholder?: string }) {
  const [v, setV] = useState('');
  const submit = () => {
    if (!v.trim()) return;
    haptic(10);
    actions.saveTask(newTask({ title: v.trim(), date, area, projectId, goalId }));
    setV('');
    nav.toast('Task adăugat ✓');
  };
  return (
    <form
      className="quick-add"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Plus size={18} color="var(--text-3)" />
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder || 'Adaugă rapid un task…'} enterKeyHint="done" />
      <button
        type="button"
        className="qa-more"
        aria-label="Detalii"
        onClick={() => {
          nav.open({ kind: 'task', isNew: true, task: newTask({ title: v.trim(), date, area, projectId, goalId }) });
          setV('');
        }}
      >
        <SlidersHorizontal size={18} />
      </button>
      <button type="submit" className="qa-btn" disabled={!v.trim()} aria-label="Adaugă">
        <ArrowUp size={18} strokeWidth={2.4} />
      </button>
    </form>
  );
}
