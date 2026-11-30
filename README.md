# Kalvin

Task manager premium pentru iPhone și desktop: taskuri, proiecte, obiective și obiceiuri, work și personal.
Aplicație web instalabilă (PWA), cu conturi și sincronizare în timp real între dispozitive.

## Funcții

- **Conturi**: Sign in with Apple, Google, email și parolă (cu resetare de parolă). Datele sunt salvate pe utilizator.
- **Sincronizare în timp real** între telefon, desktop și taburi; funcționează și offline și se sincronizează la reconectare.
- **Teme**: Aurora Glass (întunecat, sticlă) și Clean Light (luminos, alb și verde); tema se sincronizează pe toate dispozitivele.
- **Mobil**: tab bar jos, buton +, sheet-uri cu gesturi, swipe pe taskuri.
- **Desktop**: bară laterală cu proiecte, layout pe coloane, calendar lunar cu titlurile taskurilor, ferestre modale, scurtături (N task nou, 1–5 secțiuni, Esc închide).
- **Azi**: progresul zilei, Work / Personal, obiceiuri, restante, listă sau timeline pe ore.
- **Calendar**: lună, săptămână, zi.
- **Proiecte**: listă sau board Kanban, Inbox.
- **Obiective**: procent care crește la fiecare bifă, termen limită, următorul pas.
- **Statistici**: rată de finalizare, trend, streak, timp de focus, activitate, categorii, heatmap obiceiuri.

## Configurare Firebase (o singură dată)

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (de ex. `kalvin-app`).
2. **Build → Authentication → Get started → Sign-in method**: activează **Email/Password** și **Google**.
   Pentru **Apple** e nevoie de un cont Apple Developer (Services ID + key).
3. **Authentication → Settings → Authorized domains**: adaugă `tompson23.github.io`.
4. **Build → Firestore Database → Create database** (production mode), apoi tab-ul **Rules**: lipește conținutul din `firestore.rules` → **Publish**.
5. **Project settings → General → Your apps → Web (</>)** → copiază `firebaseConfig` în `src/firebase.config.ts`
   (sau ca variabile de repo `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID` etc.).

Fără configurare, aplicația merge în **mod local** (fără cont, datele doar pe dispozitiv).

### Login Google/Apple din aplicația instalată pe iPhone

Safari blochează login-ul prin redirect când aplicația și domeniul de autentificare sunt diferite.
Pentru Google/Apple pe iPhone, folosește aplicația de pe **Firebase Hosting** la `https://<project-id>.firebaseapp.com`:
adaugă secretul de repo `FIREBASE_SERVICE_ACCOUNT` (JSON-ul unui service account cu rolul *Firebase Hosting Admin*)
și un fișier `.firebaserc` cu proiectul. Workflow-ul publică automat și acolo.
Email/parolă funcționează peste tot, inclusiv pe GitHub Pages.

## Dezvoltare

```bash
npm install
npm run dev      # http://localhost:5173 (accesibil și din rețea)
npm run build    # build în dist/
```

Testare locală cu emulatoarele Firebase: `firebase emulators:start --only auth,firestore`
și build cu `VITE_USE_EMULATORS=1`.
