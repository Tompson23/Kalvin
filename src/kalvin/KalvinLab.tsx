/**
 * Laborator de dezvoltare — previzualizarea stărilor lui Kalvin.
 * Accesibil doar prin URL (?kalvin-lab); nu apare nicăieri în interfața aplicației.
 */
import { useMemo, useState } from 'react';
import { AppState } from '../types';
import { defaultCategories, newGoal, newTask } from '../store';
import { addDays, toKey } from '../date';
import { KalvinOrb } from './KalvinOrb';
import { computeKalvin, MOODS, MOOD_COLOR, MOOD_LABEL, MOOD_SUB } from './engine';
import { getKalvin, kalvinPanel, react, setKalvin, useKalvin } from './state';
import { KalvinDashboardWidget, KalvinFloatingWidget } from './KalvinWidgets';

function base(): AppState {
  return {
    version: 1,
    tasks: [],
    journal: [],
    projects: [],
    goals: [],
    habits: [],
    categories: defaultCategories(),
    settings: { name: 'Demo', onboarded: true, dayStart: 6, dayEnd: 24, theme: 'glass', workStart: '08:00', workEnd: '21:00', workDays: [0, 1, 2, 3, 4, 5, 6], lunchStart: null, lunchEnd: null, profile: { workMode: 'flexible', focus: 'both', uses: [], peak: 'varies', completedAt: 1 }, onboardStep: 0, vacationUntil: null, breakUntil: null, warnHours: 24, mascot: 'right' },
  };
}

/** Scenarii sintetice (doar pentru laborator — nu sunt date ale utilizatorului) */
const SCENARIOS: { key: string; label: string; build: (now: Date) => AppState }[] = [
  {
    key: 'normal', label: 'Zi normală',
    build: (now) => ({ ...base(), tasks: [newTask({ title: 'Raport', date: toKey(now), priority: 1 }), newTask({ title: 'Email', date: toKey(now), status: 'done', completedAt: now.getTime() })] }),
  },
  {
    key: 'overdue', label: 'Restanțe importante',
    build: (now) => ({ ...base(), tasks: [newTask({ title: 'Ofertă client', date: addDays(toKey(now), -2), priority: 3 }), newTask({ title: 'Factură', date: addDays(toKey(now), -1), priority: 2 })] }),
  },
  {
    key: 'deadline', label: 'Termen aproape',
    build: (now) => {
      const t = new Date(now.getTime() + 2 * 3600000);
      return { ...base(), tasks: [newTask({ title: 'Prezentare investitori', date: toKey(t), time: `${String(t.getHours()).padStart(2, '0')}:00`, duration: 30, priority: 3 })] };
    },
  },
  {
    key: 'overload', label: 'Zi supraîncărcată',
    build: (now) => ({ ...base(), settings: { ...base().settings, workEnd: `${String(Math.min(23, now.getHours() + 1)).padStart(2, '0')}:00` }, tasks: Array.from({ length: 5 }, (_, i) => newTask({ title: `Task mare ${i + 1}`, date: toKey(now), estimate: 120 })) }),
  },
  {
    key: 'done', label: 'Totul bifat',
    build: (now) => ({ ...base(), tasks: [newTask({ title: 'A', date: toKey(now), status: 'done', completedAt: now.getTime() }), newTask({ title: 'B', date: toKey(now), status: 'done', completedAt: now.getTime() })] }),
  },
  {
    key: 'goal', label: 'Termen obiectiv ratat',
    build: (now) => ({ ...base(), goals: [newGoal({ title: 'Lansare', startDate: addDays(toKey(now), -40), deadline: addDays(toKey(now), -2) })] }),
  },
  {
    key: 'rest', label: 'Zi de odihnă',
    build: (now) => ({ ...base(), settings: { ...base().settings, workDays: [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== now.getDay()) }, tasks: [newTask({ title: 'Ceva', date: addDays(toKey(now), -1), priority: 3 })] }),
  },
  {
    key: 'break', label: 'Pauză activă',
    build: (now) => ({ ...base(), settings: { ...base().settings, breakUntil: now.getTime() + 15 * 60000 } }),
  },
  { key: 'empty', label: 'Fără taskuri', build: () => base() },
];

