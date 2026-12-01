import { useRef, useState } from 'react';
import { KalvinOrb } from '../kalvin/KalvinOrb';
import { ArrowRight, Briefcase, Check, Laptop, RefreshCw, Smartphone, User } from './icons';

const SLIDES = [
  {
    eyebrow: 'Bun venit în Kalvin',
    title: 'Organizează-ți viața, nu doar taskurile.',
    text: 'Munca, sala, mesele, proiectele și visurile tale — într-un singur loc, clar și frumos.',
    art: 'logo',
  },
  {
    eyebrow: 'Azi',
    title: 'Ziua ta, la o bifă distanță.',
    text: 'Listă sau timeline pe ore, obiceiuri zilnice și progresul zilei în timp real.',
    art: 'day',
  },
  {
    eyebrow: 'Obiective',
    title: 'Obiective care cresc cu fiecare bifă.',
    text: 'Leagă proiecte și acțiuni de obiective și vezi procentul urcând, pas cu pas.',
    art: 'goal',
  },
  {
    eyebrow: 'Peste tot',
    title: 'Work & personal. Telefon & desktop.',
    text: 'Contul tău se sincronizează instant pe toate dispozitivele, cu statistici avansate.',
    art: 'sync',
  },
] as const;

export function Intro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const go = (n: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };
  const last = i === SLIDES.length - 1;

  return (
    <div className="intro">
      <div className="intro-top">
        <span className="intro-brand"><KalvinOrb state="normal" size={30} label={false} className="brand-orb" /> <span className="brand-word">kalvin</span></span>
        {!last && <button className="intro-skip" onClick={onDone}>Sari peste</button>}
      </div>
      <div
        className="intro-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setI(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {SLIDES.map((s, n) => (
          <section className={`intro-slide ${n === i ? 'active' : ''}`} key={n}>
            <div className="intro-art">{art(s.art)}</div>
            <div className="intro-copy">
              <div className="intro-eyebrow">{s.eyebrow}</div>
              <h1>{s.title}</h1>
              <p>{s.text}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="intro-bottom">
        <div className="intro-dots">
          {SLIDES.map((_, n) => (
            <button key={n} className={n === i ? 'on' : ''} onClick={() => go(n)} aria-label={`Pasul ${n + 1}`} />
          ))}
        </div>
        <button className="btn primary intro-next" onClick={() => (last ? onDone() : go(i + 1))}>
          {last ? 'Creează cont sau intră' : 'Continuă'} <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

function art(kind: string) {
  if (kind === 'logo')
    return (
      <div className="art-logo">
        <KalvinOrb state="normal" size={150} />
        <span className="chip-float a"><Briefcase size={14} /> Work</span>
        <span className="chip-float b"><User size={14} /> Personal</span>
        <span className="chip-float c">🔥 12 zile</span>
      </div>
    );
  if (kind === 'day')
    return (
      <div className="art-card">
        <div className="art-hero">
          <div>
            <div className="tiny" style={{ opacity: 0.75 }}>Progresul zilei</div>
            <div className="art-big">72<small>%</small></div>
          </div>
          <svg width="74" height="74" viewBox="0 0 74 74">
            <circle cx="37" cy="37" r="31" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="7" />
            <circle cx="37" cy="37" r="31" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeDasharray="195" strokeDashoffset="55" transform="rotate(-90 37 37)" className="art-ring" />
          </svg>
        </div>
        {[
          ['Stand-up echipă', '09:30', true, '#6d7bff'],
          ['Antrenament — Push day', '18:30', true, '#f97316'],
          ['Scrie propunerea client', '15:00', false, '#8b5cf6'],
        ].map(([t, h, d, c]) => (
          <div className="art-row" key={t as string}>
            <span className={`art-check ${d ? 'on' : ''}`} style={{ background: d ? (c as string) : undefined }}>{d && <Check size={11} strokeWidth={3.5} color="#fff" />}</span>
            <span className={`grow ${d ? 'art-done' : ''}`}>{t}</span>
            <span className="tiny faint">{h}</span>
          </div>
        ))}
      </div>
    );
  if (kind === 'goal')
    return (
      <div className="art-card art-goal">
        <svg width="150" height="150" viewBox="0 0 150 150">
          <defs>
            <linearGradient id="ig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c9b8ff" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient>
          </defs>
          <circle cx="75" cy="75" r="62" fill="none" stroke="var(--track)" strokeWidth="12" />
          <circle cx="75" cy="75" r="62" fill="none" stroke="url(#ig)" strokeWidth="12" strokeLinecap="round" strokeDasharray="390" strokeDashoffset="125" transform="rotate(-90 75 75)" className="art-ring" />
          <text x="75" y="84" textAnchor="middle" fontSize="34" fontWeight="300" fill="currentColor">68%</text>
        </svg>
        <div style={{ fontWeight: 650, marginTop: 8 }}>Lansare proiect nou</div>
        <div className="tiny faint">15 din 22 acțiuni · 40 zile rămase</div>
        <div className="art-bars">
          {[['Website', 70, '#6366f1'], ['Marketing', 55, '#ec4899'], ['Operațiuni', 82, '#10b981']].map(([l, v, c]) => (
            <div key={l as string}>
              <div className="row between tiny"><span>{l}</span><span className="faint">{v}%</span></div>
              <div className="pbar" style={{ height: 5, marginTop: 4 }}><i style={{ width: `${v}%`, background: c as string }} /></div>
            </div>
          ))}
        </div>
      </div>
    );
  return (
    <div className="art-sync">
      <div className="art-device phone"><Smartphone size={30} /><span>iPhone</span></div>
      <div className="art-link"><RefreshCw size={20} /></div>
      <div className="art-device laptop"><Laptop size={34} /><span>Desktop</span></div>
      <div className="art-stats">
        {[40, 65, 50, 85, 60, 92, 75].map((h, n) => <i key={n} style={{ height: `${h}%` }} />)}
      </div>
    </div>
  );
}
