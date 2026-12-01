import { ReactNode, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from './icons';
import { addMonths, fmtMonth, fromKey, monthGrid, todayKey, WEEKDAYS_MON_FIRST, WEEKDAYS_SHORT } from '../date';
import { haptic } from '../ui';

/** Rând de proprietate în stil iOS: icon colorat · etichetă · valoare · › */
export function PropRow({
  icon, color, label, value, onClick, muted, trailing,
}: { icon: ReactNode; color: string; label: string; value?: ReactNode; onClick?: () => void; muted?: boolean; trailing?: ReactNode }) {
  return (
    <button type="button" className="prop-row" onClick={() => { haptic(); onClick?.(); }}>
      <span className="prop-ico" style={{ ['--pc' as string]: baseColor(color) }}>{icon}</span>
      <span className="prop-label">{label}</span>
      <span className={`prop-value ${muted ? 'muted-v' : ''}`}>{value}</span>
      {trailing ?? (onClick && <ChevronRight size={16} className="prop-chev" />)}
    </button>
  );
}

export function PropGroup({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <div className="prop-group-wrap">
      {title && <div className="prop-group-title">{title}</div>}
      <div className="prop-group">{children}</div>
    </div>
  );
}

/** Sub-pagină în interiorul unui sheet (navigare tip iOS) */
export function SubPage({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="subpage">
      <div className="subpage-head">
        <button type="button" className="subpage-back" onClick={onBack}>
          <ChevronLeft size={20} /> Înapoi
        </button>
        <b>{title}</b>
        <span style={{ width: 72 }} />
      </div>
      <div className="subpage-body">{children}</div>
    </div>
  );
}

export interface Option<T> {
  value: T;
  label: string;
  icon?: ReactNode;
  color?: string;
  hint?: string;
}

/** Listă de opțiuni cu bifă — selectează și se întoarce */
export function OptionList<T>({ options, value, onSelect }: { options: Option<T>[]; value: T; onSelect: (v: T) => void }) {
  return (
    <div className="prop-group">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            type="button"
            key={i}
            className={`opt-row ${on ? 'on' : ''}`}
            onClick={() => {
              haptic();
              onSelect(o.value);
            }}
          >
            {o.icon && (
              <span className="opt-ico" style={{ color: o.color }}>
                {o.icon}
              </span>
            )}
            <span className="grow">
              <span className="opt-label">{o.label}</span>
              {o.hint && <span className="opt-hint">{o.hint}</span>}
            </span>
            {on && <Check size={18} className="opt-check" />}
          </button>
        );
      })}
    </div>
  );
}

/** Calendar compact pentru alegerea unei date */
export function MiniCalendar({ value, onChange }: { value: string | null; onChange: (k: string) => void }) {
  const [view, setView] = useState(value || todayKey());
  const today = todayKey();
  const month = fromKey(view).getMonth();
  return (
    <div className="mini-cal">
      <div className="mini-cal-head">
        <button type="button" className="icon-btn sm" onClick={() => setView(addMonths(view, -1))}><ChevronLeft size={16} /></button>
        <b style={{ textTransform: 'capitalize' }}>{fmtMonth(view)}</b>
        <button type="button" className="icon-btn sm" onClick={() => setView(addMonths(view, 1))}><ChevronRight size={16} /></button>
      </div>
      <div className="mini-cal-grid head">
        {WEEKDAYS_MON_FIRST.map((d) => <span key={d}>{WEEKDAYS_SHORT[d]}</span>)}
      </div>
      <div className="mini-cal-grid">
        {monthGrid(view).map((k) => (
          <button
            type="button"
            key={k}
            className={`${fromKey(k).getMonth() !== month ? 'out' : ''} ${k === today ? 'today' : ''} ${k === value ? 'on' : ''}`}
            onClick={() => {
              haptic();
              onChange(k);
            }}
          >
            {fromKey(k).getDate()}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Opțiuni rapide afișate ca grilă de carduri mici */
export function QuickGrid<T>({ items, value, onSelect }: { items: { value: T; label: string; sub?: string; icon: ReactNode }[]; value: T; onSelect: (v: T) => void }) {
  return (
    <div className="quick-grid">
      {items.map((it, i) => (
        <button type="button" key={i} className={`quick-item ${it.value === value ? 'on' : ''}`} onClick={() => { haptic(); onSelect(it.value); }}>
          {it.icon}
          <span>{it.label}</span>
          {it.sub && <small>{it.sub}</small>}
        </button>
      ))}
    </div>
  );
}

/** Extrage culoarea de bază dintr-un gradient sau o întoarce ca atare */
function baseColor(c: string) {
  const m = c.match(/#[0-9a-fA-F]{6}/);
  return m ? m[0] : c;
}
