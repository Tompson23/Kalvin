import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowRight, CalendarClock, Check, CheckCircle2, ChevronRight, Clock, Coffee, ListTodo, Play, Sparkles, Target, Timer, X,
} from '../components/icons';
import { useStore } from '../store';
import { fmtShort, toKey, WEEKDAYS_SHORT } from '../date';
import { fmtSpan } from '../logic';
import { haptic } from '../ui';
import { KalvinOrb } from './KalvinOrb';
import { MOOD_COLOR, MOOD_LABEL, MOOD_SUB, Recommendation, fmtMin, relDue } from './engine';
import { kalvinPanel, useKalvin } from './state';
import { runRecommendation } from './actions';

const REC_ICON: Record<string, typeof Play> = {
  'start-timer': Play,
  'open-task': ListTodo,
  'move-today': CalendarClock,
  'move-tomorrow': CalendarClock,
  'open-goal': Target,
  'take-break': Coffee,
  'end-break': Coffee,
  'open-today': ListTodo,
  'add-task': ListTodo,
};

function StatePill({ big }: { big?: boolean }) {
  const display = useKalvin((s) => s.display);
  return (
    <span className={`k-pill ${big ? 'big' : ''}`} style={{ ['--kc' as string]: MOOD_COLOR[display] }}>
      <i />
      {MOOD_LABEL[display]}
      <span className="k-pill-sub">· {MOOD_SUB[display]}</span>
    </span>
  );
}

function RecButton({ r, compact }: { r: Recommendation; compact?: boolean }) {
  const I = REC_ICON[r.kind] || ArrowRight;
  return (
    <button
      type="button"
      className={`k-rec ${compact ? 'compact' : ''}`}
      onClick={() => {
        haptic(12);
        runRecommendation(r);
      }}
    >
      <span className="k-rec-ico"><I size={15} fill={r.kind === 'start-timer' ? 'currentColor' : 'none'} /></span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="k-rec-l">{r.label}</span>
        {r.hint && !compact && <span className="k-rec-h">{r.hint}</span>}
      </span>
      <ChevronRight size={16} className="faint" />
    </button>
  );
}

/* ═════════ Dashboard ═════════ */
export function KalvinDashboardWidget() {
  const snap = useKalvin((s) => s.snapshot);
  const display = useKalvin((s) => s.display);
  const reaction = useKalvin((s) => s.reaction);
  const ref = useRef<HTMLDivElement>(null);

  // marchează când widgetul e vizibil, ca orb-ul plutitor să nu se dubleze
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => document.documentElement.toggleAttribute('data-kalvin-dash', e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => {
      io.disconnect();
      document.documentElement.removeAttribute('data-kalvin-dash');
    };
  }, [!!snap]);

  if (!snap) return null;
  const showReaction = reaction && reaction.until > Date.now() && display === reaction.state && display !== snap.state;
  const headline = showReaction ? reactionHeadline(reaction!.reason) : display === 'processing' ? 'Analizez situația…' : snap.headline;
  const message = showReaction ? snap.headline : display === 'processing' ? 'Sincronizez și recalculez datele tale.' : snap.message;
  const rec = snap.recommendations[0];
  const m = snap.metrics;

  return (
    <div ref={ref} className="k-dash" style={{ ['--kc' as string]: MOOD_COLOR[display] }}>
      <div className="k-dash-top">
        <button type="button" className="k-dash-orb" onClick={() => kalvinPanel.open()} aria-label="Deschide Kalvin Insights">
          <KalvinOrb size={112} />
        </button>
        <div className="grow" style={{ minWidth: 0 }}>
          <StatePill />
          <div className="k-dash-h">{headline}</div>
          <div className="k-dash-m">{message}</div>
        </div>
      </div>
      {m.planned > 0 && (
        <div className="k-dash-stats">
          <span><b>{m.done}</b>/{m.planned} gata</span>
          {m.overdue > 0 && <span className="bad"><b>{m.overdue}</b> restante</span>}
          {m.focusMs > 60000 && <span><b>{fmtSpan(m.focusMs)}</b> focus</span>}
          {snap.work.inHours && snap.work.minutesLeft !== null && <span><b>{fmtMin(snap.work.minutesLeft)}</b> din program</span>}
        </div>
      )}
      <div className="k-dash-actions">
        {rec ? <RecButton r={rec} compact /> : <span />}
        <button type="button" className="k-more" onClick={() => kalvinPanel.open()}>
          <Sparkles size={15} /> Insights
        </button>
      </div>
    </div>
  );
}

function reactionHeadline(reason: string) {
  switch (reason) {
    case 'task-done':
      return 'Bravo, încă un pas făcut.';
    case 'day-complete':
      return 'Ai terminat tot ce era planificat azi!';
    case 'goal-achieved':
      return 'Obiectiv atins. Excelent!';
    case 'missed':
      return 'Ceva important a fost ratat.';
    case 'warning':
      return 'Atenție la ce urmează.';
    case 'break-start':
      return 'Pauza începe acum.';
    default:
      return '';
  }
}

