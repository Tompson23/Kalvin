import { describe, expect, it } from 'vitest';
import { AppState, Task } from '../types';
import { defaultCategories, defaultProfile, newGoal, newTask } from '../store';
import { addDays, toKey } from '../date';
import { computeKalvin, dueAt, warnThresholdHours, workStatus } from './engine';
import { resolveDisplay, shouldSwitch } from './state';

/** Marți 15 dec 2026, 14:00 (ora locală — testele rulează cu TZ=Europe/Bucharest) */
const NOW = new Date(2026, 11, 15, 14, 0, 0);
const TODAY = toKey(NOW);

function state(p: Partial<AppState> = {}, settings: Partial<AppState['settings']> = {}): AppState {
  return {
    version: 1,
    tasks: [],
    journal: [],
    projects: [],
    goals: [],
    habits: [],
    categories: defaultCategories(),
    ...p,
    settings: {
      name: 'T', onboarded: true, dayStart: 6, dayEnd: 24, theme: 'glass',
      workStart: '09:00', workEnd: '18:00', workDays: [1, 2, 3, 4, 5], lunchStart: null as string | null, lunchEnd: null as string | null, profile: defaultProfile(), onboardStep: 0, vacationUntil: null, breakUntil: null, warnHours: 24, mascot: 'right',
      ...settings,
    },
  };
}
const task = (p: Partial<Task>) => newTask({ createdAt: NOW.getTime() - 10 * 86400000, ...p });
const at = (h: number, m = 0, d = NOW) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);

describe('program de lucru și repaus', () => {
  it('în afara programului → sleeping, chiar cu restanțe', () => {
    const s = state({ tasks: [task({ date: addDays(TODAY, -2), priority: 3 })] });
    const k = computeKalvin(s, at(21));
    expect(k.state).toBe('sleeping');
    expect(k.reason).toBe('off-hours');
    // restanțele rămân vizibile în insights
    expect(k.metrics.overdue).toBe(1);
    expect(k.issues.some((i) => i.kind === 'overdue')).toBe(true);
  });

  it('zi de odihnă configurată → sleeping', () => {
    const sat = new Date(2026, 11, 19, 11, 0);
    const k = computeKalvin(state({ tasks: [task({ date: toKey(sat) })] }), sat);
    expect(k.state).toBe('sleeping');
    expect(k.reason).toBe('rest-day');
  });

  it('concediu → sleeping', () => {
    const k = computeKalvin(state({ tasks: [task({ date: TODAY })] }, { vacationUntil: addDays(TODAY, 3) }), NOW);
    expect(k.reason).toBe('vacation');
  });

  it('pauză activă → sleeping; după expirare revine', () => {
    const s = state({ tasks: [task({ date: TODAY })] }, { breakUntil: NOW.getTime() + 10 * 60000 });
    expect(computeKalvin(s, NOW).reason).toBe('break');
    expect(computeKalvin(s, new Date(NOW.getTime() + 11 * 60000)).state).toBe('normal');
  });

  it('program peste miezul nopții (22:00–06:00)', () => {
    const s = state({}, { workStart: '22:00', workEnd: '06:00', workDays: [0, 1, 2, 3, 4, 5, 6] });
    expect(workStatus(s, at(2)).inHours).toBe(true);
    expect(workStatus(s, at(23)).inHours).toBe(true);
    expect(workStatus(s, at(12)).inHours).toBe(false);
  });

  it('granițele programului: 09:00 inclus, 18:00 exclus', () => {
    const s = state();
    expect(workStatus(s, at(9, 0)).inHours).toBe(true);
    expect(workStatus(s, at(17, 59)).inHours).toBe(true);
    expect(workStatus(s, at(18, 0)).inHours).toBe(false);
  });
});

