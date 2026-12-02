/** Logica pură a jurnalului (fără Firebase), testată în journal.test.ts */
import type { JournalEntry } from './types';

/** Caută în titlu și text, fără diacritice și fără majuscule */
export function matchesQuery(e: Pick<JournalEntry, 'title' | 'text'>, q: string): boolean {
  const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = n(q.trim());
  if (!query) return true;
  return n(`${e.title} ${e.text}`).includes(query);
}

/** Cu ce rămâne o intrare după ce ștergi o parte; null = nu mai rămâne nimic (se șterge tot) */
export function afterRemove(e: JournalEntry, part: 'audio' | 'text'): JournalEntry | null {
  const next = part === 'audio' ? { ...e, audio: null } : { ...e, text: '' };
  return next.audio || next.text.trim() || next.title.trim() ? next : null;
}

/** Lipește bucățile finale de transcript, cu spațiu și literă mare la început de propoziție */
export function joinTranscript(parts: string[]): string {
  let out = '';
  for (const raw of parts) {
    const p = raw.trim();
    if (!p) continue;
    const startSentence = !out || /[.!?]\s*$/.test(out);
    const piece = startSentence ? p.charAt(0).toUpperCase() + p.slice(1) : p;
    out = out ? `${out} ${piece}` : piece;
  }
  return out;
}

export const CHUNK = 800_000;

/** Câte bucăți are un fișier de `size` octeți */
export function chunkCount(size: number): number {
  return Math.max(1, Math.ceil(size / CHUNK));
}

/** Împarte un buffer în bucăți pentru Firestore */
export function splitChunks(buf: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let i = 0; i < buf.length; i += CHUNK) out.push(buf.subarray(i, i + CHUNK));
  return out.length ? out : [new Uint8Array()];
}

/** Formatul de înregistrare suportat de browser (Safari: mp4/aac, Chrome/Firefox: webm/opus) */
export function pickMime(): string {
  const opts = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
  if (typeof MediaRecorder === 'undefined') return '';
  return opts.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
}

export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
