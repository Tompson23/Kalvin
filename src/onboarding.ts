/**
 * Logica onboarding-ului (pură, testată în onboarding.test.ts):
 * programe de lucru predefinite și ce sugerăm în funcție de răspunsuri.
 */
import { FocusMode, Settings, WorkMode } from './types';

export interface Schedule {
  workStart: string;
  workEnd: string;
  lunchStart: string | null;
  lunchEnd: string | null;
  workDays: number[];
}

const WEEKDAYS = [1, 2, 3, 4, 5];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const WORK_MODES: { id: WorkMode; title: string; sub: string; icon: string; schedule: Schedule }[] = [
  {
    id: 'fixed', title: 'Program fix', sub: 'Același interval în fiecare zi de lucru (ex: 9–17)', icon: 'briefcase',
    schedule: { workStart: '09:00', workEnd: '17:00', lunchStart: null, lunchEnd: null, workDays: WEEKDAYS },
  },
  {
    id: 'split', title: 'Program cu pauză', sub: 'Două intervale, cu pauză de masă la mijloc', icon: 'coffee',
    schedule: { workStart: '08:00', workEnd: '17:00', lunchStart: '12:00', lunchEnd: '13:00', workDays: WEEKDAYS },
  },
  {
    id: 'shifts', title: 'Ture', sub: 'Lucrez în ture, inclusiv noaptea sau în weekend', icon: 'moon',
    schedule: { workStart: '07:00', workEnd: '15:00', lunchStart: null, lunchEnd: null, workDays: ALL_DAYS },
  },
  {
    id: 'flexible', title: 'Flexibil', sub: 'Freelancer / antreprenor — lucrez când îmi organizez eu', icon: 'zap',
    schedule: { workStart: '08:00', workEnd: '22:00', lunchStart: null, lunchEnd: null, workDays: ALL_DAYS },
  },
  {
    id: 'none', title: 'Nu am program de lucru', sub: 'Student, în pauză sau folosesc Kalvin doar pentru viața personală', icon: 'smile',
    schedule: { workStart: '08:00', workEnd: '22:00', lunchStart: null, lunchEnd: null, workDays: ALL_DAYS },
  },
];

export function scheduleFor(mode: WorkMode): Schedule {
  const m = WORK_MODES.find((x) => x.id === mode) || WORK_MODES[3];
  return { ...m.schedule, workDays: [...m.schedule.workDays] };
}

/** Validează programul ales; întoarce mesajul de eroare sau null */
export function scheduleError(s: Schedule): string | null {
  if (!s.workDays.length) return 'Alege cel puțin o zi.';
  if (s.workStart === s.workEnd) return 'Începutul și sfârșitul nu pot fi la aceeași oră.';
  if (s.lunchStart && s.lunchEnd) {
    if (s.lunchEnd <= s.lunchStart) return 'Pauza trebuie să se termine după ce începe.';
    if (s.workEnd > s.workStart && (s.lunchStart <= s.workStart || s.lunchEnd >= s.workEnd)) return 'Pauza trebuie să fie în interiorul programului.';
  }
  return null;
}

/** Durata zilnică de lucru, în minute (fără pauză; suportă ture peste miezul nopții) */
export function workMinutes(s: Schedule): number {
  const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  let d = toMin(s.workEnd) - toMin(s.workStart);
  if (d <= 0) d += 1440;
  if (s.lunchStart && s.lunchEnd) d -= Math.max(0, toMin(s.lunchEnd) - toMin(s.lunchStart));
  return d;
}

export const USES: { id: string; label: string; icon: string; area: 'work' | 'personal' }[] = [
  { id: 'job', label: 'Taskuri de la job', icon: 'briefcase', area: 'work' },
  { id: 'clients', label: 'Clienți & freelancing', icon: 'users', area: 'work' },
  { id: 'business', label: 'Afacerea mea', icon: 'rocket', area: 'work' },
  { id: 'study', label: 'Școală / facultate', icon: 'graduation', area: 'personal' },
  { id: 'fitness', label: 'Sport & sănătate', icon: 'dumbbell', area: 'personal' },
  { id: 'home', label: 'Casă & familie', icon: 'home', area: 'personal' },
  { id: 'money', label: 'Bani & economii', icon: 'wallet', area: 'personal' },
  { id: 'learning', label: 'Învățare & skilluri', icon: 'book', area: 'personal' },
  { id: 'creative', label: 'Proiecte creative', icon: 'palette', area: 'personal' },
];

const USE_TEMPLATES: Record<string, string[]> = {
  job: ['launch', 'skill'],
  clients: ['income', 'launch'],
  business: ['launch', 'income'],
  study: ['skill', 'reading'],
  fitness: ['weight'],
  home: ['savings'],
  money: ['savings', 'income'],
  learning: ['skill', 'reading'],
  creative: ['launch', 'skill'],
};

/** Ordinea șabloanelor de obiectiv: întâi cele potrivite cu ce a ales utilizatorul */
export function rankTemplates<T extends { key: string; area: 'work' | 'personal' }>(templates: T[], focus: FocusMode, uses: string[]): T[] {
  const score = (t: T) => {
    let s = 0;
    uses.forEach((u, i) => {
      const keys = USE_TEMPLATES[u] || [];
      const k = keys.indexOf(t.key);
      if (k >= 0) s += 10 - k - i * 0.1;
    });
    if (focus !== 'both' && t.area === focus) s += 3;
    return s;
  };
  return templates.map((t, i) => ({ t, i, s: score(t) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.t);
}

/** Zona propusă pentru obiective / obiceiuri, după focus */
export function suggestedArea(focus: FocusMode, uses: string[]): 'work' | 'personal' {
  if (focus !== 'both') return focus;
  const w = uses.filter((u) => USES.find((x) => x.id === u)?.area === 'work').length;
  return w > uses.length - w ? 'work' : 'personal';
}

/** Prenumele, pentru salut */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || '';
}

export type OnboardPatch = Pick<Settings, 'workStart' | 'workEnd' | 'lunchStart' | 'lunchEnd' | 'workDays'>;
