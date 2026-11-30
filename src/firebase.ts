import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Auth, GoogleAuthProvider, OAuthProvider, browserLocalPersistence, createUserWithEmailAndPassword, getRedirectResult,
  indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signInWithRedirect, signOut, updateProfile, User, browserPopupRedirectResolver, connectAuthEmulator,
} from 'firebase/auth';
import { Firestore, connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { firebaseConfig } from './firebase.config';

/**
 * Configurația vine din src/firebase.config.ts sau din variabilele VITE_FIREBASE_*.
 * Valorile de config web Firebase NU sunt secrete (sunt publice în orice aplicație web);
 * securitatea datelor e asigurată de regulile Firestore (vezi firestore.rules).
 */
export const cloudEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let app: FirebaseApp | null = null;
export let auth: Auth | null = null;
export let db: Firestore | null = null;

if (cloudEnabled) {
  app = initializeApp(firebaseConfig);
  auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
  // doar pentru dezvoltare/testare locală
  if (import.meta.env.VITE_USE_EMULATORS === '1') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8085);
  }
}

export function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isMobile() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

async function socialSignIn(provider: GoogleAuthProvider | OAuthProvider) {
  if (!auth) throw new Error('cloud-disabled');
  // În aplicația instalată pe iPhone ferestrele popup nu se întorc în aplicație → folosim redirect.
  if (isStandalone() || isMobile()) {
    await signInWithRedirect(auth, provider);
    return;
  }
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
    } else throw e;
  }
}

export const authApi = {
  google() {
    const p = new GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    return socialSignIn(p);
  },
  apple() {
    const p = new OAuthProvider('apple.com');
    p.addScope('email');
    p.addScope('name');
    p.setCustomParameters({ locale: 'ro_RO' });
    return socialSignIn(p);
  },
  async emailSignIn(email: string, password: string) {
    if (!auth) throw new Error('cloud-disabled');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  },
  async emailSignUp(name: string, email: string, password: string) {
    if (!auth) throw new Error('cloud-disabled');
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
  },
  async resetPassword(email: string) {
    if (!auth) throw new Error('cloud-disabled');
    await sendPasswordResetEmail(auth, email.trim());
  },
  async signOut() {
    if (auth) await signOut(auth);
  },
  onChange(cb: (u: User | null) => void) {
    if (!auth) return () => {};
    return onAuthStateChanged(auth, cb);
  },
  /** Erori apărute la întoarcerea dintr-un login prin redirect */
  async redirectResult() {
    if (!auth) return;
    await getRedirectResult(auth);
  },
};

export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code || (e as Error)?.message || '';
  const map: Record<string, string> = {
    'auth/invalid-email': 'Adresa de email nu e validă.',
    'auth/missing-password': 'Introdu parola.',
    'auth/weak-password': 'Parola trebuie să aibă minim 6 caractere.',
    'auth/email-already-in-use': 'Există deja un cont cu acest email. Intră în cont.',
    'auth/invalid-credential': 'Email sau parolă greșite.',
    'auth/wrong-password': 'Email sau parolă greșite.',
    'auth/user-not-found': 'Nu există cont cu acest email.',
    'auth/too-many-requests': 'Prea multe încercări. Mai încearcă în câteva minute.',
    'auth/network-request-failed': 'Fără conexiune la internet.',
    'auth/popup-closed-by-user': 'Fereastra de autentificare a fost închisă.',
    'auth/cancelled-popup-request': 'Autentificare anulată.',
    'auth/operation-not-allowed': 'Metoda de autentificare nu e activată în Firebase.',
    'auth/unauthorized-domain': 'Domeniul nu e autorizat în Firebase (Authentication → Settings → Authorized domains).',
    'auth/account-exists-with-different-credential': 'Emailul e deja folosit cu altă metodă de autentificare.',
    'auth/invalid-oauth-client-id': 'Sign in with Apple nu e configurat încă.',
    'cloud-disabled': 'Sincronizarea în cloud nu e configurată încă.',
  };
  return map[code] || 'A apărut o eroare. Încearcă din nou.';
}
