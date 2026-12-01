import { useId, useMemo, useRef, useState } from 'react';

/** Curbă netedă (Catmull-Rom → Bezier) prin puncte */
function smoothPath(pts: [number, number][]) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const t = 0.18;
    d += ` C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export interface ChartSeries {
  values: number[];
  color: string;
  label: string;
  dashed?: boolean;
  fill?: boolean;
}

/** Grafic de arie cu tooltip la atingere / hover */
export function AreaChart({ series, labels, height = 150, format = (v: number) => String(v) }: { series: ChartSeries[]; labels: string[]; height?: number; format?: (v: number) => string }) {
  const id = useId().replace(/:/g, '');
  const W = 320;
  const H = height;
  const pad = { t: 10, b: 6, l: 0, r: 0 };
  const n = labels.length;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const x = (i: number) => (n <= 1 ? W / 2 : pad.l + (i / (n - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const onMove = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || n < 1) return;
    const i = Math.round(((clientX - r.left) / r.width) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  const tick = Math.max(1, Math.ceil(n / 7));

  return (
    <div className="chart">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="chart-svg"
        style={{ height: H }}
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerDown={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`${id}g${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.32} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={0} x2={W} y1={pad.t + f * (H - pad.t - pad.b)} y2={pad.t + f * (H - pad.t - pad.b)} className="chart-grid" />
        ))}
        {series.map((s, i) => {
          const pts = s.values.map((v, j) => [x(j), y(v)] as [number, number]);
          const line = smoothPath(pts);
          return (
            <g key={i}>
              {s.fill !== false && !s.dashed && <path d={`${line} L${x(n - 1)},${H} L${x(0)},${H} Z`} fill={`url(#${id}g${i})`} />}
              <path d={line} fill="none" stroke={s.color} strokeWidth={s.dashed ? 1.5 : 2.4} strokeDasharray={s.dashed ? '4 5' : undefined} strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={s.dashed ? 0.6 : 1} />
            </g>
          );
        })}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} className="chart-cursor" vectorEffect="non-scaling-stroke" />}
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <b>{labels[hover]}</b>
          {series.map((s, i) => (
            <span key={i}><i style={{ background: s.color }} />{s.label}: {format(s.values[hover] ?? 0)}</span>
          ))}
        </div>
      )}
      {hover !== null &&
        series.filter((s) => !s.dashed).map((s, i) => (
          <span key={i} className="chart-dot" style={{ left: `${(x(hover) / W) * 100}%`, top: y(s.values[hover] ?? 0), background: s.color, boxShadow: `0 0 10px ${s.color}` }} />
        ))}
      <div className="chart-x">
        {labels.map((l, i) => <span key={i} style={{ visibility: i % tick === 0 || i === n - 1 ? 'visible' : 'hidden' }}>{l}</span>)}
      </div>
    </div>
  );
}

/** Bare verticale rotunjite */
export function BarChart({ values, labels, color, height = 110, highlight, format = (v: number) => String(v) }: { values: number[]; labels: string[]; color: string; height?: number; highlight?: number; format?: (v: number) => string }) {
  const max = Math.max(1, ...values);
  const [hover, setHover] = useState<number | null>(null);
  const tick = Math.max(1, Math.ceil(values.length / 10));
  return (
    <div className="bars" style={{ height }} onPointerLeave={() => setHover(null)}>
      {values.map((v, i) => (
        <div key={i} className="bars-col" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
          {hover === i && <span className="bars-tip">{format(v)}</span>}
          <i style={{ height: `${Math.max(v ? 6 : 2, (v / max) * 100)}%`, background: v ? (i === highlight ? color : `color-mix(in srgb, ${color} 55%, transparent)`) : 'var(--track)', boxShadow: i === highlight && v ? `0 0 14px ${color}` : undefined }} />
          <small style={{ visibility: i % tick === 0 || i === values.length - 1 ? 'visible' : 'hidden' }}>{labels[i]}</small>
        </div>
      ))}
    </div>
  );
}

/** Inel segmentat (donut) */
export function DonutChart({ parts, size = 132, stroke = 14, center }: { parts: { value: number; color: string; label: string }[]; size?: number; stroke?: number; center?: React.ReactNode }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const segs = useMemo(() => {
    let acc = 0;
    const gap = parts.filter((p) => p.value).length > 1 ? 4 : 0;
    return parts.map((p) => {
      const len = total ? (p.value / total) * c : 0;
      const seg = { ...p, dash: Math.max(0, len - gap), off: -acc };
      acc += len;
      return seg;
    });
  }, [parts, total, c]);
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        {total > 0 &&
          segs.map((s, i) =>
            s.value ? (
              <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${s.dash} ${c}`} strokeDashoffset={s.off} style={{ filter: `drop-shadow(0 0 5px ${s.color})`, transition: 'stroke-dasharray .7s' }} />
            ) : null
          )}
      </svg>
      <div className="donut-c">{center}</div>
    </div>
  );
}
