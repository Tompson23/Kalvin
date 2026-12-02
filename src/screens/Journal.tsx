/**
 * Jurnal & notițe: gânduri, idei, notițe și stări, pe Work sau Personal.
 * Se pot scrie sau dicta: înregistrarea vocală se salvează (opțional) împreună cu transcriptul,
 * iar fiecare parte se poate edita sau șterge separat.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { actions, AREA_COLOR, newEntry, useStore } from '../store';
import { haptic, nav } from '../ui';
import { addDays, fmtLong, todayKey } from '../date';
import { keyOfTs } from '../logic';
import { Area, AreaFilter, JournalEntry, JournalKind } from '../types';
import { Empty, Sheet } from '../components/ui';
import { AreaChips } from './Today';
import { deleteAudio, getAudio, saveAudio } from '../audio';
import { afterRemove, fmtDuration, matchesQuery } from '../journal';
import { MAX_SECONDS, recordSupported, speechSupported, useRecorder } from '../recorder';
import {
  Briefcase, ChatDots, Check, ChevronLeft, Heartbeat, Lightbulb, Microphone, NotePencil, Notebook, Pause, Play, PushPin,
  Search, StopIcon, Trash2, User, X,
} from '../components/icons';

export const KINDS: { id: JournalKind; label: string; plural: string; icon: typeof Lightbulb; hint: string }[] = [
  { id: 'thought', label: 'Gând', plural: 'Gânduri', icon: ChatDots, hint: 'Ce ai în minte acum?' },
  { id: 'idea', label: 'Idee', plural: 'Idei', icon: Lightbulb, hint: 'Ce idee ai avut?' },
  { id: 'note', label: 'Notiță', plural: 'Notițe', icon: NotePencil, hint: 'Ce vrei să notezi?' },
  { id: 'feeling', label: 'Stare', plural: 'Stări', icon: Heartbeat, hint: 'Cum te simți și de ce?' },
];
export const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
const MOOD_LABEL = ['Rău', 'Nu prea bine', 'Ok', 'Bine', 'Super'];
const kindOf = (k: JournalKind) => KINDS.find((x) => x.id === k) || KINDS[0];

const langKey = 'kalvin.speechLang';

export function JournalScreen() {
  const journal = useStore((s) => s.journal);
  const focus = useStore((s) => s.settings.profile.focus);
  const [area, setArea] = useState<AreaFilter>('all');
  const [kind, setKind] = useState<JournalKind | 'all'>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<{ entry: JournalEntry; isNew: boolean } | null>(null);
  const [recording, setRecording] = useState<{ attachTo?: JournalEntry } | null>(null);
  const defArea: Area = area !== 'all' ? area : focus === 'work' ? 'work' : 'personal';
  const defKind: JournalKind = kind !== 'all' ? kind : 'thought';

  const list = useMemo(
    () =>
      journal
        .filter((e) => (area === 'all' || e.area === area) && (kind === 'all' || e.kind === kind) && matchesQuery(e, q))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt),
    [journal, area, kind, q]
  );
  const pinned = list.filter((e) => e.pinned);
  const byDay = new Map<string, JournalEntry[]>();
  for (const e of list.filter((e) => !e.pinned)) {
    const d = keyOfTs(e.createdAt);
    byDay.set(d, [...(byDay.get(d) || []), e]);
  }
  const today = todayKey();

  return (
    <div className="screen">
      <button className="back-btn" onClick={nav.pop}><ChevronLeft size={18} /> Înapoi</button>
      <div className="header" style={{ marginTop: 0 }}>
        <div>
          <div className="eyebrow">{journal.length ? `${journal.length} ${journal.length === 1 ? 'intrare' : 'intrări'}` : 'Gânduri, idei, notițe, stări'}</div>
          <h1>Jurnal</h1>
        </div>
      </div>

      <div className="jr-compose">
        <button type="button" className="jr-mic" onClick={() => { haptic(12); setRecording({}); }}>
          <span className="jr-mic-dot"><Microphone size={26} /></span>
          <span className="grow"><b>Spune ce ai în minte</b><small>Înregistrează vocal, Kalvin scrie textul</small></span>
        </button>
        <button type="button" className="jr-write" onClick={() => { haptic(8); setEditing({ entry: newEntry({ area: defArea, kind: defKind }), isNew: true }); }}>
          <NotePencil size={20} /> Scrie
        </button>
      </div>

      <AreaChips value={area} onChange={setArea} />
      <div className="chips" style={{ marginTop: 8 }}>
        <button type="button" className={`chip ${kind === 'all' ? 'on' : ''}`} onClick={() => setKind('all')}>Toate</button>
        {KINDS.map((k) => (
          <button key={k.id} type="button" className={`chip ${kind === k.id ? 'on' : ''}`} onClick={() => setKind(k.id)}>
            <k.icon size={14} /> {k.plural}
          </button>
        ))}
      </div>
      {journal.length > 4 && (
        <label className="jr-search">
          <Search size={16} />
          <input placeholder="Caută în jurnal…" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button type="button" onClick={() => setQ('')} aria-label="Șterge căutarea"><X size={15} /></button>}
        </label>
      )}

      {pinned.length > 0 && (
        <div>
          <div className="day-group-title"><b>Fixate</b></div>
          <div className="jr-list">{pinned.map((e) => <EntryCard key={e.id} e={e} onOpen={() => setEditing({ entry: e, isNew: false })} />)}</div>
        </div>
      )}
      {[...byDay.entries()].map(([d, items]) => (
        <div key={d}>
          <div className="day-group-title">
            <b>{d === today ? 'Azi' : d === addDays(today, -1) ? 'Ieri' : fmtLong(d)}</b>
            <span className="small faint">{items.length}</span>
          </div>
          <div className="jr-list">{items.map((e) => <EntryCard key={e.id} e={e} onOpen={() => setEditing({ entry: e, isNew: false })} />)}</div>
        </div>
      ))}
      {list.length === 0 && (
        <Empty
          icon={<Notebook size={24} />}
          title={journal.length ? 'Nimic găsit' : 'Jurnalul tău e gol'}
          sub={journal.length ? 'Încearcă alt filtru sau altă căutare.' : 'Notează idei, gânduri și cum te simți — scris sau vocal. Rămân doar ale tale, sincronizate pe toate dispozitivele.'}
        />
      )}

      {editing && (
        <EntryEditor
          entry={editing.entry}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onRecord={(e) => { setEditing(null); setRecording({ attachTo: e }); }}
        />
      )}
      {recording && (
        <RecorderSheet
          attachTo={recording.attachTo}
          area={defArea}
          kind={defKind}
          onClose={(saved) => {
            const back = recording.attachTo;
            setRecording(null);
            if (saved) setEditing({ entry: saved, isNew: false });
            else if (back) setEditing({ entry: back, isNew: !journal.some((x) => x.id === back.id) });
          }}
        />
      )}
    </div>
  );
}

function EntryCard({ e, onOpen }: { e: JournalEntry; onOpen: () => void }) {
  const k = kindOf(e.kind);
  const time = new Date(e.createdAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
  const head = e.title.trim() || e.text.trim().split('\n')[0] || (e.audio ? 'Înregistrare vocală' : 'Fără titlu');
  const body = e.title.trim() ? e.text.trim() : e.text.trim().split('\n').slice(1).join(' ');
  return (
    <div className="jr-card" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(ev) => ev.key === 'Enter' && onOpen()}>
      <span className="gtile jr-kind"><k.icon size={18} /></span>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="jr-meta">
          <span>{k.label}</span>
          <i style={{ background: AREA_COLOR[e.area] }} />
          <span>{e.area === 'work' ? 'Work' : 'Personal'}</span>
          <span>· {time}</span>
          {e.pinned && <PushPin size={12} />}
        </div>
        <b className="jr-head">{e.mood ? `${MOODS[e.mood - 1]} ` : ''}{head}</b>
        {body && <p className="jr-body">{body}</p>}
        {e.audio && (
          <div onClick={(ev) => ev.stopPropagation()}>
            <AudioPlayer id={e.id} audio={e.audio} compact />
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── Player audio (descarcă la cerere) ───────── */

