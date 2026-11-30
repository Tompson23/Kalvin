// Configurația proiectului Firebase (Project settings → General → Your apps → Web app).
// Aceste valori sunt publice prin design — protecția datelor o fac regulile din firestore.rules.
// Pot fi suprascrise la build prin variabile VITE_FIREBASE_*.

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
};