/* ═════════ Floating ═════════ */
export function KalvinFloatingWidget() {
  const pos = useStore((s) => s.settings.mascot);
  const display = useKalvin((s) => s.display);
  const open = useKalvin((s) => s.panelOpen);
  const headline = useKalvin((s) => s.snapshot?.headline);
  const [hover, setHover] = useState(false);
  if (pos === 'hidden') return open ? <KalvinInsightsPanel /> : null;
  return (
    <>
      <div className={`k-float pos-${pos} ${open ? 'open' : ''}`} style={{ ['--kc' as string]: MOOD_COLOR[display] }}>
        {hover && !open && headline && (
          <div className="k-tip" role="tooltip">
            <b>{MOOD_LABEL[display]}</b> · {headline}
          </div>
        )}
        <button
          type="button"
          className="k-float-btn"
          aria-label={`Kalvin — ${MOOD_LABEL[display]}. Deschide Insights`}
          aria-expanded={open}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          onFocus={() => setHover(true)}
          onBlur={() => setHover(false)}
          onClick={() => {
            haptic(10);
            setHover(false);
            kalvinPanel.toggle();
          }}
        >
          <KalvinOrb size={64} label={false} />
        </button>
      </div>
      {open && <KalvinInsightsPanel />}
    </>
  );
}

/* ═════════ Insights panel ═════════ */
export function KalvinInsightsPanel() {
  const pos = useStore((s) => s.settings.mascot);
  const snap = useKalvin((s) => s.snapshot);
  const display = useKalvin((s) => s.display);
  const [closing, setClosing] = useState(false);
  const close = () => {
    setClosing(true);
    window.setTimeout(() => kalvinPanel.close(), 220);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!snap) return null;
  const m = snap.metrics;
  const color = MOOD_COLOR[display];
  const maxWeek = Math.max(1, ...m.week.map((d) => d.planned));

  return (
    <>
      <div className={`k-panel-backdrop ${closing ? 'closing' : ''}`} onClick={close} />
      <section className={`k-panel pos-${pos} ${closing ? 'closing' : ''}`} style={{ ['--kc' as string]: color }} role="dialog" aria-label="Kalvin Insights">
        <div className="k-panel-head">
          <KalvinOrb size={58} />
          <div className="grow" style={{ minWidth: 0 }}>
            <StatePill />
            <div className="k-panel-h">{display === 'processing' ? 'Analizez situația…' : snap.headline}</div>
            <div className="tiny faint">Analizat la {new Date(snap.computedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
          <button type="button" className="icon-btn sm" onClick={close} aria-label="Închide"><X size={16} /></button>
        </div>

        <div className="k-panel-body">
          <p className="k-summary">{snap.summary}</p>

          {!snap.insufficient && (
            <div className="k-metrics">
              <div><span>Gata azi</span><b>{m.done}<small>/{m.planned}</small></b></div>
              <div><span>Rămase</span><b>{m.remaining}</b></div>
              <div className={m.overdue ? 'bad' : ''}><span>Restante</span><b>{m.overdue}</b></div>
              <div><span>Focus azi</span><b>{m.focusMs ? fmtSpan(m.focusMs) : '0m'}</b></div>
              {snap.work.minutesLeft !== null && <div><span>Program rămas</span><b>{fmtMin(snap.work.minutesLeft)}</b></div>}
              {m.goalsAvgPct !== null && <div><span>Obiective</span><b>{m.goalsAvgPct}%</b></div>}
            </div>
          )}

          {m.nextDeadline && (
            <div className="k-next">
              <CalendarClock size={16} />
              <span className="grow">Următorul termen: <b>{m.nextDeadline.title}</b></span>
              <span className="tiny" style={{ color }}>{relDue(m.nextDeadline.at, Date.now())}</span>
            </div>
          )}

          {snap.wins.length > 0 && (
            <div className="k-sec">
              <div className="k-sec-t"><CheckCircle2 size={14} /> Ce a mers bine</div>
              <ul>{snap.wins.map((w, i) => <li key={i}><Check size={13} className="ok" />{w}</li>)}</ul>
            </div>
          )}

          {snap.issues.length > 0 && (
            <div className="k-sec">
              <div className="k-sec-t"><AlertTriangle size={14} /> De îmbunătățit</div>
              <ul>{snap.issues.slice(0, 5).map((w, i) => <li key={i} className={`sev-${w.severity}`}><i />{w.text}</li>)}</ul>
            </div>
          )}

          {snap.recommendations.length > 0 && (
            <div className="k-sec">
              <div className="k-sec-t"><Sparkles size={14} /> Pași recomandați</div>
              <div className="k-recs">{snap.recommendations.map((r) => <RecButton key={r.id} r={r} />)}</div>
            </div>
          )}

          {!snap.insufficient && (
            <div className="k-sec">
              <div className="k-sec-t"><Clock size={14} /> Ultimele 7 zile</div>
              <div className="k-week">
                {m.week.map((d) => {
                  const pct = d.planned ? d.done / d.planned : 0;
                  return (
                    <div key={d.date} title={`${fmtShort(d.date)}: ${d.done}/${d.planned}`}>
                      <span className="k-week-bar">
                        <i style={{ height: `${(d.planned / maxWeek) * 100}%` }}><b style={{ height: `${pct * 100}%` }} /></i>
                      </span>
                      <small className={d.date === toKey(new Date()) ? 'today' : ''}>{WEEKDAYS_SHORT[new Date(d.date + 'T00:00').getDay()]}</small>
                    </div>
                  );
                })}
              </div>
              <div className="tiny faint" style={{ marginTop: 6 }}>Barele arată taskurile planificate; partea plină — cele bifate.</div>
            </div>
          )}

          {snap.insufficient && (
            <div className="k-next"><Timer size={16} /> Adaugă câteva taskuri și obiective, iar Kalvin îți va oferi analize reale.</div>
          )}
        </div>
      </section>
    </>
  );
}
