import { useState } from 'react';
import { Ban, Check, Plus, Tag as TagIcon } from './icons';
import { Category } from '../types';
import { actions, COLORS, uid, useStore } from '../store';
import { haptic } from '../ui';
import { Icon } from './Icon';

/** Eticheta completă: „Social media › Video” */
export function tagPath(c: Category | undefined, all: Category[]): string {
  if (!c) return '';
  const parent = c.parentId ? all.find((x) => x.id === c.parentId) : undefined;
  return parent ? `${parent.name} › ${c.name}` : c.name;
}

/** Tagul principal (rădăcina) al unui tag */
export function rootTag(id: string | null, all: Category[]): Category | undefined {
  const c = all.find((x) => x.id === id);
  if (!c) return undefined;
  return c.parentId ? all.find((x) => x.id === c.parentId) || c : c;
}

export const SOCIAL_TEMPLATE: [string, string, string][] = [
  ['Planificare', 'calendar', '#60a5fa'],
  ['Grafică', 'palette', '#ec4899'],
  ['Video', 'camera', '#f97316'],
  ['Texte', 'pen', '#a78bfa'],
];

export function addSocialTemplate() {
  const id = uid();
  actions.saveCategory({ id, name: 'Social media', color: '#ec4899', icon: 'megaphone', parentId: null });
  for (const [n, i, c] of SOCIAL_TEMPLATE) actions.saveCategory({ id: uid(), name: n, icon: i, color: c, parentId: id });
}

/** Selector de taguri pe două niveluri, cu creare de taguri și subtaguri pe loc */
export function TagPicker({ value, onSelect }: { value: string | null; onSelect: (id: string | null) => void }) {
  const cats = useStore((s) => s.categories);
  const roots = cats.filter((c) => !c.parentId);
  const [newRoot, setNewRoot] = useState('');
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [newChild, setNewChild] = useState('');
  const pick = (id: string | null) => {
    haptic();
    onSelect(id);
  };
  /** creează tagul imediat (Enter, butonul Adaugă sau ieșirea din câmp) */
  const addRoot = (stay: boolean) => {
    const name = newRoot.trim();
    if (!name) return;
    const exists = roots.find((r) => r.name.toLowerCase() === name.toLowerCase());
    const id = exists?.id || uid();
    if (!exists) actions.saveCategory({ id, name, color: COLORS[(roots.length * 3) % COLORS.length], icon: 'tag', parentId: null });
    setNewRoot('');
    if (!stay) pick(id);
  };
  const addChild = (parentId: string, n: number) => {
    const name = newChild.trim();
    if (!name) return;
    const id = uid();
    actions.saveCategory({ id, name, color: COLORS[(n + 3) % COLORS.length], icon: 'tag', parentId });
    setNewChild('');
    setAddingTo(null);
    pick(id);
  };
  return (
    <div className="tagpick">
      <button type="button" className={`tp-row ${value === null ? 'on' : ''}`} onClick={() => pick(null)}>
        <span className="tp-ico" style={{ color: 'var(--text-3)' }}><Ban size={17} /></span>
        <span className="grow">Fără tag</span>
        {value === null && <Check size={17} className="opt-check" />}
      </button>
      {roots.map((r) => {
        const kids = cats.filter((c) => c.parentId === r.id);
        return (
          <div key={r.id} className="tp-group" style={{ ['--tg' as string]: r.color }}>
            <button type="button" className={`tp-row root ${value === r.id ? 'on' : ''}`} onClick={() => pick(r.id)}>
              <span className="tp-ico"><Icon name={r.icon} size={17} /></span>
              <span className="grow">{r.name}</span>
              {kids.length > 0 && <span className="tp-count">{kids.length}</span>}
              {value === r.id && <Check size={17} className="opt-check" />}
            </button>
            {kids.map((k) => (
              <button key={k.id} type="button" className={`tp-row child ${value === k.id ? 'on' : ''}`} onClick={() => pick(k.id)} style={{ ['--tg' as string]: k.color }}>
                <span className="tp-dot" />
                <span className="grow">{k.name}</span>
                {value === k.id && <Check size={16} className="opt-check" />}
              </button>
            ))}
            {addingTo === r.id ? (
              <form
                className="tp-add child"
                onSubmit={(e) => {
                  e.preventDefault();
                  addChild(r.id, kids.length);
                }}
              >
                <Plus size={15} />
                <input autoFocus placeholder={`Subtag nou în ${r.name}…`} value={newChild} enterKeyHint="done" onChange={(e) => setNewChild(e.target.value)} onBlur={() => (newChild.trim() ? addChild(r.id, kids.length) : setAddingTo(null))} />
                <button type="submit" className="tp-save" disabled={!newChild.trim()}>Adaugă</button>
              </form>
            ) : (
              <button type="button" className="tp-addbtn" onClick={() => { setAddingTo(r.id); setNewChild(''); }}>
                <Plus size={13} /> subtag
              </button>
            )}
          </div>
        );
      })}
      <form
        className="tp-add"
        onSubmit={(e) => {
          e.preventDefault();
          addRoot(false);
        }}
      >
        <TagIcon size={16} />
        <input placeholder="Tag nou (ex: Necesități, Social media)…" value={newRoot} enterKeyHint="done" onChange={(e) => setNewRoot(e.target.value)} onBlur={() => newRoot.trim() && addRoot(true)} />
        <button type="submit" className="tp-save" disabled={!newRoot.trim()}>Adaugă</button>
      </form>
      {!roots.some((r) => r.name.toLowerCase() === 'social media') && (
        <button type="button" className="btn block" style={{ marginTop: 12 }} onClick={() => addSocialTemplate()}>
          <Plus size={15} /> Adaugă setul „Social media” (Planificare · Grafică · Video · Texte)
        </button>
      )}
    </div>
  );
}