describe('prioritatea stărilor', () => {
  it('procesarea reală are prioritate maximă', () => {
    const s = state({ tasks: [task({ date: addDays(TODAY, -2), priority: 3 })] });
    expect(computeKalvin(s, NOW, { processing: true }).state).toBe('processing');
  });

  it('restanță importantă în program → angry', () => {
    const k = computeKalvin(state({ tasks: [task({ title: 'Ofertă', date: addDays(TODAY, -1), priority: 3 })] }), NOW);
    expect(k.state).toBe('angry');
    expect(k.reason).toBe('overdue');
    expect(k.recommendations[0].kind).toBe('start-timer');
  });

  it('o singură restanță minoră → attention, nu angry', () => {
    const k = computeKalvin(state({ tasks: [task({ date: addDays(TODAY, -1), priority: 0 })] }), NOW);
    expect(k.state).toBe('attention');
  });

  it('3+ restanțe minore → angry', () => {
    const tasks = [1, 2, 3].map((i) => task({ title: `t${i}`, date: addDays(TODAY, -i) }));
    expect(computeKalvin(state({ tasks }), NOW).state).toBe('angry');
  });

  it('activitate importantă programată azi și trecută → angry', () => {
    const k = computeKalvin(state({ tasks: [task({ date: TODAY, time: '10:00', duration: 60, priority: 2 })] }), NOW);
    expect(k.state).toBe('angry');
    expect(k.reason).toBe('missed-scheduled');
  });

  it('rutină importantă ratată ieri → angry', () => {
    const t = task({ date: addDays(TODAY, -5), repeat: 'daily', priority: 2, doneDates: [] });
    const k = computeKalvin(state({ tasks: [t] }, { workDays: [0, 1, 2, 3, 4, 5, 6] }), NOW);
    expect(k.issues.some((i) => i.kind === 'missed-recurring')).toBe(true);
    expect(k.state).toBe('angry');
  });

  it('termenul unui obiectiv depășit → angry', () => {
    const g = newGoal({ title: 'Lansare', startDate: addDays(TODAY, -30), deadline: addDays(TODAY, -1) });
    expect(computeKalvin(state({ goals: [g] }), NOW).reason).toBe('goal-deadline-missed');
  });

  it('termen important în 3h, neînceput → attention', () => {
    const k = computeKalvin(state({ tasks: [task({ date: TODAY, time: '16:30', duration: 30, priority: 3 })] }), NOW);
    expect(k.state).toBe('attention');
    expect(k.reason).toBe('deadline-soon');
  });

  it('același termen dar deja început (și > 2h) → normal', () => {
    const t = task({ date: TODAY, time: '17:00', duration: 30, priority: 3, status: 'doing', timeLog: [{ s: NOW.getTime() - 600000, e: NOW.getTime() - 60000 }] });
    expect(computeKalvin(state({ tasks: [t] }), NOW).state).toBe('normal');
  });

  it('pragul de avertizare se adaptează la prioritate și efort', () => {
    expect(warnThresholdHours(task({ priority: 3 }), 24)).toBe(24);
    expect(warnThresholdHours(task({ priority: 2 }), 24)).toBe(12);
    expect(warnThresholdHours(task({ priority: 1, estimate: 120 }), 24)).toBe(8);
  });

  it('supraîncărcare (mai mult de lucru decât program) → attention', () => {
    const tasks = [1, 2, 3].map((i) => task({ title: `mare ${i}`, date: TODAY, estimate: 180 }));
    const k = computeKalvin(state({ tasks }), NOW);
    expect(k.reason).toBe('overload');
    expect(k.recommendations.some((r) => r.kind === 'move-tomorrow')).toBe(true);
  });

  it('conflict în program → attention', () => {
    const tasks = [task({ date: TODAY, time: '15:00', duration: 60 }), task({ date: TODAY, time: '15:30', duration: 30 })];
    expect(computeKalvin(state({ tasks }), NOW).reason).toBe('conflict');
  });

  it('totul bifat azi → happy', () => {
    const tasks = [task({ date: TODAY, status: 'done', completedAt: NOW.getTime() })];
    const k = computeKalvin(state({ tasks }), NOW);
    expect(k.state).toBe('happy');
    expect(k.wins.length).toBeGreaterThan(0);
  });

  it('nimic planificat → sleeping (no-work), cu date insuficiente semnalate', () => {
    const k = computeKalvin(state(), NOW);
    expect(k.state).toBe('sleeping');
    expect(k.reason).toBe('no-work');
    expect(k.insufficient).toBe(true);
  });

  it('zi normală → normal', () => {
    expect(computeKalvin(state({ tasks: [task({ date: TODAY })] }), NOW).state).toBe('normal');
  });
});

