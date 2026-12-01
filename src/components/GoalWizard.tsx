import { useState } from 'react';
import {
  ArrowLeft, ArrowRight, Briefcase, CalendarClock, Check, Gauge, Plus, Repeat, Sparkles, Target, User, X,
} from './icons';
import { Area, Goal, GoalMetric, Impact, Repeat as RepeatT, Task } from '../types';
import { actions, COLORS, newTask, uid, useStore } from '../store';
import { addDays, addMonths, diffDays, fmtDuration, fmtShort, todayKey, weekday } from '../date';
import { IMPACT_FACTOR, IMPACT_LABEL } from '../logic';
import { haptic, nav } from '../ui';
import { Badge, Segmented, Sheet, shade } from './ui';
import { Icon } from './Icon';
import { MiniCalendar, QuickGrid } from './forms';

interface DraftAction {
  id: string;
  title: string;
  impact: Impact;
  estimate: number | null;
}
interface DraftRoutine {
  id: string;
  title: string;
  repeat: RepeatT;
  days: number[];
}

export interface Template {
  key: string;
  label: string;
  icon: string;
  color: string;
  area: Area;
  title: string;
  description: string;
  metric: Omit<GoalMetric, 'log'> | null;
  actions: [string, Impact][];
  routines: [string, RepeatT, number[]][];
  months: number;
}

export const TEMPLATES: Template[] = [
  {
    key: 'income', label: 'Venit / vânzări', icon: 'wallet', color: '#10b981', area: 'work',
    title: 'Ajung la 10.000 lei venit lunar', description: 'Venit lunar recurent din clienți noi și existenți.',
    metric: { name: 'Venit lunar', unit: 'lei', start: 0, target: 10000 },
    actions: [['Definesc oferta și prețurile', 3], ['Listă cu 50 de clienți potențiali', 2], ['Pagină de prezentare / vânzare', 2], ['Campanie de contactare', 3]],
    routines: [['10 contactări noi', 'weekdays', []]], months: 3,
  },
  {
    key: 'weight', label: 'Slăbire', icon: 'flame', color: '#f97316', area: 'personal',
    title: 'Slăbesc 7 kg sănătos', description: 'Ajung la 78 kg cu energie bună, fără diete extreme.',
    metric: { name: 'Greutate', unit: 'kg', start: 85, target: 78 },
    actions: [['Plan alimentar pe 4 săptămâni', 3], ['Program de antrenament', 2], ['Analize medicale de control', 1]],
    routines: [['Antrenament', 'weekly', [1, 3, 5]], ['Mic dejun proteic', 'daily', []]], months: 3,
  },
  {
    key: 'savings', label: 'Economii', icon: 'wallet', color: '#3b82f6', area: 'personal',
    title: 'Strâng un fond de urgență de 20.000 lei', description: '6 luni de cheltuieli puse deoparte.',
    metric: { name: 'Economii', unit: 'lei', start: 0, target: 20000 },
    actions: [['Buget lunar pe categorii', 3], ['Anulez abonamentele inutile', 1], ['Transfer automat lunar în contul de economii', 2]],
    routines: [['Notez cheltuielile zilei', 'daily', []]], months: 6,
  },
  {
    key: 'launch', label: 'Lansare proiect', icon: 'rocket', color: '#8b5cf6', area: 'work',
    title: 'Lansez produsul pe piață', description: 'Produs lansat public, cu primii clienți plătitori.',
    metric: { name: 'Clienți plătitori', unit: 'clienți', start: 0, target: 20 },
    actions: [['Validez ideea cu 10 potențiali clienți', 3], ['Construiesc MVP-ul', 3], ['Landing page', 2], ['Plan de lansare', 2], ['Lansare publică', 3]],
    routines: [], months: 3,
  },
  {
    key: 'reading', label: 'Citit', icon: 'book', color: '#06b6d4', area: 'personal',
    title: 'Citesc 12 cărți anul acesta', description: 'O carte pe lună, cu notițe la fiecare.',
    metric: { name: 'Cărți citite', unit: 'cărți', start: 0, target: 12 },
    actions: [['Fac lista celor 12 cărți', 1]],
    routines: [['Citit 30 min', 'daily', []]], months: 12,
  },
  {
    key: 'skill', label: 'Skill nou', icon: 'graduation', color: '#ec4899', area: 'personal',
    title: 'Învăț o abilitate nouă', description: 'Pot folosi abilitatea într-un proiect real.',
    metric: null,
    actions: [['Aleg cursul / resursele', 1], ['Termin modulele de bază', 2], ['Proiect practic complet', 3]],
    routines: [['Studiu 45 min', 'weekdays', []]], months: 3,
  },
];

