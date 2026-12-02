import { useRef, useSyncExternalStore } from 'react';
import { AppState, Category, Goal, Habit, Project, Section, Subtask, Task, ThemeId, TimeEntry, UserProfile, JournalEntry } from './types';
import { addDays, diffDays, todayKey } from './date';

const BASE_KEY = 'kalvin.state.v1';
let KEY = BASE_KEY;
const VERSION = 1;

export function localTheme(): ThemeId {
  try {
    const t = localStorage.getItem('kalvin.theme');
    return t === 'clean' ? 'clean' : 'glass';
  } catch {
    return 'glass';
  }
}

export function rememberTheme(t: ThemeId) {
  try {
    localStorage.setItem('kalvin.theme', t);
  } catch {
    /* ignore */
  }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const COLORS = [
  '#8b5cf6', // violet
  '#6366f1', // indigo
  '#3b82f6', // blue
  '#06b6d4', // cyan
  '#10b981', // emerald
  '#84cc16', // lime
  '#f59e0b', // amber
  '#f97316', // orange
  '#ef4444', // red
  '#ec4899', // pink
  '#d946ef', // fuchsia
  '#94a3b8', // slate
];

export const AREA_COLOR = { work: '#6d7bff', personal: '#e85bd0' } as const;
export const AREA_LABEL = { work: 'Work', personal: 'Personal' } as const;

export function defaultCategories(): Category[] {
  return [
    { id: 'cat-gym', name: 'Gym', color: '#f97316', icon: 'dumbbell' },
    { id: 'cat-meals', name: 'Mese', color: '#84cc16', icon: 'utensils' },
    { id: 'cat-health', name: 'Sănătate', color: '#10b981', icon: 'heart' },
    { id: 'cat-meet', name: 'Meetings', color: '#3b82f6', icon: 'users' },
    { id: 'cat-deep', name: 'Deep work', color: '#8b5cf6', icon: 'brain' },
    { id: 'cat-home', name: 'Casă', color: '#f59e0b', icon: 'home' },
    { id: 'cat-learn', name: 'Învățare', color: '#06b6d4', icon: 'book' },
    { id: 'cat-fin', name: 'Finanțe', color: '#ec4899', icon: 'wallet' },
  ];
}

function emptyState(): AppState {
  return {
    version: VERSION,
    tasks: [],
    projects: [],
    goals: [],
    categories: defaultCategories(),
    habits: [],
    journal: [],
    settings: { name: '', onboarded: false, dayStart: 6, dayEnd: 24, theme: localTheme(), workStart: '08:00', workEnd: '21:00', workDays: [0, 1, 2, 3, 4, 5, 6], lunchStart: null, lunchEnd: null, profile: defaultProfile(), onboardStep: 0, vacationUntil: null, breakUntil: null, warnHours: 24, mascot: 'right' },
  };
}

export function newEntry(p: Partial<JournalEntry> = {}): JournalEntry {
  const now = Date.now();
  return {
    id: uid(),
    kind: 'thought',
    area: 'personal',
    title: '',
    text: '',
    mood: null,
    audio: null,
    pinned: false,
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}

export function defaultProfile(): UserProfile {
  return { workMode: 'flexible', focus: 'both', uses: [], peak: 'varies', completedAt: null };
}

/** Zona implicită pentru taskuri noi, după ce a ales utilizatorul la onboarding */
function defaultArea(): Task['area'] {
  try {
    return state?.settings?.profile?.focus === 'work' ? 'work' : 'personal';
  } catch {
    return 'personal';
  }
}

export function newTask(p: Partial<Task> = {}): Task {
  return {
    id: uid(),
    title: '',
    notes: '',
    area: defaultArea(),
    projectId: null,
    goalId: null,
    categoryId: null,
    priority: 0,
    date: todayKey(),
    endDate: null,
    time: null,
    duration: 30,
    repeat: 'none',
    repeatDays: [],
    status: 'todo',
    doneDates: [],
    completedAt: null,
    subtasks: [],
    createdAt: Date.now(),
    goalRole: p.repeat && p.repeat !== 'none' ? 'support' : 'action',
    impact: 2,
    estimate: null,
    timeLog: [],
    ...p,
  };
}

function stopLog(log: TimeEntry[], now = Date.now()): TimeEntry[] {
  return log.some((e) => e.e === null) ? log.map((e) => (e.e === null ? { ...e, e: Math.max(now, e.s + 1000) } : e)) : log;
}

function hasRunning(t: Task) {
  return t.timeLog.some((e) => e.e === null) || t.subtasks.some((st) => st.timeLog?.some((e) => e.e === null));
}

/** Oprește orice sesiune deschisă pe task și pe subtaskurile lui */
function stopAll(t: Task, now = Date.now()): Task {
  if (!hasRunning(t)) return t;
  return {
    ...t,
    timeLog: stopLog(t.timeLog, now),
    subtasks: t.subtasks.map((st) => (st.timeLog?.some((e) => e.e === null) ? { ...st, timeLog: stopLog(st.timeLog, now) } : st)),
  };
}

export function newProject(p: Partial<Project> = {}): Project {
  return { id: uid(), name: '', description: '', area: 'work', color: COLORS[0], icon: 'folder', image: null, goalId: null, archived: false, createdAt: Date.now(), ...p };
}

export function newGoal(p: Partial<Goal> = {}): Goal {
  return { id: uid(), title: '', description: '', why: '', obstacles: '', area: 'personal', color: COLORS[2], icon: 'target', startDate: todayKey(), deadline: null, metric: null, achievedAt: null, archived: false, createdAt: Date.now(), ...p };
}

export function newHabit(p: Partial<Habit> = {}): Habit {
  return { id: uid(), name: '', icon: 'sparkles', color: COLORS[4], area: 'personal', perDay: 1, days: [0, 1, 2, 3, 4, 5, 6], log: {}, archived: false, createdAt: Date.now(), ...p };
}

/** Completează câmpurile noi pentru date salvate cu versiuni mai vechi */
export function normalizeGoal(g: Partial<Goal>): Goal {
  const created = g.createdAt || Date.now();
  const d = new Date(created);
  const startDefault = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return newGoal({ ...g, startDate: g.startDate || startDefault });
}

export function normalizeItem(c: 'tasks' | 'projects' | 'goals' | 'habits' | 'categories' | 'journal', item: any): any {
  if (c === 'journal') return newEntry(item);
  if (c === 'tasks') return newTask(item);
  if (c === 'projects') return newProject(item);
  if (c === 'goals') return normalizeGoal(item);
  if (c === 'habits') return newHabit(item);
  return item;
}

/* ───────── Store ───────── */

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as AppState;
    return migrate(parsed);
  } catch {
    return emptyState();
  }
}

