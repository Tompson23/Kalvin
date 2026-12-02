import { useSyncExternalStore } from 'react';
import { Goal, Habit, Project, Task } from './types';

export type Tab = 'today' | 'calendar' | 'projects' | 'goals' | 'stats';

export type Route =
  | { name: 'project'; id: string }
  | { name: 'goal'; id: string }
  | { name: 'inbox' }
  | { name: 'history' }
  | { name: 'journal' };

export type SheetState =
  | { kind: 'task'; task: Task; isNew: boolean }
  | { kind: 'project'; project: Project; isNew: boolean }
  | { kind: 'goal'; goal: Goal; isNew: boolean }
  | { kind: 'habit'; habit: Habit; isNew: boolean }
  | { kind: 'settings' }
  | null;

interface UIState {
  tab: Tab;
  stack: Route[];
  sheet: SheetState;
  toast: string | null;
  toastId: number;
  confetti: number;
}

let ui: UIState = { tab: 'today', stack: [], sheet: null, toast: null, toastId: 0, confetti: 0 };
const ls = new Set<() => void>();
const emit = () => ls.forEach((l) => l());

function set(p: Partial<UIState>) {
  ui = { ...ui, ...p };
  emit();
}

export function useUI<T>(sel: (s: UIState) => T): T {
  return useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => sel(ui)
  );
}

let toastTimer: number | undefined;

export const nav = {
  tab(tab: Tab) {
    set({ tab, stack: [] });
  },
  push(r: Route) {
    set({ stack: [...ui.stack, r] });
  },
  pop() {
    set({ stack: ui.stack.slice(0, -1) });
  },
  open(sheet: SheetState) {
    set({ sheet });
  },
  close() {
    set({ sheet: null });
  },
  toast(msg: string) {
    window.clearTimeout(toastTimer);
    set({ toast: msg, toastId: ui.toastId + 1 });
    toastTimer = window.setTimeout(() => set({ toast: null }), 1900);
  },
  celebrate() {
    set({ confetti: ui.confetti + 1 });
  },
  get() {
    return ui;
  },
};

export function haptic(ms = 8) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* iOS nu suportă vibrate — ignorăm */
  }
}
