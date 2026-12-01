import { useSyncExternalStore } from 'react';
import type { User } from 'firebase/auth';
import {
  collection, doc, onSnapshot, writeBatch, Unsubscribe, DocumentData, getDocsFromServer, query, limit,
} from 'firebase/firestore';
import { AppState } from './types';
import {
  clearGuestState, defaultCategories, normalizeItem, getState, hasContent, readGuestState, rememberTheme, setRemoteState, subscribe, switchUser,
} from './store';
import { authApi, cloudEnabled, db } from './firebase';

/* ───────── Session state ───────── */

export type SyncStatus = 'idle' | 'loading' | 'synced' | 'pending' | 'offline' | 'error';

interface Session {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: { uid: string; email: string | null; name: string | null; photo: string | null; provider: string } | null;
  sync: SyncStatus;
  error: string | null;
  /** problemă cu baza de date (ex. Firestore necreat / reguli greșite) */
  dbError: string | null;
}

let session: Session = { status: cloudEnabled ? 'loading' : 'signedOut', user: null, sync: 'idle', error: null, dbError: null };
const ls = new Set<() => void>();
function setSession(p: Partial<Session>) {
  session = { ...session, ...p };
  ls.forEach((l) => l());
}
export function useSession<T>(sel: (s: Session) => T): T {
  return useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => sel(session)
  );
}

/* ───────── Firestore sync engine ───────── */

type ColName = 'tasks' | 'projects' | 'goals' | 'habits' | 'categories';
const COLS: ColName[] = ['tasks', 'projects', 'goals', 'habits', 'categories'];

let unsubs: Unsubscribe[] = [];
let unsubStore: (() => void) | null = null;
let lastSynced: AppState | null = null;
let currentUid: string | null = null;
let flushQueued = false;

function strip<T extends object>(o: T): DocumentData {
  // Firestore nu acceptă undefined; JSON elimină câmpurile undefined
  return JSON.parse(JSON.stringify(o));
}

/** Scrie în cloud doar ce s-a schimbat față de ultima stare sincronizată */
async function flush() {
  flushQueued = false;
  if (!db || !currentUid || !lastSynced) return;
  const prev = lastSynced;
  const next = getState();
  lastSynced = next;
  const ops: { type: 'set' | 'del'; path: string[]; data?: DocumentData }[] = [];

  for (const c of COLS) {
    const a = prev[c] as { id: string }[];
    const b = next[c] as { id: string }[];
    if (a === b) continue;
    const prevMap = new Map(a.map((x) => [x.id, x]));
    const nextIds = new Set<string>();
    for (const item of b) {
      nextIds.add(item.id);
      if (prevMap.get(item.id) !== item) ops.push({ type: 'set', path: ['users', currentUid, c, item.id], data: strip(item) });
    }
    for (const item of a) if (!nextIds.has(item.id)) ops.push({ type: 'del', path: ['users', currentUid, c, item.id] });
  }
  if (prev.settings !== next.settings) {
    ops.push({ type: 'set', path: ['users', currentUid], data: { settings: strip(next.settings), version: next.version, updatedAt: Date.now() } });
  }
  if (!ops.length) return;

  setSession({ sync: navigator.onLine ? 'pending' : 'offline' });
  try {
    // batch-uri de max. 450 operații (limita Firestore e 500)
    for (let i = 0; i < ops.length; i += 450) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 450)) {
        const [first, ...rest] = op.path;
        const ref = doc(db, first, ...rest);
        if (op.type === 'set') {
          if (op.path.length === 2) batch.set(ref, op.data!, { merge: true });
          else batch.set(ref, op.data!);
        }
        else batch.delete(ref);
      }
      await batch.commit();
    }
    setSession({ sync: 'synced' });
  } catch (e) {
    console.error('Kalvin sync error', e);
    setSession({ sync: 'error', error: 'Nu am putut sincroniza. Verifică conexiunea.' });
  }
}

function queueFlush() {
  if (flushQueued) return;
  flushQueued = true;
  queueMicrotask(flush);
}

function stopSync() {
  unsubs.forEach((u) => u());
  unsubs = [];
  unsubStore?.();
  unsubStore = null;
  lastSynced = null;
  currentUid = null;
}

