import { useState } from 'react';
import { CheckCircle2, Clock, Flame, Percent, TrendingDown, TrendingUp } from '../components/icons';
import { AreaFilter } from '../types';
import { AREA_COLOR, useStore } from '../store';
import {
  dayStats, focusMinutes, goalProgress, habitActiveOn, habitDoneOn, habitRate, habitStreak, hourHistogram, matchesArea,
  occurrencesOn, pct, trackedInRange, goalTasks, fmtSpan, productivityStreak, projectProgress, weekdayHistogram, keyOfTs,
} from '../logic';
import { addDays, fromKey, range, startOfWeek, todayKey, WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT } from '../date';
import { Badge, Empty, PBar, Ring, Segmented, alpha } from '../components/ui';
import { Icon } from '../components/Icon';
import { ProjectMark } from '../components/ProjectMark';
import { AreaChips } from './Today';
import { TagTimeCard } from './dashboard';

type Range = '7' | '30' | '90';
const WD = ['dum', 'lun', 'mar', 'mie', 'joi', 'vin', 'sâm'];

export function Stats() {
  const [r, setR] = useState<Range>('7');
  const [filter, setFilter] = useState<AreaFilter>('all');
  const s = useStore((s) => s);
  const today = todayKey();
  const n = +r;
  const from = addDays(today, -(n - 1));
  const prevFrom = addDays(from, -n);
  const prevTo = addDays(from, -1);

  const days = dayStats(s, from, today, filter);
  const prevDays = dayStats(s, prevFrom, prevTo, filter);
  const doneCount = days.reduce((a, d) => a + d.work + d.personal, 0);
  const prevDone = prevDays.reduce((a, d) => a + d.work + d.personal, 0);
  const planned = days.reduce((a, d) => a + d.planned, 0);
  const plannedDone = days.reduce((a, d) => a + d.done, 0);
  const rate = pct(plannedDone, planned);
  const trend = prevDone ? Math.round(((doneCount - prevDone) / prevDone) * 100) : null;
  const streak = productivityStreak(s);
  const trackedMsRange = trackedInRange(s.tasks, from, today, filter);
  // timp de focus: cronometrat; dacă nu ai cronometrat nimic, estimăm din taskurile cu oră bifate
  const focus = trackedMsRange > 0 ? trackedMsRange / 60000 : focusMinutes(s, from, today, filter);
  const timeByGoal = s.goals
    .filter((g) => !g.archived)
    .map((g) => ({ g, ms: trackedInRange(goalTasks(s, g), from, today, filter) }))
    .filter((x) => x.ms > 0)
    .sort((a, b) => b.ms - a.ms);
  const timeByProject = s.projects
    .map((p) => ({ p, ms: trackedInRange(s.tasks.filter((t) => t.projectId === p.id), from, today, filter) }))
    .filter((x) => x.ms > 0)
    .sort((a, b) => b.ms - a.ms);
  const maxTime = Math.max(1, ...timeByGoal.map((x) => x.ms), ...timeByProject.map((x) => x.ms));
  const work = days.reduce((a, d) => a + d.work, 0);
  const personal = days.reduce((a, d) => a + d.personal, 0);

  // grupare pe săptămâni pentru 90 zile
  const bars =
    n <= 30
      ? days.map((d) => ({ label: n === 7 ? WEEKDAYS_SHORT[fromKey(d.date).getDay()] : fromKey(d.date).getDate() % 5 === 0 ? String(fromKey(d.date).getDate()) : '', work: d.work, personal: d.personal, key: d.date }))
      : chunk(days, 7).map((w) => ({
          label: `${fromKey(w[0].date).getDate()}`,
          work: w.reduce((a, d) => a + d.work, 0),
          personal: w.reduce((a, d) => a + d.personal, 0),
          key: w[0].date,
        }));
  const maxBar = Math.max(1, ...bars.map((b) => b.work + b.personal));

  const wdHist = weekdayHistogram(days);
  const bestWd = wdHist.indexOf(Math.max(...wdHist));
  const hours = hourHistogram(s, from, today, filter);
  const bestHour = hours.indexOf(Math.max(...hours));
  const maxHour = Math.max(1, ...hours);

  // categorii
  const catCounts = new Map<string | null, number>();
  for (const k of range(from, today)) {
    for (const o of occurrencesOn(s.tasks, k, filter)) {
      if (o.done && o.task.repeat !== 'none') catCounts.set(o.task.categoryId, (catCounts.get(o.task.categoryId) || 0) + 1);
    }
  }
  for (const t of s.tasks) {
    if (t.repeat === 'none' && t.status === 'done' && t.completedAt && matchesArea(t.area, filter)) {
      const ck = keyOfTs(t.completedAt);
      if (ck >= from && ck <= today) catCounts.set(t.categoryId, (catCounts.get(t.categoryId) || 0) + 1);
    }
  }
  const cats = [...catCounts.entries()]
    .map(([id, c]) => ({ cat: s.categories.find((x) => x.id === id), c }))
    .sort((a, b) => b.c - a.c);
  const maxCat = Math.max(1, ...cats.map((c) => c.c));

  const goals = s.goals.filter((g) => !g.archived && matchesArea(g.area, filter));
  const projects = s.projects.filter((p) => !p.archived && matchesArea(p.area, filter));
  const habits = s.habits.filter((h) => !h.archived && matchesArea(h.area, filter));

  // heatmap obiceiuri 12 săptămâni
  const hmStart = startOfWeek(addDays(today, -7 * 11));
  const hmDays = range(hmStart, addDays(startOfWeek(today), 6));

  return (
    <div className="screen">
      <div className="header">
        <div>
          <div className="eyebrow">Insights</div>
          <h1>Statistici</h1>
        </div>
      </div>
      <Segmented<Range>
        value={r}
        onChange={setR}
        options={[
          { value: '7', label: '7 zile' },
          { value: '30', label: '30 zile' },
          { value: '90', label: '90 zile' },
        ]}
      />
      <div style={{ height: 12 }} />
      <AreaChips value={filter} onChange={setFilter} />

      {/* KPIs */}
      <div className="grid2 kpi-grid" style={{ marginTop: 16 }}>
        <Kpi icon={<CheckCircle2 size={16} />} color="#34d399" value={doneCount} label="Taskuri bifate"
          extra={trend !== null && (
            <span className="tiny" style={{ color: trend >= 0 ? 'var(--good)' : 'var(--bad)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              {trend >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />} {trend > 0 ? '+' : ''}{trend}%
            </span>
          )}
        />
        <Kpi icon={<Percent size={16} />} color="#8b7bff" value={`${rate}%`} label="Rată de finalizare" extra={<span className="tiny faint">{plannedDone}/{planned}</span>} />
        <Kpi icon={<Flame size={16} />} color="#f97316" value={streak} label="Zile la rând productive" />
        <Kpi icon={<Clock size={16} />} color="#60a5fa" value={`${(focus / 60).toFixed(focus >= 600 ? 0 : 1)}h`} label={trackedMsRange > 0 ? "Timp lucrat (cronometrat)" : "Timp de focus (estimat)"} />
      </div>

      <div className="stats-body">
      {/* Bars */}
      <div className="glass card">
        <div className="row between">
          <b>Activitate</b>
          <div className="legend">
            <span><i style={{ background: AREA_COLOR.work }} />Work {work}</span>
            <span><i style={{ background: AREA_COLOR.personal }} />Personal {personal}</span>
          </div>
        </div>
        <div className="chart-bars">
          {bars.map((b) => (
            <div className="b" key={b.key}>
              <i style={{ height: `${(b.personal / maxBar) * 100}%`, background: `linear-gradient(180deg, ${AREA_COLOR.personal}, ${alpha(AREA_COLOR.personal, 0.55)})` }} />
              <i style={{ height: `${(b.work / maxBar) * 100}%`, background: `linear-gradient(180deg, ${AREA_COLOR.work}, ${alpha(AREA_COLOR.work, 0.55)})` }} />
              {b.work + b.personal === 0 && <i style={{ height: 3, background: 'var(--track)' }} />}
            </div>
          ))}
        </div>
        <div className="chart-labels">{bars.map((b) => <span key={b.key}>{b.label}</span>)}</div>
      </div>

      {/* Work vs personal donut + best */}
      <div className="grid2">
        <div className="glass card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Donut a={work} b={personal} />
          <div className="legend" style={{ marginTop: 10, justifyContent: 'center' }}>
            <span><i style={{ background: AREA_COLOR.work }} />{pct(work, work + personal)}%</span>
            <span><i style={{ background: AREA_COLOR.personal }} />{pct(personal, work + personal)}%</span>
          </div>
        </div>
        <div className="col" style={{ gap: 12 }}>
          <div className="glass kpi" style={{ flex: 1 }}>
            <div className="small faint">Cea mai bună zi</div>
            <div style={{ fontSize: 22, fontWeight: 300, marginTop: 6, textTransform: 'capitalize' }}>{wdHist[bestWd] ? WD[bestWd] : '—'}</div>
          </div>
          <div className="glass kpi" style={{ flex: 1 }}>
            <div className="small faint">Ora de vârf</div>
            <div style={{ fontSize: 22, fontWeight: 300, marginTop: 6 }}>{hours[bestHour] ? `${String(bestHour).padStart(2, '0')}:00` : '—'}</div>
          </div>
        </div>
      </div>

      {/* Weekday distribution */}
      <div className="glass card" style={{ marginTop: 14 }}>
        <b>Pe zile ale săptămânii</b>
        <div className="row" style={{ gap: 8, marginTop: 14, alignItems: 'flex-end', height: 90 }}>
          {WEEKDAYS_MON_FIRST.map((d) => {
            const v = wdHist[d];
            const max = Math.max(1, ...wdHist);
            return (
              <div key={d} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                <span className="tiny faint">{v || ''}</span>
                <div style={{ width: '100%', height: `${(v / max) * 60}%`, minHeight: 4, borderRadius: 8, background: d === bestWd && v ? 'linear-gradient(180deg,#c9b8ff,#8b7bff)' : 'var(--track)' }} />
                <span className="tiny faint">{WEEKDAYS_SHORT[d]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hours */}
      <div className="glass card">
        <b>Când bifezi taskurile</b>
        <div className="row" style={{ gap: 2, marginTop: 14, alignItems: 'flex-end', height: 60 }}>
          {hours.map((v, h) => (
            <div key={h} style={{ flex: 1, height: `${(v / maxHour) * 100}%`, minHeight: 2, borderRadius: 3, background: v ? `rgba(139,123,255,${0.3 + (v / maxHour) * 0.7})` : 'var(--track)' }} />
          ))}
        </div>
        <div className="row between tiny faint" style={{ marginTop: 6 }}><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      </div>

      {/* Categories */}
      {(timeByGoal.length > 0 || timeByProject.length > 0) && (
        <>
          <div className="section-title"><span>Unde merge timpul</span><span className="tiny">{fmtSpan(trackedMsRange)}</span></div>
          <div className="glass card">
            {timeByGoal.map(({ g, ms }) => (
              <div key={g.id} style={{ marginBottom: 12 }}>
                <div className="row between small" style={{ marginBottom: 6 }}>
                  <span className="row" style={{ gap: 8 }}><Icon name={g.icon} size={14} color={g.color} /> {g.title}</span>
                  <span className="muted">{fmtSpan(ms)}</span>
                </div>
                <PBar value={(ms / maxTime) * 100} color={g.color} height={5} />
              </div>
            ))}
            {timeByProject.map(({ p, ms }) => (
              <div key={p.id} style={{ marginBottom: 12 }}>
                <div className="row between small" style={{ marginBottom: 6 }}>
                  <span className="row" style={{ gap: 8 }}><Icon name={p.icon} size={14} color={p.color} /> {p.name}</span>
                  <span className="muted">{fmtSpan(ms)}</span>
                </div>
                <PBar value={(ms / maxTime) * 100} color={p.color} height={5} />
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ marginBottom: 14 }}><TagTimeCard /></div>

      <div className="section-title"><span>Bifate pe taguri</span></div>
      <div className="glass card">
        {cats.length === 0 && <div className="small faint">Încă nimic bifat în această perioadă.</div>}
        {cats.map(({ cat, c }) => (
          <div key={cat?.id || 'none'} style={{ marginBottom: 12 }}>
            <div className="row between small" style={{ marginBottom: 6 }}>
              <span className="row" style={{ gap: 8 }}>
                <Icon name={cat?.icon || 'folder'} size={14} color={cat?.color || '#94a3b8'} />
                {cat?.name || 'Fără categorie'}
              </span>
              <span className="muted">{c}</span>
            </div>
            <PBar value={(c / maxCat) * 100} color={cat?.color || '#94a3b8'} height={5} />
          </div>
        ))}
      </div>

      {/* Goals */}
      {goals.length > 0 && (
        <>
          <div className="section-title"><span>Obiective</span></div>
          <div className="glass card">
            {goals.map((g) => {
              const p = goalProgress(s, g);
              return (
                <div key={g.id} className="row" style={{ marginBottom: 12 }}>
                  <Ring value={p.pct} size={40} stroke={4} color={g.color}><Icon name={g.icon} size={14} color={g.color} /></Ring>
                  <div className="grow">
                    <div className="row between small"><span style={{ fontWeight: 600 }}>{g.title}</span><span className="muted">{p.pct}%</span></div>
                    <div style={{ marginTop: 6 }}><PBar value={p.pct} color={g.color} height={4} /></div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Projects */}
      {projects.length > 0 && (
        <>
          <div className="section-title"><span>Proiecte</span></div>
          <div className="glass card">
            {projects.map((p) => {
              const pp = projectProgress(s, p);
              return (
                <div key={p.id} className="row" style={{ marginBottom: 12 }}>
                  <ProjectMark p={p} size={30} />
                  <div className="grow">
                    <div className="row between small"><span style={{ fontWeight: 600 }}>{p.name}</span><span className="muted">{pp.done}/{pp.total}</span></div>
                    <div style={{ marginTop: 6 }}><PBar value={pp.pct} color={p.color} height={4} /></div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Habits */}
      <div className="section-title"><span>Obiceiuri</span></div>
      {habits.length === 0 ? (
        <Empty icon={<Flame size={22} />} title="Niciun obicei" sub="Adaugă obiceiuri din ecranul Azi." />
      ) : (
        <>
          <div className="glass card">
            <div className="small muted" style={{ marginBottom: 10 }}>Consistență ultimele 12 săptămâni</div>
            <div className="heatmap">
              {hmDays.map((k) => {
                const act = habits.filter((h) => habitActiveOn(h, k));
                const d = act.filter((h) => habitDoneOn(h, k)).length;
                const v = act.length ? d / act.length : 0;
                const future = k > today;
                return <i key={k} style={{ background: future ? 'transparent' : v ? `rgba(52,211,153,${0.18 + v * 0.82})` : 'rgba(255,255,255,.06)', outline: k === today ? '1px solid #fff' : undefined }} />;
              })}
            </div>
          </div>
          <div className="glass card">
            {habits.map((h) => {
              const rt = habitRate(h, from, today);
              return (
                <div key={h.id} className="row" style={{ marginBottom: 12 }}>
                  <Badge color={h.color} size={32}><Icon name={h.icon} size={15} /></Badge>
                  <div className="grow">
                    <div className="row between small">
                      <span style={{ fontWeight: 600 }}>{h.name}</span>
                      <span className="muted">🔥 {habitStreak(h, today)} · {rt}%</span>
                    </div>
                    <div style={{ marginTop: 6 }}><PBar value={rt} color={h.color} height={4} /></div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      </div>
    </div>
  );
}

function Kpi({ icon, color, value, label, extra }: { icon: React.ReactNode; color: string; value: React.ReactNode; label: string; extra?: React.ReactNode }) {
  return (
    <div className="glass kpi">
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="ico" style={{ background: alpha(color, 0.18), color }}>{icon}</div>
        {extra}
      </div>
      <div className="mid-num">{value}</div>
      <div className="lbl">{label}</div>
    </div>
  );
}

function Donut({ a, b }: { a: number; b: number }) {
  const size = 120;
  const sw = 14;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const total = a + b;
  const fa = total ? a / total : 0;
  const gap = total && a && b ? 6 : 0;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--track)' }} strokeWidth={sw} />
        {total > 0 && (
          <>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={AREA_COLOR.work} strokeWidth={sw} strokeLinecap="round"
              strokeDasharray={`${Math.max(0, fa * c - gap)} ${c}`} style={{ filter: `drop-shadow(0 0 6px ${AREA_COLOR.work})` }} />
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={AREA_COLOR.personal} strokeWidth={sw} strokeLinecap="round"
              strokeDasharray={`${Math.max(0, (1 - fa) * c - gap)} ${c}`} strokeDashoffset={-fa * c} style={{ filter: `drop-shadow(0 0 6px ${AREA_COLOR.personal})` }} />
          </>
        )}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div style={{ fontSize: 26, fontWeight: 250 }}>{total}</div>
          <div className="tiny faint">total</div>
        </div>
      </div>
    </div>
  );
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
