/**
 * Înregistrare vocală + transcriere live (Web Speech API), pentru jurnal.
 * MediaRecorder salvează sunetul; SpeechRecognition scrie textul în timp ce vorbești.
 * Dacă browserul nu are transcriere, înregistrarea merge oricum, iar textul se poate scrie de mână.
 */
import { useEffect, useRef, useState } from 'react';
import { joinTranscript, pickMime } from './journal';

/* eslint-disable @typescript-eslint/no-explicit-any */
type SR = any;

export const MAX_SECONDS = 15 * 60;

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}
export function recordSupported(): boolean {
  return typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
}

export type RecState = 'idle' | 'starting' | 'recording' | 'done' | 'error';

export interface RecResult {
  blob: Blob;
  duration: number;
  mime: string;
  transcript: string;
}

export function useRecorder(lang: string) {
  const [state, setState] = useState<RecState>('idle');
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [finals, setFinals] = useState<string[]>([]);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [result, setResult] = useState<RecResult | null>(null);

  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const sr = useRef<SR | null>(null);
  const running = useRef(false);
  const t0 = useRef(0);
  const raf = useRef<number>();
  const tick = useRef<number>();
  const audioCtx = useRef<AudioContext | null>(null);
  const finalsRef = useRef<string[]>([]);
  const resolveStop = useRef<((r: RecResult | null) => void) | null>(null);

  const cleanup = () => {
    running.current = false;
    if (raf.current) cancelAnimationFrame(raf.current);
    if (tick.current) clearInterval(tick.current);
    try { sr.current?.stop(); } catch { /* ignore */ }
    sr.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
  };
  useEffect(() => cleanup, []);

  const startSpeech = () => {
    const C = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!C) return;
    const r: SR = new C();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (ev: any) => {
      let inter = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) {
          finalsRef.current = [...finalsRef.current, res[0].transcript];
          setFinals(finalsRef.current);
        } else inter += res[0].transcript;
      }
      setInterim(inter);
    };
    r.onerror = (ev: any) => {
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      setSpeechError(
        ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
          ? 'Transcrierea a fost blocată de browser. Înregistrarea continuă; poți scrie textul după.'
          : ev.error === 'audio-capture'
            ? 'Pe acest dispozitiv microfonul nu poate fi folosit simultan pentru transcriere. Înregistrarea continuă.'
            : 'Transcrierea s-a întrerupt. Înregistrarea continuă.'
      );
    };
    // Chrome oprește recunoașterea după pauze lungi: o repornim cât timp înregistrăm
    r.onend = () => {
      if (running.current && sr.current === r) {
        try { r.start(); } catch { /* ignore */ }
      }
    };
    sr.current = r;
    try { r.start(); } catch { /* ignore */ }
  };

  const start = async () => {
    setError(null);
    setSpeechError(null);
    setFinals([]);
    finalsRef.current = [];
    setInterim('');
    setSeconds(0);
    setResult(null);
    chunks.current = [];
    if (!recordSupported()) {
      setError('Browserul tău nu poate înregistra audio.');
      setState('error');
      return;
    }
    setState('starting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream.current = s;
      const mime = pickMime();
      const mr = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      mr.onstop = () => {
        const type = mr.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunks.current, { type });
        const duration = (Date.now() - t0.current) / 1000;
        const transcript = joinTranscript(finalsRef.current);
        cleanup();
        const r = { blob, duration, mime: type, transcript };
        setResult(r);
        setState('done');
        resolveStop.current?.(r);
        resolveStop.current = null;
      };
      rec.current = mr;
      mr.start(1000);
      running.current = true;
      t0.current = Date.now();
      setState('recording');
      tick.current = window.setInterval(() => {
        const sec = (Date.now() - t0.current) / 1000;
        setSeconds(sec);
        if (sec >= MAX_SECONDS) void stop();
      }, 250);
      // nivelul sunetului, pentru vizualizare
      try {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        const ctx: AudioContext = new AC();
        audioCtx.current = ctx;
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const loop = () => {
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += (v - 128) ** 2;
          setLevel(Math.min(1, Math.sqrt(sum / buf.length) / 40));
          raf.current = requestAnimationFrame(loop);
        };
        loop();
      } catch { /* vizualizarea e opțională */ }
      startSpeech();
    } catch (e: any) {
      cleanup();
      setError(e?.name === 'NotAllowedError' ? 'Ai refuzat accesul la microfon. Permite-l din setările browserului și încearcă din nou.' : 'Nu am putut porni microfonul.');
      setState('error');
    }
  };

  const stop = (): Promise<RecResult | null> =>
    new Promise((resolve) => {
      const mr = rec.current;
      if (!mr || mr.state === 'inactive') return resolve(null);
      resolveStop.current = resolve;
      running.current = false;
      try { sr.current?.stop(); } catch { /* ignore */ }
      // lăsăm recunoașterea să livreze ultimul rezultat final
      window.setTimeout(() => mr.stop(), 400);
    });

  const cancel = () => {
    const mr = rec.current;
    resolveStop.current = null;
    if (mr && mr.state !== 'inactive') {
      mr.onstop = null;
      mr.stop();
    }
    cleanup();
    setState('idle');
  };

  return {
    state, seconds, level, error, speechError, result,
    transcript: joinTranscript([...finals, interim]),
    start, stop, cancel,
  };
}