export function AudioPlayer({ id, audio, compact, blob }: { id: string; audio: { duration: number; mime: string }; compact?: boolean; blob?: Blob }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(audio.duration);
  const [loading, setLoading] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  const ensure = async (): Promise<string | null> => {
    if (url) return url;
    setLoading(true);
    const b = await getAudio(id, audio.mime);
    setLoading(false);
    if (!b) { setMissing(true); return null; }
    const u = URL.createObjectURL(b);
    setUrl(u);
    return u;
  };
  const toggle = async () => {
    haptic(6);
    const a = ref.current!;
    if (playing) { a.pause(); return; }
    const u = await ensure();
    if (!u) return;
    if (a.src !== u) a.src = u;
    await a.play().catch(() => {});
  };
  const seek = (ev: React.MouseEvent<HTMLDivElement>) => {
    const a = ref.current;
    if (!a || !url) return;
    const r = ev.currentTarget.getBoundingClientRect();
    a.currentTime = ((ev.clientX - r.left) / r.width) * (a.duration || dur);
  };
  const total = Number.isFinite(dur) && dur > 0 ? dur : audio.duration;
  const pct = total ? Math.min(100, (pos / total) * 100) : 0;
  return (
    <div className={`jr-player ${compact ? 'compact' : ''}`}>
      <audio
        ref={ref}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setPos(0); }}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDur(e.currentTarget.duration)}
      />
      <button type="button" className="jr-play" onClick={toggle} aria-label={playing ? 'Pauză' : 'Redă'} disabled={loading}>
        {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
      </button>
      <div className="jr-track" onClick={seek}>
        <div className="jr-wave">{Array.from({ length: compact ? 28 : 40 }, (_, i) => <i key={i} style={{ height: `${30 + ((i * 37) % 70)}%` }} className={(i / (compact ? 28 : 40)) * 100 < pct ? 'on' : ''} />)}</div>
      </div>
      <span className="jr-time">{missing ? 'Indisponibil' : loading ? '…' : fmtDuration(playing || pos ? pos : total)}</span>
    </div>
  );
}

