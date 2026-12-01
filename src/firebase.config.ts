// Configurația proiectului Firebase (Project settings → General → Your apps → Web app).
// Aceste valori sunt publice prin design — protecția datelor o fac regulile din firestore.rules.
// Pot fi suprascrise la build prin variabile VITE_FIREBASE_*.

const env = import.meta.env;

// Pe kalvin.app autentificarea trece prin același domeniu (vercel.json face proxy pe /__/auth
// spre Firebase), ca Safari/iPhone să nu blocheze login-ul Google/Apple ca „cross-site”.
const OWN_DOMAINS = ['kalvin.app', 'www.kalvin.app'];
const host = typeof window !== 'undefined' ? window.location.hostname : '';
const sameSiteAuthDomain = OWN_DOMAINS.includes(host) ? host : '';

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyCtTvhSoO_6lcHdiZfb7yy7wd7yNo4MOPQ',
  authDomain: sameSiteAuthDomain || env.VITE_FIREBASE_AUTH_DOMAIN || 'kalvin-ac412.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'kalvin-ac412',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'kalvin-ac412.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '960024121197',
  appId: env.VITE_FIREBASE_APP_ID || '1:960024121197:web:4030981b658a1748159464',
};
