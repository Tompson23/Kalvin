import { useState } from 'react';
import { ArrowUp, Ban, Plus, SlidersHorizontal, Sun, Sunrise } from './icons';
import { Area, GoalRole, Status, Task } from '../types';
import { actions, newTask } from '../store';
import { addDays, todayKey } from '../date';
import { haptic, nav } from '../ui';

type When = 'today' | 'tomorrow' | 'none';
const WHEN: { v: When; l: string; i: typeof Sun }[] = [
  { v: 'today', l: 'Azi', i: Sun },
  { v: 'tomorrow', l: 'Mâine', i: Sunrise },
  { v: 'none', l: 'Fără dată', i: Ban },
];

/**
 * Adăugare rapidă — aceeași peste tot (Dashboard, proiecte, obiective, inbox, board).
 * Enter = salvează cu contextul locului (proiect / obiectiv / status), butonul ⚙ = editorul complet.
 */
export function QuickAdd({
  area, projectId = null, goalId = null, goalRole, status, when: initialWhen = 'today', placeholder, toast = true, extra,
}: {
  extra?: Partial<Task>;
  area: Area;
  projectId?: string | null;
  goalId?: string | null;
  goalRole?: GoalRole;
  status?: Status;
  when?: When;
  placeholder?: string;
  toast?: boolean;
}) {
  const [v, setV] = useState('');
  const [when, setWhen] = useState<When>(initialWhen);
  const date = when === 'today' ? todayKey() : when === 'tomorrow' ? addDays(todayKey(), 1) : null;
  const ctx = () => ({ title: v.trim(), date, area, projectId, goalId, ...(goalRole ? { goalRole } : {}), ...(status ? { status } : {}), ...(extra || {}) });
  const W = WHEN.find((x) => x.v === when)!;
  return (
    <form
      className="quick-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        haptic(10);
        actions.saveTask(newTask(ctx()));
        setV('');
        if (toast) nav.toast(`Task adăugat · ${W.l.toLowerCase()} ✓`);
      }}
    >
      <Plus size={18} color="var(--text-3)" />
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder || 'Task nou…'} enterKeyHint="done" />
      <button
        type="button"
        className={`qa-when w-${when}`}
        aria-label={`Data: ${W.l}. Schimbă`}
        title="Schimbă data"
        onClick={() => {
          haptic();
          setWhen(WHEN[(WHEN.findIndex((x) => x.v === when) + 1) % WHEN.length].v);
        }}
      >
        <W.i size={14} /> {W.l}
      </button>
      <button
        type="button"
        className="qa-more"
        aria-label="Detalii"
        title="Editor complet"
        onClick={() => {
          nav.open({ kind: 'task', isNew: true, task: newTask(ctx()) });
          setV('');
        }}
      >
        <SlidersHorizontal size={18} />
      </button>
      <button type="submit" className="qa-btn" disabled={!v.trim()} aria-label="Adaugă">
        <ArrowUp size={18} strokeWidth={2.6} />
      </button>
    </form>
  );
}