const STEPS = ['Specific', 'Măsurabil', 'Acțiuni', 'Relevant', 'Termen', 'Recapitulare'];
const ESTIMATES = [null, 30, 60, 120, 240, 480, 960];
const ICONS_GOAL = ['target', 'rocket', 'flame', 'trophy', 'star', 'wallet', 'book', 'graduation', 'dumbbell', 'heart', 'briefcase', 'home', 'plane', 'brain', 'sparkles', 'mountain'];

export function GoalWizard({ initial }: { initial: Goal }) {
  const [step, setStep] = useState(0);
  const [g, setG] = useState<Goal>(initial);
  const [acts, setActs] = useState<DraftAction[]>([]);
  const [routines, setRoutines] = useState<DraftRoutine[]>([]);
  const [hasMetric, setHasMetric] = useState(false);
  const [metric, setMetric] = useState({ name: '', unit: '', start: '', target: '' });
  const [newAct, setNewAct] = useState('');
  const [newRoutine, setNewRoutine] = useState('');
  const [pickDeadline, setPickDeadline] = useState(false);
  const [tpl, setTpl] = useState<string | null>(null);
  const up = (p: Partial<Goal>) => setG((x) => ({ ...x, ...p }));
  const projects = useStore((s) => s.projects.filter((p) => !p.archived));
  const today = todayKey();

  const applyTemplate = (t: Template) => {
    haptic(10);
    setTpl(t.key);
    up({ title: t.title, description: t.description, icon: t.icon, color: t.color, area: t.area, deadline: addMonths(g.startDate, t.months) });
    setHasMetric(!!t.metric);
    setMetric(t.metric ? { name: t.metric.name, unit: t.metric.unit, start: String(t.metric.start), target: String(t.metric.target) } : { name: '', unit: '', start: '', target: '' });
    setActs(t.actions.map(([title, impact]) => ({ id: uid(), title, impact, estimate: null })));
    setRoutines(t.routines.map(([title, repeat, days]) => ({ id: uid(), title, repeat, days })));
  };

  const metricValid = hasMetric && metric.name.trim() && metric.start !== '' && metric.target !== '' && Number(metric.start) !== Number(metric.target);
  const totalW = acts.reduce((a, x) => a + IMPACT_FACTOR[x.impact] * effort(x.estimate), 0);
  const share = (x: DraftAction) => (totalW ? (IMPACT_FACTOR[x.impact] * effort(x.estimate) * 100) / totalW : 0);

  const smart = {
    S: g.title.trim().length >= 5 && !!g.description.trim(),
    M: !!metricValid || acts.length >= 2,
    A: acts.length > 0,
    R: g.why.trim().length >= 5,
    T: !!g.deadline,
  };
  const score = Object.values(smart).filter(Boolean).length;

  const canNext = step === 0 ? g.title.trim().length > 0 : step === 4 ? !!g.deadline : true;

  const create = () => {
    const goal: Goal = {
      ...g,
      title: g.title.trim(),
      metric: metricValid
        ? { name: metric.name.trim(), unit: metric.unit.trim(), start: Number(metric.start), target: Number(metric.target), log: [] }
        : null,
    };
    const tasks: Task[] = [
      ...acts.map((a) => newTask({ title: a.title, goalId: goal.id, area: goal.area, date: null, goalRole: 'action', impact: a.impact, estimate: a.estimate })),
      ...routines.map((r) =>
        newTask({
          title: r.title,
          goalId: goal.id,
          area: goal.area,
          date: goal.startDate,
          repeat: r.repeat,
          repeatDays: r.repeat === 'weekly' ? (r.days.length ? r.days : [weekday(goal.startDate)]) : [],
          goalRole: 'support',
        })
      ),
    ];
    actions.createGoalWithTasks(goal, tasks);
    nav.close();
    nav.celebrate();
    nav.toast('Obiectiv SMART creat 🎯');
    nav.push({ name: 'goal', id: goal.id });
  };

  const next = () => {
    haptic();
    if (step < STEPS.length - 1) setStep(step + 1);
    else create();
  };

  return (
    <Sheet title="Obiectiv nou" onClose={nav.close}>
      <div className="wiz-steps">
        {STEPS.map((l, i) => (
          <button type="button" key={l} className={`${i === step ? 'on' : ''} ${i < step ? 'done' : ''}`} onClick={() => i < step && setStep(i)}>
            <i />
            <span>{i < 5 ? 'SMART'[i] : '✓'}</span>
          </button>
        ))}
      </div>

      <div className="wiz-body" key={step}>
        {step === 0 && (
          <>
            <WizHead letter="S" title="Specific" text="Ce vrei să obții, concret? Formulează rezultatul, nu activitatea." />
            <div className="tpl-grid">
              {TEMPLATES.map((t) => (
                <button type="button" key={t.key} className={`tpl ${tpl === t.key ? 'on' : ''}`} style={{ ['--hc' as string]: t.color }} onClick={() => applyTemplate(t)}>
                  <Icon name={t.icon} size={18} color={t.color} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
            <div className="entity-preview" style={{ ['--hc' as string]: g.color, marginTop: 14 }}>
              <Badge color={g.color} size={48}><Icon name={g.icon} size={22} /></Badge>
              <input placeholder="Ex: Ajung la 10.000 lei venit lunar" value={g.title} onChange={(e) => up({ title: e.target.value })} autoFocus />
            </div>
            <label className="wiz-label">Cum arată succesul?</label>
            <textarea className="textarea" style={{ minHeight: 70 }} placeholder="Descrie rezultatul final, ca să știi exact când l-ai atins." value={g.description} onChange={(e) => up({ description: e.target.value })} />
            <div style={{ marginTop: 14 }}>
              <Segmented
                value={g.area}
                onChange={(area) => up({ area })}
                options={[
                  { value: 'work', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><Briefcase size={14} /> Work</span> },
                  { value: 'personal', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><User size={14} /> Personal</span> },
                ]}
              />
            </div>
            {projects.length > 0 && (
              <>
                <label className="wiz-label">Proiect pentru acțiuni <span className="faint">· opțional</span></label>
                <div className="chips">
                  <button type="button" className={`chip ${!g.projectId ? 'on' : ''}`} onClick={() => up({ projectId: null })}>Niciunul</button>
                  {projects.filter((p) => p.area === g.area).map((p) => (
                    <button key={p.id} type="button" className={`chip ${g.projectId === p.id ? 'on' : ''}`} onClick={() => up({ projectId: p.id })}>
                      <Icon name={p.icon} size={14} color={g.projectId === p.id ? 'currentColor' : p.color} /> {p.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <WizHead letter="M" title="Măsurabil" text="Cum îți dai seama că progresezi? Alege un indicator cu valoare de start și țintă." />
            <div className="choice-cards">
              <button type="button" className={hasMetric ? 'on' : ''} onClick={() => setHasMetric(true)}>
                <Gauge size={20} />
                <b>Cu indicator</b>
                <small>ex: 0 → 10.000 lei, 85 → 78 kg</small>
              </button>
              <button type="button" className={!hasMetric ? 'on' : ''} onClick={() => setHasMetric(false)}>
                <Target size={20} />
                <b>Doar prin acțiuni</b>
                <small>progresul vine din pașii bifați</small>
              </button>
            </div>
            {hasMetric && (
              <div className="metric-form">
                <div className="row" style={{ gap: 8 }}>
                  <input className="input grow" placeholder="Ce măsori? (ex: Venit lunar)" value={metric.name} onChange={(e) => setMetric({ ...metric, name: e.target.value })} />
                  <input className="input" style={{ width: 96 }} placeholder="Unitate" value={metric.unit} onChange={(e) => setMetric({ ...metric, unit: e.target.value })} />
                </div>
                <div className="metric-range">
                  <label>
                    <span>Acum</span>
                    <input inputMode="decimal" type="number" placeholder="0" value={metric.start} onChange={(e) => setMetric({ ...metric, start: e.target.value })} />
                  </label>
                  <ArrowRight size={20} className="faint" />
                  <label>
                    <span>Țintă</span>
                    <input inputMode="decimal" type="number" placeholder="100" value={metric.target} onChange={(e) => setMetric({ ...metric, target: e.target.value })} />
                  </label>
                </div>
                {metricValid && (
                  <p className="small muted" style={{ margin: '10px 4px 0' }}>
                    {Number(metric.target) < Number(metric.start) ? 'Scădere' : 'Creștere'} de {fmtNum(Math.abs(Number(metric.target) - Number(metric.start)))} {metric.unit}. Actualizezi valoarea oricând de pe pagina obiectivului.
                  </p>
                )}
              </div>
            )}
            <div className="wiz-note">
              <Sparkles size={15} />
              {hasMetric
                ? 'Procentul obiectivului = 50% din indicator + 50% din acțiunile bifate.'
                : 'Procentul obiectivului se calculează din acțiunile bifate, ponderate după impact.'}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <WizHead letter="A" title="Acțiuni (abordabil)" text="Ce pași concreți te duc acolo? Fiecare primește o pondere după impact și efort." />
            <div className="act-list">
              {acts.map((a) => (
                <div className="act-item" key={a.id}>
                  <div className="row" style={{ gap: 8 }}>
                    <input className="act-title" value={a.title} onChange={(e) => setActs(acts.map((x) => (x.id === a.id ? { ...x, title: e.target.value } : x)))} />
                    <span className="act-share" style={{ color: g.color }}>{Math.round(share(a))}%</span>
                    <button type="button" className="faint" onClick={() => setActs(acts.filter((x) => x.id !== a.id))} aria-label="Șterge"><X size={16} /></button>
                  </div>
                  <div className="act-meta">
                    <div className="mini-seg">
                      {([1, 2, 3] as Impact[]).map((i) => (
                        <button type="button" key={i} className={a.impact === i ? 'on' : ''} onClick={() => setActs(acts.map((x) => (x.id === a.id ? { ...x, impact: i } : x)))}>
                          {IMPACT_LABEL[i]}
                        </button>
                      ))}
                    </div>
                    <select
                      className="mini-select"
                      value={a.estimate ?? ''}
                      onChange={(e) => setActs(acts.map((x) => (x.id === a.id ? { ...x, estimate: e.target.value ? Number(e.target.value) : null } : x)))}
                    >
                      {ESTIMATES.map((m) => (
                        <option key={m ?? 0} value={m ?? ''}>{m ? `~${fmtDuration(m)}` : 'Efort ?'}</option>
                      ))}
                    </select>
                  </div>
                  <div className="act-bar"><i style={{ width: `${share(a)}%`, background: g.color }} /></div>
                </div>
              ))}
            </div>
            <form
              className="quick-add"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newAct.trim()) return;
                setActs([...acts, { id: uid(), title: newAct.trim(), impact: 2, estimate: null }]);
                setNewAct('');
              }}
            >
              <Plus size={18} color="var(--text-3)" />
              <input placeholder="Adaugă o acțiune…" value={newAct} onChange={(e) => setNewAct(e.target.value)} enterKeyHint="enter" />
              <button type="submit" className="qa-btn" disabled={!newAct.trim()}><Plus size={18} /></button>
            </form>

            <label className="wiz-label" style={{ marginTop: 20 }}>Rutine de susținere <span className="faint">· nu cresc procentul, urmărim consecvența</span></label>
            <div className="act-list">
              {routines.map((r) => (
                <div className="act-item" key={r.id}>
                  <div className="row" style={{ gap: 8 }}>
                    <Repeat size={15} className="faint" />
                    <input className="act-title" value={r.title} onChange={(e) => setRoutines(routines.map((x) => (x.id === r.id ? { ...x, title: e.target.value } : x)))} />
                    <button type="button" className="faint" onClick={() => setRoutines(routines.filter((x) => x.id !== r.id))} aria-label="Șterge"><X size={16} /></button>
                  </div>
                  <div className="act-meta">
                    <div className="mini-seg">
                      {([['daily', 'Zilnic'], ['weekdays', 'L–V'], ['weekly', 'Pe zile']] as [RepeatT, string][]).map(([v, l]) => (
                        <button type="button" key={v} className={r.repeat === v ? 'on' : ''} onClick={() => setRoutines(routines.map((x) => (x.id === r.id ? { ...x, repeat: v, days: v === 'weekly' && !x.days.length ? [1, 3, 5] : x.days } : x)))}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                  {r.repeat === 'weekly' && (
                    <div className="wd-pick small-wd">
                      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                        const on = r.days.includes(d);
                        return (
                          <button type="button" key={d} className={on ? 'on' : ''} onClick={() => setRoutines(routines.map((x) => (x.id === r.id ? { ...x, days: on ? x.days.filter((y) => y !== d) : [...x.days, d] } : x)))}>
                            {['Du', 'Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ'][d]}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <form
              className="quick-add"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newRoutine.trim()) return;
                setRoutines([...routines, { id: uid(), title: newRoutine.trim(), repeat: 'daily', days: [] }]);
                setNewRoutine('');
              }}
            >
              <Repeat size={16} color="var(--text-3)" />
              <input placeholder="Adaugă o rutină (ex: Sală, Citit 30 min)…" value={newRoutine} onChange={(e) => setNewRoutine(e.target.value)} enterKeyHint="enter" />
              <button type="submit" className="qa-btn" disabled={!newRoutine.trim()}><Plus size={18} /></button>
            </form>
            <label className="wiz-label" style={{ marginTop: 20 }}>Ce te-ar putea bloca? <span className="faint">· opțional</span></label>
            <textarea className="textarea" style={{ minHeight: 60 }} placeholder="Obstacole, resurse de care ai nevoie…" value={g.obstacles} onChange={(e) => up({ obstacles: e.target.value })} />
          </>
        )}

        {step === 3 && (
          <>
            <WizHead letter="R" title="Relevant" text="De ce contează pentru tine? Motivația o vei vedea mereu pe pagina obiectivului." />
            <textarea className="textarea" style={{ minHeight: 100 }} placeholder="Ex: Vreau libertate financiară și liniștea că pot investi în familie." value={g.why} onChange={(e) => up({ why: e.target.value })} autoFocus />
            <label className="wiz-label">Culoare & icon</label>
            <div className="swatch-row">
              {COLORS.map((c) => (
                <button key={c} type="button" className={`swatch ${c === g.color ? 'on' : ''}`} style={{ background: `radial-gradient(circle at 30% 30%, ${shade(c, 35)}, ${c})` }} onClick={() => up({ color: c })} />
              ))}
            </div>
            <div className="icons" style={{ marginTop: 12 }}>
              {ICONS_GOAL.map((n) => (
                <button key={n} type="button" className={n === g.icon ? 'on' : ''} style={n === g.icon ? { background: g.color, borderColor: g.color, color: '#fff' } : undefined} onClick={() => up({ icon: n })}>
                  <Icon name={n} size={19} />
                </button>
              ))}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <WizHead letter="T" title="Termen" text="Când începi și până când vrei să-l atingi? Cronometrul obiectivului pornește de la data de start." />
            <label className="wiz-label">Start</label>
            <div className="date-shortcuts" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 0 }}>
              {[
                { l: 'Azi', v: today },
                { l: 'Mâine', v: addDays(today, 1) },
                { l: 'Luni', v: addDays(today, ((8 - weekday(today)) % 7) || 7) },
              ].map((o) => (
                <button type="button" key={o.l} className={g.startDate === o.v ? 'on' : ''} onClick={() => up({ startDate: o.v, deadline: g.deadline && g.deadline <= o.v ? null : g.deadline })}>
                  {o.l}
                  <small style={{ opacity: 0.6 }}>{fmtShort(o.v)}</small>
                </button>
              ))}
            </div>
            <label className="wiz-label">Termen estimat</label>
            <QuickGrid
              value={g.deadline}
              onSelect={(deadline) => { up({ deadline }); setPickDeadline(false); }}
              items={[
                { value: addMonths(g.startDate, 1), label: '1 lună', sub: fmtShort(addMonths(g.startDate, 1)), icon: <CalendarClock size={18} /> },
                { value: addMonths(g.startDate, 3), label: '3 luni', sub: fmtShort(addMonths(g.startDate, 3)), icon: <CalendarClock size={18} /> },
                { value: addMonths(g.startDate, 6), label: '6 luni', sub: fmtShort(addMonths(g.startDate, 6)), icon: <CalendarClock size={18} /> },
                { value: addMonths(g.startDate, 12), label: '1 an', sub: fmtShort(addMonths(g.startDate, 12)), icon: <CalendarClock size={18} /> },
              ]}
            />
            {pickDeadline ? (
              <MiniCalendar value={g.deadline} onChange={(deadline) => { if (deadline > g.startDate) { up({ deadline }); setPickDeadline(false); } }} />
            ) : (
              <button type="button" className="btn block" onClick={() => setPickDeadline(true)}>
                <CalendarClock size={16} /> {g.deadline ? `Termen: ${fmtShort(g.deadline)} · schimbă` : 'Alege o dată din calendar'}
              </button>
            )}
            {g.deadline && (
              <div className="wiz-note">
                <CalendarClock size={15} />
                {diffDays(g.startDate, g.deadline)} zile (~{Math.max(1, Math.round(diffDays(g.startDate, g.deadline) / 7))} săptămâni). Vei vedea zilnic dacă ești înaintea planului sau în urmă.
              </div>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <div className="recap-card" style={{ ['--hc' as string]: g.color }}>
              <Badge color={g.color} size={52}><Icon name={g.icon} size={24} /></Badge>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="tiny" style={{ opacity: 0.75 }}>{g.area === 'work' ? 'Work' : 'Personal'} · {fmtShort(g.startDate)} → {g.deadline ? fmtShort(g.deadline) : '—'}</div>
                <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.01em', marginTop: 2 }}>{g.title}</div>
                {metricValid && <div className="small" style={{ marginTop: 4, opacity: 0.85 }}>{metric.name}: {fmtNum(Number(metric.start))} → {fmtNum(Number(metric.target))} {metric.unit}</div>}
              </div>
            </div>
            <div className="smart-score">
              <div className="row between">
                <b>Scor SMART</b>
                <span className="mid-num" style={{ fontSize: 26 }}>{score}<small className="small muted">/5</small></span>
              </div>
              <div className="smart-letters">
                {([
                  ['S', 'Specific', 'titlu + descriere clară', 0],
                  ['M', 'Măsurabil', 'indicator sau min. 2 acțiuni', 1],
                  ['A', 'Abordabil', 'cel puțin o acțiune', 2],
                  ['R', 'Relevant', 'motivația ta', 3],
                  ['T', 'Temporal', 'termen stabilit', 4],
                ] as const).map(([k, l, h, st]) => (
                  <button type="button" key={k} className={`sl ${smart[k] ? 'ok' : ''}`} onClick={() => !smart[k] && setStep(st)}>
                    <span className="sl-k">{smart[k] ? <Check size={14} strokeWidth={3} /> : k}</span>
                    <span className="grow"><b>{l}</b><small>{smart[k] ? 'în regulă' : h}</small></span>
                    {!smart[k] && <span className="small" style={{ color: 'var(--accent)' }}>Completează</span>}
                  </button>
                ))}
              </div>
            </div>
            <div className="wiz-note">
              <Target size={15} />
              {acts.length} {acts.length === 1 ? 'acțiune' : 'acțiuni'} · {routines.length} {routines.length === 1 ? 'rutină' : 'rutine'} vor fi create și legate de obiectiv.
            </div>
          </>
        )}
      </div>

      <div className="wiz-nav">
        {step > 0 ? (
          <button type="button" className="btn" onClick={() => setStep(step - 1)}>
            <ArrowLeft size={17} />
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="btn primary grow" disabled={!canNext} onClick={next}>
          {step === STEPS.length - 1 ? (<><Check size={18} /> Creează obiectivul</>) : (<>Continuă · {STEPS[step + 1]} <ArrowRight size={17} /></>)}
        </button>
      </div>
    </Sheet>
  );
}

function WizHead({ letter, title, text }: { letter: string; title: string; text: string }) {
  return (
    <div className="wiz-head">
      <span className="wiz-letter">{letter}</span>
      <div>
        <b>{title}</b>
        <p>{text}</p>
      </div>
    </div>
  );
}

function effort(est: number | null) {
  return est ? Math.min(3, Math.max(0.5, Math.sqrt(est / 60))) : 1;
}

export function fmtNum(n: number) {
  return n.toLocaleString('ro-RO', { maximumFractionDigits: 2 });
}
