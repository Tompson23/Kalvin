import { useRef, useSyncExternalStore } from 'react';
import { AppState, Category, Goal, Habit, Project, Task, ThemeId } from './types';
import { todayKey } from './date';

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
    settings: { name: '', onboarded: false, dayStart: 6, dayEnd: 24, theme: localTheme() },
  };
}

export function newTask(p: Partial<Task> = {}): Task {
  return {
    id: uid(),
    title: '',
    notes: '',
    area: 'personal',
    projectId: null,
    goalId: null,
    categoryId: null,
    priority: 0,
    date: todayKey(),
    time: null,
    duration: 30,
    repeat: 'none',
    repeatDays: [],
    status: 'todo',
    doneDates: [],
    completedAt: null,
    subtasks: [],
    createdAt: Date.now(),
    ...p,
  };
}

export function newProject(p: Partial<Project> = {}): Project {
  return { id: uid(), name: '', description: '', area: 'work', color: COLORS[0], icon: 'folder', goalId: null, archived: false, createdAt: Date.now(), ...p };
}

export function newGoal(p: Partial<Goal> = {}): Goal {
  return { id: uid(), title: '', why: '', area: 'personal', color: COLORS[2], icon: 'target', deadline: null, archived: false, createdAt: Date.now(), ...p };
}

export function newHabit(p: Partial<Habit> = {}): Habit {
  return { id: uid(), name: '', icon: 'sparkles', color: COLORS[4], area: 'personal', perDay: 1, days: [0, 1, 2, 3, 4, 5, 6], log: {}, archived: false, createdAt: Date.now(), ...p };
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
    settings: { ...base.settings, ...(s.settings || {}) },
    tasks: (s.tasks || []).map((t) => newTask(t)),
    projects: (s.projects || []).map((p) => newProject(p)),
    goals: (s.goals || []).map((g) => newGoal(g)),
    habits: (s.habits || []).map((h) => newHabit(h)),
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
        if (t.repeat !== 'none' && date) {
          const done = t.doneDates.includes(date);
          return { ...t, doneDates: done ? t.doneDates.filter((d) => d !== date) : [...t.doneDates, date] };
        }
        const done = t.status === 'done';
        return { ...t, status: done ? 'todo' : 'done', completedAt: done ? null : Date.now() };
      }),
    }));
  },
  setStatus(id: string, status: Task['status']) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, status, completedAt: status === 'done' ? Date.now() : null } : t)),
    }));
  },
  moveTask(id: string, date: string | null) {
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, date } : t)) }));
  },
  toggleSubtask(taskId: string, subId: string) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === taskId ? { ...t, subtasks: t.subtasks.map((st) => (st.id === subId ? { ...st, done: !st.done } : st)) } : t
      ),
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
      categories: s.categories.filter((c) => c.id !== id),
      tasks: s.tasks.map((t) => (t.categoryId === id ? { ...t, categoryId: null } : t)),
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
