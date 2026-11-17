import { useEffect, useRef, useState } from 'react';
import { BarChart3, CalendarDays, FolderKanban, Plus, Sun, Target } from 'lucide-react';
import { actions, newTask, useStore } from './store';
import { haptic, nav, Tab, useUI } from './ui';
import { Today } from './screens/Today';
import { Calendar } from './screens/Calendar';
import { InboxScreen, ProjectDetail, Projects } from './screens/Projects';
import { GoalDetail, Goals } from './screens/Goals';
import { Stats } from './screens/Stats';
import { TaskEditor } from './components/TaskEditor';
import { GoalEditor, HabitEditor, ProjectEditor, SettingsSheet } from './components/Editors';
import { getState } from './store';

const TABS: { id: Tab; label: string; icon: typeof Sun }[] = [
  { id: 'today', label: 'Azi', icon: Sun },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'projects', label: 'Proiecte', icon: FolderKanban },
  { id: 'goals', label: 'Obiective', icon: Target },
  { id: 'stats', label: 'Statistici', icon: BarChart3 },
];

export default function App() {
  const tab = useUI((u) => u.tab);
  const stack = useUI((u) => u.stack);
  const sheet = useUI((u) => u.sheet);
  const toast = useUI((u) => u.toast);
  const confetti = useUI((u) => u.confetti);
  const onboarded = useStore((s) => s.settings.onboarded);
  const route = stack[stack.length - 1];

  let screen;
  if (route?.name === 'project') screen = <ProjectDetail key={'p' + route.id} id={route.id} />;
  else if (route?.name === 'goal') screen = <GoalDetail key={'g' + route.id} id={route.id} />;
  else if (route?.name === 'inbox') screen = <InboxScreen key="inbox" />;
  else if (tab === 'today') screen = <Today key="today" />;
  else if (tab === 'calendar') screen = <Calendar key="cal" />;
  else if (tab === 'projects') screen = <Projects key="proj" />;
  else if (tab === 'goals') screen = <Goals key="goals" />;
  else screen = <Stats key="stats" />;

  const quickAdd = () => {
    haptic(12);
    const s = getState();
    const r = route;
    if (r?.name === 'project') {
      const p = s.projects.find((x) => x.id === r.id);
      nav.open({ kind: 'task', isNew: true, task: newTask({ projectId: r.id, area: p?.area || 'work', goalId: null, date: null }) });
    } else if (r?.name === 'goal') {
      const g = s.goals.find((x) => x.id === r.id);
      nav.open({ kind: 'task', isNew: true, task: newTask({ goalId: r.id, area: g?.area || 'personal' }) });
    } else if (r?.name === 'inbox') {
      nav.open({ kind: 'task', isNew: true, task: newTask({ date: null }) });
    } else {
      nav.open({ kind: 'task', isNew: true, task: newTask() });
    }
  };

  return (
    <>
      <div className="aurora"><i /><i /><i /></div>
      <div className="app">
        {screen}
        <nav className="tabbar">
          {TABS.map((t) => {
            const I = t.icon;
            const on = tab === t.id && !route;
            return (
              <button
                key={t.id}
                className={on ? 'on' : ''}
                onClick={() => {
                  haptic();
                  nav.tab(t.id);
                  document.querySelector('.screen')?.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <I size={21} strokeWidth={on ? 2.2 : 1.8} />
                {t.label}
              </button>
            );
          })}
        </nav>
        {tab !== 'stats' || route ? (
          <button className="fab" onClick={quickAdd} aria-label="Adaugă task">
            <Plus size={28} strokeWidth={2.4} />
          </button>
        ) : null}
      </div>

      {sheet?.kind === 'task' && <TaskEditor key={sheet.task.id} initial={sheet.task} isNew={sheet.isNew} />}
      {sheet?.kind === 'project' && <ProjectEditor key={sheet.project.id} initial={sheet.project} isNew={sheet.isNew} />}
      {sheet?.kind === 'goal' && <GoalEditor key={sheet.goal.id} initial={sheet.goal} isNew={sheet.isNew} />}
      {sheet?.kind === 'habit' && <HabitEditor key={sheet.habit.id} initial={sheet.habit} isNew={sheet.isNew} />}
      {sheet?.kind === 'settings' && <SettingsSheet />}

      {toast && <div className="toast" key={toast + Date.now()}>{toast}</div>}
      {confetti > 0 && <Confetti key={confetti} />}
      {!onboarded && <Onboarding />}
    </>
  );
}

function Onboarding() {
  const [name, setName] = useState('');
  return (
    <div className="onboard">
      <div className="aurora"><i /><i /><i /></div>
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div className="logo-orb" />
        <h1>Kalvin</h1>
        <p>Taskuri, proiecte, obiective și obiceiuri — work și personal, într-un singur loc. Bifează și vezi cum crește progresul.</p>
        <input className="input" placeholder="Cum te numești?" value={name} onChange={(e) => setName(e.target.value)} style={{ marginBottom: 12 }} />
        <button className="btn primary block" onClick={() => actions.loadDemo(name.trim())}>
          Începe cu date demo
        </button>
        <button className="btn block" style={{ marginTop: 10 }} onClick={() => actions.startEmpty(name.trim())}>
          Pornesc de la zero
        </button>
        <p className="tiny faint" style={{ textAlign: 'center', margin: '18px 0 0' }}>
          Sfat: în Safari apasă Share → „Add to Home Screen” ca să-l ai ca aplicație.
        </p>
      </div>
    </div>
  );
}

function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [alive, setAlive] = useState(true);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    c.width = innerWidth * dpr;
    c.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ['#8b7bff', '#c35cff', '#6d7bff', '#e85bd0', '#34d399', '#fbbf24', '#ffffff'];
    const parts = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 80,
      y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 13 - 4,
      r: Math.random() * 5 + 3,
      c: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3,
    }));
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of parts) {
        p.vy += 0.35;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.max(0, 1 - (now - start) / 2600);
        ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.6);
        ctx.restore();
      }
      if (now - start < 2600) raf = requestAnimationFrame(tick);
      else setAlive(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return alive ? <canvas className="confetti" ref={ref} style={{ width: '100%', height: '100%' }} /> : null;
}
