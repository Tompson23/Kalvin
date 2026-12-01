/**
 * KalvinController — leagă motorul de datele aplicației.
 * Recalculează când se schimbă datele, la fiecare 30s (termene, program) și la revenirea în aplicație.
 * Detectează evenimente (task bifat, obiectiv atins, termen ratat) și declanșează reacții temporare.
 */
import { useEffect, useRef } from 'react';
import { getState, subscribe } from '../store';
import { useSession } from '../sync';
import { computeKalvin, KalvinSnapshot, MOOD_COLOR } from './engine';
import { getKalvin, react, setKalvin, shouldSwitch, useKalvin } from './state';

export function KalvinController() {
  const sync = useSession((s) => s.sync);
  const display = useKalvin((s) => s.display);
  const prev = useRef<KalvinSnapshot | null>(null);
  const pending = useRef<number | undefined>();
  const procTimer = useRef<number | undefined>();
  const achievedRef = useRef<Set<string>>(new Set(getState().goals.filter((g) => g.achievedAt).map((g) => g.id)));

  // procesare reală: încărcarea/scrierea datelor în cloud (doar dacă durează vizibil)
  useEffect(() => {
    window.clearTimeout(procTimer.current);
    const busy = sync === 'loading' || sync === 'pending';
    if (busy) {
      procTimer.current = window.setTimeout(() => setKalvin({ processing: true }), 450);
    } else if (getKalvin().processing) {
      // ținem procesarea vizibilă minim ~0.9s ca tranziția să nu fie bruscă
      procTimer.current = window.setTimeout(() => setKalvin({ processing: false }), 600);
    }
    return () => window.clearTimeout(procTimer.current);
  }, [sync]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const apply = () => setKalvin({ reducedMotion: !!mq?.matches });
    apply();
    mq?.addEventListener?.('change', apply);

    const evaluate = () => {
      const s = getState();
      const snap = computeKalvin(s, new Date());
      const p = prev.current;
      const now = Date.now();

      // ── evenimente → reacții temporare ──
      if (p) {
        const achievedNow = s.goals.filter((g) => g.achievedAt).map((g) => g.id);
        const newAchieved = achievedNow.filter((id) => !achievedRef.current.has(id));
        achievedRef.current = new Set(achievedNow);
        if (newAchieved.length) react('happy', 6500, 'goal-achieved', true);
        else if (snap.metrics.planned > 0 && snap.metrics.remaining === 0 && p.metrics.remaining > 0) react('happy', 7000, 'day-complete', true);
        else if (snap.metrics.done > p.metrics.done) react('happy', 2600, 'task-done');
        else if (snap.work.inHours && snap.severity === 3 && p.severity < 3) react('angry', 3200, 'missed');
        else if (snap.work.inHours && snap.state === 'attention' && p.state !== 'attention' && p.state !== 'angry') react('attention', 3000, 'warning');
      }
      prev.current = snap;

      // ── stare persistentă cu debounce + durată minimă ──
      const k = getKalvin();
      const candidate = snap.state === 'processing' ? k.persistent : snap.state;
      window.clearTimeout(pending.current);
      if (shouldSwitch(k.persistent, k.persistentSince, candidate, now)) {
        setKalvin({ snapshot: snap, persistent: candidate, persistentSince: now });
      } else {
        setKalvin({ snapshot: snap });
        if (candidate !== k.persistent) {
          // reîncearcă după ce expiră durata minimă
          pending.current = window.setTimeout(evaluate, 2600);
        }
      }
    };

    let debounce: number | undefined;
    const schedule = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(evaluate, 350);
    };
    evaluate();
    const unsub = subscribe(schedule);
    const interval = window.setInterval(() => !document.hidden && evaluate(), 30000);
    const onVis = () => {
      // animațiile se opresc cât tabul e ascuns și reiau natural la revenire
      document.documentElement.toggleAttribute('data-hidden', document.hidden);
      if (!document.hidden) evaluate();
    };
    document.addEventListener('visibilitychange', onVis);
    // reevaluare exact la expirarea pauzei
    return () => {
      unsub();
      window.clearInterval(interval);
      window.clearTimeout(debounce);
      window.clearTimeout(pending.current);
      document.removeEventListener('visibilitychange', onVis);
      mq?.removeEventListener?.('change', apply);
    };
  }, []);

  // fundalul și accentul temei urmează starea lui Kalvin
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--mood', MOOD_COLOR[display]);
    root.dataset.mood = display;
  }, [display]);

  return null;
}
