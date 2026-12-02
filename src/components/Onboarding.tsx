/**
 * Onboarding după crearea contului: nume, stil, program de lucru, pentru ce folosește aplicația,
 * stările lui Kalvin, primul obiectiv (ghidat), obiceiuri, primele taskuri și turul aplicației.
 * Fiecare răspuns se salvează imediat în cont (settings sincronizate), iar pasul curent se reține
 * ca onboarding-ul să poată fi reluat de unde a rămas.
 */
import { useEffect, useMemo, useState } from 'react';
import { actions, AREA_COLOR, newGoal, newHabit, newTask, uid, useStore } from '../store';
import { useSession } from '../sync';
import { addDays, addMonths, fmtShort, todayKey, WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT } from '../date';
import { IMPACT_FACTOR, IMPACT_LABEL } from '../logic';
import { haptic } from '../ui';
import { Area, FocusMode, Impact, Repeat as RepeatT, Task, WorkMode } from '../types';
import { KalvinOrb } from '../kalvin/KalvinOrb';
import { MOOD_COLOR, MOOD_LABEL, MoodState } from '../kalvin/engine';
import { THEMES } from './Editors';
import { TEMPLATES } from './GoalWizard';
import { Icon } from './Icon';
import {
  ArrowLeft, ArrowRight, BarChart3, Briefcase, CalendarDays, Check, CheckCircle2, Clock, FolderKanban, Inbox, Laptop,
  Minus, Notebook, Plus, Repeat, Smartphone, Sparkles, Target, Timer, User, X,
} from './icons';
import { firstName, rankTemplates, scheduleError, scheduleFor, Schedule, suggestedArea, USES, WORK_MODES, workMinutes } from '../onboarding';

type StepId = 'name' | 'style' | 'work' | 'focus' | 'kalvin' | 'goal' | 'habits' | 'today' | 'tour' | 'done';
const STEPS: { id: StepId; optional?: boolean }[] = [
  { id: 'name' },
  { id: 'style' },
  { id: 'work' },
  { id: 'focus' },
  { id: 'kalvin' },
  { id: 'goal', optional: true },
  { id: 'habits', optional: true },
  { id: 'today', optional: true },
  { id: 'tour', optional: true },
  { id: 'done' },
];

