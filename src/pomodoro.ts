/** Pomodoro — stare locală pe dispozitiv (persistă la navigare și reîncărcare) */
import { useSyncExternalStore } from 'react';
import { actions, getState } from './store';
import { nav } from './ui';
import { react } from './kalvin/state';

export type PomoPhase = 'idle' | 'focus' | 'short' | 'long';

export interface PomoState {
  phase: PomoPhase;
  /** sfârșitul fazei (ms) când rulează */
  endsAt: number | null;
  /** ms rămase când e pe pauză */
  pausedLeft: number | null;
  /** câte sesiuni de focus s-au încheiat în ciclul curent */
  round: number;
  /** total sesiuni finalizate azi */
  today: { date: string; count: number };
  taskId: string | null;
  focusMin: number;
  shortMin: number;
  longMin: number;
}

const KEY = 'kalvin.pomodoro';
const dayKey = () => new Date().toDateString();

function load(): PomoState {
  const base: PomoState = { phase: 'idle', endsAt: null, pausedLeft: null, round: 0, today: { date: dayKey(), count: 0 }, taskId: null, focusMin: 25, shortMin: 5, longMin: 15 };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    return s ? { ...base, ...s } : base;
  } catch {
    return base;
  }
}

let st = load();
const ls = new Set<() => void>();
function set(p: Partial<PomoState>) {
  st = { ...st, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
  } catch {
    /* ignore */
  }
  ls.forEach((l) => l());
}
export function usePomo<T>(sel: (s: PomoState) => T): T {
  return useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => sel(st)
  );
}
export const getPomo = () => st;

export function phaseMinutes(p: PomoPhase, s = st) {
  return p === 'focus' ? s.focusMin : p === 'short' ? s.shortMin : p === 'long' ? s.longMin : s.focusMin;
}

export function remainingMs(s = st, now = Date.now()) {
  if (s.pausedLeft !== null) return s.pausedLeft;
  if (s.endsAt) return Math.max(0, s.endsAt - now);
  return phaseMinutes(s.phase === 'idle' ? 'focus' : s.phase, s) * 60000;
}

function beginPhase(phase: PomoPhase) {
  const ms = phaseMinutes(phase) * 60000;
  set({ phase, endsAt: Date.now() + ms, pausedLeft: null });
  if (phase === 'focus') {
    if (st.taskId && getState().tasks.some((t) => t.id === st.taskId)) actions.startTimer(st.taskId);
    actions.updateSettings({ breakUntil: null });
  } else {
    // pauza Pomodoro → Kalvin se odihnește
    actions.updateSettings({ breakUntil: Date.now() + ms });
  }
}

export const pomo = {
  start(taskId?: string | null) {
    if (taskId !== undefined) set({ taskId });
    beginPhase(st.phase === 'idle' ? 'focus' : st.phase);
  },
  pause() {
    if (!st.endsAt) return;
    set({ pausedLeft: Math.max(0, st.endsAt - Date.now()), endsAt: null });
    if (st.phase === 'focus' && st.taskId) actions.stopTimer(st.taskId);
  },
  resume() {
    if (st.pausedLeft === null) return;
    set({ endsAt: Date.now() + st.pausedLeft, pausedLeft: null });
    if (st.phase === 'focus' && st.taskId) actions.startTimer(st.taskId);
  },
  reset() {
    if (st.phase === 'focus' && st.taskId && st.endsAt) actions.stopTimer(st.taskId);
    if (st.phase === 'short' || st.phase === 'long') actions.updateSettings({ breakUntil: null });
    set({ phase: 'idle', endsAt: null, pausedLeft: null, round: 0 });
  },
  skip() {
    complete(true);
  },
  setTask(taskId: string | null) {
    set({ taskId });
  },
  setDurations(p: Partial<Pick<PomoState, 'focusMin' | 'shortMin' | 'longMin'>>) {
    set(p);
  },
};

function complete(skipped = false) {
  const today = st.today.date === dayKey() ? st.today : { date: dayKey(), count: 0 };
  if (st.phase === 'focus') {
    if (st.taskId) actions.stopTimer(st.taskId);
    const round = st.round + 1;
    set({ round, today: skipped ? today : { ...today, count: today.count + 1 } });
    if (!skipped) {
      react('happy', 3500, 'focus-done');
      nav.toast(`Sesiune de focus încheiată 🍅 · pauză ${round % 4 === 0 ? st.longMin : st.shortMin} min`);
      try {
        navigator.vibrate?.([80, 60, 80]);
      } catch {
        /* ignore */
      }
    }
    beginPhase(round % 4 === 0 ? 'long' : 'short');
  } else {
    actions.updateSettings({ breakUntil: null });
    if (!skipped) nav.toast('Pauza s-a terminat — hai la treabă ▶');
    set({ phase: 'idle', endsAt: null, pausedLeft: null, round: st.phase === 'long' ? 0 : st.round });
  }
}

/** Verifică finalul fazei — rulează global (App) */
export function tickPomodoro() {
  if (st.endsAt && Date.now() >= st.endsAt) complete();
}
