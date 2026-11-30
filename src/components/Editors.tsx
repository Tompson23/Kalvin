import { useRef, useState } from 'react';
import { Briefcase, Check, Download, LogOut, Minus, Plus, RotateCcw, Sparkles, Trash2, Upload, User, X } from 'lucide-react';
import { ThemeId } from '../types';
import { useSession } from '../sync';
import { authApi, cloudEnabled } from '../firebase';
import { Avatar, SyncBadge } from './Avatar';
import { Area, Goal, Habit, Project } from '../types';
import { actions, COLORS, getState, uid, useStore } from '../store';
import { WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT, todayKey } from '../date';
import { nav } from '../ui';
import { Segmented, Sheet, Swatches } from './ui';
import { ICONS, Icon } from './Icon';

function AreaSeg({ value, onChange }: { value: Area; onChange: (a: Area) => void }) {
  return (
    <Segmented
      value={value}
      onChange={onChange}
      options={[
        { value: 'work', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><Briefcase size={15} /> Work</span> },
        { value: 'personal', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><User size={15} /> Personal</span> },
      ]}
    />
  );
}

function IconPicker({ value, onChange, subset }: { value: string; onChange: (i: string) => void; subset?: string[] }) {
  const names = subset || Object.keys(ICONS);
  return (
    <div className="icons">
      {names.map((n) => (
        <button key={n} className={n === value ? 'on' : ''} onClick={() => onChange(n)}>
          <Icon name={n} size={19} />
        </button>
      ))}
    </div>
  );
}

/* ───────── Project ───────── */
export function ProjectEditor({ initial, isNew }: { initial: Project; isNew: boolean }) {
  const [p, setP] = useState(initial);
  const goals = useStore((s) => s.goals.filter((g) => !g.archived && g.area === p.area));
  const up = (x: Partial<Project>) => setP((o) => ({ ...o, ...x }));
  return (
    <Sheet
      title={isNew ? 'Proiect nou' : 'Editează proiect'}
      onClose={nav.close}
      doneLabel={isNew ? 'Creează' : 'Salvează'}
      doneDisabled={!p.name.trim()}
      onDone={() => {
        actions.saveProject({ ...p, name: p.name.trim() });
        nav.close();
        nav.toast(isNew ? 'Proiect creat' : 'Salvat');
      }}
    >
      <input className="title-input" placeholder="Nume proiect" value={p.name} autoFocus={isNew} onChange={(e) => up({ name: e.target.value })} />
      <div className="field"><AreaSeg value={p.area} onChange={(area) => up({ area, goalId: null })} /></div>
      <div className="field">
        <label>Descriere</label>
        <textarea className="textarea" style={{ minHeight: 64 }} placeholder="Despre ce e proiectul?" value={p.description} onChange={(e) => up({ description: e.target.value })} />
      </div>
      <div className="field">
        <label>Contribuie la obiectivul</label>
        <div className="chips">
          <button className={`chip ${!p.goalId ? 'on' : ''}`} onClick={() => up({ goalId: null })}>Niciunul</button>
          {goals.map((g) => (
            <button key={g.id} className={`chip ${p.goalId === g.id ? 'on' : ''}`} onClick={() => up({ goalId: g.id })}>
              <Icon name={g.icon} size={14} color={p.goalId === g.id ? 'currentColor' : g.color} /> {g.title}
            </button>
          ))}
        </div>
      </div>
      <div className="field"><label>Culoare</label><Swatches colors={COLORS} value={p.color} onChange={(color) => up({ color })} /></div>
      <div className="field"><label>Icon</label><IconPicker value={p.icon} onChange={(icon) => up({ icon })} /></div>
      {!isNew && (
        <div className="col" style={{ gap: 10, marginTop: 10 }}>
          <button className="btn block" onClick={() => { actions.saveProject({ ...p, archived: !p.archived }); nav.close(); nav.toast(p.archived ? 'Proiect restaurat' : 'Proiect arhivat'); }}>
            {p.archived ? 'Restaurează proiectul' : 'Arhivează proiectul'}
          </button>
          <button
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
            <Trash2 size={17} /> Șterge proiect
          </button>
        </div>
      )}
    </Sheet>
  );
}