function migrate(s: Partial<AppState>): AppState {
  const base = emptyState();
  return {
    ...base,
    ...s,
    settings: { ...base.settings, ...(s.settings || {}), profile: { ...defaultProfile(), ...(s.settings?.profile || {}) } },
    tasks: (s.tasks || []).map((t) => newTask(t)),
    projects: (s.projects || []).map((p) => newProject(p)),
    goals: (s.goals || []).map((g) => normalizeGoal(g)),
    habits: (s.habits || []).map((h) => newHabit(h)),
    journal: (s.journal || []).map((e) => newEntry(e)),
    categories: s.categories || base.categories,
    version: VERSION,
  };
}

let state: AppState = load();
type Listener = (meta: { remote: boolean }) => void;
const listeners = new Set<Listener>();
let saveTimer: number | undefined;

function writeLocal() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Kalvin: nu am putut salva local', e);
  }
}

function persist() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(writeLocal, 150);
}

// salvează imediat când aplicația trece în background (iOS poate închide procesul)
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', writeLocal);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && writeLocal());
}

export function getState() {
  return state;
}

function emit(remote: boolean) {
  listeners.forEach((l) => l({ remote }));
}

export function setState(fn: (s: AppState) => AppState) {
  state = fn(state);
  persist();
  emit(false);
}

/** Aplică date venite din cloud — nu declanșează scriere înapoi în cloud */
export function setRemoteState(fn: (s: AppState) => AppState) {
  state = fn(state);
  persist();
  emit(true);
}

/** Schimbă spațiul de date local (per utilizator). null = mod local / deconectat */
export function switchUser(userId: string | null) {
  writeLocal();
  KEY = userId ? `${BASE_KEY}.${userId}` : BASE_KEY;
  state = load();
  emit(true);
}

