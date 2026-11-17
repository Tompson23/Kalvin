import { useEffect, useRef, useState } from 'react';
import { AreaFilter } from '../types';
import { AREA_COLOR, newTask, useStore } from '../store';
import { occurrencesOn } from '../logic';
import { fmtDuration, minToTime, timeToMin, todayKey } from '../date';
import { nav } from '../ui';
import { Check, alpha } from './ui';
import { actions } from '../store';
import { TaskRow } from './TaskRow';

const HOUR_H = 64;

export function Timeline({ date, filter }: { date: string; filter: AreaFilter }) {
  const s = useStore((s) => s);
  const { dayStart, dayEnd } = s.settings;
  const occ = occurrencesOn(s.tasks, date, filter);
  const timed = occ.filter((o) => o.task.time);
  const untimed = occ.filter((o) => !o.task.time);
  const [now, setNow] = useState(() => new Date());
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(i);
  }, []);

  const isToday = date === todayKey();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    // derulează la ora curentă / primul task
    const target = isToday ? nowMin - 90 : timed[0] ? timeToMin(timed[0].task.time!) - 60 : dayStart * 60 + 120;
    const el = wrap.current;
    const scroller = el?.closest('.screen');
    if (el && scroller) {
      const y = el.offsetTop + ((target - dayStart * 60) / 60) * HOUR_H - 80;
      if (y > 200) scroller.scrollTo({ top: y, behavior: 'smooth' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  // layout pe coloane pentru suprapuneri
  type Item = { o: (typeof timed)[number]; start: number; end: number; col: number; cols: number };
  const items: Item[] = timed
    .map((o) => {
      const start = timeToMin(o.task.time!);
      return { o, start, end: start + Math.max(o.task.duration, 25), col: 0, cols: 1 };
    })
    .sort((a, b) => a.start - b.start);
  let cluster: Item[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const n = Math.max(...cluster.map((c) => c.col)) + 1;
    cluster.forEach((c) => (c.cols = n));
    cluster = [];
  };
  for (const it of items) {
    if (it.start >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.end > it.start).map((c) => c.col));
    let col = 0;
    while (used.has(col)) col++;
    it.col = col;
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.end);
  }
  if (cluster.length) flush();

  const hours = Array.from({ length: dayEnd - dayStart }, (_, i) => dayStart + i);
  const top = (m: number) => ((m - dayStart * 60) / 60) * HOUR_H;

  return (
    <>
      {untimed.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 0 }}><span>Fără oră</span></div>
          <div className="task-list" style={{ marginBottom: 18 }}>
            {untimed.map((o) => <TaskRow key={o.task.id} task={o.task} date={date} />)}
          </div>
        </>
      )}
      <div className="timeline" ref={wrap}>
        {hours.map((h) => (
          <div
            key={h}
            className="hour"
            onClick={(e) => {
              const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
              const half = e.clientY - rect.top > HOUR_H / 2 ? 30 : 0;
              nav.open({
                kind: 'task',
                isNew: true,
                task: newTask({ date, time: minToTime(h * 60 + half), area: filter === 'work' ? 'work' : 'personal' }),
              });
            }}
          >
            <span>{String(h % 24).padStart(2, '0')}:00</span>
          </div>
        ))}
        {items.map(({ o, start, end, col, cols }) => {
          const proj = o.task.projectId ? s.projects.find((p) => p.id === o.task.projectId) : undefined;
          const cat = o.task.categoryId ? s.categories.find((c) => c.id === o.task.categoryId) : undefined;
          const color = proj?.color || cat?.color || AREA_COLOR[o.task.area];
          const h = Math.max(((end - start) / 60) * HOUR_H - 4, 30);
          const short = h < 46;
          return (
            <div
              key={o.task.id}
              className={`block ${o.done ? 'done' : ''}`}
              style={{
                top: top(start) + 2,
                height: h,
                left: `calc(6px + ${(col / cols) * 100}% - ${(col / cols) * 6}px)`,
                right: 'auto',
                width: `calc(${100 / cols}% - ${6 / cols}px - 3px)`,
                background: `linear-gradient(150deg, ${alpha(color, 0.55)}, ${alpha(color, 0.22)})`,
                boxShadow: `inset 3px 0 0 ${color}, 0 10px 24px -14px ${color}`,
                padding: short ? '4px 8px' : undefined,
                alignItems: short ? 'center' : undefined,
              }}
              onClick={() => nav.open({ kind: 'task', task: o.task, isNew: false })}
            >
              <Check on={o.done} color={color} size={short ? 20 : 22} onToggle={() => actions.toggleTask(o.task.id, date)} />
              <div style={{ minWidth: 0 }}>
                <div className="t" style={{ whiteSpace: short ? 'nowrap' : undefined, overflow: 'hidden', textOverflow: 'ellipsis', textDecoration: o.done ? 'line-through' : undefined }}>
                  {o.task.title}
                </div>
                {!short && (
                  <div className="s">
                    {o.task.time} – {minToTime(start + o.task.duration)} · {fmtDuration(o.task.duration)}
                    {proj ? ` · ${proj.name}` : ''}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {isToday && nowMin >= dayStart * 60 && nowMin <= dayEnd * 60 && <div className="now" style={{ top: top(nowMin) }} />}
      </div>
    </>
  );
}
