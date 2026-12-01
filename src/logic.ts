import { AppState, AreaFilter, Goal, Habit, Project, Subtask, Task, TimeEntry } from './types';
import { addDays, diffDays, fromKey, range, timeToMin, todayKey, weekday } from './date';

/* ───────── Occurrences ───────── */

export function occursOn(t: Task, k: string): boolean {
  if (!t.date) return false;
  if (t.repeat === 'none') return t.endDate && t.endDate > t.date ? k >= t.date && k <= t.endDate : t.date === k;
  if (k < t.date) return false;
  switch (t.repeat) {
    case 'daily':
      return true;
    case 'weekdays': {
      const wd = weekday(k);
      return wd >= 1 && wd <= 5;
    }
    case 'weekly': {
      const days = t.repeatDays.length ? t.repeatDays : [weekday(t.date)];
      return days.includes(weekday(k));
    }
    case 'monthly':
      return fromKey(k).getDate() === fromKey(t.date).getDate();
  }
}

export function isDoneOn(t: Task, k: string | null): boolean {
  if (t.repeat === 'none' || !k) return t.status === 'done';
  return t.doneDates.includes(k);
}

export function isRecurring(t: Task) {
  return t.repeat !== 'none';
}

export function matchesArea(area: string, f: AreaFilter) {
  return f === 'all' || area === f;
}

export interface Occurrence {
  task: Task;
  date: string;
  done: boolean;
}

export function occurrencesOn(tasks: Task[], k: string, f: AreaFilter = 'all'): Occurrence[] {
  const out: Occurrence[] = [];
  for (const t of tasks) {
    if (!matchesArea(t.area, f)) continue;
    if (occursOn(t, k)) out.push({ task: t, date: k, done: isDoneOn(t, k) });
  }
  return sortOccurrences(out);
}

export function sortOccurrences(list: Occurrence[]) {
  return list.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const ta = a.task.time ? timeToMin(a.task.time) : 9999;
    const tb = b.task.time ? timeToMin(b.task.time) : 9999;
    if (ta !== tb) return ta - tb;
    if (a.task.priority !== b.task.priority) return b.task.priority - a.task.priority;
    return a.task.createdAt - b.task.createdAt;
  });
}

export function overdue(tasks: Task[], today: string, f: AreaFilter = 'all'): Task[] {
  return tasks
    .filter((t) => matchesArea(t.area, f) && t.repeat === 'none' && t.date && lastDay(t) < today && t.status !== 'done')
    .sort((a, b) => (lastDay(a) < lastDay(b) ? -1 : 1));
}

/* ───────── Progress ───────── */

export interface Progress {
  done: number;
  total: number;
  pct: number;
}

export const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

/** Unități de progres pentru un task: 1 pentru simple, ocurențe până azi pentru recurente */
export function taskUnits(t: Task, until: string = todayKey()): { done: number; total: number } {
  if (t.repeat === 'none') return { done: t.status === 'done' ? 1 : 0, total: 1 };
  if (!t.date || t.date > until) return { done: 0, total: 0 };
  let total = 0;
  for (const k of range(t.date, until)) if (occursOn(t, k)) total++;
  const done = t.doneDates.filter((d) => d <= until).length;
  return { done: Math.min(done, total), total };
}

export function progressOf(tasks: Task[], until?: string): Progress {
  let done = 0;
  let total = 0;
  for (const t of tasks) {
    const u = taskUnits(t, until);
    done += u.done;
    total += u.total;
  }
  return { done, total, pct: pct(done, total) };
}

export function goalTasks(s: AppState, g: Goal): Task[] {
  const projIds = new Set(s.projects.filter((p) => p.goalId === g.id).map((p) => p.id));
  return s.tasks.filter((t) => t.goalId === g.id || (t.projectId && projIds.has(t.projectId)));
}

export function projectTasks(s: AppState, p: Project): Task[] {
  return s.tasks.filter((t) => t.projectId === p.id);
}

