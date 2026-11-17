import { AppState, AreaFilter, Goal, Habit, Project, Task } from './types';
import { addDays, diffDays, fromKey, range, timeToMin, todayKey, weekday } from './date';

/* ───────── Occurrences ───────── */

export function occursOn(t: Task, k: string): boolean {
  if (!t.date) return false;
  if (t.repeat === 'none') return t.date === k;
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
    .filter((t) => matchesArea(t.area, f) && t.repeat === 'none' && t.date && t.date < today && t.status !== 'done')
    .sort((a, b) => (a.date! < b.date! ? -1 : 1));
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

export function goalProgress(s: AppState, g: Goal): Progress {
  return progressOf(goalTasks(s, g), g.deadline && g.deadline < todayKey() ? g.deadline : undefined);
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
