import { useRef, useState } from 'react';
import { InstallCard } from './InstallCard';
import { FolderSimple, Folder, Archive, ArrowRight, Ban, Briefcase, CalendarClock, Gauge, Check, Download, LogOut, Minus, Plus, Repeat2, RotateCcw, Sparkles, Target, Trash2, Upload, User, X } from './icons';
import { ThemeId } from '../types';
import { useSession } from '../sync';
import { authApi, cloudEnabled } from '../firebase';
import { Avatar, SyncBadge } from './Avatar';
import { ProjectMark, imageToDataUrl } from './ProjectMark';
import { Area, Goal, Habit, Project } from '../types';
import { actions, COLORS, getState, uid, useStore } from '../store';
import { WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT, addMonths, fmtShort, todayKey } from '../date';
import { nav } from '../ui';
import { Segmented, Sheet, shade } from './ui';
import { MiniCalendar, OptionList, PropGroup, PropRow, QuickGrid, SubPage } from './forms';
import { ICONS, Icon } from './Icon';

function AreaSeg({ value, onChange }: { value: Area; onChange: (a: Area) => void }) {
  return (
    <Segmented
      value={value}
      onChange={onChange}
      options={[
        { value: 'work', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><Briefcase size={14} /> Work</span> },
        { value: 'personal', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><User size={14} /> Personal</span> },
      ]}
    />
  );
}

function IconPicker({ value, onChange, subset, color }: { value: string; onChange: (i: string) => void; subset?: string[]; color?: string }) {
  const names = subset || Object.keys(ICONS);
  return (
    <div className="icons">
      {names.map((n) => (
        <button key={n} type="button" className={n === value ? 'on' : ''} style={n === value && color ? { background: color, borderColor: color, color: '#fff' } : undefined} onClick={() => onChange(n)}>
          <Icon name={n} size={19} />
        </button>
      ))}
    </div>
  );
}

/** Card de previzualizare: badge (icon + culoare) + nume editabil + culori rapide */
function EntityHead({
  color, icon, image = null, name, placeholder, autoFocus, onName, onColor, onIconClick,
}: {
  color: string; icon: string; image?: string | null; name: string; placeholder: string; autoFocus?: boolean;
  onName: (v: string) => void; onColor: (c: string) => void; onIconClick: () => void;
}) {
  return (
    <>
      <div className="entity-preview" style={{ ['--hc' as string]: color }}>
        <button type="button" onClick={onIconClick} aria-label="Schimbă iconul">
          <ProjectMark p={{ image, icon, color, name }} size={52} />
        </button>
        <input placeholder={placeholder} value={name} autoFocus={autoFocus} onChange={(e) => onName(e.target.value)} />
      </div>
      <div className="swatch-row" style={{ marginTop: 12 }}>
        {COLORS.map((c) => (
          <button key={c} type="button" className={`swatch ${c === color ? 'on' : ''}`} style={{ background: `radial-gradient(circle at 30% 30%, ${shade(c, 35)}, ${c})` }} onClick={() => onColor(c)} />
        ))}
      </div>
    </>
  );
}