/* ───────── Goals (SMART) ───────── */

/** Cât „cântărește” impactul: mic 1, mediu 2, mare 4 */
export const IMPACT_FACTOR: Record<number, number> = { 1: 1, 2: 2, 3: 4 };
export const IMPACT_LABEL: Record<number, string> = { 1: 'Mic', 2: 'Mediu', 3: 'Mare' };

/** Ponderea unei acțiuni: impact × efort (din timpul estimat) */
export function actionWeight(t: Task): number {
  const imp = IMPACT_FACTOR[t.impact] ?? 2;
  const effort = t.estimate ? Math.min(3, Math.max(0.5, Math.sqrt(t.estimate / 60))) : 1;
  return imp * effort;
}

function dayAfter(k: string) {
  return addDays(k, 1);
}

/** Cât din acțiune e făcut (0–1). Checklist-ul dă credit parțial; recurentele se raportează la ocurențele planificate */
export function actionFraction(t: Task, g: Goal): number {
  if (t.repeat === 'none') {
    if (t.status === 'done') return 1;
    if (t.subtasks.length) return (0.8 * t.subtasks.filter((x) => x.done).length) / t.subtasks.length;
    return 0;
  }
  const from = t.date && t.date > g.startDate ? t.date : g.startDate;
  const to = g.deadline || todayKey();
  if (!t.date || from > to) return 0;
  let planned = 0;
  for (const k of range(from, to)) if (occursOn(t, k)) planned++;
  if (!planned) return 0;
  const done = t.doneDates.filter((d) => d >= from && d <= to).length;
  return Math.min(1, done / planned);
}

export function metricPct(g: Goal): number | null {
  const m = g.metric;
  if (!m || m.target === m.start) return null;
  const cur = m.log.length ? m.log[m.log.length - 1].value : m.start;
  return Math.max(0, Math.min(100, ((cur - m.start) / (m.target - m.start)) * 100));
}

export function metricCurrent(g: Goal): number | null {
  const m = g.metric;
  if (!m) return null;
  return m.log.length ? m.log[m.log.length - 1].value : m.start;
}

/** Toate sesiunile unui task: ale lui + ale subtaskurilor */
export function allEntries(t: Task): TimeEntry[] {
  const out = [...t.timeLog];
  for (const st of t.subtasks) if (st.timeLog) out.push(...st.timeLog);
  return out;
}

export function logMs(log: TimeEntry[] | undefined, now = Date.now()): number {
  let ms = 0;
  for (const e of log || []) ms += (e.e ?? now) - e.s;
  return ms;
}

/** Timpul total al taskului = timp direct + suma subtaskurilor */
export function trackedMs(t: Task, now = Date.now()): number {
  return logMs(allEntries(t), now);
}

/** Sesiunea în desfășurare (pe task sau pe un subtask) */
export function runningEntry(t: Task) {
  return allEntries(t).find((e) => e.e === null) || null;
}

/** Subtaskul care rulează acum, dacă e cazul */
export function runningSub(t: Task): Subtask | null {
  return t.subtasks.find((st) => st.timeLog?.some((e) => e.e === null)) || null;
}

export function isRunning(t: Task) {
  return !!runningEntry(t);
}

export interface GoalAction {
  task: Task;
  weight: number;
  /** cât din obiectiv reprezintă (%) */
  share: number;
  fraction: number;
}

export interface GoalStats extends Progress {
  actions: GoalAction[];
  supports: Task[];
  actionsPct: number | null;
  metricPct: number | null;
  /** progres așteptat după timpul scurs (%) */
  expectedPct: number | null;
  pace: 'ahead' | 'on' | 'behind' | null;
  startMs: number;
  elapsedMs: number;
  plannedMs: number | null;
  remainingMs: number | null;
  trackedMs: number;
  achieved: boolean;
  /** consecvența rutinelor de susținere (%) */
  consistency: number | null;
}

