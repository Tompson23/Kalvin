/**
 * KalvinStateProvider — stare centralizată (persistentă + reacții temporare + afișare).
 * Store minimal în afara React, ca orb-urile să se re-randeze doar când se schimbă starea afișată.
 */
import { useSyncExternalStore } from 'react';
import { KalvinSnapshot, MoodState } from './engine';

export interface Reaction {
  state: MoodState;
  until: number;
  reason: string;
  /** reacție majoră (ex. obiectiv atins) — particule */
  major?: boolean;
}

export interface KalvinStore {
  /** ultima analiză completă */
  snapshot: KalvinSnapshot | null;
  /** starea persistentă stabilizată (după debounce) */
  persistent: MoodState;
  persistentSince: number;
  reaction: Reaction | null;
  processing: boolean;
  /** starea afișată efectiv de orb-uri */
  display: MoodState;
  displaySince: number;
  major: boolean;
  panelOpen: boolean;
  /** suprascriere manuală (laboratorul de dezvoltare) */
  override: MoodState | null;
  reducedMotion: boolean;
}

let st: KalvinStore = {
  snapshot: null,
  persistent: 'normal',
  persistentSince: Date.now(),
  reaction: null,
  processing: false,
  display: 'normal',
  displaySince: Date.now(),
  major: false,
  panelOpen: false,
  override: null,
  reducedMotion: false,
};
const ls = new Set<() => void>();

export function getKalvin() {
  return st;
}

export function setKalvin(p: Partial<KalvinStore>) {
  st = { ...st, ...p };
  const display = resolveDisplay(st, Date.now());
  if (display !== st.display) st = { ...st, display, displaySince: Date.now() };
  const major = !!(st.reaction && st.reaction.until > Date.now() && st.reaction.major && display === st.reaction.state);
  if (major !== st.major) st = { ...st, major };
  ls.forEach((l) => l());
}

export function useKalvin<T>(sel: (s: KalvinStore) => T): T {
  return useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => sel(st)
  );
}

/**
 * Ce afișează Kalvin: suprascriere > procesare reală > reacție temporară activă > stare persistentă.
 * Reacțiile nu suprascriu niciodată permanent starea persistentă.
 */
export function resolveDisplay(s: Pick<KalvinStore, 'override' | 'processing' | 'reaction' | 'persistent'>, now: number): MoodState {
  if (s.override) return s.override;
  if (s.processing) return 'processing';
  if (s.reaction && s.reaction.until > now) return s.reaction.state;
  return s.persistent;
}

/** Severitatea stărilor pentru escaladare imediată (fără debounce) */
export const SEVERITY: Record<MoodState, number> = { angry: 5, attention: 4, processing: 3, happy: 2, normal: 1, sleeping: 0 };

/**
 * Regula anti-pâlpâire: o stare nouă se aplică doar dacă e mai severă,
 * sau dacă starea curentă a fost afișată măcar `minHold` ms.
 */
export function shouldSwitch(current: MoodState, since: number, candidate: MoodState, now: number, minHold = 2500): boolean {
  if (candidate === current) return false;
  if (SEVERITY[candidate] > SEVERITY[current]) return true;
  return now - since >= minHold;
}

/** Reacții temporare — se auto-rezolvă înapoi la starea persistentă */
export function react(state: MoodState, ms: number, reason: string, major = false) {
  const now = Date.now();
  // nu înlocuim o reacție majoră încă activă cu una minoră
  if (st.reaction && st.reaction.until > now && st.reaction.major && !major) return;
  setKalvin({ reaction: { state, until: now + ms, reason, major } });
  window.setTimeout(() => {
    if (st.reaction && st.reaction.until <= Date.now()) setKalvin({ reaction: null });
  }, ms + 30);
}

export const kalvinPanel = {
  open() {
    setKalvin({ panelOpen: true });
  },
  close() {
    setKalvin({ panelOpen: false });
  },
  toggle() {
    setKalvin({ panelOpen: !st.panelOpen });
  },
};