/* ───────── Project ───────── */
export function ProjectEditor({ initial, isNew }: { initial: Project; isNew: boolean }) {
  const [p, setP] = useState(initial);
  const [page, setPage] = useState<null | 'icon' | 'goal'>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const goals = useStore((s) => s.goals.filter((g) => !g.archived && g.area === p.area));
  const up = (x: Partial<Project>) => setP((o) => ({ ...o, ...x }));
  const goal = goals.find((g) => g.id === p.goalId);
  const save = () => {
    actions.saveProject({ ...p, name: p.name.trim() });
    if (p.goalId && p.goalId !== initial.goalId) actions.linkGoalProject(p.goalId, p.id);
    nav.close();
    nav.toast(isNew ? 'Proiect creat' : 'Salvat');
  };
  const sheetProps = { title: isNew ? 'Proiect nou' : 'Proiect', onClose: nav.close, doneLabel: isNew ? 'Creează' : 'Salvează', doneDisabled: !p.name.trim(), onDone: save };

  if (page === 'icon')
    return (
      <Sheet {...sheetProps}>
        <SubPage title="Iconiță sau logo" onBack={() => setPage(null)}>
          <div className="mark-choice">
            <ProjectMark p={p} size={76} />
            <div className="col grow" style={{ gap: 8 }}>
              <button type="button" className="btn primary" onClick={() => fileRef.current?.click()}>
                <Upload size={17} /> {p.image ? 'Schimbă logo / foto' : 'Încarcă logo / foto'}
              </button>
              {(p.image || p.icon !== 'folder') && (
                <button type="button" className="btn" onClick={() => { up({ image: null, icon: 'folder' }); }}>
                  <Folder size={17} /> Folder standard
                </button>
              )}
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                up({ image: await imageToDataUrl(f) });
                nav.toast('Logo adăugat');
              } catch {
                alert('Nu am putut citi imaginea.');
              }
            }}
          />
          <div className="prop-group-title" style={{ marginTop: 18 }}>sau alege o iconiță</div>
          <IconPicker value={p.image ? '' : p.icon} color={p.color} onChange={(icon) => { up({ icon, image: null }); setPage(null); }} />
        </SubPage>
      </Sheet>
    );
  if (page === 'goal')
    return (
      <Sheet {...sheetProps}>
        <SubPage title="Obiectiv" onBack={() => setPage(null)}>
          <OptionList<string | null>
            value={p.goalId}
            onSelect={(goalId) => { up({ goalId }); setPage(null); }}
            options={[{ value: null, label: 'Niciunul', icon: <Ban size={18} />, color: 'var(--text-3)' }, ...goals.map((g) => ({ value: g.id as string | null, label: g.title, icon: <Icon name={g.icon} size={18} />, color: g.color }))]}
          />
        </SubPage>
      </Sheet>
    );

  return (
    <Sheet {...sheetProps}>
      <EntityHead color={p.color} icon={p.icon} image={p.image} name={p.name} placeholder="Nume proiect" autoFocus={isNew} onName={(name) => up({ name })} onColor={(color) => up({ color })} onIconClick={() => setPage('icon')} />
      <div style={{ marginTop: 16 }}><AreaSeg value={p.area} onChange={(area) => up({ area, goalId: null })} /></div>
      <PropGroup title="Detalii">
        <PropRow icon={<Icon name={p.icon} size={16} />} color={p.color} label="Iconiță / logo" value={p.image ? 'Logo personalizat' : 'Schimbă'} muted onClick={() => setPage('icon')} />
        <PropRow icon={goal ? <Icon name={goal.icon} size={16} /> : <Target size={16} />} color={goal ? goal.color : 'linear-gradient(135deg,#34d399,#059669)'} label="Obiectiv" value={goal?.title || 'Niciunul'} muted={!goal} onClick={() => setPage('goal')} />
      </PropGroup>
      <PropGroup title="Descriere">
        <textarea className="textarea bare-area" placeholder="Despre ce e proiectul?" value={p.description} onChange={(e) => up({ description: e.target.value })} />
      </PropGroup>
      <div className="editor-actions">
        <button type="button" className="btn primary block" disabled={!p.name.trim()} onClick={save}>{isNew ? 'Creează proiectul' : 'Salvează'}</button>
        {!isNew && (
          <>
            <button type="button" className="btn block" onClick={() => { actions.saveProject({ ...p, archived: !p.archived }); nav.close(); nav.toast(p.archived ? 'Proiect restaurat' : 'Proiect arhivat'); }}>
              <Archive size={16} /> {p.archived ? 'Restaurează proiectul' : 'Arhivează proiectul'}
            </button>
            <button
              type="button"
              className="btn danger block"
              onClick={() => {
                if (!confirm('Ștergi proiectul?')) return;
                const withTasks = confirm('Ștergi și taskurile proiectului? (Anulează = le păstrezi fără proiect)');
                actions.deleteProject(p.id, withTasks);
                nav.close();
                nav.pop();
                nav.toast('Proiect șters');
              }}
            >
              <Trash2 size={17} /> Șterge proiectul
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ───────── Goal ───────── */
export function GoalEditor({ initial, isNew }: { initial: Goal; isNew: boolean }) {
  const [g, setG] = useState(initial);
  const [page, setPage] = useState<null | 'icon' | 'deadline' | 'start' | 'metric' | 'project'>(null);
  const gProjects = useStore((s) => s.projects.filter((p) => !p.archived));
  const [mDraft, setMDraft] = useState({
    name: initial.metric?.name || '',
    unit: initial.metric?.unit || '',
    start: initial.metric ? String(initial.metric.start) : '',
    target: initial.metric ? String(initial.metric.target) : '',
  });
  const up = (x: Partial<Goal>) => setG((o) => ({ ...o, ...x }));
  const save = () => {
    actions.saveGoal({ ...g, title: g.title.trim() });
    // acțiunile obiectivului apar și în proiectul ales
    if ((g.projectId || null) !== (initial.projectId || null) || g.projectId) actions.linkGoalProject(g.id, g.projectId || null);
    nav.close();
    nav.toast(isNew ? 'Obiectiv creat — adaugă acțiuni!' : 'Salvat');
  };
  const sheetProps = { title: isNew ? 'Obiectiv nou' : 'Obiectiv', onClose: nav.close, doneLabel: isNew ? 'Creează' : 'Salvează', doneDisabled: !g.title.trim(), onDone: save };
  const today = todayKey();

  if (page === 'icon')
    return <Sheet {...sheetProps}><SubPage title="Icon" onBack={() => setPage(null)}><IconPicker value={g.icon} color={g.color} onChange={(icon) => { up({ icon }); setPage(null); }} /></SubPage></Sheet>;
  if (page === 'project')
    return (
      <Sheet {...sheetProps}>
        <SubPage title="Proiect pentru acțiuni" onBack={() => setPage(null)}>
          <div className="wiz-note" style={{ marginTop: 0, marginBottom: 14 }}>
            <FolderSimple size={15} /> Acțiunile obiectivului vor apărea și în acest proiect (inclusiv cele existente fără proiect).
          </div>
          <OptionList<string | null>
            value={g.projectId || null}
            onSelect={(projectId) => { up({ projectId }); setPage(null); }}
            options={[
              { value: null, label: 'Fără proiect', icon: <Ban size={18} />, color: 'var(--text-3)' },
              ...gProjects.map((p) => ({ value: p.id as string | null, label: p.name, hint: p.area === 'work' ? 'Work' : 'Personal', icon: <Icon name={p.icon} size={18} />, color: p.color })),
            ]}
          />
        </SubPage>
      </Sheet>
    );
  if (page === 'start')
    return (
      <Sheet {...sheetProps}>
        <SubPage title="Data de start" onBack={() => setPage(null)}>
          <MiniCalendar value={g.startDate} onChange={(startDate) => { up({ startDate }); setPage(null); }} />
        </SubPage>
      </Sheet>
    );
  if (page === 'metric') {
    const valid = mDraft.name.trim() && mDraft.start !== '' && mDraft.target !== '' && Number(mDraft.start) !== Number(mDraft.target);
    return (
      <Sheet {...sheetProps}>
        <SubPage title="Indicator măsurabil" onBack={() => setPage(null)}>
          <div className="metric-form">
            <div className="row" style={{ gap: 8 }}>
              <input className="input grow" placeholder="Ce măsori?" value={mDraft.name} onChange={(e) => setMDraft({ ...mDraft, name: e.target.value })} />
              <input className="input" style={{ width: 96 }} placeholder="Unitate" value={mDraft.unit} onChange={(e) => setMDraft({ ...mDraft, unit: e.target.value })} />
            </div>
            <div className="metric-range">
              <label><span>Start</span><input inputMode="decimal" type="number" value={mDraft.start} onChange={(e) => setMDraft({ ...mDraft, start: e.target.value })} /></label>
              <ArrowRight size={20} className="faint" />
              <label><span>Țintă</span><input inputMode="decimal" type="number" value={mDraft.target} onChange={(e) => setMDraft({ ...mDraft, target: e.target.value })} /></label>
            </div>
          </div>
          <div className="editor-actions">
            <button
              type="button"
              className="btn primary block"
              disabled={!valid}
              onClick={() => {
                up({ metric: { name: mDraft.name.trim(), unit: mDraft.unit.trim(), start: Number(mDraft.start), target: Number(mDraft.target), log: g.metric?.log || [] } });
                setPage(null);
              }}
            >
              Salvează indicatorul
            </button>
            {g.metric && (
              <button type="button" className="btn danger block" onClick={() => { up({ metric: null }); setPage(null); }}>
                <Trash2 size={16} /> Elimină indicatorul
              </button>
            )}
          </div>
        </SubPage>
      </Sheet>
    );
  }
  if (page === 'deadline')
    return (
      <Sheet {...sheetProps}>
        <SubPage title="Termen limită" onBack={() => setPage(null)}>
          <QuickGrid
            value={g.deadline}
            onSelect={(deadline) => { up({ deadline }); setPage(null); }}
            items={[
              { value: addMonths(today, 1), label: '1 lună', sub: fmtShort(addMonths(today, 1)), icon: <CalendarClock size={20} /> },
              { value: addMonths(today, 3), label: '3 luni', sub: fmtShort(addMonths(today, 3)), icon: <CalendarClock size={20} /> },
              { value: addMonths(today, 6), label: '6 luni', sub: fmtShort(addMonths(today, 6)), icon: <CalendarClock size={20} /> },
              { value: `${new Date().getFullYear()}-12-31`, label: 'Final de an', sub: '31 dec', icon: <CalendarClock size={20} /> },
              { value: null, label: 'Fără termen', icon: <Ban size={20} /> },
            ]}
          />
          <MiniCalendar value={g.deadline} onChange={(deadline) => { up({ deadline }); setPage(null); }} />
        </SubPage>
      </Sheet>
    );

  return (
    <Sheet {...sheetProps}>
      <EntityHead color={g.color} icon={g.icon} name={g.title} placeholder="Ce vrei să atingi?" autoFocus={isNew} onName={(title) => up({ title })} onColor={(color) => up({ color })} onIconClick={() => setPage('icon')} />
      <div style={{ marginTop: 16 }}><AreaSeg value={g.area} onChange={(area) => up({ area })} /></div>
      <PropGroup title="SMART">
        <PropRow icon={<Gauge size={16} />} color="linear-gradient(135deg,#34d399,#059669)" label="Indicator" value={g.metric ? `${g.metric.start} → ${g.metric.target} ${g.metric.unit}` : 'Doar acțiuni'} muted={!g.metric} onClick={() => setPage('metric')} />
        <PropRow icon={<FolderSimple size={16} />} color="#8b5cf6" label="Proiect" value={gProjects.find((p) => p.id === g.projectId)?.name || 'Niciunul'} muted={!g.projectId} onClick={() => setPage('project')} />
        <PropRow icon={<CalendarClock size={16} />} color="linear-gradient(135deg,#60a5fa,#2563eb)" label="Start" value={fmtShort(g.startDate)} onClick={() => setPage('start')} />
        <PropRow icon={<CalendarClock size={16} />} color="linear-gradient(135deg,#fb7185,#e11d48)" label="Termen" value={g.deadline ? fmtShort(g.deadline) : 'Fără termen'} muted={!g.deadline} onClick={() => setPage('deadline')} />
        <PropRow icon={<Icon name={g.icon} size={16} />} color={g.color} label="Icon" value="Schimbă" muted onClick={() => setPage('icon')} />
      </PropGroup>
      <PropGroup title="Cum arată succesul">
        <textarea className="textarea bare-area" placeholder="Descrierea concretă a rezultatului." value={g.description} onChange={(e) => up({ description: e.target.value })} />
      </PropGroup>
      <PropGroup title="De ce contează">
        <textarea className="textarea bare-area" placeholder="Motivația ta — o vei vedea pe pagina obiectivului." value={g.why} onChange={(e) => up({ why: e.target.value })} />
      </PropGroup>
      <PropGroup title="Obstacole & resurse">
        <textarea className="textarea bare-area" placeholder="Ce te-ar putea bloca și de ce ai nevoie." value={g.obstacles} onChange={(e) => up({ obstacles: e.target.value })} />
      </PropGroup>
      <div className="editor-actions">
        <button type="button" className="btn primary block" disabled={!g.title.trim()} onClick={save}>{isNew ? 'Creează obiectivul' : 'Salvează'}</button>
        {!isNew && (
          <>
            <button type="button" className="btn block" onClick={() => { actions.saveGoal({ ...g, archived: !g.archived }); nav.close(); nav.toast(g.archived ? 'Obiectiv restaurat' : 'Obiectiv arhivat'); }}>
              <Archive size={16} /> {g.archived ? 'Restaurează' : 'Arhivează (atins / pe pauză)'}
            </button>
            <button
              type="button"
              className="btn danger block"
              onClick={() => {
                if (!confirm('Ștergi obiectivul? Taskurile rămân, dar fără obiectiv.')) return;
                actions.deleteGoal(g.id);
                nav.close();
                nav.pop();
                nav.toast('Obiectiv șters');
              }}
            >
              <Trash2 size={17} /> Șterge obiectivul
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ───────── Habit ───────── */
const HABIT_ICONS = ['droplet', 'moon', 'footprints', 'pill', 'leaf', 'dumbbell', 'bike', 'book', 'brain', 'utensils', 'apple', 'coffee', 'bed', 'sun', 'heart', 'smile', 'pen', 'music', 'wallet', 'sparkles'];

export function HabitEditor({ initial, isNew }: { initial: Habit; isNew: boolean }) {
  const [h, setH] = useState(initial);
  const [page, setPage] = useState<null | 'icon'>(null);
  const up = (x: Partial<Habit>) => setH((o) => ({ ...o, ...x }));
  const save = () => {
    actions.saveHabit({ ...h, name: h.name.trim() });
    nav.close();
    nav.toast(isNew ? 'Obicei creat' : 'Salvat');
  };
  const sheetProps = { title: isNew ? 'Obicei nou' : 'Obicei', onClose: nav.close, doneLabel: isNew ? 'Creează' : 'Salvează', doneDisabled: !h.name.trim() || !h.days.length, onDone: save };
  if (page === 'icon')
    return <Sheet {...sheetProps}><SubPage title="Icon" onBack={() => setPage(null)}><IconPicker value={h.icon} color={h.color} subset={HABIT_ICONS} onChange={(icon) => { up({ icon }); setPage(null); }} /></SubPage></Sheet>;
  const everyDay = h.days.length === 7;
  return (
    <Sheet {...sheetProps}>
      <EntityHead color={h.color} icon={h.icon} name={h.name} placeholder="Ex: Apă, Meditație, 10k pași" autoFocus={isNew} onName={(name) => up({ name })} onColor={(color) => up({ color })} onIconClick={() => setPage('icon')} />
      {isNew && !h.name && (
        <div className="chips" style={{ marginTop: 12 }}>
          {[['Apă 2L', 'droplet', 4, '#06b6d4'], ['Gym', 'dumbbell', 1, '#f97316'], ['Meditație', 'moon', 1, '#8b5cf6'], ['10k pași', 'footprints', 1, '#10b981'], ['Citit', 'book', 1, '#3b82f6'], ['Vitamine', 'pill', 1, '#f59e0b']].map(([n, i, c, col]) => (
            <button key={n as string} type="button" className="chip" onClick={() => up({ name: n as string, icon: i as string, perDay: c as number, color: col as string })}>
              <Icon name={i as string} size={14} color={col as string} /> {n}
            </button>
          ))}
        </div>
      )}
      <div style={{ marginTop: 16 }}><AreaSeg value={h.area} onChange={(area) => up({ area })} /></div>
      <PropGroup title="Frecvență">
        <div className="prop-row" style={{ cursor: 'default' }}>
          <span className="prop-ico" style={{ background: 'linear-gradient(135deg,#60a5fa,#2563eb)' }}><Repeat2 size={16} /></span>
          <span className="prop-label">Pe zi</span>
          <span className="grow" />
          <div className="stepper">
            <button type="button" onClick={() => up({ perDay: Math.max(1, h.perDay - 1) })} aria-label="Mai puțin"><Minus size={16} /></button>
            <b>{h.perDay}×</b>
            <button type="button" onClick={() => up({ perDay: Math.min(20, h.perDay + 1) })} aria-label="Mai mult"><Plus size={16} /></button>
          </div>
        </div>
        <div className="prop-row" style={{ flexDirection: 'column', alignItems: 'stretch', cursor: 'default' }}>
          <div className="row between">
            <span className="prop-label">Zile active</span>
            <button type="button" className="small" style={{ color: 'var(--accent)' }} onClick={() => up({ days: everyDay ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6] })}>
              {everyDay ? 'Doar L–V' : 'Zilnic'}
            </button>
          </div>
          <div className="wd-pick" style={{ marginTop: 6 }}>
            {WEEKDAYS_MON_FIRST.map((d) => {
              const on = h.days.includes(d);
              return (
                <button key={d} type="button" className={on ? 'on' : ''} onClick={() => up({ days: on ? h.days.filter((x) => x !== d) : [...h.days, d] })}>
                  {WEEKDAYS_SHORT[d]}
                </button>
              );
            })}
          </div>
        </div>
      </PropGroup>
      <div className="editor-actions">
        <button type="button" className="btn primary block" disabled={!h.name.trim() || !h.days.length} onClick={save}>{isNew ? 'Creează obiceiul' : 'Salvează'}</button>
        {!isNew && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              if (!confirm('Ștergi obiceiul și istoricul lui?')) return;
              actions.deleteHabit(h.id);
              nav.close();
              nav.toast('Obicei șters');
            }}
          >
            <Trash2 size={17} /> Șterge obiceiul
          </button>
        )}
      </div>
    </Sheet>
  );
}

/* ───────── Settings ───────── */
export function SettingsSheet() {
  const settings = useStore((s) => s.settings);
  const categories = useStore((s) => s.categories);
  const habits = useStore((s) => s.habits);
  const counts = useStore((s) => ({ t: s.tasks.length, p: s.projects.length, g: s.goals.length }));
  const [name, setName] = useState(settings.name);
  const [newCat, setNewCat] = useState('');
  const [catColor, setCatColor] = useState(COLORS[0]);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportData = async () => {
    const json = JSON.stringify(getState(), null, 2);
    const fname = `kalvin-backup-${todayKey()}.json`;
    const file = new File([json], fname, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Kalvin backup' });
        return;
      }
    } catch {
      /* user cancelled */
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = fname;
    a.click();
  };

  return (
    <Sheet title="Setări" onClose={nav.close} closeLabel="Închide" onDone={() => { actions.updateSettings({ name: name.trim() }); nav.close(); }}>
      <AccountCard />
      <InstallCard />

      <div className="field">
        <label>Temă</label>
        <div className="theme-picker">
          {THEMES.map((t) => (
            <button key={t.id} className={`theme-opt ${settings.theme === t.id ? 'on' : ''}`} onClick={() => actions.setTheme(t.id)}>
              <span className={`theme-prev ${t.id}`}>
                <i /><i /><i />
              </span>
              <span className="row between" style={{ width: '100%' }}>
                <span>
                  <b>{t.name}</b>
                  <span className="tiny faint" style={{ display: 'block' }}>{t.desc}</span>
                </span>
                {settings.theme === t.id && <Check size={17} />}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Kalvin · program și preferințe</label>
        <div className="group">
          <div className="group-row">
            <span className="grow">Program de lucru</span>
            <input type="time" className="bare" style={{ flex: '0 0 auto', color: 'var(--text-2)' }} value={settings.workStart} onChange={(e) => e.target.value && actions.updateSettings({ workStart: e.target.value })} />
            <span className="faint">–</span>
            <input type="time" className="bare" style={{ flex: '0 0 auto', color: 'var(--text-2)' }} value={settings.workEnd} onChange={(e) => e.target.value && actions.updateSettings({ workEnd: e.target.value })} />
          </div>
          <div className="group-row">
            <span className="grow">Pauză de masă</span>
            {settings.lunchStart && settings.lunchEnd ? (
              <>
                <input type="time" className="bare" style={{ flex: '0 0 auto', color: 'var(--text-2)' }} value={settings.lunchStart} onChange={(e) => e.target.value && actions.updateSettings({ lunchStart: e.target.value })} />
                <span className="faint">–</span>
                <input type="time" className="bare" style={{ flex: '0 0 auto', color: 'var(--text-2)' }} value={settings.lunchEnd} onChange={(e) => e.target.value && actions.updateSettings({ lunchEnd: e.target.value })} />
                <button type="button" className="faint" onClick={() => actions.updateSettings({ lunchStart: null, lunchEnd: null })} aria-label="Fără pauză"><X size={15} /></button>
              </>
            ) : (
              <button type="button" className="chip" style={{ padding: '6px 10px' }} onClick={() => actions.updateSettings({ lunchStart: '12:00', lunchEnd: '13:00' })}>Adaugă</button>
            )}
          </div>
          <div className="group-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <span className="small muted">Zile de lucru (în rest Kalvin se odihnește)</span>
            <div className="wd-pick" style={{ marginTop: 6 }}>
              {WEEKDAYS_MON_FIRST.map((d) => {
                const on = settings.workDays.includes(d);
                return (
                  <button key={d} type="button" className={on ? 'on' : ''} onClick={() => actions.updateSettings({ workDays: on ? settings.workDays.filter((x) => x !== d) : [...settings.workDays, d] })}>
                    {WEEKDAYS_SHORT[d]}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="group-row">
            <span className="grow">Avertizare termene</span>
            <select className="bare" style={{ background: 'none', border: 0, color: 'var(--text-2)' }} value={settings.warnHours} onChange={(e) => actions.updateSettings({ warnHours: +e.target.value })}>
              {[6, 12, 24, 48, 72].map((h) => <option key={h} value={h}>cu {h}h înainte</option>)}
            </select>
          </div>
          <div className="group-row">
            <span className="grow">Concediu până la</span>
            {settings.vacationUntil && <button type="button" className="faint" onClick={() => actions.updateSettings({ vacationUntil: null })} aria-label="Anulează concediul"><X size={15} /></button>}
            <input type="date" className="bare" style={{ flex: '0 0 auto', color: 'var(--text-2)' }} value={settings.vacationUntil || ''} min={todayKey()} onChange={(e) => actions.updateSettings({ vacationUntil: e.target.value || null })} />
          </div>
          <div className="group-row">
            <span className="grow">{settings.breakUntil && settings.breakUntil > Date.now() ? `Pauză până la ${new Date(settings.breakUntil).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}` : 'Ia o pauză'}</span>
            {settings.breakUntil && settings.breakUntil > Date.now() ? (
              <button type="button" className="chip on" onClick={() => actions.updateSettings({ breakUntil: null })}>Încheie</button>
            ) : (
              [15, 30, 60].map((m) => (
                <button key={m} type="button" className="chip" style={{ padding: '6px 10px' }} onClick={() => { actions.updateSettings({ breakUntil: Date.now() + m * 60000 }); nav.toast(`Pauză ${m} min ☕`); }}>{m}m</button>
              ))
            )}
          </div>
          <div className="group-row">
            <span className="grow">Kalvin plutitor</span>
            <select className="bare" style={{ background: 'none', border: 0, color: 'var(--text-2)' }} value={settings.mascot} onChange={(e) => actions.updateSettings({ mascot: e.target.value as 'right' | 'left' | 'hidden' })}>
              <option value="right">Dreapta</option>
              <option value="left">Stânga</option>
              <option value="hidden">Ascuns</option>
            </select>
          </div>
        </div>
      </div>

      <div className="field">
        <label>Numele tău</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cum să-ți spun?" />
      </div>

      <div className="field">
        <label>Timeline</label>
        <div className="group">
          <div className="group-row">
            <span className="grow">Începe la</span>
            <select className="bare" style={{ background: 'none', border: 0, color: 'var(--text-2)' }} value={settings.dayStart} onChange={(e) => actions.updateSettings({ dayStart: +e.target.value })}>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>)}
            </select>
          </div>
          <div className="group-row">
            <span className="grow">Se termină la</span>
            <select className="bare" style={{ background: 'none', border: 0, color: 'var(--text-2)' }} value={settings.dayEnd} onChange={(e) => actions.updateSettings({ dayEnd: +e.target.value })}>
              {Array.from({ length: 12 }, (_, i) => i + 13).map((h) => <option key={h} value={h}>{String(h % 24).padStart(2, '0')}:00</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="field">
        <label>Obiceiuri zilnice</label>
        <div className="group">
          {habits.map((h) => (
            <button key={h.id} className="group-row" onClick={() => nav.open({ kind: 'habit', habit: h, isNew: false })}>
              <span className="lead" style={{ background: h.color }}><Icon name={h.icon} size={16} /></span>
              <span className="grow">{h.name}</span>
              <span className="val">{h.perDay}×/zi</span>
            </button>
          ))}
          <button className="group-row" style={{ color: 'var(--accent)' }} onClick={() => nav.open({ kind: 'habit', habit: { ...habitTemplate() }, isNew: true })}>
            <span className="lead" style={{ background: 'rgba(139,123,255,0.15)' }}><Plus size={16} /></span>
            Obicei nou
          </button>
        </div>
      </div>

      <div className="field">
        <label>Taguri și subtaguri</label>
        <div className="group">
          {categories.filter((c) => !c.parentId).flatMap((r) => [r, ...categories.filter((c) => c.parentId === r.id)]).map((c) => (
            <div key={c.id} className={`group-row ${c.parentId ? 'tag-child' : ''}`}>
              <span className="lead" style={{ background: c.color, width: c.parentId ? 22 : undefined, height: c.parentId ? 22 : undefined }}>{c.parentId ? null : <Icon name={c.icon} size={16} />}</span>
              <input id={`tagname-${c.id}`} className="bare" value={c.name} onChange={(e) => actions.saveCategory({ ...c, name: e.target.value })} />
              {!c.parentId && (
                <button
                  className="faint small"
                  onClick={() => {
                    const id = uid();
                    actions.saveCategory({ id, name: 'Subtag nou', color: COLORS[(categories.length + 2) % COLORS.length], icon: 'tag', parentId: c.id });
                    window.setTimeout(() => (document.getElementById(`tagname-${id}`) as HTMLInputElement | null)?.select(), 60);
                  }}
                >
                  + subtag
                </button>
              )}
              <button className="faint" onClick={() => confirm(c.parentId ? `Ștergi subtagul „${c.name}"?` : `Ștergi tagul „${c.name}" și subtagurile lui?`) && actions.deleteCategory(c.id)}><X size={17} /></button>
            </div>
          ))}
          <form
            className="group-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCat.trim()) return;
              actions.saveCategory({ id: uid(), name: newCat.trim(), color: catColor, icon: 'tag', parentId: null });
              setNewCat('');
              setCatColor(COLORS[(COLORS.indexOf(catColor) + 1) % COLORS.length]);
            }}
          >
            <button type="button" className="lead" style={{ background: catColor }} onClick={() => setCatColor(COLORS[(COLORS.indexOf(catColor) + 1) % COLORS.length])}>
              <Plus size={16} />
            </button>
            <input className="bare" placeholder="Tag nou (ex: Necesități, Social media)" value={newCat} onChange={(e) => setNewCat(e.target.value)} enterKeyHint="done" />
            {newCat.trim() && <button type="submit" className="tp-save">Adaugă</button>}
          </form>
        </div>
      </div>

      <div className="field">
        <label>Ghid</label>
        <div className="group">
          <button className="group-row" onClick={() => { nav.close(); actions.updateSettings({ onboarded: false, onboardStep: 0 }); }}>
            <span className="lead" style={{ background: 'linear-gradient(135deg,#a78bfa,#7c3aed)' }}><Sparkles size={16} color="#fff" /></span>
            <span className="grow">Refă configurarea și turul aplicației</span>
          </button>
        </div>
      </div>

      <div className="field">
        <label>Date · {counts.t} taskuri · {counts.p} proiecte · {counts.g} obiective</label>
        <div className="group">
          <button className="group-row" onClick={exportData}>
            <span className="lead" style={{ background: 'linear-gradient(135deg,#34d399,#059669)' }}><Download size={16} /></span>
            <span className="grow">Exportă backup (JSON)</span>
          </button>
          <button className="group-row" onClick={() => fileRef.current?.click()}>
            <span className="lead" style={{ background: 'linear-gradient(135deg,#60a5fa,#2563eb)' }}><Upload size={16} /></span>
            <span className="grow">Importă backup</span>
          </button>
          <button className="group-row" style={{ color: 'var(--bad)' }} onClick={() => { if (confirm('Ștergi TOATE datele din cont? Acțiunea e ireversibilă.')) { actions.reset(); nav.close(); } }}>
            <span className="lead" style={{ background: 'linear-gradient(135deg,#fb7185,#e11d48)' }}><RotateCcw size={16} color="#fff" /></span>
            <span className="grow">Șterge toate datele</span>
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              actions.importState(await f.text());
              nav.close();
              nav.toast('Backup importat');
            } catch {
              alert('Fișierul nu e un backup Kalvin valid.');
            }
            e.target.value = '';
          }}
        />
      </div>
      <p className="tiny faint" style={{ textAlign: 'center', lineHeight: 1.5 }}>
        Kalvin 2.0 · Datele sunt salvate în contul tău și sincronizate în timp real.<br />Scurtături desktop: N task nou · 1–5 secțiuni · Esc închide
      </p>
    </Sheet>
  );
}

function habitTemplate(): Habit {
  return { id: uid(), name: '', icon: 'sparkles', color: COLORS[4], area: 'personal', perDay: 1, days: [0, 1, 2, 3, 4, 5, 6], log: {}, archived: false, createdAt: Date.now() };
}

export const THEMES: { id: ThemeId; name: string; desc: string }[] = [
  { id: 'glass', name: 'Aurora Glass', desc: 'Întunecat, sticlă, futurist' },
  { id: 'clean', name: 'Clean Light', desc: 'Luminos, alb și verde, minimal' },
];

function AccountCard() {
  const user = useSession((s) => s.user);
  const sync = useSession((s) => s.sync);
  const name = useStore((s) => s.settings.name);
  if (!cloudEnabled || !user) return null;
  const providerLabel = user.provider === 'google.com' ? 'Google' : user.provider === 'apple.com' ? 'Apple' : 'Email';
  return (
    <div className="glass card row" style={{ gap: 14 }}>
      <Avatar size={48} />
      <div className="grow" style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 650 }} className="ellipsis">{name || user.name || 'Contul meu'}</div>
        <div className="small muted ellipsis">{user.email} · {providerLabel}</div>
        <div className="tiny faint row" style={{ gap: 4, marginTop: 4 }}><SyncBadge sync={sync} /></div>
      </div>
      <button
        className="icon-btn"
        aria-label="Deconectare"
        onClick={async () => {
          if (!confirm('Te deconectezi de pe acest dispozitiv?')) return;
          nav.close();
          await authApi.signOut();
        }}
      >
        <LogOut size={18} />
      </button>
    </div>
  );
}
