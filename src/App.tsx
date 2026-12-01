import { useEffect, useRef, useState } from 'react';
import { BarChart3, CalendarDays, FolderKanban, CheckCircle2, Inbox, Plus, Settings2, Sun, Target } from './components/icons';
import { actions, getState, hasContent, newTask, useStore } from './store';
import { goalStats } from './logic';
import { haptic, nav, Tab, useUI } from './ui';
import { retrySync, useSession } from './sync';
import { authApi } from './firebase';
import { Today } from './screens/Today';
import { Calendar } from './screens/Calendar';
import { InboxScreen, ProjectDetail, Projects } from './screens/Projects';
import { HistoryScreen } from './screens/History';
import { GoalDetail, Goals } from './screens/Goals';
import { Stats } from './screens/Stats';
import { TaskEditor } from './components/TaskEditor';
import { GoalEditor, HabitEditor, ProjectEditor, SettingsSheet } from './components/Editors';
import { AuthScreen, Splash } from './components/AuthScreen';
import { Intro } from './components/Intro';
import { THEMES } from './components/Editors';
import { ProjectMark } from './components/ProjectMark';
import { Avatar, SyncBadge } from './components/Avatar';
import { TimerBar, useRunningTask } from './components/Timer';
import { GoalWizard } from './components/GoalWizard';
import { KalvinOrb } from './kalvin/KalvinOrb';
import { KalvinController } from './kalvin/KalvinController';
import { KalvinFloatingWidget } from './kalvin/KalvinWidgets';
import { KalvinLab } from './kalvin/KalvinLab';
import { react } from './kalvin/state';
import { tickPomodoro } from './pomodoro';

/** laboratorul Kalvin — doar prin URL, nu e legat nicăieri în interfață */
const LAB = typeof location !== 'undefined' && /[?&]kalvin-lab\b/.test(location.search);

const TABS: { id: Tab; label: string; icon: typeof Sun }[] = [
  { id: 'today', label: 'Dashboard', icon: KalvinTabIcon as unknown as typeof Sun },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'projects', label: 'Proiecte', icon: FolderKanban },
  { id: 'goals', label: 'Obiective', icon: Target },
  { id: 'stats', label: 'Statistici', icon: BarChart3 },
];

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name=theme-color]');
    meta?.setAttribute('content', theme === 'clean' ? '#f4f5f7' : '#05060a');
  }, [theme]);
}

export default function App() {
  useTheme();
  if (LAB) return <Shell><KalvinLab /></Shell>;
  const status = useSession((s) => s.status);
  const sync = useSession((s) => s.sync);
  const dbError = useSession((s) => s.dbError);
  const onboarded = useStore((s) => s.settings.onboarded);
  const empty = useStore((s) => !hasContent(s));

  if (status === 'loading') return <Shell><Splash /></Shell>;
  if (status === 'signedOut') return <Shell><SignedOut /></Shell>;
  // conectat, dar datele din cloud încă se încarcă pe un dispozitiv nou
  if (status === 'signedIn' && dbError && empty && !onboarded) return <Shell><DbError message={dbError} /></Shell>;
  if (status === 'signedIn' && sync === 'loading' && empty && !onboarded) return <Shell><Splash /></Shell>;
  return <Main />;
}

function DbError({ message }: { message: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="splash" style={{ padding: 28, textAlign: 'center' }}>
      <KalvinOrb state="attention" size={110} />
      <div style={{ maxWidth: 360 }}>
        <h2 style={{ margin: '0 0 8px', color: 'var(--text)' }}>Conexiune la date eșuată</h2>
        <p className="muted" style={{ margin: 0, lineHeight: 1.45 }}>{message}</p>
      </div>
      <div className="col" style={{ gap: 10, width: '100%', maxWidth: 320 }}>
        <button
          className="btn primary block"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            retrySync();
            setTimeout(() => setBusy(false), 3000);
          }}
        >
          Reîncearcă
        </button>
        <button className="btn block" onClick={() => authApi.signOut()}>Deconectare</button>
      </div>
    </div>
  );
}

function SignedOut() {
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem('kalvin.introSeen') === '1';
    } catch {
      return false;
    }
  });
  if (!seen)
    return (
      <Intro
        onDone={() => {
          try {
            localStorage.setItem('kalvin.introSeen', '1');
          } catch {
            /* ignore */
          }
          setSeen(true);
        }}
      />
    );
  return <AuthScreen onIntro={() => setSeen(false)} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="aurora"><i /><i /><i /></div>
      {children}
    </>
  );
}

export function quickAdd() {
  haptic(12);
  const s = getState();
  const r = nav.get().stack[nav.get().stack.length - 1];
  if (r?.name === 'project') {
    const p = s.projects.find((x) => x.id === r.id);
    nav.open({ kind: 'task', isNew: true, task: newTask({ projectId: r.id, area: p?.area || 'work', date: null }) });
  } else if (r?.name === 'goal') {
    const g = s.goals.find((x) => x.id === r.id);
    nav.open({ kind: 'task', isNew: true, task: newTask({ goalId: r.id, area: g?.area || 'personal' }) });
  } else if (r?.name === 'inbox') {
    nav.open({ kind: 'task', isNew: true, task: newTask({ date: null }) });
  } else {
    nav.open({ kind: 'task', isNew: true, task: newTask() });
  }
}

