/**
 * Instalarea Kalvin ca aplicație (PWA) pe telefon și desktop.
 * - Chrome / Edge / Samsung Internet (Android, Windows, macOS, Linux, ChromeOS): instalare cu un click,
 *   prin evenimentul `beforeinstallprompt` (îl prindem cât mai devreme, înainte să pornească React).
 * - Safari (iPhone / iPad / Mac): nu permite instalare din cod, deci arătăm pașii exacți.
 * Aplicația instalată folosește același cont și aceeași bază de date în timp real ca site-ul,
 * deci totul e sincronizat între aplicație și browser, în același timp.
 */
import { useSyncExternalStore } from 'react';

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type Platform = 'ios' | 'android' | 'mac' | 'windows' | 'linux' | 'chromeos' | 'other';
export type Browser = 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'opera' | 'other';

interface InstallState {
  /** prompt nativ disponibil (instalare cu un click) */
  canPrompt: boolean;
  /** rulează deja ca aplicație instalată */
  standalone: boolean;
  /** tocmai a fost instalată în sesiunea asta */
  installed: boolean;
}

let deferred: BIPEvent | null = null;
let st: InstallState = { canPrompt: false, standalone: isStandaloneNow(), installed: false };
const ls = new Set<() => void>();
const set = (p: Partial<InstallState>) => {
  st = { ...st, ...p };
  ls.forEach((l) => l());
};

function isStandaloneNow(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** Apelat o singură dată, la pornire (main.tsx) */
export function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BIPEvent;
    set({ canPrompt: true });
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    set({ canPrompt: false, installed: true });
  });
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', () => set({ standalone: isStandaloneNow() }));
}

/** Deschide fereastra nativă de instalare. Întoarce true dacă utilizatorul a acceptat. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  set({ canPrompt: false });
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === 'accepted') set({ installed: true });
  return outcome === 'accepted';
}

export function useInstall(): InstallState {
  return useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => st
  );
}

/** Detectează sistemul și browserul din user agent (funcție pură, testată) */
export function detect(ua: string, maxTouchPoints = 0): { platform: Platform; browser: Browser } {
  const u = ua.toLowerCase();
  let platform: Platform = 'other';
  // iPadOS se prezintă ca Mac, dar are ecran tactil
  if (/iphone|ipad|ipod/.test(u) || (/macintosh/.test(u) && maxTouchPoints > 1)) platform = 'ios';
  else if (/android/.test(u)) platform = 'android';
  else if (/cros/.test(u)) platform = 'chromeos';
  else if (/macintosh|mac os x/.test(u)) platform = 'mac';
  else if (/windows/.test(u)) platform = 'windows';
  else if (/linux/.test(u)) platform = 'linux';

  let browser: Browser = 'other';
  if (/edg(a|ios)?\//.test(u)) browser = 'edge';
  else if (/opr\/|opera/.test(u)) browser = 'opera';
  else if (/samsungbrowser/.test(u)) browser = 'samsung';
  else if (/firefox|fxios/.test(u)) browser = 'firefox';
  else if (/crios|chrome|chromium/.test(u)) browser = 'chrome';
  else if (/safari/.test(u)) browser = 'safari';
  return { platform, browser };
}

export function currentDevice() {
  return detect(navigator.userAgent, navigator.maxTouchPoints || 0);
}

export const PLATFORM_LABEL: Record<Platform, string> = {
  ios: 'iPhone / iPad',
  android: 'Android',
  mac: 'Mac',
  windows: 'Windows',
  linux: 'Linux',
  chromeos: 'Chromebook',
  other: 'acest dispozitiv',
};

export interface Guide {
  id: string;
  title: string;
  sub: string;
  steps: string[];
}

/** Pașii de instalare pentru fiecare sistem (inclusiv cele pe care nu ești acum) */
export function guides(): Guide[] {
  return [
    {
      id: 'ios', title: 'iPhone și iPad', sub: 'Din Safari',
      steps: ['Deschide kalvin.app în Safari', 'Apasă butonul Share (pătratul cu săgeată în sus)', 'Alege „Add to Home Screen” / „Adaugă pe ecranul principal”', 'Apasă „Add”. Kalvin apare ca aplicație, pe tot ecranul'],
    },
    {
      id: 'android', title: 'Android', sub: 'Din Chrome, Edge sau Samsung Internet',
      steps: ['Deschide kalvin.app în Chrome', 'Apasă „Instalează aplicația” de aici, sau meniul ⋮ → „Instalează aplicația”', 'Confirmă. Kalvin apare în lista de aplicații, ca orice altă aplicație'],
    },
    {
      id: 'mac', title: 'Mac', sub: 'Din Safari, Chrome sau Edge',
      steps: ['Safari (macOS 14+): meniul File → „Add to Dock”', 'Chrome / Edge: iconița de instalare din bara de adresă, sau butonul de aici', 'Kalvin se deschide în fereastra lui, are iconiță în Dock și în Launchpad'],
    },
    {
      id: 'windows', title: 'Windows', sub: 'Din Edge sau Chrome',
      steps: ['Deschide kalvin.app în Edge sau Chrome', 'Apasă butonul de instalare de aici, sau iconița de instalare din bara de adresă', 'Kalvin apare în meniul Start și în bara de activități, cu fereastra lui'],
    },
    {
      id: 'linux', title: 'Linux și Chromebook', sub: 'Din Chrome sau Edge',
      steps: ['Deschide kalvin.app în Chrome', 'Apasă iconița de instalare din bara de adresă, sau butonul de aici', 'Kalvin apare în lansatorul de aplicații'],
    },
  ];
}

/** Ce să-i spunem utilizatorului pe dispozitivul curent, când nu avem prompt nativ */
export function hintFor(platform: Platform, browser: Browser): string {
  if (platform === 'ios') return browser === 'safari' ? 'Apasă Share, apoi „Add to Home Screen”.' : 'Pe iPhone, deschide kalvin.app în Safari, apoi Share → „Add to Home Screen”.';
  if (browser === 'firefox') return 'Firefox nu poate instala aplicații web. Deschide kalvin.app în Chrome sau Edge și instalează de acolo.';
  if (platform === 'mac' && browser === 'safari') return 'În Safari: meniul File → „Add to Dock”.';
  if (platform === 'android') return 'Deschide meniul ⋮ din browser și alege „Instalează aplicația”.';
  return 'Folosește iconița de instalare din bara de adresă a browserului (Chrome sau Edge).';
}