export function goalStats(s: AppState, g: Goal, now = Date.now()): GoalStats {
  const tasks = goalTasks(s, g);
  const actTasks = tasks.filter((t) => t.goalRole !== 'support');
  const supports = tasks.filter((t) => t.goalRole === 'support');
  const totalW = actTasks.reduce((a, t) => a + actionWeight(t), 0);
  const actions: GoalAction[] = actTasks.map((t) => {
    const w = actionWeight(t);
    return { task: t, weight: w, share: totalW ? (w / totalW) * 100 : 0, fraction: actionFraction(t, g) };
  });
  const actionsPct = totalW ? (actions.reduce((a, x) => a + x.weight * x.fraction, 0) / totalW) * 100 : null;
  const mPct = metricPct(g);
  let raw = 0;
  if (mPct !== null && actionsPct !== null) raw = mPct * 0.5 + actionsPct * 0.5;
  else raw = mPct ?? actionsPct ?? 0;
  const achieved = g.achievedAt !== null;
  const pctVal = achieved ? 100 : Math.round(raw);

  const startMs = fromKey(g.startDate).getTime();
  const endMs = g.achievedAt ?? now;
  const elapsedMs = Math.max(0, endMs - startMs);
  const plannedMs = g.deadline ? fromKey(dayAfter(g.deadline)).getTime() - startMs : null;
  const remainingMs = g.deadline && !achieved ? fromKey(dayAfter(g.deadline)).getTime() - now : null;
  const expectedPct = plannedMs && plannedMs > 0 ? Math.max(0, Math.min(100, (elapsedMs / plannedMs) * 100)) : null;
  let pace: GoalStats['pace'] = null;
  if (expectedPct !== null && !achieved && now >= startMs) {
    const diff = pctVal - expectedPct;
    pace = diff >= 5 ? 'ahead' : diff <= -10 ? 'behind' : 'on';
  }

  // consecvența rutinelor din perioada obiectivului
  let planned = 0;
  let doneOcc = 0;
  const today = todayKey();
  for (const t of supports) {
    if (t.repeat === 'none' || !t.date) continue;
    const from = t.date > g.startDate ? t.date : g.startDate;
    for (const k of range(from, today)) {
      if (!occursOn(t, k)) continue;
      planned++;
      if (t.doneDates.includes(k)) doneOcc++;
    }
  }

  return {
    done: actions.filter((a) => a.fraction >= 1).length,
    total: actions.length,
    pct: pctVal,
    actions,
    supports,
    actionsPct: actionsPct === null ? null : Math.round(actionsPct),
    metricPct: mPct === null ? null : Math.round(mPct),
    expectedPct: expectedPct === null ? null : Math.round(expectedPct),
    pace,
    startMs,
    elapsedMs,
    plannedMs,
    remainingMs,
    trackedMs: tasks.reduce((a, t) => a + trackedMs(t, now), 0),
    achieved,
    consistency: planned ? Math.round((doneOcc / planned) * 100) : null,
  };
}

export function goalProgress(s: AppState, g: Goal): Progress {
  const st = goalStats(s, g);
  return { done: st.done, total: st.total, pct: st.pct };
}

