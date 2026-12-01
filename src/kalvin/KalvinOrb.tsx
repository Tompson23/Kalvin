/**
 * KalvinOrb — sfera de sticlă animată (KalvinGlassShell + KalvinEyes + efecte de stare).
 * Animațiile continue sunt CSS (accelerate hardware); clipitul și privirea sunt controlate
 * de un mic AnimationController care modifică direct DOM-ul (fără re-randări React).
 */
import { CSSProperties, useEffect, useRef } from 'react';
import { MOOD_COLOR, MOOD_LABEL, MOOD_SUB, MoodState } from './engine';
import { useKalvin } from './state';

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Controler de animație: clipit la intervale neregulate + mișcări mici ale ochilor */
function useEyeController(ref: React.RefObject<HTMLDivElement>, state: MoodState, reduced: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(() => alive && fn(), ms));
    const setLook = (x: number, y: number) => {
      el.style.setProperty('--lx', `${x}%`);
      el.style.setProperty('--ly', `${y}%`);
    };
    const flash = (cls: string, ms: number) => {
      el.classList.add(cls);
      later(() => el.classList.remove(cls), ms);
    };
    setLook(0, 0);
    el.classList.remove('blink', 'squint', 'widen');

    const blinkLoop = (min: number, max: number, dur = 130) => {
      const tick = () => {
        if (!document.hidden) {
          flash('blink', dur);
          // uneori un dublu-clipit, ca la oameni
          if (Math.random() < 0.18) later(() => flash('blink', dur), dur + 140);
        }
        later(tick, rand(min, max));
      };
      later(tick, rand(min, max));
    };
    const lookLoop = (range: number, min: number, max: number, yRange = range * 0.4) => {
      const tick = () => {
        if (!document.hidden) {
          if (Math.random() < 0.35) setLook(0, 0);
          else setLook(rand(-range, range), rand(-yRange, yRange));
        }
        later(tick, rand(min, max));
      };
      later(tick, rand(min, max));
    };

    if (!reduced) {
      switch (state) {
        case 'normal':
          blinkLoop(3000, 7000);
          lookLoop(5, 2500, 6000);
          break;
        case 'angry': {
          // privire lentă stânga–dreapta, frustrată + îngustare ocazională
          let dir = 1;
          const sweep = () => {
            if (!document.hidden) setLook(dir * rand(6, 10), rand(-1, 1));
            dir *= -1;
            later(sweep, rand(1600, 2600));
          };
          later(sweep, 600);
          const squint = () => {
            flash('squint', rand(500, 900));
            later(squint, rand(3500, 6500));
          };
          later(squint, 2000);
          blinkLoop(4500, 8000, 110);
          break;
        }
        case 'attention': {
          lookLoop(7, 500, 1400, 3);
          blinkLoop(1800, 4200, 90);
          const widen = () => {
            flash('widen', rand(500, 900));
            later(widen, rand(2200, 4200));
          };
          later(widen, 1200);
          break;
        }
        case 'happy': {
          // închide și redeschide ochii fericiți
          blinkLoop(3500, 6500, 260);
          lookLoop(3, 3000, 5000);
          break;
        }
        default:
          break;
      }
    }
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [state, reduced, ref]);
}

export interface KalvinOrbProps {
  size?: number;
  /** stare fixă (laborator); implicit starea globală afișată */
  state?: MoodState;
  className?: string;
  style?: CSSProperties;
  /** etichetă accesibilă */
  label?: boolean;
}

export function KalvinOrb({ size = 120, state: forced, className = '', style, label = true }: KalvinOrbProps) {
  const display = useKalvin((s) => s.display);
  const major = useKalvin((s) => s.major);
  const reduced = useKalvin((s) => s.reducedMotion);
  const state = forced ?? display;
  const eyes = useRef<HTMLDivElement>(null);
  useEyeController(eyes, state, reduced);

  return (
    <div
      className={`korb s-${state} ${major && !forced ? 'major' : ''} ${size < 80 ? 'small' : ''} ${reduced ? 'reduced' : ''} ${className}`}
      style={{ ['--ks' as string]: `${size}px`, ['--kc' as string]: MOOD_COLOR[state], ...style }}
      role={label ? 'img' : undefined}
      aria-label={label ? `Kalvin — ${MOOD_LABEL[state]}: ${MOOD_SUB[state]}` : undefined}
    >
      <div className="korb-glow" />
      <div className="korb-float">
        <div className="korb-body">
          <div className="korb-shell">
            <div className="korb-core" />
            <div className="korb-energy" />
            <div className="korb-sweep" />
            <div className="korb-eyes" ref={eyes}>
              <i className="eye l" />
              <i className="eye m" />
              <i className="eye r" />
            </div>
            <div className="korb-spec a" />
            <div className="korb-spec b" />
            <div className="korb-spec c" />
            <div className="korb-rim" />
          </div>
        </div>
        <div className="korb-floor" />
      </div>
      <div className="korb-fx">
        <svg className="fx-alert" viewBox="0 0 40 40" aria-hidden>
          <path d="M12 14 L17 4" />
          <path d="M19 19 L29 12" />
          <path d="M21 27 L33 26" />
        </svg>
        <span className="fx-z z1">z</span>
        <span className="fx-z z2">z</span>
        <span className="fx-z z3">Z</span>
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} className="fx-p" style={{ ['--a' as string]: `${i * 45 + 20}deg`, ['--d' as string]: `${(i % 4) * 0.25}s` }} />
        ))}
      </div>
    </div>
  );
}