async function startSync(user: User) {
  if (!db) return;
  stopSync();
  currentUid = user.uid;
  switchUser(user.uid); // afișează instant cache-ul local al acestui cont
  setSession({ sync: 'loading', dbError: null });

  // Prima conectare: dacă în cloud nu există nimic, urcăm datele locale (mod fără cont) sau pornim onboarding
  let cloudEmpty = false;
  try {
    const probe = await withTimeout(
      Promise.all(
        (['tasks', 'projects', 'goals', 'habits'] as const).map((c) => getDocsFromServer(query(collection(db!, 'users', user.uid, c), limit(1))))
      ),
      12000
    );
    cloudEmpty = probe.every((s) => s.empty);
  } catch (e) {
    if (currentUid !== user.uid) return;
    const code = (e as { code?: string }).code;
    if (!navigator.onLine || code === 'unavailable') {
      cloudEmpty = false; // offline — lucrăm din cache și sincronizăm la reconectare
      setSession({ sync: 'offline' });
    } else {
      console.error('Kalvin: baza de date nu răspunde', e);
      setSession({ sync: 'error', dbError: dbErrorMessage(code) });
      return;
    }
  }
  if (currentUid !== user.uid) return;

  // Orice modificare locală → cloud (activ înainte de primul upload, ca nimic să nu se piardă)
  unsubStore = subscribe(({ remote }) => {
    if (!remote) queueFlush();
  });

  if (cloudEmpty) {
    const guest = readGuestState();
    const local = getState();
    const seed = hasContent(local) ? local : guest && hasContent(guest) ? guest : null;
    const name = user.displayName || seed?.settings.name || local.settings.name || '';
    const base: AppState = seed
      ? { ...seed, settings: { ...seed.settings, name: seed.settings.name || name, onboarded: true } }
      : { ...local, categories: local.categories.length ? local.categories : defaultCategories(), settings: { ...local.settings, name } };
    // pornim de la o stare „goală” sincronizată, ca diff-ul să urce tot
    lastSynced = { ...base, tasks: [], projects: [], goals: [], habits: [], categories: [], settings: { ...base.settings, name: '\u0000' } };
    setRemoteState(() => base);
    void flush();
    if (seed && seed === guest) clearGuestState();
  } else {
    lastSynced = getState();
  }

  // Ascultă schimbările în timp real (alt dispozitiv, alt tab)
  const loaded = new Set<string>();
  const markLoaded = (k: string) => {
    loaded.add(k);
    if (loaded.size === COLS.length + 1) setSession({ sync: navigator.onLine ? 'synced' : 'offline' });
  };

  for (const c of COLS) {
    unsubs.push(
      onSnapshot(
        collection(db, 'users', user.uid, c),
        { includeMetadataChanges: false },
        (snap) => {
          if (currentUid !== user.uid) return;
          const items = snap.docs.map((d) => normalizeItem(c, d.data()));
          applyRemote((s) => ({ ...s, [c]: mergeById(s[c] as { id: string }[], items as { id: string }[]) }));
          markLoaded(c);
        },
        (err) => {
          console.error(err);
          setSession({ sync: 'error', dbError: dbErrorMessage(err.code) });
        }
      )
    );
  }
  unsubs.push(
    onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (currentUid !== user.uid) return;
      const data = snap.data();
      if (data?.settings) {
        applyRemote((s) => ({ ...s, settings: { ...s.settings, ...data.settings } }));
        if (data.settings.theme) rememberTheme(data.settings.theme);
      }
      markLoaded('settings');
    })
  );

}

/** Păstrează referințele obiectelor neschimbate (re-render minim, diff corect) */
function mergeById<T extends { id: string }>(local: T[], remote: T[]): T[] {
  const map = new Map(local.map((x) => [x.id, x]));
  return remote.map((r) => {
    const l = map.get(r.id);
    return l && JSON.stringify(l) === JSON.stringify(r) ? l : r;
  });
}

function applyRemote(fn: (s: AppState) => AppState) {
  // modificări locale încă netrimise au prioritate
  if (flushQueued) void flush();
  setRemoteState(fn);
  lastSynced = getState();
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'timeout' })), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

function dbErrorMessage(code?: string) {
  if (code === 'permission-denied') return 'Accesul la date e refuzat. Verifică regulile Firestore (tabul Rules).';
  return 'Nu mă pot conecta la baza de date. Verifică dacă Firestore Database e creat în proiectul Firebase.';
}

/** Reîncearcă sincronizarea fără deconectare */
export function retrySync() {
  const u = authApi.current();
  if (u) void startSync(u);
}

/* ───────── Bootstrap ───────── */

export function initSession() {
  if (!cloudEnabled) return;
  authApi.redirectResult().catch((e) => setSession({ error: (e as { code?: string }).code || 'auth-error' }));
  authApi.onChange((u) => {
    if (u) {
      const provider = u.providerData[0]?.providerId || 'password';
      setSession({
        status: 'signedIn',
        user: { uid: u.uid, email: u.email, name: u.displayName, photo: u.photoURL, provider },
        error: null,
      });
      void startSync(u);
    } else {
      stopSync();
      switchUser(null);
      setSession({ status: 'signedOut', user: null, sync: 'idle' });
    }
  });
  window.addEventListener('online', () => session.status === 'signedIn' && setSession({ sync: 'synced' }));
  window.addEventListener('offline', () => session.status === 'signedIn' && setSession({ sync: 'offline' }));
}

export function clearSessionError() {
  setSession({ error: null });
}

/** Numele introdus la creare cont ajunge după primul eveniment de autentificare */
export function setSessionUserName(name: string) {
  if (session.user) setSession({ user: { ...session.user, name } });
}