function Main() {
  const tab = useUI((u) => u.tab);
  const stack = useUI((u) => u.stack);
  const sheet = useUI((u) => u.sheet);
  const toast = useUI((u) => u.toast);
  const toastId = useUI((u) => u.toastId);
  const confetti = useUI((u) => u.confetti);
  const onboarded = useStore((s) => s.settings.onboarded);
  const running = useRunningTask();
  // Pomodoro: verifică finalul fazei chiar dacă Dashboard-ul nu e deschis
  useEffect(() => {
    tickPomodoro();
    const i = window.setInterval(tickPomodoro, 1000);
    return () => window.clearInterval(i);
  }, []);
  // sărbătorirea premium: reacția lui Kalvin (particule discrete) în loc de confetti
  useEffect(() => {
    if (confetti > 0) react('happy', 6500, 'goal-achieved', true);
  }, [confetti]);
  const route = stack[stack.length - 1];

  // scurtături desktop: N = task nou, 1-5 = taburi, Esc = închide
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (nav.get().sheet) nav.close();
        else if (nav.get().stack.length) nav.pop();
        return;
      }
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (nav.get().sheet) return;
      else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        quickAdd();
      } else if (/^[1-5]$/.test(e.key)) nav.tab(TABS[+e.key - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  let screen;
  if (route?.name === 'project') screen = <ProjectDetail key={'p' + route.id} id={route.id} />;
  else if (route?.name === 'goal') screen = <GoalDetail key={'g' + route.id} id={route.id} />;
  else if (route?.name === 'inbox') screen = <InboxScreen key="inbox" />;
  else if (route?.name === 'history') screen = <HistoryScreen key="history" />;
  else if (tab === 'today') screen = <Today key="today" />;
  else if (tab === 'calendar') screen = <Calendar key="cal" />;
  else if (tab === 'projects') screen = <Projects key="proj" />;
  else if (tab === 'goals') screen = <Goals key="goals" />;
  else screen = <Stats key="stats" />;

  return (
    <>
      <div className="aurora"><i /><i /><i /></div>
      <div className={`app ${running ? 'has-timer' : ''}`}>
        <Sidebar />
        <main className="main">{screen}</main>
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
        <TimerBar />
        <GoalWatcher />
        <KalvinController />
        <GoalProjectSync />
        {tab !== 'stats' || route ? (
          <button className="fab" onClick={quickAdd} aria-label="Adaugă task">
            <Plus size={28} strokeWidth={2.4} />
          </button>
        ) : null}
      </div>

      {sheet?.kind === 'task' && <TaskEditor key={sheet.task.id} initial={sheet.task} isNew={sheet.isNew} />}
      {sheet?.kind === 'project' && <ProjectEditor key={sheet.project.id} initial={sheet.project} isNew={sheet.isNew} />}
      {sheet?.kind === 'goal' && (sheet.isNew ? <GoalWizard key={sheet.goal.id} initial={sheet.goal} /> : <GoalEditor key={sheet.goal.id} initial={sheet.goal} isNew={false} />)}
      {sheet?.kind === 'habit' && <HabitEditor key={sheet.habit.id} initial={sheet.habit} isNew={sheet.isNew} />}
      {sheet?.kind === 'settings' && <SettingsSheet />}

      {toast && <div className="toast" key={`toast-${toastId}`}>{toast}</div>}
      {onboarded && <KalvinFloatingWidget />}
      {!onboarded && <Onboarding />}
    </>
  );
}

/* ───────── Sidebar (desktop) ───────── */
function Sidebar() {
  const tab = useUI((u) => u.tab);
  const stack = useUI((u) => u.stack);
  const route = stack[stack.length - 1];
  const projects = useStore((s) => s.projects.filter((p) => !p.archived));
  const inboxCount = useStore((s) => s.tasks.filter((t) => !t.date && t.status !== 'done').length);
  const name = useStore((s) => s.settings.name);
  const user = useSession((s) => s.user);
  const sync = useSession((s) => s.sync);

  return (
    <aside className="sidebar">
      <div className="brand">
        <KalvinOrb state="normal" size={34} label={false} className="brand-orb" />
        <span className="brand-word">kalvin</span>
      </div>
      <button className="btn primary block" onClick={quickAdd}>
        <Plus size={17} /> Task nou <kbd>N</kbd>
      </button>

      <div className="side-label">Meniu</div>
      {TABS.map((t, i) => {
        const I = t.icon;
        const on = tab === t.id && !route;
        return (
          <button key={t.id} className={`side-item ${on ? 'on' : ''}`} onClick={() => nav.tab(t.id)}>
            <I size={18} /> <span className="grow">{t.label}</span> <kbd>{i + 1}</kbd>
          </button>
        );
      })}
      <button className={`side-item ${route?.name === 'inbox' ? 'on' : ''}`} onClick={() => { nav.tab('projects'); nav.push({ name: 'inbox' }); }}>
        <Inbox size={18} /> <span className="grow">Inbox</span> {inboxCount > 0 && <span className="count">{inboxCount}</span>}
      </button>
      <button className={`side-item ${route?.name === 'history' ? 'on' : ''}`} onClick={() => { nav.tab('today'); nav.push({ name: 'history' }); }}>
        <CheckCircle2 size={18} /> <span className="grow">Istoric</span>
      </button>

      {projects.length > 0 && (
        <>
          <div className="side-label">Proiecte</div>
          <div className="side-projects">
            {projects.map((p) => (
              <button
                key={p.id}
                className={`side-item ${route?.name === 'project' && route.id === p.id ? 'on' : ''}`}
                onClick={() => { nav.tab('projects'); nav.push({ name: 'project', id: p.id }); }}
              >
                <ProjectMark p={p} size={22} /> <span className="grow ellipsis">{p.name}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="side-foot">
        <button className="side-user" onClick={() => nav.open({ kind: 'settings' })}>
          <Avatar size={34} />
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="ellipsis" style={{ fontWeight: 600, fontSize: 14 }}>{name || user?.name || 'Kalvin'}</div>
            <div className="ellipsis tiny faint row" style={{ gap: 4 }}>
              <SyncBadge sync={sync} />
            </div>
          </div>
          <Settings2 size={17} className="faint" />
        </button>
      </div>
    </aside>
  );
}

function Onboarding() {
  const user = useSession((s) => s.user);
  const theme = useStore((s) => s.settings.theme);
  const [name, setName] = useState(user?.name || '');
  useEffect(() => {
    if (user?.name) setName((n) => n || user.name!);
  }, [user?.name]);
  return (
    <div className="onboard">
      <div className="aurora"><i /><i /><i /></div>
      <div className="onboard-inner">
        <KalvinOrb state="happy" size={110} style={{ marginBottom: 26 }} />
        <h1>{user?.name ? `Salut, ${user.name.split(' ')[0]}!` : 'Contul tău e gata'}</h1>
        <p>Încă un pas: spune-ne cum să-ți spunem și alege stilul preferat. Le poți schimba oricând din Setări.</p>
        <input className="input" placeholder="Numele tău" value={name} onChange={(e) => setName(e.target.value)} style={{ marginBottom: 14 }} />
        <div className="theme-picker" style={{ marginBottom: 16 }}>
          {THEMES.map((t) => (
            <button key={t.id} className={`theme-opt ${theme === t.id ? 'on' : ''}`} onClick={() => actions.setTheme(t.id)}>
              <span className={`theme-prev ${t.id}`}><i /><i /><i /></span>
              <span><b>{t.name}</b><span className="tiny faint" style={{ display: 'block' }}>{t.desc}</span></span>
            </button>
          ))}
        </div>
        <button className="btn primary block" disabled={!name.trim()} onClick={() => actions.startEmpty(name.trim())}>
          Hai să începem
        </button>
      </div>
    </div>
  );
}


/** Marchează automat obiectivele care ajung la 100% și sărbătorește */
function GoalWatcher() {
  const sig = useStore((s) =>
    s.goals
      .filter((g) => !g.archived && !g.achievedAt)
      .map((g) => `${g.id}:${goalStats(s, g).pct}`)
      .join('|')
  );
  const prev = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    const cur = new Map(sig ? sig.split('|').map((x) => { const [id, p] = x.split(':'); return [id, Number(p)] as [string, number]; }) : []);
    if (prev.current) {
      for (const [id, p] of cur) {
        const before = prev.current.get(id);
        if (before !== undefined && before < 100 && p >= 100) {
          const g = getState().goals.find((x) => x.id === id);
          actions.setGoalAchieved(id, true);
          nav.celebrate();
          nav.toast(`Obiectiv atins: ${g?.title ?? ''} 🏆`);
        }
      }
    }
    prev.current = cur;
  }, [sig]);
  return null;
}

/** Iconița tabului Dashboard: Kalvin în miniatură, în starea curentă */
function KalvinTabIcon({ size = 22 }: { size?: number }) {
  return <KalvinOrb size={Number(size) + 4} label={false} className="tab-orb" />;
}

/** Ține acțiunile obiectivelor sincronizate în proiectele legate (inclusiv date mai vechi) */
function GoalProjectSync() {
  const sig = useStore((s) => `${s.tasks.length}|${s.goals.map((g) => g.id + (g.projectId || '')).join(',')}|${s.projects.map((p) => p.id + (p.goalId || '')).join(',')}|${s.tasks.filter((t) => t.goalId && !t.projectId).length}`);
  useEffect(() => {
    const t = window.setTimeout(() => actions.syncGoalProjects(), 400);
    return () => window.clearTimeout(t);
  }, [sig]);
  return null;
}
