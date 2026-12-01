/**
 * KalvinStateEngine — decide starea emoțională a lui Kalvin din datele reale ale utilizatorului.
 * Funcție pură (fără efecte), testată în engine.test.ts.
 */
import { AppState, Task } from '../types';
import { addDays, fmtShort, fromKey, timeToMin, toKey, weekday } from '../date';
import { allEntries, runningEntry, lastDay, goalStats, isDoneOn, occurrencesOn, occursOn, overdue, trackedInRange, dayStats } from '../logic';

export type MoodState = 'normal' | 'angry' | 'processing' | 'happy' | 'attention' | 'sleeping';

export const MOODS: MoodState[] = ['normal', 'angry', 'processing', 'happy', 'attention', 'sleeping'];

export const MOOD_COLOR: Record<MoodState, string> = {
  normal: '#E6EEFF',
  angry: '#FF454F',
  processing: '#A855F7',
  happy: '#42F5A7',
  attention: '#FFC94A',
  sleeping: '#75D7FF',
};

export const MOOD_LABEL: Record<MoodState, string> = {
  normal: 'Normal',
  angry: 'Focus',
  processing: 'Procesare',
  happy: 'Finalizat',
  attention: 'Atenție',
  sleeping: 'Repaus',
};

export const MOOD_SUB: Record<MoodState, string> = {
  normal: 'Gata să te ajute',
  angry: 'Concentrare maximă',
  processing: 'Lucrează la cererea ta',
  happy: 'Totul e gata',
  attention: 'Necesită atenția ta',
  sleeping: 'În pauză…',
};

export type IssueKind =
  | 'overdue'
  | 'missed-scheduled'
  | 'missed-recurring'
  | 'goal-deadline-missed'
  | 'deadline-soon'
  | 'overload'
  | 'conflict'
  | 'goal-behind';

export interface Issue {
  kind: IssueKind;
  /** 3 = critic (furios), 2 = avertizare (atenție), 1 = minor */
  severity: 1 | 2 | 3;
  text: string;
  taskIds: string[];
  goalId?: string;
}

export type RecKind = 'start-timer' | 'open-task' | 'move-today' | 'move-tomorrow' | 'open-goal' | 'take-break' | 'end-break' | 'open-today' | 'add-task';

export interface Recommendation {
  id: string;
  kind: RecKind;
  label: string;
  hint?: string;
  taskId?: string;
  goalId?: string;
  minutes?: number;
}

export interface WorkStatus {
  inHours: boolean;
  restDay: boolean;
  vacation: boolean;
  onBreak: boolean;
  /** minute rămase din programul de azi (null în afara programului) */
  minutesLeft: number | null;
  /** când începe următorul interval de lucru (text) */
  nextStart: string | null;
}

export interface KalvinMetrics {
  planned: number;
  done: number;
  remaining: number;
  overdue: number;
  completionPct: number | null;
  focusMs: number;
  plannedRemainingMin: number;
  nextDeadline: { taskId: string; title: string; at: number } | null;
  activeGoals: number;
  goalsAvgPct: number | null;
  week: { date: string; done: number; planned: number }[];
}

export interface KalvinSnapshot {
  state: MoodState;
  /** cod scurt al motivului (pentru debugging / teste) */
  reason: string;
  headline: string;
  message: string;
  severity: number;
  taskIds: string[];
  work: WorkStatus;
  metrics: KalvinMetrics;
  issues: Issue[];
  wins: string[];
  recommendations: Recommendation[];
  summary: string;
  computedAt: number;
  /** nu există destule date pentru o analiză relevantă */
  insufficient: boolean;
}