/** Datele salvate local în modul fără cont (pentru migrare la prima autentificare) */
export function readGuestState(): AppState | null {
  try {
    const raw = localStorage.getItem(BASE_KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function clearGuestState() {
  try {
    localStorage.removeItem(BASE_KEY);
  } catch {
    /* ignore */
  }
}

export function subscribe(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function hasContent(s: AppState) {
  return s.tasks.length + s.projects.length + s.goals.length + s.habits.length > 0;
}

export function useStore<T>(sel: (s: AppState) => T): T {
  // memoizăm rezultatul pe (state, selector) ca snapshot-ul să fie stabil
  const cache = useRef<{ s: AppState | null; sel: unknown; v: T }>({ s: null, sel: null, v: undefined as T });
  const get = () => {
    const c = cache.current;
    if (c.s !== state || c.sel !== sel) cache.current = { s: state, sel, v: sel(state) };
    return cache.current.v;
  };
  return useSyncExternalStore(subscribe, get);
}

/* ───────── Actions ───────── */

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export const actions = {
  saveTask(t: Task) {
    setState((s) => ({ ...s, tasks: upsert(s.tasks, t) }));
  },
  deleteTask(id: string) {
    setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
  },
  toggleTask(id: string, date: string | null) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        if (t.id !== id) return t;
        const st = stopAll(t);
        if (t.repeat !== 'none' && date) {
          const done = t.doneDates.includes(date);
          return { ...st, doneDates: done ? t.doneDates.filter((d) => d !== date) : [...t.doneDates, date] };
        }
        const done = t.status === 'done';
        return { ...st, status: done ? 'todo' : 'done', completedAt: done ? null : Date.now() };
      }),
    }));
  },
  /** Pornește cronometrul pe un task sau pe un subtask (oprește orice alt cronometru activ) */
  startTimer(id: string, subId: string | null = null) {
    const now = Date.now();
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        if (t.id === id) {
          const stopped = stopAll(t, now);
          const status = t.repeat === 'none' && t.status === 'todo' ? 'doing' : t.status;
          if (subId) {
            return {
              ...stopped,
              status,
              subtasks: stopped.subtasks.map((st) => (st.id === subId ? { ...st, timeLog: [...(st.timeLog || []), { s: now, e: null }] } : st)),
            };
          }
          return { ...stopped, status, timeLog: [...stopped.timeLog, { s: now, e: null }] };
        }
        return hasRunning(t) ? stopAll(t, now) : t;
      }),
    }));
  },
  /** Mută o sesiune de timp între task și subtaskurile lui (from/to: null = taskul) */
  moveTimeEntry(taskId: string, from: string | null, index: number, to: string | null) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        if (t.id !== taskId || from === to) return t;
        const srcLog = from ? t.subtasks.find((x) => x.id === from)?.timeLog || [] : t.timeLog;
        const entry = srcLog[index];
        if (!entry) return t;
        let next: Task = from
          ? { ...t, subtasks: t.subtasks.map((x) => (x.id === from ? { ...x, timeLog: (x.timeLog || []).filter((_, i) => i !== index) } : x)) }
          : { ...t, timeLog: t.timeLog.filter((_, i) => i !== index) };
        next = to
          ? { ...next, subtasks: next.subtasks.map((x) => (x.id === to ? { ...x, timeLog: [...(x.timeLog || []), entry].sort((a, b) => a.s - b.s) } : x)) }
          : { ...next, timeLog: [...next.timeLog, entry].sort((a, b) => a.s - b.s) };
        return next;
      }),
    }));
  },
  removeSubTimeEntry(taskId: string, subId: string, index: number) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, subtasks: t.subtasks.map((x) => (x.id === subId ? { ...x, timeLog: (x.timeLog || []).filter((_, i) => i !== index) } : x)) } : t)),
    }));
  },
  /** Oprește cronometrul; opțional bifează taskul (pentru recurente: data dată) */
  stopTimer(id: string, complete = false, date: string | null = null) {
    const now = Date.now();
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        if (t.id !== id) return t;
        const next = stopAll(t, now);
        if (!complete) return next;
        if (t.repeat !== 'none') {
          const d = date || todayKey();
          return t.doneDates.includes(d) ? next : { ...next, doneDates: [...t.doneDates, d] };
        }
        return { ...next, status: 'done', completedAt: now };
      }),
    }));
  },
  removeTimeEntry(id: string, index: number) {
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, timeLog: t.timeLog.filter((_, i) => i !== index) } : t)) }));
  },
  addTimeEntry(id: string, minutes: number) {
    const e = Date.now();
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, timeLog: [...t.timeLog, { s: e - minutes * 60000, e }] } : t)) }));
  },
  /** Înregistrează o nouă valoare pentru indicatorul obiectivului */
  logMetric(goalId: string, value: number) {
    setState((s) => ({
      ...s,
      goals: s.goals.map((g) => (g.id === goalId && g.metric ? { ...g, metric: { ...g.metric, log: [...g.metric.log, { t: Date.now(), value }] } } : g)),
    }));
  },
  setGoalAchieved(goalId: string, achieved: boolean) {
    setState((s) => ({ ...s, goals: s.goals.map((g) => (g.id === goalId ? { ...g, achievedAt: achieved ? Date.now() : null } : g)) }));
  },
  /** Creează un obiectiv împreună cu acțiunile lui inițiale */
  createGoalWithTasks(g: Goal, tasks: Task[]) {
    setState((s) => ({
      ...s,
      goals: [...s.goals, g],
      tasks: [...s.tasks, ...tasks.map((t) => (g.projectId && !t.projectId ? { ...t, projectId: g.projectId } : t))],
    }));
  },
  /**
   * Sincronizare automată obiectiv ↔ proiect: dacă un obiectiv e legat de un proiect
   * (goal.projectId sau project.goalId), toate acțiunile lui fără proiect intră în proiect.
   * Rulează la fiecare schimbare; nu face nimic dacă nu e ceva de sincronizat.
   */
  syncGoalProjects() {
    const s = getState();
    const map = new Map<string, string>();
    for (const g of s.goals) if (g.projectId && s.projects.some((p) => p.id === g.projectId)) map.set(g.id, g.projectId);
    for (const p of s.projects) if (p.goalId && !map.has(p.goalId) && s.goals.some((g) => g.id === p.goalId)) map.set(p.goalId, p.id);
    // obiectivele fără proiect: găsim un proiect cu nume asemănător sau creăm automat unul
    const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const created: Project[] = [];
    for (const g of s.goals) {
      if (map.has(g.id) || g.archived) continue;
      if (!s.tasks.some((t) => t.goalId === g.id)) continue;
      const gt = norm(g.title);
      const match = s.projects.find((p) => !p.archived && norm(p.name).length >= 3 && (gt.includes(norm(p.name)) || norm(p.name).includes(gt)));
      if (match) map.set(g.id, match.id);
      else {
        const np = newProject({ name: g.title, area: g.area, color: g.color, icon: g.icon || 'target', goalId: g.id, description: 'Creat automat din obiectiv — acțiunile obiectivului apar aici.' });
        created.push(np);
        map.set(g.id, np.id);
      }
    }
    const needTasks = s.tasks.some((t) => t.goalId && !t.projectId && map.has(t.goalId));
    const needGoals = s.goals.some((g) => map.has(g.id) && g.projectId !== map.get(g.id));
    if (!needTasks && !needGoals && !created.length) return;
    setState((st) => ({
      ...st,
      projects: created.length ? [...st.projects, ...created] : st.projects,
      goals: st.goals.map((g) => (map.has(g.id) && g.projectId !== map.get(g.id) ? { ...g, projectId: map.get(g.id)! } : g)),
      tasks: st.tasks.map((t) => (t.goalId && !t.projectId && map.has(t.goalId) ? { ...t, projectId: map.get(t.goalId)! } : t)),
    }));
  },
  /** Leagă obiectivul de un proiect: acțiunile fără proiect sunt mutate în el (sincronizare) */
  linkGoalProject(goalId: string, projectId: string | null) {
    setState((s) => ({
      ...s,
      goals: s.goals.map((g) => (g.id === goalId ? { ...g, projectId } : g)),
      tasks: projectId ? s.tasks.map((t) => (t.goalId === goalId && !t.projectId ? { ...t, projectId } : t)) : s.tasks,
    }));
  },
  setStatus(id: string, status: Task['status']) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, status, completedAt: status === 'done' ? Date.now() : null } : t)),
    }));
  },
  moveTask(id: string, date: string | null) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        if (t.id !== id) return t;
        // păstrează lungimea intervalului pentru taskurile pe mai multe zile
        const span = t.endDate && t.date ? diffDays(t.date, t.endDate) : 0;
        return { ...t, date, endDate: date && span > 0 ? addDays(date, span) : null };
      }),
    }));
  },
  addSubtask(taskId: string, title: string) {
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, { id: uid(), title, done: false }] } : t)) }));
  },
  updateSubtask(taskId: string, subId: string, patch: Partial<Subtask>) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, subtasks: t.subtasks.map((st) => (st.id === subId ? { ...st, ...patch, ...('done' in patch && patch.done !== st.done ? { doneAt: patch.done ? Date.now() : null } : {}) } : st)) } : t)),
    }));
  },
  deleteSubtask(taskId: string, subId: string) {
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, subtasks: t.subtasks.filter((st) => st.id !== subId) } : t)) }));
  },
  /** editare rapidă a unui task (titlu, dată, prioritate) */
  patchTask(id: string, patch: Partial<Task>) {
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  },
  toggleSubtask(taskId: string, subId: string) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === taskId ? { ...t, subtasks: t.subtasks.map((st) => (st.id === subId ? { ...st, done: !st.done, doneAt: st.done ? null : Date.now(), timeLog: st.timeLog ? stopLog(st.timeLog) : st.timeLog } : st)) } : t
      ),
    }));
  },
  saveSection(projectId: string, sec: Section) {
    setState((s) => ({
      ...s,
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const list = p.sections || [];
        return { ...p, sections: list.some((x) => x.id === sec.id) ? list.map((x) => (x.id === sec.id ? sec : x)) : [...list, sec] };
      }),
    }));
  },
  addSections(projectId: string, secs: Section[]) {
    setState((s) => ({ ...s, projects: s.projects.map((p) => (p.id === projectId ? { ...p, sections: [...(p.sections || []), ...secs] } : p)) }));
  },
  deleteSection(projectId: string, sectionId: string) {
    setState((s) => ({
      ...s,
      projects: s.projects.map((p) => (p.id === projectId ? { ...p, sections: (p.sections || []).filter((x) => x.id !== sectionId) } : p)),
      tasks: s.tasks.map((t) => (t.sectionId === sectionId ? { ...t, sectionId: null } : t)),
    }));
  },
  saveProject(p: Project) {
    setState((s) => ({ ...s, projects: upsert(s.projects, p) }));
  },
  deleteProject(id: string, withTasks: boolean) {
    setState((s) => ({
      ...s,
      projects: s.projects.filter((p) => p.id !== id),
      tasks: withTasks ? s.tasks.filter((t) => t.projectId !== id) : s.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
    }));
  },
  saveGoal(g: Goal) {
    setState((s) => ({ ...s, goals: upsert(s.goals, g) }));
  },
  deleteGoal(id: string) {
    setState((s) => ({
      ...s,
      goals: s.goals.filter((g) => g.id !== id),
      tasks: s.tasks.map((t) => (t.goalId === id ? { ...t, goalId: null } : t)),
      projects: s.projects.map((p) => (p.goalId === id ? { ...p, goalId: null } : p)),
    }));
  },
  saveEntry(e: JournalEntry) {
    const x = { ...e, updatedAt: Date.now() };
    setState((s) => ({ ...s, journal: upsert(s.journal, x) }));
  },
  deleteEntry(id: string) {
    setState((s) => ({ ...s, journal: s.journal.filter((e) => e.id !== id) }));
  },
  saveHabit(h: Habit) {
    setState((s) => ({ ...s, habits: upsert(s.habits, h) }));
  },
  deleteHabit(id: string) {
    setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
  },
  tapHabit(id: string, date: string) {
    setState((s) => ({
      ...s,
      habits: s.habits.map((h) => {
        if (h.id !== id) return h;
        const c = h.log[date] || 0;
        const next = c >= h.perDay ? 0 : c + 1;
        const log = { ...h.log };
        if (next) log[date] = next;
        else delete log[date];
        return { ...h, log };
      }),
    }));
  },
  saveCategory(c: Category) {
    setState((s) => ({ ...s, categories: upsert(s.categories, c) }));
  },
  deleteCategory(id: string) {
    setState((s) => ({
      ...s,
      // ștergerea unui tag principal șterge și subtagurile lui
      categories: s.categories.filter((c) => c.id !== id && c.parentId !== id),
      tasks: s.tasks.map((t) => {
        const gone = t.categoryId === id || s.categories.some((c) => c.id === t.categoryId && c.parentId === id);
        return gone ? { ...t, categoryId: null } : t;
      }),
    }));
  },
  setTheme(theme: ThemeId) {
    rememberTheme(theme);
    setState((s) => ({ ...s, settings: { ...s.settings, theme } }));
  },
  updateSettings(p: Partial<AppState['settings']>) {
    setState((s) => ({ ...s, settings: { ...s.settings, ...p } }));
  },
  importState(raw: string) {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.tasks)) throw new Error('Fișier invalid');
    setState(() => migrate({ ...parsed, settings: { ...parsed.settings, onboarded: true } }));
  },
  reset() {
    setState(() => emptyState());
  },
  startEmpty(name: string) {
    setState((s) => ({ ...s, settings: { ...s.settings, name, onboarded: true } }));
  },
};