describe('termene și fus orar', () => {
  it('termenul unui task fără oră e sfârșitul zilei locale', () => {
    const d = new Date(dueAt(task({ date: TODAY }))!);
    expect(d.getHours()).toBe(23);
    expect(toKey(d)).toBe(TODAY);
  });

  it('ziua curentă se calculează în ora locală (23:30)', () => {
    const late = at(23, 30);
    expect(toKey(late)).toBe(TODAY);
    const k = computeKalvin(state({ tasks: [task({ date: TODAY, status: 'done', completedAt: late.getTime() })] }, { workEnd: '23:59' }), late);
    expect(k.metrics.done).toBe(1);
  });
});

describe('reacții temporare și anti-pâlpâire', () => {
  it('reacția activă se afișează, apoi revine la starea persistentă', () => {
    const base = { override: null, processing: false, persistent: 'attention' as const };
    const reaction = { state: 'happy' as const, until: 1000, reason: 'task-done' };
    expect(resolveDisplay({ ...base, reaction }, 500)).toBe('happy');
    expect(resolveDisplay({ ...base, reaction }, 1500)).toBe('attention');
  });

  it('procesarea are prioritate față de reacții', () => {
    expect(resolveDisplay({ override: null, processing: true, persistent: 'normal', reaction: { state: 'happy', until: 9e15, reason: '' } }, 0)).toBe('processing');
  });

  it('escaladarea e imediată, de-escaladarea așteaptă durata minimă', () => {
    expect(shouldSwitch('normal', 0, 'angry', 100)).toBe(true);
    expect(shouldSwitch('angry', 0, 'normal', 1000)).toBe(false);
    expect(shouldSwitch('angry', 0, 'normal', 3000)).toBe(true);
    expect(shouldSwitch('normal', 0, 'normal', 99999)).toBe(false);
  });
});

describe('taskuri pe mai multe zile', () => {
  it('apar în fiecare zi din interval și nu sunt restante până la ultima zi', async () => {
    const { occursOn, overdue } = await import('../logic');
    const t = task({ title: 'Raport mare', date: addDays(TODAY, -2), endDate: addDays(TODAY, 1), priority: 3 });
    expect(occursOn(t, addDays(TODAY, -2))).toBe(true);
    expect(occursOn(t, TODAY)).toBe(true);
    expect(occursOn(t, addDays(TODAY, 2))).toBe(false);
    expect(overdue([t], TODAY)).toHaveLength(0);
    expect(overdue([t], addDays(TODAY, 2))).toHaveLength(1);
    expect(computeKalvin(state({ tasks: [t] }), NOW).state).not.toBe('angry');
  });
});

describe('timp pe subtaskuri', () => {
  it('timpul taskului = timp direct + suma subtaskurilor', async () => {
    const { trackedMs, runningSub } = await import('../logic');
    const t = task({
      timeLog: [{ s: 0, e: 10 * 60000 }],
      subtasks: [
        { id: 'a', title: 'A', done: false, timeLog: [{ s: 0, e: 60 * 60000 }] },
        { id: 'b', title: 'B', done: false, timeLog: [{ s: 0, e: 20 * 60000 }] },
      ],
    });
    expect(trackedMs(t)).toBe(90 * 60000);
    expect(runningSub(t)).toBeNull();
  });
});

describe('program cu pauză', () => {
  it('în pauza de masă Kalvin nu e „în program” și știe când revine', () => {
    const s = state({}, { lunchStart: '13:00', lunchEnd: '14:00' });
    const w = workStatus(s, at(13, 30));
    expect(w.inHours).toBe(false);
    expect(w.nextStart).toBe('azi la 14:00');
    expect(workStatus(s, at(14, 5)).inHours).toBe(true);
    expect(workStatus(s, at(12, 55)).inHours).toBe(true);
  });
});