/* ───────── Editor ───────── */

function EntryEditor({ entry, isNew, onClose, onRecord }: { entry: JournalEntry; isNew: boolean; onClose: () => void; onRecord: (e: JournalEntry) => void }) {
  const [e, setE] = useState(entry);
  const [confirm, setConfirm] = useState<null | 'audio' | 'text' | 'all'>(null);
  const up = (p: Partial<JournalEntry>) => setE((x) => ({ ...x, ...p }));
  const k = kindOf(e.kind);
  const empty = !e.title.trim() && !e.text.trim() && !e.audio;

  const save = () => {
    if (empty) { if (!isNew) remove(); onClose(); return; }
    actions.saveEntry(e);
    haptic(12);
    nav.toast(isNew ? 'Salvat în jurnal' : 'Modificări salvate');
    onClose();
  };
  const remove = () => {
    if (entry.audio) void deleteAudio(entry.id, entry.audio.size);
    actions.deleteEntry(entry.id);
  };
  const removePart = (part: 'audio' | 'text') => {
    if (confirm !== part) { setConfirm(part); return; }
    setConfirm(null);
    const next = afterRemove(e, part);
    if (part === 'audio' && e.audio) void deleteAudio(e.id, e.audio.size);
    if (!next) {
      if (!isNew) actions.deleteEntry(e.id);
      nav.toast('Intrarea a fost ștearsă');
      onClose();
      return;
    }
    setE(next);
    if (!isNew) actions.saveEntry(next);
    nav.toast(part === 'audio' ? 'Vocalul a fost șters' : 'Transcriptul a fost șters');
  };

  return (
    <Sheet title={isNew ? `${k.label} nou${e.kind === 'idea' || e.kind === 'note' || e.kind === 'feeling' ? 'ă' : ''}` : k.label} onClose={onClose} onDone={save} doneLabel="Salvează">
      <div className="jr-kinds">
        {KINDS.map((x) => (
          <button key={x.id} type="button" className={e.kind === x.id ? 'on' : ''} onClick={() => up({ kind: x.id })}>
            <span className="gtile"><x.icon size={18} /></span>
            {x.label}
          </button>
        ))}
      </div>
      <div className="ob-seg2" style={{ marginTop: 12 }}>
        {(['personal', 'work'] as Area[]).map((a) => (
          <button key={a} type="button" className={e.area === a ? 'on' : ''} style={{ ['--oc' as string]: AREA_COLOR[a] }} onClick={() => up({ area: a })}>
            {a === 'work' ? <Briefcase size={14} /> : <User size={14} />} {a === 'work' ? 'Work' : 'Personal'}
          </button>
        ))}
      </div>

      <input className="jr-title" placeholder="Titlu (opțional)" value={e.title} onChange={(ev) => up({ title: ev.target.value })} />

      {e.audio && (
        <div className="jr-part">
          <div className="jr-part-head">
            <span><Microphone size={14} /> Înregistrare vocală</span>
            <button type="button" className={`jr-del ${confirm === 'audio' ? 'sure' : ''}`} onClick={() => removePart('audio')}>
              <Trash2 size={14} /> {confirm === 'audio' ? 'Sigur? Apasă din nou' : 'Șterge vocalul'}
            </button>
          </div>
          <AudioPlayer id={e.id} audio={e.audio} />
        </div>
      )}

      <div className="jr-part">
        <div className="jr-part-head">
          <span>{e.audio ? <><NotePencil size={14} /> Transcript</> : <><NotePencil size={14} /> Text</>}</span>
          {e.audio && e.text.trim() && (
            <button type="button" className={`jr-del ${confirm === 'text' ? 'sure' : ''}`} onClick={() => removePart('text')}>
              <Trash2 size={14} /> {confirm === 'text' ? 'Sigur? Apasă din nou' : 'Șterge transcriptul'}
            </button>
          )}
        </div>
        <textarea
          className="jr-text"
          placeholder={k.hint}
          value={e.text}
          onChange={(ev) => up({ text: ev.target.value })}
          autoFocus={isNew && !e.audio}
        />
        {e.audio && <p className="jr-note">Corectează liber transcriptul dacă a înțeles ceva greșit.</p>}
      </div>

      <div className="jr-mood">
        <span>Cum te simți?</span>
        <div>
          {MOODS.map((m, i) => (
            <button key={m} type="button" className={e.mood === i + 1 ? 'on' : ''} title={MOOD_LABEL[i]} onClick={() => up({ mood: e.mood === i + 1 ? null : i + 1 })}>{m}</button>
          ))}
        </div>
      </div>

      <div className="jr-actions">
        {!e.audio && recordSupported() && (
          <button type="button" className="btn" onClick={() => onRecord(e)}><Microphone size={16} /> Adaugă vocal</button>
        )}
        <button type="button" className={`btn ${e.pinned ? 'on' : ''}`} onClick={() => up({ pinned: !e.pinned })}><PushPin size={16} /> {e.pinned ? 'Fixat' : 'Fixează sus'}</button>
      </div>
      {!isNew && (
        <button type="button" className={`btn block jr-del-all ${confirm === 'all' ? 'sure' : ''}`} onClick={() => { if (confirm !== 'all') { setConfirm('all'); return; } remove(); nav.toast('Intrarea a fost ștearsă'); onClose(); }}>
          <Trash2 size={16} /> {confirm === 'all' ? `Sigur ștergi tot${e.audio ? ' (vocal + text)' : ''}?` : e.audio ? 'Șterge tot (vocal + text)' : 'Șterge intrarea'}
        </button>
      )}
    </Sheet>
  );
}