const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function workStatus(s: AppState, now: Date): WorkStatus {
  const st = s.settings;
  const today = toKey(now);
  const vacation = !!st.vacationUntil && today <= st.vacationUntil;
  const onBreak = !!st.breakUntil && st.breakUntil > now.getTime();
  const days = st.workDays?.length ? st.workDays : [0, 1, 2, 3, 4, 5, 6];
  const start = timeToMin(st.workStart || '08:00');
  const end = timeToMin(st.workEnd || '21:00');
  const m = minutesOf(now);
  const overnight = end <= start;
  // la program peste miezul nopții, după miezul nopții contează ziua precedentă
  const dayForRule = overnight && m < end ? weekday(addDays(today, -1)) : now.getDay();
  const restDay = !days.includes(dayForRule);
  const inWindow = overnight ? m >= start || m < end : m >= start && m < end;
  // pauza din mijlocul programului (program „cu pauză”): Kalvin se odihnește și atunci
  const ls = st.lunchStart ? timeToMin(st.lunchStart) : null;
  const le = st.lunchEnd ? timeToMin(st.lunchEnd) : null;
  const inLunch = ls !== null && le !== null && le > ls && m >= ls && m < le;
  const inHours = inWindow && !restDay && !vacation && !inLunch;
  let minutesLeft: number | null = null;
  if (inHours) minutesLeft = overnight ? (m >= start ? 1440 - m + end : end - m) : end - m;

  let nextStart: string | null = null;
  if (inLunch && inWindow && !restDay && !vacation) nextStart = `azi la ${st.lunchEnd}`;
  else if (!inHours) {
    for (let i = 0; i < 8; i++) {
      const k = addDays(today, i);
      if (st.vacationUntil && k <= st.vacationUntil) continue;
      if (!days.includes(weekday(k))) continue;
      if (i === 0 && m >= start) continue;
      nextStart = i === 0 ? `azi la ${st.workStart}` : i === 1 ? `mâine la ${st.workStart}` : `${fmtShort(k)} la ${st.workStart}`;
      break;
    }
  }
  return { inHours, restDay, vacation, onBreak, minutesLeft, nextStart };
}

/** Termenul efectiv al unui task (timestamp) */
export function dueAt(t: Task): number | null {
  if (!t.date) return null;
  const d = fromKey(t.endDate && t.endDate > t.date ? t.endDate : t.date);
  if (t.time) d.setMinutes(timeToMin(t.time) + t.duration);
  else d.setHours(23, 59, 0, 0);
  return d.getTime();
}

/** Prag de avertizare (ore) adaptat la prioritate și efortul estimat */
export function warnThresholdHours(t: Task, base: number): number {
  const p = t.priority;
  const factor = p >= 3 ? 1 : p === 2 ? 0.5 : 0.25;
  const est = t.estimate ? t.estimate / 60 : 0;
  return base * factor + est;
}

const isImportant = (t: Task) => t.priority >= 2 || (t.goalRole === 'action' && t.impact === 3);

const started = (t: Task) => t.status === 'doing' || allEntries(t).length > 0;

function plural(n: number, one: string, many: string) {
  return n === 1 ? `1 ${one}` : `${n} ${many}`;
}

