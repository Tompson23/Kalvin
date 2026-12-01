import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Sunrise } from '../components/icons';
import { AreaFilter } from '../types';
import { AREA_COLOR, useStore } from '../store';
import { occurrencesOn } from '../logic';
import {
  addDays, addMonths, fmtLong, fmtMonth, fromKey, monthGrid, startOfWeek, WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT, weekdayLong, MONTHS,
} from '../date';
import { haptic } from '../ui';
import { Empty, PBar, Segmented } from '../components/ui';
import { TaskRow } from '../components/TaskRow';
import { Timeline } from '../components/Timeline';
import { AreaChips, useToday } from './Today';

type Mode = 'month' | 'week' | 'day';

export function Calendar() {
  const today = useToday();
  const [mode, setMode] = useState<Mode>('month');
  const [sel, setSel] = useState(today);
  const [filter, setFilter] = useState<AreaFilter>('all');
  const tasks = useStore((s) => s.tasks);

  const step = (dir: number) => {
    haptic();
    if (mode === 'month') setSel(addMonths(sel, dir));
    else if (mode === 'week') setSel(addDays(sel, 7 * dir));
    else setSel(addDays(sel, dir));
  };

  const weekStart = startOfWeek(sel);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const title =
    mode === 'month'
      ? fmtMonth(sel)
      : mode === 'week'
        ? `${fromKey(weekDays[0]).getDate()} – ${fromKey(weekDays[6]).getDate()} ${MONTHS[fromKey(weekDays[6]).getMonth()]}`
        : fmtLong(sel);

  const selOcc = occurrencesOn(tasks, sel, filter);

  return (
    <div className="screen">
      <div className="header">
        <div>
          <div className="eyebrow">Calendar</div>
          <h1 style={{ textTransform: mode === 'day' ? 'none' : 'capitalize', fontSize: mode === 'day' ? 26 : undefined }}>{title}</h1>
        </div>
        <div className="header-actions">
          <button className="icon-btn" onClick={() => step(-1)}><ChevronLeft size={19} /></button>
          <button className="icon-btn" onClick={() => step(1)}><ChevronRight size={19} /></button>
        </div>
      </div>

      <div className="row" style={{ gap: 10, marginBottom: 12 }}>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          style={{ flex: 1 }}
          options={[
            { value: 'month', label: 'Lună' },
            { value: 'week', label: 'Săptămână' },
            { value: 'day', label: 'Zi' },
          ]}
        />
        {sel !== today && (
          <button className="chip" onClick={() => setSel(today)} style={{ padding: '10px 14px' }}>Azi</button>
        )}
      </div>
      <AreaChips value={filter} onChange={setFilter} />

      {mode === 'month' && (
        <div className="cal-layout">
          <div className="glass card cal-card" style={{ marginTop: 14, padding: 12 }}>
            <div className="cal-head">
              {WEEKDAYS_MON_FIRST.map((d) => <span key={d}>{WEEKDAYS_SHORT[d]}</span>)}
            </div>
            <div className="cal-grid">
              {monthGrid(sel).map((k) => {
                const occ = occurrencesOn(tasks, k, filter);
                const w = occ.filter((o) => o.task.area === 'work').length;
                const p = occ.length - w;
                const done = occ.filter((o) => o.done).length;
                const out = fromKey(k).getMonth() !== fromKey(sel).getMonth();
                return (
                  <button
                    key={k}
                    className={`cal-day ${out ? 'out' : ''} ${k === today ? 'today' : ''} ${k === sel ? 'sel' : ''}`}
                    onClick={() => { haptic(); setSel(k); }}
                    onDoubleClick={() => { setSel(k); setMode('day'); }}
                  >
                    <span className="n">{fromKey(k).getDate()}</span>
                    <span className="dots">
                      {w > 0 && <i style={{ background: AREA_COLOR.work, opacity: Math.min(1, 0.45 + w * 0.18) }} />}
                      {p > 0 && <i style={{ background: AREA_COLOR.personal, opacity: Math.min(1, 0.45 + p * 0.18) }} />}
                    </span>
                    <span className="cell-titles">
                      {occ.slice(0, 3).map((o) => (
                        <span key={o.task.id} className={o.done ? 'done' : ''} style={{ ['--c' as string]: o.task.area === 'work' ? AREA_COLOR.work : AREA_COLOR.personal }}>
                          {o.task.time ? `${o.task.time} ` : ''}{o.task.title}
                        </span>
                      ))}
                      {occ.length > 3 && <span className="more">+{occ.length - 3}</span>}
                    </span>
                    {occ.length > 0 && k <= today && (
                      <span className="heat"><i style={{ width: `${(done / occ.length) * 100}%` }} /></span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="cal-agenda">
            <DayAgenda date={sel} occ={selOcc} onOpenDay={() => setMode('day')} />
          </div>
        </div>
      )}

      {mode === 'week' && (
        <>
          <div className="week-strip" style={{ marginTop: 14 }}>
            {weekDays.map((k) => {
              const occ = occurrencesOn(tasks, k, filter);
              return (
                <button key={k} className={`${k === sel ? 'on' : ''} ${k === today ? 'today' : ''}`} onClick={() => { haptic(); setSel(k); }}>
                  <span className="d">{WEEKDAYS_SHORT[fromKey(k).getDay()]}</span>
                  <span className="n">{fromKey(k).getDate()}</span>
                  <span className="tiny" style={{ opacity: 0.6 }}>{occ.length || '·'}</span>
                </button>
              );
            })}
          </div>
          <WeekSummary days={weekDays} filter={filter} />
          <div className="week-cols">
          {weekDays.map((k) => {
            const occ = occurrencesOn(tasks, k, filter);
            const done = occ.filter((o) => o.done).length;
            return (
              <div key={k} className="week-col">
                <div className="day-group-title">
                  <b style={{ color: k === today ? 'var(--accent)' : undefined }}>
                    {weekdayLong(k)} <span className="faint" style={{ fontWeight: 400 }}>{fromKey(k).getDate()}</span>
                  </b>
                  <span className="small faint">{occ.length ? `${done}/${occ.length}` : 'liber'}</span>
                </div>
                <div className="task-list">
                  {occ.map((o) => <TaskRow key={o.task.id} task={o.task} date={k} />)}
                </div>
              </div>
            );
          })}
          </div>
        </>
      )}

      {mode === 'day' && (
        <div style={{ marginTop: 16 }}>
          <div className="week-strip" style={{ marginBottom: 18 }}>
            {weekDays.map((k) => (
              <button key={k} className={`${k === sel ? 'on' : ''} ${k === today ? 'today' : ''}`} onClick={() => { haptic(); setSel(k); }}>
                <span className="d">{WEEKDAYS_SHORT[fromKey(k).getDay()]}</span>
                <span className="n">{fromKey(k).getDate()}</span>
              </button>
            ))}
          </div>
          <Timeline date={sel} filter={filter} />
        </div>
      )}
    </div>
  );
}

function DayAgenda({ date, occ, onOpenDay }: { date: string; occ: ReturnType<typeof occurrencesOn>; onOpenDay: () => void }) {
  const done = occ.filter((o) => o.done).length;
  return (
    <>
      <div className="section-title">
        <span style={{ textTransform: 'none', letterSpacing: 0, fontSize: 15, color: 'var(--text)' }}>{fmtLong(date)}</span>
        <button onClick={onOpenDay} className="row" style={{ gap: 4 }}><CalendarDays size={14} /> Timeline</button>
      </div>
      {occ.length > 0 && (
        <div style={{ margin: '0 4px 12px' }}>
          <PBar value={(done / occ.length) * 100} color="#34d399" height={4} />
        </div>
      )}
      <div className="task-list">
        {occ.map((o) => <TaskRow key={o.task.id} task={o.task} date={date} />)}
      </div>
      {occ.length === 0 && <Empty icon={<Sunrise size={24} />} title="Zi liberă" sub="Nimic programat." />}
    </>
  );
}

function WeekSummary({ days, filter }: { days: string[]; filter: AreaFilter }) {
  const tasks = useStore((s) => s.tasks);
  let total = 0;
  let done = 0;
  let work = 0;
  let pers = 0;
  let mins = 0;
  for (const k of days) {
    for (const o of occurrencesOn(tasks, k, filter)) {
      total++;
      if (o.done) done++;
      if (o.task.area === 'work') work++;
      else pers++;
      if (o.task.time) mins += o.task.duration;
    }
  }
  return (
    <div className="glass card" style={{ marginTop: 14 }}>
      <div className="row between">
        <div>
          <div className="mid-num">{total ? Math.round((done / total) * 100) : 0}%</div>
          <div className="small muted" style={{ marginTop: 4 }}>{done}/{total} bifate săptămâna asta</div>
        </div>
        <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
          <span className="tag"><i style={{ width: 6, height: 6, borderRadius: 9, background: AREA_COLOR.work, display: 'block' }} /> {work} work</span>
          <span className="tag"><i style={{ width: 6, height: 6, borderRadius: 9, background: AREA_COLOR.personal, display: 'block' }} /> {pers} personal</span>
          <span className="tag">{Math.round(mins / 60)}h planificate</span>
        </div>
      </div>
    </div>
  );
}