/* ───────── Goal ───────── */
export function GoalEditor({ initial, isNew }: { initial: Goal; isNew: boolean }) {
  const [g, setG] = useState(initial);
  const up = (x: Partial<Goal>) => setG((o) => ({ ...o, ...x }));
  return (
    <Sheet
      title={isNew ? 'Obiectiv nou' : 'Editează obiectiv'}
      onClose={nav.close}
      doneLabel={isNew ? 'Creează' : 'Salvează'}
      doneDisabled={!g.title.trim()}
      onDone={() => {
        actions.saveGoal({ ...g, title: g.title.trim() });
        nav.close();
        nav.toast(isNew ? 'Obiectiv creat — adaugă acțiuni!' : 'Salvat');
      }}
    >
      <input className="title-input" placeholder="Ce vrei să atingi?" value={g.title} autoFocus={isNew} onChange={(e) => up({ title: e.target.value })} />
      <div className="field"><AreaSeg value={g.area} onChange={(area) => up({ area })} /></div>
      <div className="field">
        <label>De ce contează</label>
        <textarea className="textarea" style={{ minHeight: 64 }} placeholder="Motivația ta…" value={g.why} onChange={(e) => up({ why: e.target.value })} />
      </div>
      <div className="field">
        <label>Termen limită</label>
        <div className="row">
          <input type="date" className="input" value={g.deadline || ''} min={todayKey()} onChange={(e) => up({ deadline: e.target.value || null })} />
          {g.deadline && <button className="icon-btn" onClick={() => up({ deadline: null })}><X size={16} /></button>}
        </div>
      </div>
      <div className="field"><label>Culoare</label><Swatches colors={COLORS} value={g.color} onChange={(color) => up({ color })} /></div>
      <div className="field"><label>Icon</label><IconPicker value={g.icon} onChange={(icon) => up({ icon })} /></div>
      {!isNew && (
        <div className="col" style={{ gap: 10, marginTop: 10 }}>
          <button className="btn block" onClick={() => { actions.saveGoal({ ...g, archived: !g.archived }); nav.close(); nav.toast(g.archived ? 'Obiectiv restaurat' : 'Obiectiv arhivat'); }}>
            {g.archived ? 'Restaurează' : 'Arhivează (atins / pus pe pauză)'}
          </button>
          <button
            className="btn danger block"
            onClick={() => {
              if (!confirm('Ștergi obiectivul? Taskurile rămân, dar fără obiectiv.')) return;
              actions.deleteGoal(g.id);
              nav.close();
              nav.pop();
              nav.toast('Obiectiv șters');
            }}
          >
            <Trash2 size={17} /> Șterge obiectiv
          </button>
        </div>
      )}
    </Sheet>
  );
}

/* ───────── Habit ───────── */
const HABIT_ICONS = ['droplet', 'moon', 'footprints', 'pill', 'leaf', 'dumbbell', 'bike', 'book', 'brain', 'utensils', 'apple', 'coffee', 'bed', 'sun', 'heart', 'smile', 'pen', 'music', 'wallet', 'sparkles'];