/** Durată lizibilă: 3z 4h, 2h 15m, 12m 05s */
export function fmtSpan(ms: number, withSeconds = false): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  if (d > 0) return `${d}z ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (withSeconds) return `${m}:${String(ss).padStart(2, '0')}`;
  return `${m}m`;
}

/** Cronometru: 1:05:09 sau 05:09 */
export function fmtClock(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function projectProgress(s: AppState, p: Project): Progress {
  return progressOf(projectTasks(s, p));
}

/* ───────── Habits ───────── */

export function habitActiveOn(h: Habit, k: string) {
  return h.days.includes(weekday(k));
}

export function habitCount(h: Habit, k: string) {
  return h.log[k] || 0;
}

export function habitDoneOn(h: Habit, k: string) {
  return habitCount(h, k) >= h.perDay;
}

export function habitStreak(h: Habit, today = todayKey()): number {
  let streak = 0;
  let k = today;
  // dacă azi nu e încă bifat, începem de ieri
  if (habitActiveOn(h, k) && !habitDoneOn(h, k)) k = addDays(k, -1);
  for (let i = 0; i < 400; i++) {
    if (habitActiveOn(h, k)) {
      if (habitDoneOn(h, k)) streak++;
      else break;
    }
    k = addDays(k, -1);
  }
  return streak;
}

export function habitRate(h: Habit, from: string, to: string): number {
  let active = 0;
  let done = 0;
  const start = new Date(h.createdAt);
  const startKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  for (const k of range(from < startKey ? startKey : from, to)) {
    if (!habitActiveOn(h, k)) continue;
    active++;
    if (habitDoneOn(h, k)) done++;
  }
  return pct(done, active);
}

/* ───────── Stats ───────── */

export interface DayStat {
  date: string;
  work: number;
  personal: number;
  planned: number;
  done: number;
}

export function dayStats(s: AppState, from: string, to: string, f: AreaFilter): DayStat[] {
  return range(from, to).map((k) => {
    const occ = occurrencesOn(s.tasks, k, f);
    let work = 0;
    let personal = 0;
    for (const o of occ) {
      // recurentele se numără în ziua ocurenței; cele simple în ziua în care au fost bifate
      if (!o.done || o.task.repeat === 'none') continue;
      if (o.task.area === 'work') work++;
      else personal++;
    }
    for (const t of s.tasks) {
      if (t.repeat !== 'none' || t.status !== 'done' || !t.completedAt || !matchesArea(t.area, f)) continue;
      if (keyOfTs(t.completedAt) !== k) continue;
      if (t.area === 'work') work++;
      else personal++;
    }
    return { date: k, work, personal, planned: occ.length, done: occ.filter((o) => o.done).length };
  });
}

export function keyOfTs(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Zile consecutive (până azi) în care s-a terminat cel puțin un task */
export function productivityStreak(s: AppState): number {
  const today = todayKey();
  const stats = dayStats(s, addDays(today, -120), today, 'all');
  let streak = 0;
  for (let i = stats.length - 1; i >= 0; i--) {
    const d = stats[i];
    const any = d.work + d.personal > 0;
    if (any) streak++;
    else if (i === stats.length - 1) continue; // azi încă nu contează
    else break;
  }
  return streak;
}

export function hourHistogram(s: AppState, from: string, to: string, f: AreaFilter): number[] {
  const hours = new Array(24).fill(0);
  for (const t of s.tasks) {
    if (!matchesArea(t.area, f)) continue;
    if (t.repeat === 'none') {
      if (t.status === 'done' && t.completedAt) {
        const k = keyOfTs(t.completedAt);
        if (k >= from && k <= to) hours[new Date(t.completedAt).getHours()]++;
      }
    } else if (t.time) {
      const h = Math.floor(timeToMin(t.time) / 60);
      hours[h] += t.doneDates.filter((d) => d >= from && d <= to).length;
    }
  }
  return hours;
}

export function weekdayHistogram(days: DayStat[]): number[] {
  const out = new Array(7).fill(0);
  for (const d of days) out[weekday(d.date)] += d.work + d.personal;
  return out;
}

export function focusMinutes(s: AppState, from: string, to: string, f: AreaFilter): number {
  let min = 0;
  for (const k of range(from, to)) {
    for (const o of occurrencesOn(s.tasks, k, f)) if (o.done && o.task.time) min += o.task.duration;
  }
  return min;
}

export function daysLeft(deadline: string | null): number | null {
  if (!deadline) return null;
  return diffDays(todayKey(), deadline);
}

/** Timp cronometrat (ms) în intervalul [from, to] — pe zile, pentru tasks filtrate */
export function trackedInRange(tasks: Task[], from: string, to: string, f: AreaFilter = 'all', now = Date.now()): number {
  const a = fromKey(from).getTime();
  const b = fromKey(addDays(to, 1)).getTime();
  let ms = 0;
  for (const t of tasks) {
    if (!matchesArea(t.area, f)) continue;
    for (const e of allEntries(t)) {
      const s0 = Math.max(e.s, a);
      const e0 = Math.min(e.e ?? now, b);
      if (e0 > s0) ms += e0 - s0;
    }
  }
  return ms;
}

/* ───────── Analytics (filtre: toate / work / personal / obiectiv / proiect) ───────── */

export type Scope = { kind: 'all' } | { kind: 'area'; area: 'work' | 'personal' } | { kind: 'goal'; id: string } | { kind: 'project'; id: string } | { kind: 'tag'; id: string };

export function scopeTasks(s: AppState, sc: Scope): Task[] {
  if (sc.kind === 'all') return s.tasks;
  if (sc.kind === 'area') return s.tasks.filter((t) => t.area === sc.area);
  if (sc.kind === 'project') return s.tasks.filter((t) => t.projectId === sc.id);
  if (sc.kind === 'tag') {
    const ids = new Set([sc.id, ...s.categories.filter((c) => c.parentId === sc.id).map((c) => c.id)]);
    return s.tasks.filter((t) => t.categoryId && ids.has(t.categoryId));
  }
  const g = s.goals.find((x) => x.id === sc.id);
  return g ? goalTasks(s, g) : [];
}

export interface SeriesPoint {
  date: string;
  planned: number;
  done: number;
  /** minute cronometrate */
  focus: number;
}

/** Serie zilnică: planificat / bifat / minute de focus pentru un set de taskuri */
export function seriesFor(tasks: Task[], from: string, to: string, now = Date.now()): SeriesPoint[] {
  const doneByDay = new Map<string, number>();
  for (const t of tasks) {
    if (t.repeat === 'none') {
      if (t.status === 'done' && t.completedAt) {
        const k = keyOfTs(t.completedAt);
        if (k >= from && k <= to) doneByDay.set(k, (doneByDay.get(k) || 0) + 1);
      }
    } else {
      for (const d of t.doneDates) if (d >= from && d <= to) doneByDay.set(d, (doneByDay.get(d) || 0) + 1);
    }
  }
  return range(from, to).map((k) => {
    let planned = 0;
    for (const t of tasks) if (occursOn(t, k)) planned++;
    return { date: k, planned, done: doneByDay.get(k) || 0, focus: Math.round(trackedInRange(tasks, k, k, 'all', now) / 60000) };
  });
}

/** Ultima zi a unui task (endDate pentru cele pe mai multe zile) */
export function lastDay(t: Task): string {
  return t.endDate && t.date && t.endDate > t.date ? t.endDate : t.date || '';
}

/** Pentru taskuri pe mai multe zile: ziua curentă din interval (1-based) și total */
export function spanInfo(t: Task, k: string | null): { day: number; total: number } | null {
  if (t.repeat !== 'none' || !t.date || !t.endDate || t.endDate <= t.date) return null;
  const total = diffDays(t.date, t.endDate) + 1;
  const day = k && k >= t.date && k <= t.endDate ? diffDays(t.date, k) + 1 : 0;
  return { day, total };
}

/** Folderul în care apare un task: explicit (sectionId) sau după tagul legat de folder */
export function sectionOf(t: Task, p: Project, cats: { id: string; parentId?: string | null }[]): string | null {
  const secs = p.sections || [];
  if (t.sectionId && secs.some((x) => x.id === t.sectionId)) return t.sectionId;
  if (t.categoryId) {
    const exact = secs.find((x) => x.tagId && x.tagId === t.categoryId);
    if (exact) return exact.id;
    const parent = cats.find((c) => c.id === t.categoryId)?.parentId;
    const byParent = parent ? secs.find((x) => x.tagId === parent) : undefined;
    if (byParent) return byParent.id;
  }
  return null;
}