export function computeKalvin(s: AppState, now: Date, opts: { processing?: boolean } = {}): KalvinSnapshot {
  const nowMs = now.getTime();
  const today = toKey(now);
  const yesterday = addDays(today, -1);
  const nowMin = minutesOf(now);
  const work = workStatus(s, now);
  const st = s.settings;
  const base = st.warnHours || 24;

  /* ── Date de azi ── */
  const occ = occurrencesOn(s.tasks, today);
  const planned = occ.length;
  const done = occ.filter((o) => o.done).length;
  const remainingOcc = occ.filter((o) => !o.done);
  const overdueTasks = overdue(s.tasks, today);
  const focusMs = trackedInRange(s.tasks, today, today, 'all', nowMs);

  const issues: Issue[] = [];

  /* ── Obligații ratate ── */
  const importantOverdue = overdueTasks.filter(isImportant);
  if (overdueTasks.length) {
    const severe = importantOverdue.length > 0 || overdueTasks.length >= 3;
    issues.push({
      kind: 'overdue',
      severity: severe ? 3 : 1,
      text: `${plural(overdueTasks.length, 'task restant', 'taskuri restante')}${importantOverdue.length ? `, dintre care ${importantOverdue.length} ${importantOverdue.length === 1 ? 'important' : 'importante'}` : ''}.`,
      taskIds: overdueTasks.map((t) => t.id),
    });
  }

  const missedScheduled = remainingOcc.filter((o) => o.task.time && timeToMin(o.task.time) + o.task.duration + 15 < nowMin);
  if (missedScheduled.length) {
    const imp = missedScheduled.filter((o) => isImportant(o.task));
    issues.push({
      kind: 'missed-scheduled',
      severity: imp.length ? 3 : 2,
      text: `${plural(missedScheduled.length, 'activitate programată azi a trecut', 'activități programate azi au trecut')} fără să fie bifate.`,
      taskIds: missedScheduled.map((o) => o.task.id),
    });
  }

  const yWork = (st.workDays?.length ? st.workDays : [0, 1, 2, 3, 4, 5, 6]).includes(weekday(yesterday));
  const missedRecurring = yWork
    ? s.tasks.filter((t) => t.repeat !== 'none' && t.priority >= 2 && occursOn(t, yesterday) && !isDoneOn(t, yesterday) && t.createdAt < fromKey(yesterday).getTime() + 86400000)
    : [];
  if (missedRecurring.length) {
    issues.push({
      kind: 'missed-recurring',
      severity: 3,
      text: `Ieri ai ratat ${plural(missedRecurring.length, 'rutină importantă', 'rutine importante')}: ${missedRecurring.map((t) => t.title).slice(0, 2).join(', ')}.`,
      taskIds: missedRecurring.map((t) => t.id),
    });
  }

  const activeGoals = s.goals.filter((g) => !g.archived && !g.achievedAt);
  for (const g of activeGoals) {
    if (g.deadline && g.deadline < today) {
      issues.push({ kind: 'goal-deadline-missed', severity: 3, text: `Termenul obiectivului „${g.title}” a trecut (${fmtShort(g.deadline)}).`, taskIds: [], goalId: g.id });
    }
  }

  /* ── Riscuri ── */
  let nextDeadline: KalvinMetrics['nextDeadline'] = null;
  const soon: Task[] = [];
  for (const t of s.tasks) {
    if (t.repeat !== 'none' || t.status === 'done' || !t.date || lastDay(t) < today) continue;
    const due = dueAt(t)!;
    if (due <= nowMs) continue;
    if (!nextDeadline || due < nextDeadline.at) nextDeadline = { taskId: t.id, title: t.title, at: due };
    const hoursLeft = (due - nowMs) / 3600000;
    const threshold = warnThresholdHours(t, base);
    if (t.priority === 0 && t.date !== today) continue;
    if ((hoursLeft <= threshold && !started(t) && t.priority >= 1) || (hoursLeft <= 2 && t.priority >= 2)) soon.push(t);
  }
  if (soon.length) {
    soon.sort((a, b) => dueAt(a)! - dueAt(b)!);
    issues.push({
      kind: 'deadline-soon',
      severity: 2,
      text: `${plural(soon.length, 'termen important se apropie', 'termene importante se apropie')} — „${soon[0].title}” ${relDue(dueAt(soon[0])!, nowMs)}${started(soon[0]) ? '' : ' și nu e început'}.`,
      taskIds: soon.map((t) => t.id),
    });
  }

  const plannedRemainingMin = remainingOcc.reduce((a, o) => a + (o.task.time ? o.task.duration : o.task.estimate ?? 30), 0);
  if (work.inHours && work.minutesLeft !== null && remainingOcc.length > 1 && plannedRemainingMin > work.minutesLeft + 15) {
    issues.push({
      kind: 'overload',
      severity: 2,
      text: `Ai ~${fmtMin(plannedRemainingMin)} de lucru planificat și doar ${fmtMin(work.minutesLeft)} rămase din program.`,
      taskIds: remainingOcc.map((o) => o.task.id),
    });
  }

  const timed = remainingOcc
    .filter((o) => o.task.time && timeToMin(o.task.time) + o.task.duration > nowMin)
    .map((o) => ({ t: o.task, a: timeToMin(o.task.time!), b: timeToMin(o.task.time!) + o.task.duration }))
    .sort((x, y) => x.a - y.a);
  const conflicts: string[] = [];
  for (let i = 1; i < timed.length; i++) if (timed[i].a < timed[i - 1].b) conflicts.push(timed[i - 1].t.id, timed[i].t.id);
  if (conflicts.length) {
    issues.push({ kind: 'conflict', severity: 2, text: 'Ai activități care se suprapun în programul de azi.', taskIds: [...new Set(conflicts)] });
  }

  let goalsPctSum = 0;
  for (const g of activeGoals) {
    const gs = goalStats(s, g, nowMs);
    goalsPctSum += gs.pct;
    if (gs.pace === 'behind' && !(g.deadline && g.deadline < today)) {
      issues.push({ kind: 'goal-behind', severity: 2, text: `„${g.title}” e în urmă: ${gs.pct}% realizat față de ${gs.expectedPct}% planificat.`, taskIds: [], goalId: g.id });
    }
  }

  /* ── Selecția stării (reguli deterministe, în ordinea priorității) ── */
  const critical = issues.filter((i) => i.severity === 3);
  const warnings = issues.filter((i) => i.severity === 2 || (i.severity === 1 && i.kind === 'overdue'));
  const offHours = !work.inHours || work.onBreak;
  const noWork = planned === 0 && overdueTasks.length === 0;
  const allDone = planned > 0 && remainingOcc.length === 0 && overdueTasks.length === 0;

  let state: MoodState;
  let reason: string;
  if (opts.processing) {
    state = 'processing';
    reason = 'processing';
  } else if (offHours) {
    state = 'sleeping';
    reason = work.onBreak ? 'break' : work.vacation ? 'vacation' : work.restDay ? 'rest-day' : 'off-hours';
  } else if (critical.length) {
    state = 'angry';
    reason = critical[0].kind;
  } else if (warnings.length) {
    state = 'attention';
    reason = warnings[0].kind;
  } else if (allDone) {
    state = 'happy';
    reason = 'all-done';
  } else if (noWork) {
    state = 'sleeping';
    reason = 'no-work';
  } else {
    state = 'normal';
    reason = 'on-track';
  }

  /* ── Ce a mers bine (doar din date reale) ── */
  const wins: string[] = [];
  if (done > 0) wins.push(`Ai bifat ${done} din ${planned} ${planned === 1 ? 'task planificat' : 'taskuri planificate'} azi.`);
  const highDone = occ.filter((o) => o.done && o.task.priority >= 3).length;
  if (highDone) wins.push(`${plural(highDone, 'task cu prioritate mare finalizat', 'taskuri cu prioritate mare finalizate')}.`);
  if (focusMs >= 15 * 60000) wins.push(`${fmtMin(Math.round(focusMs / 60000))} de lucru cronometrat azi.`);
  const earlyDone = s.tasks.filter((t) => t.repeat === 'none' && t.status === 'done' && t.completedAt && toKey(new Date(t.completedAt)) === today && t.date && t.date > today);
  if (earlyDone.length) wins.push(`${plural(earlyDone.length, 'task terminat', 'taskuri terminate')} înainte de termen.`);
  const weekAgo = nowMs - 7 * 86400000;
  const achieved = s.goals.filter((g) => g.achievedAt && g.achievedAt > weekAgo);
  for (const g of achieved) wins.push(`Obiectiv atins: „${g.title}”.`);
  const ahead = activeGoals.filter((g) => goalStats(s, g, nowMs).pace === 'ahead');
  if (ahead.length) wins.push(`${ahead.length === 1 ? `„${ahead[0].title}” e` : `${ahead.length} obiective sunt`} înaintea planului.`);

  /* ── Recomandări (acțiuni reale) ── */
  const recs: Recommendation[] = [];
  const add = (r: Recommendation) => recs.length < 4 && !recs.some((x) => x.id === r.id) && recs.push(r);
  if (work.onBreak) add({ id: 'end-break', kind: 'end-break', label: 'Încheie pauza', hint: 'Revino la lucru' });
  if (!offHours) {
    const firstOver = [...importantOverdue, ...overdueTasks][0];
    if (firstOver) {
      add({ id: 'start-' + firstOver.id, kind: 'start-timer', label: `Începe „${firstOver.title}”`, hint: 'cel mai important restant', taskId: firstOver.id });
      add({ id: 'tomorrow-' + firstOver.id, kind: 'move-tomorrow', label: 'Reprogramează realist pe mâine', hint: firstOver.title, taskId: firstOver.id });
    }
    if (soon[0]) add({ id: 'start-' + soon[0].id, kind: 'start-timer', label: `Pornește „${soon[0].title}”`, hint: `termen ${relDue(dueAt(soon[0])!, nowMs)}`, taskId: soon[0].id });
    if (issues.some((i) => i.kind === 'overload')) {
      const light = remainingOcc.filter((o) => o.task.repeat === 'none' && !o.task.time).sort((a, b) => a.task.priority - b.task.priority)[0];
      if (light) add({ id: 'tomorrow-' + light.task.id, kind: 'move-tomorrow', label: `Mută „${light.task.title}” pe mâine`, hint: 'eliberează timp azi', taskId: light.task.id });
    }
    const behind = issues.find((i) => i.kind === 'goal-behind' || i.kind === 'goal-deadline-missed');
    if (behind?.goalId) add({ id: 'goal-' + behind.goalId, kind: 'open-goal', label: 'Revizuiește obiectivul', hint: s.goals.find((g) => g.id === behind.goalId)?.title, goalId: behind.goalId });
    const next = remainingOcc
      .slice()
      .sort((a, b) => (b.task.priority - a.task.priority) || ((a.task.time ? timeToMin(a.task.time) : 9999) - (b.task.time ? timeToMin(b.task.time) : 9999)))[0];
    if (next && !runningEntry(next.task)) add({ id: 'start-' + next.task.id, kind: 'start-timer', label: `Începe „${next.task.title}”`, hint: 'următorul pas recomandat', taskId: next.task.id });
    if (state === 'happy') add({ id: 'break', kind: 'take-break', label: 'Ia o pauză de 15 minute', minutes: 15 });
    if (noWork) add({ id: 'add', kind: 'add-task', label: 'Planifică ziua', hint: 'adaugă primul task' });
  }

  /* ── Mesaje ── */
  const completionPct = planned ? Math.round((done / planned) * 100) : null;
  const top = critical[0] || warnings[0];
  let headline = '';
  let message = '';
  switch (state) {
    case 'processing':
      headline = 'Analizez situația…';
      message = 'Sincronizez și recalculez datele tale.';
      break;
    case 'sleeping':
      if (work.onBreak) {
        headline = 'Bucură-te de pauză.';
        message = `Pauza ta se termină la ${new Date(st.breakUntil!).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}.`;
      } else if (work.vacation) {
        headline = 'Ești în concediu.';
        message = `Odihnește-te — reiau după ${fmtShort(st.vacationUntil!)}.`;
      } else if (work.restDay) {
        headline = 'Azi e zi de odihnă.';
        message = work.nextStart ? `Reîncepem ${work.nextStart}.` : 'Odihna face parte din productivitate.';
      } else if (!work.inHours) {
        headline = 'E timpul să te reîncarci.';
        message = `Programul tău de lucru s-a încheiat.${work.nextStart ? ` Reîncepem ${work.nextStart}.` : ''}`;
      } else {
        headline = 'Nimic nu necesită atenția ta acum.';
        message = 'Nu ai taskuri planificate pentru azi.';
      }
      break;
    case 'angry':
      headline = top.kind === 'goal-deadline-missed' ? 'Un termen important a fost depășit.' : `Ai ${plural(critical.reduce((a, i) => a + Math.max(1, i.taskIds.length), 0), 'obligație ratată', 'obligații ratate')}.`;
      message = top.text + ' Hai să le rezolvăm pe rând, începând cu cea mai importantă.';
      break;
    case 'attention':
      headline =
        top.kind === 'deadline-soon' ? 'Un termen important se apropie.'
          : top.kind === 'overload' ? 'Ai mai mult de lucru decât timp azi.'
            : top.kind === 'conflict' ? 'Programul tău are un conflict.'
              : top.kind === 'goal-behind' ? 'Rămâi puțin în urmă.'
                : 'Ceva are nevoie de atenția ta.';
      message = top.text;
      break;
    case 'happy':
      headline = 'Excelent, totul e gata pentru azi.';
      message = `Ai finalizat toate cele ${planned} ${planned === 1 ? 'activitate planificată' : 'activități planificate'}.`;
      break;
    default:
      headline = 'Totul e pe drumul cel bun.';
      message = `${done} din ${planned} gata${nextDeadline ? ` · următorul termen: „${nextDeadline.title}” ${relDue(nextDeadline.at, nowMs)}` : ''}.`;
  }

  const insufficient = s.tasks.length === 0 && s.goals.length === 0;
  const summaryParts: string[] = [];
  if (insufficient) summaryParts.push('Încă nu ai taskuri sau obiective, așa că nu am destule date pentru o analiză relevantă.');
  else {
    summaryParts.push(planned ? `Ai bifat ${done} din ${planned} ${planned === 1 ? 'task planificat' : 'taskuri planificate'} azi.` : 'Nu ai nimic planificat pentru azi.');
    if (overdueTasks.length) summaryParts.push(`${plural(overdueTasks.length, 'task e restant', 'taskuri sunt restante')}.`);
    if (soon.length) summaryParts.push(`${plural(soon.length, 'termen se apropie', 'termene se apropie')}.`);
    if (!work.inHours) summaryParts.push('Ești în afara programului de lucru.');
  }

  const week = dayStats(s, addDays(today, -6), today, 'all').map((d) => ({ date: d.date, done: d.done, planned: d.planned }));

  return {
    state,
    reason,
    headline,
    message,
    severity: state === 'angry' ? 3 : state === 'attention' ? 2 : 0,
    taskIds: top?.taskIds || [],
    work,
    metrics: {
      planned,
      done,
      remaining: remainingOcc.length,
      overdue: overdueTasks.length,
      completionPct,
      focusMs,
      plannedRemainingMin,
      nextDeadline,
      activeGoals: activeGoals.length,
      goalsAvgPct: activeGoals.length ? Math.round(goalsPctSum / activeGoals.length) : null,
      week,
    },
    issues: issues.sort((a, b) => b.severity - a.severity),
    wins,
    recommendations: recs,
    summary: summaryParts.join(' '),
    computedAt: nowMs,
    insufficient,
  };
}

export function relDue(at: number, now: number): string {
  const h = (at - now) / 3600000;
  if (h < 0) return 'a trecut';
  if (h < 1) return `în ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `în ${Math.round(h)}h`;
  return `în ${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? 'zi' : 'zile'}`;
}

export function fmtMin(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}