export function HabitEditor({ initial, isNew }: { initial: Habit; isNew: boolean }) {
  const [h, setH] = useState(initial);
  const up = (x: Partial<Habit>) => setH((o) => ({ ...o, ...x }));
  return (
    <Sheet
      title={isNew ? 'Obicei nou' : 'Editează obicei'}
      onClose={nav.close}
      doneLabel={isNew ? 'Creează' : 'Salvează'}
      doneDisabled={!h.name.trim() || !h.days.length}
      onDone={() => {
        actions.saveHabit({ ...h, name: h.name.trim() });
        nav.close();
        nav.toast(isNew ? 'Obicei creat' : 'Salvat');
      }}
    >
      <input className="title-input" placeholder="Ex: Apă, Meditație, 10k pași" value={h.name} autoFocus={isNew} onChange={(e) => up({ name: e.target.value })} />
      <div className="field"><AreaSeg value={h.area} onChange={(area) => up({ area })} /></div>
      <div className="field">
        <label>De câte ori pe zi</label>
        <div className="row glass" style={{ padding: 8, borderRadius: 18, justifyContent: 'space-between' }}>
          <button className="icon-btn" onClick={() => up({ perDay: Math.max(1, h.perDay - 1) })}><Minus size={18} /></button>
          <span className="mid-num">{h.perDay}×</span>
          <button className="icon-btn" onClick={() => up({ perDay: Math.min(20, h.perDay + 1) })}><Plus size={18} /></button>
        </div>
      </div>
      <div className="field">
        <label>Zile active</label>
        <div className="row" style={{ gap: 6 }}>
          {WEEKDAYS_MON_FIRST.map((d) => {
            const on = h.days.includes(d);
            return (
              <button key={d} className={`chip ${on ? 'on' : ''}`} style={{ flex: 1, justifyContent: 'center', padding: '9px 0' }} onClick={() => up({ days: on ? h.days.filter((x) => x !== d) : [...h.days, d] })}>
                {WEEKDAYS_SHORT[d]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="field"><label>Culoare</label><Swatches colors={COLORS} value={h.color} onChange={(color) => up({ color })} /></div>
      <div className="field"><label>Icon</label><IconPicker value={h.icon} onChange={(icon) => up({ icon })} subset={HABIT_ICONS} /></div>
      {!isNew && (
        <button
          className="btn danger block"
          onClick={() => {
            if (!confirm('Ștergi obiceiul și istoricul lui?')) return;
            actions.deleteHabit(h.id);
            nav.close();
            nav.toast('Obicei șters');
          }}
        >
          <Trash2 size={17} /> Șterge obicei
        </button>
      )}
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
        <label>Categorii</label>
        <div className="group">
          {categories.map((c) => (
            <div key={c.id} className="group-row">
              <span className="lead" style={{ background: c.color }}><Icon name={c.icon} size={16} /></span>
              <input className="bare" value={c.name} onChange={(e) => actions.saveCategory({ ...c, name: e.target.value })} />
              <button className="faint" onClick={() => confirm(`Ștergi categoria „${c.name}"?`) && actions.deleteCategory(c.id)}><X size={17} /></button>
            </div>
          ))}
          <form
            className="group-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCat.trim()) return;
              actions.saveCategory({ id: uid(), name: newCat.trim(), color: catColor, icon: 'sparkles' });
              setNewCat('');
              setCatColor(COLORS[(COLORS.indexOf(catColor) + 1) % COLORS.length]);
            }}
          >
            <button type="button" className="lead" style={{ background: catColor }} onClick={() => setCatColor(COLORS[(COLORS.indexOf(catColor) + 1) % COLORS.length])}>
              <Plus size={16} />
            </button>
            <input className="bare" placeholder="Categorie nouă (ex: Familie)" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          </form>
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
          <button className="group-row" onClick={() => { if (confirm('Înlocuiești datele actuale cu date demo?')) { actions.loadDemo(settings.name || name); nav.close(); nav.toast('Date demo încărcate'); } }}>
            <span className="lead" style={{ background: 'linear-gradient(135deg,#a78bfa,#7c3aed)' }}><Sparkles size={16} /></span>
            <span className="grow">Încarcă date demo</span>
          </button>
          <button className="group-row" style={{ color: 'var(--bad)' }} onClick={() => { if (confirm('Ștergi TOATE datele? Acțiunea e ireversibilă.')) { actions.reset(); nav.close(); } }}>
            <span className="lead" style={{ background: 'linear-gradient(135deg,#fb7185,#e11d48)' }}><RotateCcw size={16} color="#fff" /></span>
            <span className="grow">Resetează tot</span>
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
        Kalvin 2.0 · {cloudEnabled ? 'Datele sunt salvate în contul tău și sincronizate în timp real.' : 'Datele sunt salvate local, pe acest dispozitiv.'}<br />Scurtături desktop: N task nou · 1–5 secțiuni · Esc închide
      </p>
    </Sheet>
  );
}

function habitTemplate(): Habit {
  return { id: uid(), name: '', icon: 'sparkles', color: COLORS[4], area: 'personal', perDay: 1, days: [0, 1, 2, 3, 4, 5, 6], log: {}, archived: false, createdAt: Date.now() };
}

const THEMES: { id: ThemeId; name: string; desc: string }[] = [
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
