import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check as CheckIcon } from 'lucide-react';
import { haptic } from '../ui';

/* ───────── Checkbox ───────── */
export function Check({ on, color = '#8b7bff', onToggle, size }: { on: boolean; color?: string; onToggle: () => void; size?: number }) {
  const [pop, setPop] = useState(false);
  return (
    <button
      className={`check ${on ? 'on' : ''} ${pop ? 'pop' : ''}`}
      style={{
        color,
        background: on ? `linear-gradient(135deg, ${color}, ${shade(color, 30)})` : undefined,
        boxShadow: on ? `0 4px 14px -4px ${color}` : undefined,
        width: size,
        height: size,
      }}
      onClick={(e) => {
        e.stopPropagation();
        haptic(10);
        if (!on) {
          setPop(true);
          setTimeout(() => setPop(false), 500);
        }
        onToggle();
      }}
      aria-label={on ? 'Debifează' : 'Bifează'}
    >
      <CheckIcon size={size ? size * 0.6 : 15} strokeWidth={3.2} color="#fff" />
    </button>
  );
}

/* ───────── Progress ring ───────── */
export function Ring({
  value, size = 64, stroke = 6, color = 'var(--text)', track = 'var(--track)', children, gradient,
}: {
  value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode; gradient?: [string, string];
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const id = useRef('g' + Math.random().toString(36).slice(2, 8)).current;
  const [v, setV] = useState(0);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setV(Math.max(0, Math.min(100, value))));
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg className="ring" width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        {gradient && (
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={gradient[0]} />
              <stop offset="100%" stopColor={gradient[1]} />
            </linearGradient>
          </defs>
        )}
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: track }} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          style={{ stroke: gradient ? `url(#${id})` : color }}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
        />
      </svg>
      {children && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
      )}
    </div>
  );
}

/* ───────── Bar ───────── */
export function PBar({ value, color = '#8b7bff', height }: { value: number; color?: string; height?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setV(value));
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <div className="pbar" style={{ height }}>
      <i style={{ width: `${v}%`, background: `linear-gradient(90deg, ${shade(color, -10)}, ${color})`, boxShadow: `0 0 12px ${color}88` }} />
    </div>
  );
}

/* ───────── Segmented control ───────── */
export function Segmented<T extends string>({ value, options, onChange, style }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ left: 4, width: 0 });
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current?.querySelector<HTMLButtonElement>('button.on');
      if (el && el.offsetWidth) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    const raf = requestAnimationFrame(() => setReady(true));
    // re-măsurăm când containerul își schimbă dimensiunea (sheet animat, rotire ecran, fonturi încărcate)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && ref.current) ro.observe(ref.current);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [value, options.length]);
  return (
    <div className="seg" ref={ref} style={style}>
      <div className="thumb" style={{ left: thumb.left, width: thumb.width, transition: ready ? undefined : 'none', opacity: thumb.width ? 1 : 0 }} />
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => { haptic(); onChange(o.value); }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ───────── Sheet ───────── */
export function Sheet({
  title, onClose, onDone, doneLabel = 'Gata', children, closeLabel = 'Anulează', doneDisabled,
}: {
  title?: ReactNode; onClose: () => void; onDone?: () => void; doneLabel?: string; children: ReactNode; closeLabel?: string; doneDisabled?: boolean;
}) {
  const [closing, setClosing] = useState(false);
  const startY = useRef<number | null>(null);
  const [dy, setDy] = useState(0);
  const close = (cb?: () => void) => {
    setClosing(true);
    setTimeout(() => {
      cb ? cb() : onClose();
    }, 230);
  };
  return (
    <>
      <div className={`sheet-backdrop ${closing ? 'closing' : ''}`} onClick={() => close()} />
      <div
        className={`sheet ${closing ? 'closing' : ''}`}
        style={dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined}
      >
        <div
          onTouchStart={(e) => (startY.current = e.touches[0].clientY)}
          onTouchMove={(e) => startY.current !== null && setDy(Math.max(0, e.touches[0].clientY - startY.current))}
          onTouchEnd={() => {
            if (dy > 110) close();
            setDy(0);
            startY.current = null;
          }}
        >
          <div className="grabber" />
          <div className="sheet-head">
            <button className="txt-btn" onClick={() => close()}>{closeLabel}</button>
            <h3>{title}</h3>
            {onDone ? (
              <button className="txt-btn primary" style={{ opacity: doneDisabled ? 0.4 : 1 }} disabled={doneDisabled} onClick={() => close(onDone)}>
                {doneLabel}
              </button>
            ) : (
              <span style={{ width: 60 }} />
            )}
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

/* ───────── Swatches & icons ───────── */
export function Swatches({ colors, value, onChange }: { colors: string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button key={c} className={`swatch ${c === value ? 'on' : ''}`} style={{ background: `radial-gradient(circle at 30% 30%, ${shade(c, 35)}, ${c})` }} onClick={() => onChange(c)} />
      ))}
    </div>
  );
}

export function Empty({ icon, title, sub }: { icon: ReactNode; title: string; sub?: string }) {
  return (
    <div className="empty">
      <div className="orb">{icon}</div>
      <div style={{ color: 'var(--text-2)', fontWeight: 600, marginBottom: 4 }}>{title}</div>
      {sub && <div>{sub}</div>}
    </div>
  );
}

export function Badge({ color, children, size = 40 }: { color: string; children: ReactNode; size?: number }) {
  return (
    <div
      className="badge"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.33,
        color,
        background: `linear-gradient(145deg, ${shade(color, 25)}, ${shade(color, -25)})`,
      }}
    >
      <span style={{ color: '#fff', display: 'grid', placeItems: 'center' }}>{children}</span>
    </div>
  );
}

/* ───────── Color utils ───────── */
export function shade(hex: string, pct: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const t = pct < 0 ? 0 : 255;
  const p = Math.abs(pct) / 100;
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function alpha(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