export function KalvinLab() {
  const override = useKalvin((s) => s.override);
  const reduced = useKalvin((s) => s.reducedMotion);
  const [size, setSize] = useState<'dashboard' | 'floating'>('dashboard');
  const [scenario, setScenario] = useState('normal');
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'glass');
  const now = useMemo(() => new Date(), [scenario]);
  const snap = useMemo(() => computeKalvin(SCENARIOS.find((x) => x.key === scenario)!.build(now), now), [scenario, now]);

  const applyScenario = (k: string) => {
    setScenario(k);
    const sc = computeKalvin(SCENARIOS.find((x) => x.key === k)!.build(new Date()), new Date());
    setKalvin({ snapshot: sc, persistent: sc.state, persistentSince: Date.now(), override: null });
  };

  return (
    <div className="screen lab">
      <div className="header">
        <div>
          <div className="eyebrow">Doar pentru dezvoltare · ?kalvin-lab</div>
          <h1>Kalvin Lab</h1>
        </div>
      </div>

      <div className="lab-grid">
        {MOODS.map((m) => (
          <button key={m} type="button" className={`lab-cell ${override === m ? 'on' : ''}`} onClick={() => setKalvin({ override: override === m ? null : m })} style={{ ['--kc' as string]: MOOD_COLOR[m] }}>
            <KalvinOrb state={m} size={size === 'dashboard' ? 120 : 64} className={reduced ? 'reduced' : ''} />
            <span className="k-pill" style={{ ['--kc' as string]: MOOD_COLOR[m] }}><i />{MOOD_LABEL[m]}</span>
            <small className="faint">{MOOD_SUB[m]}</small>
          </button>
        ))}
      </div>

      <div className="glass card" style={{ marginTop: 18 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="chip" onClick={() => setSize(size === 'dashboard' ? 'floating' : 'dashboard')}>Mărime: {size}</button>
          <button className="chip" onClick={() => { const t = theme === 'glass' ? 'clean' : 'glass'; document.documentElement.dataset.theme = t; setTheme(t); }}>Temă: {theme}</button>
          <button className={`chip ${reduced ? 'on' : ''}`} onClick={() => setKalvin({ reducedMotion: !reduced })}>Mișcare redusă</button>
          <button className="chip" onClick={() => setKalvin({ override: null })}>Fără suprascriere</button>
          <button className="chip" onClick={() => kalvinPanel.toggle()}>Insights</button>
        </div>
        <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
          <span className="small muted">Reacții:</span>
          <button className="chip" onClick={() => { setKalvin({ override: null }); react('happy', 2600, 'task-done'); }}>Task bifat</button>
          <button className="chip" onClick={() => { setKalvin({ override: null }); react('happy', 6500, 'goal-achieved', true); }}>Obiectiv atins</button>
          <button className="chip" onClick={() => { setKalvin({ override: null }); react('angry', 3200, 'missed'); }}>Termen ratat</button>
          <button className="chip" onClick={() => { setKalvin({ override: null }); react('attention', 3000, 'warning'); }}>Avertizare</button>
          <button className="chip" onClick={() => { setKalvin({ override: null, processing: true }); window.setTimeout(() => setKalvin({ processing: false }), 2500); }}>Procesare 2.5s</button>
          <button className="chip" onClick={() => { setKalvin({ override: null }); react('sleeping', 3000, 'break-start'); }}>Pauză</button>
        </div>
        <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
          <span className="small muted">Scenarii (motor):</span>
          {SCENARIOS.map((sc) => (
            <button key={sc.key} className={`chip ${scenario === sc.key ? 'on' : ''}`} onClick={() => applyScenario(sc.key)}>{sc.label}</button>
          ))}
        </div>
        <pre className="lab-out">{JSON.stringify({ state: snap.state, reason: snap.reason, headline: snap.headline, issues: snap.issues.map((i) => `${i.kind}(${i.severity})`), work: snap.work }, null, 2)}</pre>
        <div className="tiny faint">Afișat acum: {getKalvin().display}</div>
      </div>

      <div style={{ marginTop: 18, maxWidth: 520 }}>
        <KalvinDashboardWidget />
      </div>
      <KalvinFloatingWidget />
    </div>
  );
}