export function Onboarding() {
  const settings = useStore((s) => s.settings);
  const user = useSession((s) => s.user);
  const [step, setStep] = useState(() => Math.min(Math.max(0, settings.onboardStep || 0), STEPS.length - 1));
  const [name, setName] = useState(settings.name || user?.name || '');
  const [mode, setMode] = useState<WorkMode | null>(settings.onboardStep > 2 ? settings.profile.workMode : null);
  const [sched, setSched] = useState<Schedule>(() =>
    settings.onboardStep > 2
      ? { workStart: settings.workStart, workEnd: settings.workEnd, lunchStart: settings.lunchStart, lunchEnd: settings.lunchEnd, workDays: settings.workDays }
      : scheduleFor('fixed')
  );
  const [focus, setFocus] = useState<FocusMode | null>(settings.onboardStep > 3 ? settings.profile.focus : null);
  const [uses, setUses] = useState<string[]>(settings.profile.uses || []);
  // ce s-a creat deja în onboarding (ca să nu dublăm la Înapoi/Continuă)
  const [made, setMade] = useState<{ goal?: string; habits?: string[]; tasks?: string[] }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user?.name) setName((n) => n || user.name!);
  }, [user?.name]);

  const id = STEPS[step].id;
  const area = suggestedArea(focus || 'both', uses);

  const go = (n: number) => {
    haptic(8);
    const to = Math.min(Math.max(0, n), STEPS.length - 1);
    setStep(to);
    actions.updateSettings({ onboardStep: to });
    document.querySelector('.ob-body')?.scrollTo({ top: 0 });
  };

  const next = () => {
    if (id === 'name') actions.updateSettings({ name: name.trim() });
    if (id === 'work' && mode) {
      actions.updateSettings({ ...sched, profile: { ...settings.profile, workMode: mode } });
    }
    if (id === 'focus' && focus) actions.updateSettings({ profile: { ...settings.profile, focus, uses } });
    go(step + 1);
  };

  const finish = () => {
    setBusy(true);
    actions.updateSettings({ onboarded: true, onboardStep: 0, profile: { ...settings.profile, completedAt: Date.now() } });
  };

  const canNext =
    id === 'name' ? name.trim().length > 0
      : id === 'work' ? !!mode && !scheduleError(sched)
        : id === 'focus' ? !!focus
          : true;

  return (
    <div className="ob" role="dialog" aria-label="Configurare Kalvin">
      <div className="aurora"><i /><i /><i /></div>
      <div className="ob-top">
        {step > 0 && id !== 'done' ? (
          <button className="ob-icon-btn" onClick={() => go(step - 1)} aria-label="Înapoi"><ArrowLeft size={18} /></button>
        ) : <span className="ob-icon-btn ghost" />}
        <div className="ob-progress" aria-label={`Pasul ${step + 1} din ${STEPS.length}`}>
          {STEPS.map((s, i) => <i key={s.id} className={i < step ? 'done' : i === step ? 'on' : ''} />)}
        </div>
        {STEPS[step].optional ? (
          <button className="ob-skip" onClick={() => go(step + 1)}>Sari peste</button>
        ) : <span className="ob-skip ghost" />}
      </div>

      <div className="ob-body">
        <div className="ob-inner" key={id}>
          {id === 'name' && <NameStep name={name} setName={setName} googleName={user?.name || ''} />}
          {id === 'style' && <StyleStep />}
          {id === 'work' && <WorkStep mode={mode} setMode={(m) => { setMode(m); setSched(scheduleFor(m)); }} sched={sched} setSched={setSched} />}
          {id === 'focus' && <FocusStep focus={focus} setFocus={setFocus} uses={uses} setUses={setUses} />}
          {id === 'kalvin' && <KalvinStep sched={sched} hasSchedule={mode !== 'none'} />}
          {id === 'goal' && <GoalStep area={area} focus={focus || 'both'} uses={uses} madeId={made.goal} onMade={(g) => setMade((m) => ({ ...m, goal: g }))} onNext={() => go(step + 1)} />}
          {id === 'habits' && <HabitsStep area={area} made={made.habits} onMade={(h) => setMade((m) => ({ ...m, habits: h }))} onNext={() => go(step + 1)} />}
          {id === 'today' && <TodayStep area={area} made={made.tasks} onMade={(t) => setMade((m) => ({ ...m, tasks: t }))} onNext={() => go(step + 1)} />}
          {id === 'tour' && <TourStep onDone={() => go(step + 1)} />}
          {id === 'done' && <DoneStep name={name} mode={mode} sched={sched} focus={focus} made={made} />}
        </div>
      </div>

      {/* pașii cu formular propriu își au butoanele lor; restul folosesc bara de jos */}
      {!['goal', 'habits', 'today', 'tour'].includes(id) && (
        <div className="ob-foot">
          {id === 'done' ? (
            <button className="btn primary block ob-cta" disabled={busy} onClick={finish}>
              Intră în Kalvin <ArrowRight size={18} />
            </button>
          ) : (
            <button className="btn primary block ob-cta" disabled={!canNext} onClick={next}>
              Continuă <ArrowRight size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────── pași ───────── */

function Head({ orb, eyebrow, title, text }: { orb?: MoodState; eyebrow: string; title: string; text?: string }) {
  return (
    <div className="ob-head">
      {orb && <KalvinOrb state={orb} size={84} label={false} style={{ marginBottom: 18 }} />}
      <div className="ob-eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      {text && <p>{text}</p>}
    </div>
  );
}

function NameStep({ name, setName, googleName }: { name: string; setName: (v: string) => void; googleName: string }) {
  return (
    <>
      <Head orb="happy" eyebrow="Contul tău e gata" title={firstName(name) ? `Salut, ${firstName(name)}!` : 'Salut!'} text="Hai să configurăm Kalvin pentru tine. Durează cam 2 minute și poți schimba orice, oricând, din Setări." />
      <label className="ob-label">Cum vrei să-ți spună Kalvin?</label>
      <input className="input ob-input" placeholder="Numele tău" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={40} />
      {googleName && googleName !== name.trim() && (
        <button type="button" className="chip" style={{ marginTop: 10 }} onClick={() => setName(googleName)}>Folosește „{googleName}”</button>
      )}
      <p className="ob-hint">Numele apare în salutul de pe Dashboard și în contul tău. Dacă te-ai conectat cu Google sau Apple și nu e scris corect, îl corectezi aici.</p>
    </>
  );
}

function StyleStep() {
  const theme = useStore((s) => s.settings.theme);
  return (
    <>
      <Head eyebrow="Stil" title="Alege cum arată Kalvin." text="Tema se sincronizează pe toate dispozitivele tale." />
      <div className="theme-picker">
        {THEMES.map((t) => (
          <button key={t.id} className={`theme-opt ${theme === t.id ? 'on' : ''}`} onClick={() => { haptic(8); actions.setTheme(t.id); }}>
            <span className={`theme-prev ${t.id}`}><i /><i /><i /></span>
            <span><b>{t.name}</b><span className="tiny faint" style={{ display: 'block' }}>{t.desc}</span></span>
          </button>
        ))}
      </div>
    </>
  );
}

function WorkStep({ mode, setMode, sched, setSched }: { mode: WorkMode | null; setMode: (m: WorkMode) => void; sched: Schedule; setSched: (s: Schedule) => void }) {
  const err = mode ? scheduleError(sched) : null;
  const up = (p: Partial<Schedule>) => setSched({ ...sched, ...p });
  const hours = workMinutes(sched) / 60;
  return (
    <>
      <Head eyebrow="Programul tău" title="Cum lucrezi de obicei?" text="Kalvin se adaptează programului tău: te ajută în orele de lucru și se odihnește când ești liber, ca să nu te streseze cu taskuri." />
      <div className="ob-options">
        {WORK_MODES.map((m) => (
          <button key={m.id} type="button" className={`ob-opt ${mode === m.id ? 'on' : ''}`} onClick={() => { haptic(8); setMode(m.id); }}>
            <span className="ob-opt-ico"><Icon name={m.icon} size={20} /></span>
            <span className="grow"><b>{m.title}</b><small>{m.sub}</small></span>
            <span className="ob-radio">{mode === m.id && <Check size={13} strokeWidth={3} />}</span>
          </button>
        ))}
      </div>

      {mode && (
        <div className="ob-card ob-sched">
          <div className="ob-card-title">
            <Clock size={16} /> {mode === 'flexible' || mode === 'none' ? 'Intervalul în care ești activ' : mode === 'shifts' ? 'Tura ta obișnuită' : 'Orele de lucru'}
          </div>
          <div className="ob-times">
            <label><span>{mode === 'split' ? 'Încep la' : 'De la'}</span><input type="time" value={sched.workStart} onChange={(e) => e.target.value && up({ workStart: e.target.value })} /></label>
            {mode === 'split' && (
              <>
                <label><span>Pauză de la</span><input type="time" value={sched.lunchStart || ''} onChange={(e) => e.target.value && up({ lunchStart: e.target.value })} /></label>
                <label><span>până la</span><input type="time" value={sched.lunchEnd || ''} onChange={(e) => e.target.value && up({ lunchEnd: e.target.value })} /></label>
              </>
            )}
            <label><span>{mode === 'split' ? 'Termin la' : 'Până la'}</span><input type="time" value={sched.workEnd} onChange={(e) => e.target.value && up({ workEnd: e.target.value })} /></label>
          </div>
          <div className="ob-label" style={{ marginTop: 14 }}>{mode === 'flexible' || mode === 'none' ? 'Zilele active' : 'Zilele de lucru'}</div>
          <div className="wd-pick">
            {WEEKDAYS_MON_FIRST.map((d) => {
              const on = sched.workDays.includes(d);
              return (
                <button key={d} type="button" className={on ? 'on' : ''} onClick={() => up({ workDays: on ? sched.workDays.filter((x) => x !== d) : [...sched.workDays, d] })}>
                  {WEEKDAYS_SHORT[d]}
                </button>
              );
            })}
          </div>
          {err ? (
            <p className="ob-error">{err}</p>
          ) : (
            <p className="ob-hint" style={{ marginBottom: 0 }}>
              {sched.workEnd <= sched.workStart ? 'Tură peste miezul nopții. ' : ''}
              ~{Number.isInteger(hours) ? hours : hours.toFixed(1)} ore pe zi, {sched.workDays.length} {sched.workDays.length === 1 ? 'zi' : 'zile'} pe săptămână.
              {mode === 'split' && ' În pauza de masă Kalvin te lasă în pace.'}
              {(mode === 'flexible' || mode === 'none') && ' În afara acestui interval Kalvin intră în repaus.'}
            </p>
          )}
        </div>
      )}
    </>
  );
}

function FocusStep({ focus, setFocus, uses, setUses }: { focus: FocusMode | null; setFocus: (f: FocusMode) => void; uses: string[]; setUses: (u: string[]) => void }) {
  const opts: { id: FocusMode; title: string; sub: string; icon: React.ReactNode; color: string }[] = [
    { id: 'work', title: 'Mai mult pentru muncă', sub: 'Taskuri, proiecte, clienți, termene', icon: <Briefcase size={20} />, color: AREA_COLOR.work },
    { id: 'personal', title: 'Mai mult pentru viața personală', sub: 'Obiceiuri, sport, casă, obiective personale', icon: <User size={20} />, color: AREA_COLOR.personal },
    { id: 'both', title: 'Pentru amândouă', sub: 'Work și personal, separate clar', icon: <Sparkles size={20} />, color: 'var(--accent)' },
  ];
  return (
    <>
      <Head eyebrow="Despre tine" title="Pentru ce vei folosi Kalvin?" text="Pe baza răspunsului îți propunem obiective potrivite și setăm zona implicită pentru taskurile noi." />
      <div className="ob-options">
        {opts.map((o) => (
          <button key={o.id} type="button" className={`ob-opt ${focus === o.id ? 'on' : ''}`} style={{ ['--oc' as string]: o.color }} onClick={() => { haptic(8); setFocus(o.id); }}>
            <span className="ob-opt-ico tint">{o.icon}</span>
            <span className="grow"><b>{o.title}</b><small>{o.sub}</small></span>
            <span className="ob-radio">{focus === o.id && <Check size={13} strokeWidth={3} />}</span>
          </button>
        ))}
      </div>
      <label className="ob-label" style={{ marginTop: 22 }}>Ce vrei să organizezi? <span className="faint">· alege oricâte</span></label>
      <div className="ob-tags">
        {USES.map((u) => {
          const on = uses.includes(u.id);
          return (
            <button key={u.id} type="button" className={`chip ${on ? 'on' : ''}`} onClick={() => { haptic(6); setUses(on ? uses.filter((x) => x !== u.id) : [...uses, u.id]); }}>
              <Icon name={u.icon} size={14} /> {u.label}
            </button>
          );
        })}
      </div>
    </>
  );
}

const MOOD_HELP: Record<MoodState, { title: string; when: string }> = {
  normal: { title: 'Totul e pe drumul cel bun', when: 'Starea obișnuită: ai lucruri planificate și nimic nu e în pericol.' },
  happy: { title: 'Ai terminat tot pentru azi', when: 'Apare când bifezi tot ce era planificat azi sau când atingi un obiectiv. Atunci îți propune o pauză.' },
  attention: { title: 'Ceva cere atenția ta', when: 'Un termen important se apropie, ai mai mult de lucru decât timp, un conflict în program sau rămâi în urmă cu un obiectiv.' },
  angry: { title: 'Focus: e ceva ratat', when: 'Ai taskuri restante sau un termen de obiectiv depășit. Îți arată ce să rezolvi primul, pe rând.' },
  processing: { title: 'Lucrează pentru tine', when: 'Pentru câteva clipe, cât analizează ziua ta și pregătește recomandările.' },
  sleeping: { title: 'Repaus', when: '' },
};
const MOOD_ORDER: MoodState[] = ['normal', 'happy', 'attention', 'angry', 'processing', 'sleeping'];

function KalvinStep({ sched, hasSchedule }: { sched: Schedule; hasSchedule: boolean }) {
  const [mood, setMood] = useState<MoodState>('normal');
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    // îl prezintă singur prin toate stările, până alege utilizatorul una
    if (!auto) return;
    const t = window.setInterval(() => setMood((m) => MOOD_ORDER[(MOOD_ORDER.indexOf(m) + 1) % MOOD_ORDER.length]), 2800);
    return () => window.clearInterval(t);
  }, [auto]);
  const sleepWhen = `${hasSchedule ? `În afara programului tău (${sched.workStart}–${sched.workEnd}` : `În afara intervalului activ (${sched.workStart}–${sched.workEnd}`}${sched.lunchStart && sched.lunchEnd ? `, plus pauza ${sched.lunchStart}–${sched.lunchEnd}` : ''}), în zilele libere și în concediu. Te lasă să te odihnești.`;
  const h = mood === 'sleeping' ? { ...MOOD_HELP.sleeping, when: sleepWhen } : MOOD_HELP[mood];
  return (
    <>
      <div className="ob-head">
        <div className="ob-eyebrow">Cunoaște-l pe Kalvin</div>
        <h1>Asistentul care îți citește ziua.</h1>
        <p>Kalvin se uită la taskurile, termenele și programul tău și își schimbă starea ca să-ți spună dintr-o privire cum stai.</p>
      </div>
      <div className="ob-mood-stage" style={{ ['--kc' as string]: MOOD_COLOR[mood] }}>
        <KalvinOrb state={mood} size={130} />
        <div className="ob-mood-copy" key={mood}>
          <span className="ob-mood-tag">{MOOD_LABEL[mood]}</span>
          <b>{h.title}</b>
          <p>{h.when}</p>
        </div>
      </div>
      <div className="ob-moods">
        {MOOD_ORDER.map((m) => (
          <button key={m} type="button" className={mood === m ? 'on' : ''} style={{ ['--kc' as string]: MOOD_COLOR[m] }} onClick={() => { haptic(6); setAuto(false); setMood(m); }}>
            <KalvinOrb state={m} size={34} label={false} />
            <span>{MOOD_LABEL[m]}</span>
          </button>
        ))}
      </div>
      <div className="ob-note"><Sparkles size={15} /> Apasă pe Kalvin (pe Dashboard sau pe Kalvin plutitor) ca să vezi de ce e în starea asta și ce îți recomandă să faci.</div>
    </>
  );
}

/* ───────── Obiectiv ───────── */

interface DAct { id: string; title: string; impact: Impact }
interface DRoutine { id: string; title: string; repeat: RepeatT }

function GoalStep({ area, focus, uses, madeId, onMade, onNext }: { area: Area; focus: FocusMode; uses: string[]; madeId?: string; onMade: (id: string) => void; onNext: () => void }) {
  const made = useStore((s) => (madeId ? s.goals.find((g) => g.id === madeId) : undefined));
  const [phase, setPhase] = useState<'learn' | 'build'>('learn');
  const templates = useMemo(() => rankTemplates(TEMPLATES, focus, uses), [focus, uses]);
  const [tpl, setTpl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [gArea, setGArea] = useState<Area>(area);
  const [color, setColor] = useState(AREA_COLOR[area] as string);
  const [icon, setIcon] = useState('target');
  const [acts, setActs] = useState<DAct[]>([]);
  const [routines, setRoutines] = useState<DRoutine[]>([]);
  const [months, setMonths] = useState(3);
  const [newAct, setNewAct] = useState('');
  const [newRoutine, setNewRoutine] = useState('');

  const apply = (key: string) => {
    const t = TEMPLATES.find((x) => x.key === key)!;
    haptic(10);
    setTpl(key);
    setTitle(t.title);
    setDesc(t.description);
    setGArea(t.area);
    setColor(t.color);
    setIcon(t.icon);
    setMonths(t.months);
    setActs(t.actions.map(([title, impact]) => ({ id: uid(), title, impact })));
    setRoutines(t.routines.map(([title, repeat]) => ({ id: uid(), title, repeat: repeat === 'weekly' ? 'weekdays' : repeat })));
  };

  const totalW = acts.reduce((a, x) => a + IMPACT_FACTOR[x.impact], 0);
  const share = (x: DAct) => (totalW ? Math.round((IMPACT_FACTOR[x.impact] * 100) / totalW) : 0);

  const create = () => {
    const start = todayKey();
    const goal = newGoal({ title: title.trim(), description: desc.trim(), area: gArea, color, icon, startDate: start, deadline: addMonths(start, months) });
    const tasks: Task[] = [
      ...acts.filter((a) => a.title.trim()).map((a) => newTask({ title: a.title.trim(), goalId: goal.id, area: gArea, date: null, goalRole: 'action', impact: a.impact })),
      ...routines.filter((r) => r.title.trim()).map((r) => newTask({ title: r.title.trim(), goalId: goal.id, area: gArea, date: start, repeat: r.repeat, goalRole: 'support' })),
    ];
    actions.createGoalWithTasks(goal, tasks);
    haptic(20);
    onMade(goal.id);
  };

  if (made)
    return (
      <>
        <Head orb="happy" eyebrow="Obiectiv creat" title="Primul tău obiectiv e gata." text="Îl găsești în tabul Obiective. Pe pagina lui vezi procentul, timpul rămas și dacă ești înaintea planului." />
        <div className="ob-card ob-goal-done" style={{ ['--hc' as string]: made.color }}>
          <span className="ob-goal-ico"><Icon name={made.icon} size={22} /></span>
          <div className="grow">
            <b>{made.title}</b>
            <small>{made.area === 'work' ? 'Work' : 'Personal'} · termen {made.deadline ? fmtShort(made.deadline) : '—'}</small>
          </div>
          <CheckCircle2 size={22} color="var(--good)" />
        </div>
        <div className="ob-note"><Target size={15} /> Acțiunile le găsești pe pagina obiectivului, programează-le pe zile când ești gata. Rutinele apar deja pe Dashboard.</div>
        <div className="ob-foot inline"><button className="btn primary block ob-cta" onClick={onNext}>Continuă <ArrowRight size={18} /></button></div>
      </>
    );

  if (phase === 'learn') return <GoalLearn onBuild={() => setPhase('build')} onSkip={onNext} />;

  const valid = title.trim().length >= 3;
  return (
    <>
      <Head eyebrow="Primul obiectiv" title="Ce vrei să obții?" text="Pornește de la un exemplu și adaptează-l, sau scrie-ți propriul obiectiv." />
      <div className="ob-tags">
        {templates.map((t) => (
          <button key={t.key} type="button" className={`chip ${tpl === t.key ? 'on' : ''}`} onClick={() => apply(t.key)}>
            <Icon name={t.icon} size={14} color={tpl === t.key ? 'currentColor' : t.color} /> {t.label}
          </button>
        ))}
      </div>

      <label className="ob-label"><b className="ob-num">1</b> Rezultatul <span className="faint">· ce vrei să obții, concret</span></label>
      <input className="input ob-input" placeholder="Ex: Ajung la 10.000 lei venit lunar" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="textarea" style={{ minHeight: 62, marginTop: 8 }} placeholder="Cum arată succesul? (opțional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
      <div className="ob-seg2">
        {(['work', 'personal'] as Area[]).map((a) => (
          <button key={a} type="button" className={gArea === a ? 'on' : ''} style={{ ['--oc' as string]: AREA_COLOR[a] }} onClick={() => setGArea(a)}>
            {a === 'work' ? <Briefcase size={14} /> : <User size={14} />} {a === 'work' ? 'Work' : 'Personal'}
          </button>
        ))}
      </div>

      <label className="ob-label"><b className="ob-num">2</b> Acțiuni <span className="faint">· pașii care te duc acolo</span></label>
      <p className="ob-hint tight">Fiecare acțiune bifată crește procentul obiectivului. Cele cu impact mare cântăresc mai mult.</p>
      <div className="ob-list">
        {acts.map((a) => (
          <div className="ob-li" key={a.id}>
            <div className="row" style={{ gap: 8 }}>
              <input className="ob-li-title" value={a.title} onChange={(e) => setActs(acts.map((x) => (x.id === a.id ? { ...x, title: e.target.value } : x)))} />
              <span className="ob-share" style={{ color }}>{share(a)}%</span>
              <button type="button" className="faint" onClick={() => setActs(acts.filter((x) => x.id !== a.id))} aria-label="Șterge"><X size={16} /></button>
            </div>
            <div className="mini-seg" style={{ marginTop: 8 }}>
              {([1, 2, 3] as Impact[]).map((i) => (
                <button type="button" key={i} className={a.impact === i ? 'on' : ''} onClick={() => setActs(acts.map((x) => (x.id === a.id ? { ...x, impact: i } : x)))}>
                  Impact {IMPACT_LABEL[i].toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <AddRow placeholder="Adaugă o acțiune…" value={newAct} setValue={setNewAct} onAdd={() => { setActs([...acts, { id: uid(), title: newAct.trim(), impact: 2 }]); setNewAct(''); }} />

      <label className="ob-label"><b className="ob-num">3</b> Rutine <span className="faint">· opțional, ce faci constant</span></label>
      <p className="ob-hint tight">Rutinele (ex: sală, 10 contactări pe zi) apar zilnic pe Dashboard. Nu cresc procentul, dar îți arată cât de consecvent ești.</p>
      <div className="ob-list">
        {routines.map((r) => (
          <div className="ob-li" key={r.id}>
            <div className="row" style={{ gap: 8 }}>
              <Repeat size={15} className="faint" />
              <input className="ob-li-title" value={r.title} onChange={(e) => setRoutines(routines.map((x) => (x.id === r.id ? { ...x, title: e.target.value } : x)))} />
              <button type="button" className="faint" onClick={() => setRoutines(routines.filter((x) => x.id !== r.id))} aria-label="Șterge"><X size={16} /></button>
            </div>
            <div className="mini-seg" style={{ marginTop: 8 }}>
              {([['daily', 'Zilnic'], ['weekdays', 'Luni–Vineri']] as [RepeatT, string][]).map(([v, l]) => (
                <button type="button" key={v} className={r.repeat === v ? 'on' : ''} onClick={() => setRoutines(routines.map((x) => (x.id === r.id ? { ...x, repeat: v } : x)))}>{l}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <AddRow placeholder="Adaugă o rutină (ex: Sală, Citit 30 min)…" value={newRoutine} setValue={setNewRoutine} onAdd={() => { setRoutines([...routines, { id: uid(), title: newRoutine.trim(), repeat: 'daily' }]); setNewRoutine(''); }} />

      <label className="ob-label"><b className="ob-num">4</b> Termen</label>
      <div className="ob-seg4">
        {[1, 3, 6, 12].map((m) => (
          <button key={m} type="button" className={months === m ? 'on' : ''} onClick={() => setMonths(m)}>
            <b>{m === 12 ? '1 an' : `${m} ${m === 1 ? 'lună' : 'luni'}`}</b>
            <small>{fmtShort(addMonths(todayKey(), m))}</small>
          </button>
        ))}
      </div>
      <p className="ob-hint">Mai târziu, de pe pagina obiectivului, poți adăuga un indicator (ex: 0 → 10.000 lei) și motivația ta. Kalvin îți spune zilnic dacă ești în urmă.</p>

      <div className="ob-foot inline">
        <button className="btn primary block ob-cta" disabled={!valid} onClick={create}>
          <Check size={18} /> Creează obiectivul{acts.length ? ` · ${acts.length} ${acts.length === 1 ? 'acțiune' : 'acțiuni'}` : ''}
        </button>
        <button className="btn block ghost-btn" onClick={onNext}>Mai târziu</button>
      </div>
    </>
  );
}

/** Explicația interactivă: bifezi acțiuni de exemplu și vezi procentul crescând */
function GoalLearn({ onBuild, onSkip }: { onBuild: () => void; onSkip: () => void }) {
  const demo: [string, Impact][] = [['Definesc oferta', 3], ['Listă cu 50 de clienți', 2], ['Pagină de prezentare', 2], ['Primele 10 contactări', 1]];
  const [done, setDone] = useState<number[]>([0]);
  const total = demo.reduce((a, [, i]) => a + IMPACT_FACTOR[i], 0);
  const pct = Math.round((done.reduce((a, i) => a + IMPACT_FACTOR[demo[i][1]], 0) * 100) / total);
  const C = 2 * Math.PI * 44;
  return (
    <>
      <Head eyebrow="Cum funcționează obiectivele" title="Un obiectiv mare, împărțit în pași mici." text="Încearcă: bifează acțiunile de mai jos și vezi cum crește procentul." />
      <div className="ob-card ob-demo">
        <div className="ob-demo-top">
          <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden>
            <circle cx="52" cy="52" r="44" fill="none" stroke="var(--track)" strokeWidth="9" />
            <circle cx="52" cy="52" r="44" fill="none" stroke="var(--good)" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 52 52)" style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.3,1.2,.5,1)' }} />
            <text x="52" y="60" textAnchor="middle" fontSize="24" fontWeight="600" fill="currentColor">{pct}%</text>
          </svg>
          <div>
            <small className="faint">Obiectiv · 3 luni</small>
            <b style={{ display: 'block', fontSize: 17, marginTop: 2 }}>10.000 lei venit lunar</b>
            <small className="faint">{done.length} din {demo.length} acțiuni</small>
          </div>
        </div>
        {demo.map(([t, imp], i) => {
          const on = done.includes(i);
          return (
            <button key={t} type="button" className={`ob-demo-row ${on ? 'on' : ''}`} onClick={() => { haptic(8); setDone(on ? done.filter((x) => x !== i) : [...done, i]); }}>
              <span className="ob-check">{on && <Check size={12} strokeWidth={3.5} />}</span>
              <span className="grow">{t}</span>
              <span className="ob-imp">Impact {IMPACT_LABEL[imp].toLowerCase()} · {Math.round((IMPACT_FACTOR[imp] * 100) / total)}%</span>
            </button>
          );
        })}
      </div>
      <div className="ob-steps3">
        <div><b>1</b><span><strong>Rezultatul</strong> — ce vrei să obții și până când.</span></div>
        <div><b>2</b><span><strong>Acțiunile</strong> — pașii concreți. Fiecare bifă crește procentul, după impact.</span></div>
        <div><b>3</b><span><strong>Rutinele</strong> — obiceiurile care te țin pe drum (ex: sală de 3 ori pe săptămână).</span></div>
      </div>
      <div className="ob-foot inline">
        <button className="btn primary block ob-cta" onClick={onBuild}>Setează primul obiectiv <ArrowRight size={18} /></button>
        <button className="btn block ghost-btn" onClick={onSkip}>Nu acum</button>
      </div>
    </>
  );
}

function AddRow({ placeholder, value, setValue, onAdd }: { placeholder: string; value: string; setValue: (v: string) => void; onAdd: () => void }) {
  return (
    <form className="quick-add" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onAdd(); }}>
      <Plus size={18} color="var(--text-3)" />
      <input placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} enterKeyHint="enter" />
      <button type="submit" className="qa-btn" disabled={!value.trim()} aria-label="Adaugă"><Plus size={18} /></button>
    </form>
  );
}

/* ───────── Obiceiuri ───────── */

const HABIT_PRESETS: { name: string; icon: string; color: string; perDay: number; area: Area }[] = [
  { name: 'Apă', icon: 'droplet', color: '#06b6d4', perDay: 8, area: 'personal' },
  { name: 'Sport', icon: 'dumbbell', color: '#f97316', perDay: 1, area: 'personal' },
  { name: '10k pași', icon: 'footprints', color: '#10b981', perDay: 1, area: 'personal' },
  { name: 'Citit 20 min', icon: 'book', color: '#3b82f6', perDay: 1, area: 'personal' },
  { name: 'Meditație', icon: 'moon', color: '#8b5cf6', perDay: 1, area: 'personal' },
  { name: 'Vitamine', icon: 'pill', color: '#f59e0b', perDay: 1, area: 'personal' },
  { name: 'Somn la 23:00', icon: 'bed', color: '#6366f1', perDay: 1, area: 'personal' },
  { name: 'Jurnal', icon: 'pen', color: '#ec4899', perDay: 1, area: 'personal' },
  { name: 'Planific ziua', icon: 'sun', color: '#eab308', perDay: 1, area: 'work' },
  { name: 'Inbox zero', icon: 'zap', color: '#6d7bff', perDay: 1, area: 'work' },
];
type Days = 'all' | 'week' | 'weekend';
const DAYS: Record<Days, number[]> = { all: [0, 1, 2, 3, 4, 5, 6], week: [1, 2, 3, 4, 5], weekend: [0, 6] };

interface DHabit { key: string; name: string; icon: string; color: string; perDay: number; area: Area; days: Days }

function HabitsStep({ area, made, onMade, onNext }: { area: Area; made?: string[]; onMade: (ids: string[]) => void; onNext: () => void }) {
  const [sel, setSel] = useState<DHabit[]>([]);
  const [custom, setCustom] = useState('');
  const toggle = (p: (typeof HABIT_PRESETS)[number]) => {
    haptic(6);
    setSel((s) => (s.some((x) => x.key === p.name) ? s.filter((x) => x.key !== p.name) : [...s, { key: p.name, ...p, days: p.area === 'work' ? 'week' : 'all' }]));
  };
  const up = (key: string, patch: Partial<DHabit>) => setSel((s) => s.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const create = () => {
    const ids = sel.map((h) => {
      const hb = newHabit({ name: h.name, icon: h.icon, color: h.color, perDay: h.perDay, area: h.area, days: DAYS[h.days] });
      actions.saveHabit(hb);
      return hb.id;
    });
    haptic(20);
    onMade(ids);
  };

  if (made?.length)
    return (
      <>
        <Head orb="happy" eyebrow="Obiceiuri adăugate" title={`${made.length} ${made.length === 1 ? 'obicei nou' : 'obiceiuri noi'}.`} text="Le vezi în fiecare zi pe Dashboard. Apasă pe un obicei ca să-l bifezi; dacă e de mai multe ori pe zi, fiecare apăsare adaugă una." />
        <div className="ob-note"><Repeat size={15} /> În Statistici ai harta obiceiurilor: vezi dintr-o privire zilele în care le-ai bifat.</div>
        <div className="ob-foot inline"><button className="btn primary block ob-cta" onClick={onNext}>Continuă <ArrowRight size={18} /></button></div>
      </>
    );

  return (
    <>
      <Head eyebrow="Obiceiuri zilnice" title="Ce vrei să faci constant?" text="Alege câteva obiceiuri. Le bifezi zilnic pe Dashboard, iar în Statistici vezi cât de consecvent ești." />
      <div className="ob-habits">
        {HABIT_PRESETS.map((p) => {
          const on = sel.some((x) => x.key === p.name);
          return (
            <button key={p.name} type="button" className={`ob-habit ${on ? 'on' : ''}`} style={{ ['--hc' as string]: p.color }} onClick={() => toggle(p)}>
              <span className="ob-habit-ico"><Icon name={p.icon} size={18} /></span>
              <span>{p.name}</span>
              {on && <span className="ob-habit-ok"><Check size={11} strokeWidth={3.5} /></span>}
            </button>
          );
        })}
      </div>
      <AddRow
        placeholder="Alt obicei (ex: Fără telefon după 22)…"
        value={custom}
        setValue={setCustom}
        onAdd={() => { setSel([...sel, { key: uid(), name: custom.trim(), icon: 'sparkles', color: AREA_COLOR[area], perDay: 1, area, days: 'all' }]); setCustom(''); }}
      />
      {sel.length > 0 && (
        <div className="ob-list" style={{ marginTop: 16 }}>
          {sel.map((h) => (
            <div className="ob-li" key={h.key}>
              <div className="row" style={{ gap: 10 }}>
                <span className="ob-habit-ico sm" style={{ ['--hc' as string]: h.color }}><Icon name={h.icon} size={15} /></span>
                <b className="grow ellipsis" style={{ fontWeight: 600 }}>{h.name}</b>
                <div className="ob-stepper">
                  <button type="button" onClick={() => up(h.key, { perDay: Math.max(1, h.perDay - 1) })} aria-label="Mai puțin"><Minus size={14} /></button>
                  <span>{h.perDay}×/zi</span>
                  <button type="button" onClick={() => up(h.key, { perDay: Math.min(20, h.perDay + 1) })} aria-label="Mai mult"><Plus size={14} /></button>
                </div>
              </div>
              <div className="mini-seg" style={{ marginTop: 8 }}>
                {([['all', 'Zilnic'], ['week', 'Luni–Vineri'], ['weekend', 'Weekend']] as [Days, string][]).map(([v, l]) => (
                  <button type="button" key={v} className={h.days === v ? 'on' : ''} onClick={() => up(h.key, { days: v })}>{l}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="ob-foot inline">
        <button className="btn primary block ob-cta" disabled={!sel.length} onClick={create}>
          <Check size={18} /> {sel.length ? `Adaugă ${sel.length} ${sel.length === 1 ? 'obicei' : 'obiceiuri'}` : 'Alege cel puțin un obicei'}
        </button>
        <button className="btn block ghost-btn" onClick={onNext}>Nu am obiceiuri de setat</button>
      </div>
    </>
  );
}

/* ───────── Primele taskuri ───────── */

type When = 'today' | 'tomorrow' | 'inbox';
interface DTask { id: string; title: string; area: Area; when: When; time: string }

function TodayStep({ area, made, onMade, onNext }: { area: Area; made?: string[]; onMade: (ids: string[]) => void; onNext: () => void }) {
  const [list, setList] = useState<DTask[]>([]);
  const [draft, setDraft] = useState('');
  const create = () => {
    const today = todayKey();
    const ids = list.map((d) => {
      const t = newTask({ title: d.title, area: d.area, date: d.when === 'inbox' ? null : d.when === 'today' ? today : addDays(today, 1), time: d.time || null });
      actions.saveTask(t);
      return t.id;
    });
    haptic(20);
    onMade(ids);
  };
  const up = (id: string, p: Partial<DTask>) => setList((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));

  if (made?.length)
    return (
      <>
        <Head orb="happy" eyebrow="Gata" title="Ziua ta are un plan." text="Taskurile cu dată apar pe Dashboard și în Calendar; cele fără dată te așteaptă în Inbox." />
        <div className="ob-note"><CheckCircle2 size={15} /> Bifează un task apăsând pe cerculeț. Pe telefon poți și glisa taskul pentru acțiuni rapide.</div>
        <div className="ob-foot inline"><button className="btn primary block ob-cta" onClick={onNext}>Continuă <ArrowRight size={18} /></button></div>
      </>
    );

  return (
    <>
      <Head eyebrow="Primele taskuri" title="Ce ai de făcut azi?" text="Scrie 2–3 lucruri, cât sunt proaspete în minte. Le poți completa oricând cu oră, prioritate, subtaskuri sau repetare." />
      <AddRow placeholder="Ex: Sun contabila, Sală, Ofertă client…" value={draft} setValue={setDraft} onAdd={() => { setList([...list, { id: uid(), title: draft.trim(), area, when: 'today', time: '' }]); setDraft(''); }} />
      <div className="ob-list" style={{ marginTop: 12 }}>
        {list.map((t) => (
          <div className="ob-li" key={t.id}>
            <div className="row" style={{ gap: 8 }}>
              <span className="ob-check" />
              <input className="ob-li-title" value={t.title} onChange={(e) => up(t.id, { title: e.target.value })} />
              <button type="button" className="faint" onClick={() => setList(list.filter((x) => x.id !== t.id))} aria-label="Șterge"><X size={16} /></button>
            </div>
            <div className="ob-task-meta">
              <div className="mini-seg">
                {([['today', 'Azi'], ['tomorrow', 'Mâine'], ['inbox', 'Inbox']] as [When, string][]).map(([v, l]) => (
                  <button type="button" key={v} className={t.when === v ? 'on' : ''} onClick={() => up(t.id, { when: v })}>{l}</button>
                ))}
              </div>
              <button type="button" className="ob-area-pill" style={{ ['--oc' as string]: AREA_COLOR[t.area] }} onClick={() => up(t.id, { area: t.area === 'work' ? 'personal' : 'work' })}>
                {t.area === 'work' ? <Briefcase size={13} /> : <User size={13} />} {t.area === 'work' ? 'Work' : 'Personal'}
              </button>
              {t.when !== 'inbox' && <input type="time" className="ob-time" value={t.time} onChange={(e) => up(t.id, { time: e.target.value })} aria-label="Ora" />}
            </div>
          </div>
        ))}
      </div>
      {!list.length && <p className="ob-hint">Taskurile fără dată ajung în <b>Inbox</b>: locul pentru idei și lucruri „cândva”, pe care le programezi când ai timp.</p>}
      <div className="ob-foot inline">
        <button className="btn primary block ob-cta" disabled={!list.length} onClick={create}>
          <Check size={18} /> {list.length ? `Salvează ${list.length} ${list.length === 1 ? 'task' : 'taskuri'}` : 'Scrie cel puțin un task'}
        </button>
        <button className="btn block ghost-btn" onClick={onNext}>Adaug mai târziu</button>
      </div>
    </>
  );
}

/* ───────── Turul aplicației ───────── */

const TOUR: { icon: React.ReactNode; color: string; eyebrow: string; title: string; points: string[] }[] = [
  {
    icon: <KalvinOrb state="normal" size={46} label={false} />, color: '#8b7bff', eyebrow: 'Dashboard', title: 'Ziua ta dintr-o privire.',
    points: ['Progresul zilei, taskurile de azi și restanțele', 'Filtru Work / Personal și obiceiurile zilei', 'Vezi ziua ca listă sau ca timeline pe ore', 'Kalvin îți spune ce e important acum'],
  },
  {
    icon: <Plus size={28} />, color: '#10b981', eyebrow: 'Adăugare rapidă', title: 'Un task nou în 2 secunde.',
    points: ['Butonul + de jos (sau tasta N pe desktop)', 'Dată, oră, durată, prioritate și etichete', 'Subtaskuri, notițe și repetare (zilnic, L–V, săptămânal)', 'Pe telefon, glisează un task pentru acțiuni rapide'],
  },
  {
    icon: <CalendarDays size={28} />, color: '#3b82f6', eyebrow: 'Calendar', title: 'Lună, săptămână, zi.',
    points: ['Toate taskurile tale, cu titlurile vizibile direct în calendar', 'Treci rapid între lună, săptămână și zi', 'Vezi încărcarea fiecărei zile înainte să planifici'],
  },
  {
    icon: <FolderKanban size={28} />, color: '#f97316', eyebrow: 'Proiecte & Inbox', title: 'Totul la locul lui.',
    points: ['Proiecte cu listă sau board Kanban', 'Foldere în proiect (ex: Marketing, Vânzări)', 'Inbox pentru idei și taskuri fără dată', 'Leagă un proiect de un obiectiv'],
  },
  {
    icon: <Target size={28} />, color: '#ec4899', eyebrow: 'Obiective', title: 'Procentul crește la fiecare bifă.',
    points: ['Acțiuni cu impact, rutine de susținere, termen', 'Indicator opțional (ex: 85 → 78 kg) pe care îl actualizezi', 'Vezi dacă ești înaintea planului sau în urmă', 'Următorul pas îți e mereu arătat'],
  },
  {
    icon: <Timer size={28} />, color: '#f59e0b', eyebrow: 'Timp & focus', title: 'Măsoară unde îți merge timpul.',
    points: ['Pornește cronometrul pe orice task sau subtask', 'Pomodoro pe Dashboard pentru sesiuni de focus', 'Timpul se adună în statistici și pe obiective'],
  },
  {
    icon: <BarChart3 size={28} />, color: '#06b6d4', eyebrow: 'Statistici', title: 'Cum evoluezi, în cifre.',
    points: ['Rată de finalizare și trend pe săptămâni', 'Seria de zile (streak) și timp de focus', 'Categorii, activitate și harta obiceiurilor'],
  },
  {
    icon: <Notebook size={28} />, color: '#e11d48', eyebrow: 'Jurnal', title: 'Gânduri, idei și stări, scris sau vocal.',
    points: ['Din Dashboard: butonul Jurnal', 'Vorbește, iar Kalvin scrie textul în timp ce înregistrezi', 'Păstrezi vocalul, transcriptul sau amândouă și le editezi oricând', 'Separat pe Work și Personal, cu căutare și stare de spirit'],
  },
  {
    icon: <Inbox size={28} />, color: '#6366f1', eyebrow: 'Kalvin plutitor', title: 'Asistentul tău, mereu la un tap.',
    points: ['Apasă pe Kalvin ca să vezi analiza zilei și recomandări', 'Ia o pauză sau setează concediul din Setări: Kalvin se odihnește și el', 'Îl muți în stânga, dreapta sau îl ascunzi din Setări'],
  },
  {
    icon: <Smartphone size={28} />, color: '#e85bd0', eyebrow: 'Peste tot', title: 'Instalează Kalvin pe telefon.',
    points: ['iPhone: în Safari apasă Share, apoi „Add to Home Screen”', 'Android: meniul Chrome, apoi „Instalează aplicația”', 'Totul se sincronizează instant și merge și offline', 'Pe desktop: N task nou, 1–5 secțiuni, Esc închide'],
  },
];

function TourStep({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const s = TOUR[i];
  const last = i === TOUR.length - 1;
  return (
    <>
      <div className="ob-head" style={{ marginBottom: 8 }}>
        <div className="ob-eyebrow">Turul aplicației · {i + 1} / {TOUR.length}</div>
      </div>
      <div className="ob-tour" key={i} style={{ ['--tc' as string]: s.color }}>
        <div className="ob-tour-ico">{s.icon}</div>
        <div className="ob-eyebrow" style={{ color: s.color }}>{s.eyebrow}</div>
        <h1>{s.title}</h1>
        <ul>
          {s.points.map((p) => <li key={p}><Check size={14} strokeWidth={3} /> <span>{p}</span></li>)}
        </ul>
      </div>
      <div className="ob-dots">
        {TOUR.map((_, n) => <button key={n} type="button" className={n === i ? 'on' : ''} onClick={() => setI(n)} aria-label={`Pagina ${n + 1}`} />)}
      </div>
      <div className="ob-foot inline row" style={{ gap: 10 }}>
        {i > 0 && <button className="btn" onClick={() => setI(i - 1)} aria-label="Înapoi"><ArrowLeft size={17} /></button>}
        <button className="btn primary grow ob-cta" onClick={() => (last ? onDone() : setI(i + 1))}>
          {last ? 'Am înțeles' : 'Următorul'} <ArrowRight size={18} />
        </button>
      </div>
    </>
  );
}

/* ───────── Final ───────── */

function DoneStep({ name, mode, sched, focus, made }: { name: string; mode: WorkMode | null; sched: Schedule; focus: FocusMode | null; made: { goal?: string; habits?: string[]; tasks?: string[] } }) {
  const goal = useStore((s) => (made.goal ? s.goals.find((g) => g.id === made.goal) : undefined));
  const m = WORK_MODES.find((x) => x.id === mode);
  const rows: [React.ReactNode, string, string][] = [
    [<User size={16} />, 'Nume', name.trim()],
    [<Clock size={16} />, m?.title || 'Program', `${sched.workStart}–${sched.workEnd}${sched.lunchStart ? ` · pauză ${sched.lunchStart}–${sched.lunchEnd}` : ''} · ${sched.workDays.length} zile`],
    [<Sparkles size={16} />, 'Folosești Kalvin', focus === 'work' ? 'Mai mult pentru muncă' : focus === 'personal' ? 'Mai mult personal' : 'Work & personal'],
  ];
  if (goal) rows.push([<Target size={16} />, 'Obiectiv', goal.title]);
  if (made.habits?.length) rows.push([<Repeat size={16} />, 'Obiceiuri', `${made.habits.length} adăugate`]);
  if (made.tasks?.length) rows.push([<CheckCircle2 size={16} />, 'Taskuri', `${made.tasks.length} planificate`]);
  return (
    <>
      <Head orb="happy" eyebrow="Totul e pregătit" title={`Bun venit, ${firstName(name) || 'prietene'}!`} text="Am salvat preferințele în contul tău, deci le găsești pe orice dispozitiv. Le schimbi oricând din Setări." />
      <div className="ob-card ob-recap">
        {rows.map(([ic, l, v]) => (
          <div key={l} className="ob-recap-row">
            <span className="ob-recap-ico">{ic}</span>
            <span className="grow"><small>{l}</small><b>{v}</b></span>
            <Check size={16} color="var(--good)" />
          </div>
        ))}
      </div>
      <div className="ob-note"><Laptop size={15} /> Deschide kalvin.app și pe laptop: te conectezi cu același cont și totul e deja acolo.</div>
    </>
  );
}
