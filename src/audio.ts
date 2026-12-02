/**
 * Înregistrările vocale din jurnal.
 * - local: IndexedDB (redare instant, merge și offline)
 * - cloud: Firestore, users/{uid}/audio/{entryId}__{i}, în bucăți de max. 800 KB
 *   (ca să fie disponibile pe toate dispozitivele, fără Firebase Storage)
 */
import { Bytes, deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { getSessionUid } from './sync';
import { chunkCount, splitChunks } from './journal';

export { chunkCount, fmtDuration, pickMime } from './journal';

const DB_NAME = 'kalvin-audio';
const STORE = 'clips';

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function idbOp<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await idb();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

const key = (id: string, i: number) => `${id}__${i}`;

/** Salvează local și urcă în cloud (dacă există cont). Întoarce dacă a ajuns în cloud. */
export async function saveAudio(id: string, blob: Blob): Promise<boolean> {
  await idbOp('readwrite', (s) => s.put(blob, id)).catch(() => {});
  const uid = getSessionUid();
  if (!db || !uid) return false;
  try {
    const parts = splitChunks(new Uint8Array(await blob.arrayBuffer()));
    for (let i = 0; i < parts.length; i++) {
      await setDoc(doc(db, 'users', uid, 'audio', key(id, i)), { entryId: id, i, n: parts.length, mime: blob.type, data: Bytes.fromUint8Array(parts[i]) });
    }
    return true;
  } catch (e) {
    console.warn('Kalvin: înregistrarea nu a urcat în cloud', e);
    return false;
  }
}

/** Ia înregistrarea: din cache-ul local, altfel din cloud (și o pune în cache) */
export async function getAudio(id: string, mime: string): Promise<Blob | null> {
  const local = await idbOp<Blob | undefined>('readonly', (s) => s.get(id)).catch(() => undefined);
  if (local) return local;
  const uid = getSessionUid();
  if (!db || !uid) return null;
  try {
    const first = await getDoc(doc(db, 'users', uid, 'audio', key(id, 0)));
    if (!first.exists()) return null;
    const n = (first.data().n as number) || 1;
    const parts: Uint8Array[] = [(first.data().data as Bytes).toUint8Array()];
    for (let i = 1; i < n; i++) {
      const d = await getDoc(doc(db, 'users', uid, 'audio', key(id, i)));
      if (d.exists()) parts.push((d.data().data as Bytes).toUint8Array());
    }
    const blob = new Blob(parts as BlobPart[], { type: (first.data().mime as string) || mime });
    await idbOp('readwrite', (s) => s.put(blob, id)).catch(() => {});
    return blob;
  } catch (e) {
    console.warn('Kalvin: nu am putut descărca înregistrarea', e);
    return null;
  }
}

/** Șterge înregistrarea local și din cloud */
export async function deleteAudio(id: string, size: number): Promise<void> {
  await idbOp('readwrite', (s) => s.delete(id)).catch(() => {});
  const uid = getSessionUid();
  if (!db || !uid) return;
  const n = chunkCount(size);
  await Promise.all(Array.from({ length: n }, (_, i) => deleteDoc(doc(db!, 'users', uid, 'audio', key(id, i))).catch(() => {})));
}