/* ───────── Înregistrare ───────── */

function RecorderSheet({ attachTo, area, kind, onClose }: { attachTo?: JournalEntry; area: Area; kind: JournalKind; onClose: (saved?: JournalEntry) => void }) {
  const [lang, setLang] = useState(() => { try { return localStorage.getItem(langKey) || 'ro-RO'; } catch { return 'ro-RO'; } });
  const r = useRecorder(lang);
  const [text, setText] = useState('');
  const [eKind, setKind] = useState<JournalKind>(attachTo?.kind || kind);
  const [eArea, setArea] = useState<Area>(attachTo?.area || area);
  const [saving, setSaving] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void r.start();
  }, []);
  useEffect(() => {
    if (r.state === 'done' && r.result) setText(r.result.transcript);
  }, [r.state, r.result]);

  const finish = async (keep: 'both' | 'audio' | 'text') => {
    const res = r.result;
    if (!res) return;
    setSaving(true);
    const base = attachTo || newEntry({ area: eArea, kind: eKind });
    const keepAudio = keep !== 'text';
    const keepText = keep !== 'audio';
    const mergedText = keepText ? [base.text.trim(), text.trim()].filter(Boolean).join('\n\n') : base.text;
    const entry: JournalEntry = {
      ...base,
      kind: eKind,
      area: eArea,
      text: mergedText,
      audio: keepAudio ? { duration: Math.round(res.duration), mime: res.mime, size: res.blob.size } : base.audio,
    };
    if (keepAudio) await saveAudio(entry.id, res.blob);
    actions.saveEntry(entry);
    haptic(16);
    nav.toast(keep === 'both' ? 'Salvat: vocal + transcript' : keep === 'audio' ? 'Salvat: doar vocalul' : 'Salvat: doar transcriptul');
    setSaving(false);
    onClose(entry);
  };

  const switchLang = (l: string) => {
    setLang(l);
    try { localStorage.setItem(langKey, l); } catch { /* ignore */ }
  };

  const recording = r.state === 'recording' || r.state === 'starting';
  return (
    <Sheet title={attachTo ? 'Adaugă vocal' : 'Înregistrare vocală'} onClose={() => { r.cancel(); onClose(); }} closeLabel="Renunță">
      {r.state === 'error' && (
        <div className="jr-rec-error">
          <Microphone size={22} />
          <p>{r.error}</p>
          <button type="button" className="btn" onClick={() => void r.start()}>Încearcă din nou</button>
        </div>
      )}

      {recording && (
        <div className="jr-rec">
          <div className="jr-rec-orb" style={{ ['--lv' as string]: String(r.level) }}>
            <span><Microphone size={34} /></span>
          </div>
          <div className="jr-rec-time">{fmtDuration(r.seconds)}<small> / {fmtDuration(MAX_SECONDS)}</small></div>
          <div className="jr-live">
            {speechSupported() ? (
              r.transcript ? <p>{r.transcript}</p> : <p className="faint">{r.state === 'starting' ? 'Pornesc microfonul…' : 'Vorbește, textul apare aici…'}</p>
            ) : (
              <p className="faint">Browserul ăsta nu poate transcrie live. Se salvează înregistrarea, iar textul îl poți scrie după.</p>
            )}
          </div>
          {r.speechError && <p className="jr-note warn">{r.speechError}</p>}
          <div className="jr-lang">
            {[['ro-RO', 'Română'], ['en-US', 'English']].map(([v, l]) => (
              <button key={v} type="button" className={lang === v ? 'on' : ''} disabled={r.state === 'recording'} onClick={() => switchLang(v)}>{l}</button>
            ))}
          </div>
          <button type="button" className="jr-stop" disabled={r.state !== 'recording'} onClick={() => { haptic(14); void r.stop(); }}>
            <StopIcon size={22} fill="currentColor" /> Gata
          </button>
        </div>
      )}

      {r.state === 'done' && r.result && (
        <div className="jr-review">
          <div className="jr-part">
            <div className="jr-part-head"><span><Microphone size={14} /> Înregistrarea</span><span className="faint">{fmtDuration(r.result.duration)}</span></div>
            <AudioPlayer id="preview" audio={{ duration: r.result.duration, mime: r.result.mime }} blob={r.result.blob} />
          </div>
          <div className="jr-part">
            <div className="jr-part-head"><span><NotePencil size={14} /> Transcript</span>{text && <button type="button" className="jr-del" onClick={() => setText('')}><X size={14} /> Golește</button>}</div>
            <textarea className="jr-text" value={text} onChange={(e) => setText(e.target.value)} placeholder={speechSupported() ? 'Nu s-a înțeles nimic. Poți scrie textul aici.' : 'Scrie aici textul, dacă vrei.'} />
            <p className="jr-note">Poți corecta transcriptul acum sau oricând mai târziu.</p>
          </div>
          {!attachTo && (
            <>
              <div className="jr-kinds sm">
                {KINDS.map((x) => (
                  <button key={x.id} type="button" className={eKind === x.id ? 'on' : ''} onClick={() => setKind(x.id)}>
                    <span className="gtile"><x.icon size={16} /></span>{x.label}
                  </button>
                ))}
              </div>
              <div className="ob-seg2" style={{ marginTop: 10 }}>
                {(['personal', 'work'] as Area[]).map((a) => (
                  <button key={a} type="button" className={eArea === a ? 'on' : ''} style={{ ['--oc' as string]: AREA_COLOR[a] }} onClick={() => setArea(a)}>
                    {a === 'work' ? <Briefcase size={14} /> : <User size={14} />} {a === 'work' ? 'Work' : 'Personal'}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="jr-save">
            <button type="button" className="btn primary block" disabled={saving || !text.trim()} onClick={() => finish('both')}>
              <Check size={17} /> Salvează vocal + transcript
            </button>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn grow" disabled={saving} onClick={() => finish('audio')}><Microphone size={16} /> Doar vocalul</button>
              <button type="button" className="btn grow" disabled={saving || !text.trim()} onClick={() => finish('text')}><NotePencil size={16} /> Doar textul</button>
            </div>
            <button type="button" className="btn block ghost-btn" disabled={saving} onClick={() => { r.cancel(); onClose(); }}>Renunță la înregistrare</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
