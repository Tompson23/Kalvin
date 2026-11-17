# Kalvin

Task manager premium pentru iPhone — taskuri, proiecte, obiective și obiceiuri, work & personal.
Aplicație web instalabilă (PWA): rulează pe ecran complet, offline, cu iconiță pe Home Screen.

## Funcții

- **Azi** — progresul zilei (%), split Work / Personal, obiceiuri zilnice (apă, gym, meditație…), restante, listă sau **timeline pe ore**
- **Calendar** — vizualizare lună, săptămână și zi (timeline), cu filtru Work / Personal
- **Proiecte** — pe Work și Personal, progres per proiect, vizualizare **listă** sau **board (Kanban)**, Inbox pentru taskuri fără dată
- **Obiective** — leagă taskuri și proiecte de un obiectiv; procentul crește la fiecare bifă, cu termen limită și „următorul pas”
- **Statistici** — taskuri bifate, rată de finalizare, trend față de perioada anterioară, streak, timp focus, activitate pe zile, Work vs Personal, cea mai bună zi/oră, categorii, obiective, proiecte, heatmap obiceiuri
- Taskuri cu dată, oră, durată, recurență (zilnic, zile lucrătoare, săptămânal pe zile alese, lunar), prioritate, categorie, checklist, notițe, status
- Swipe stânga pe un task → Mâine / Șterge
- Backup export / import JSON, date demo

## Instalare pe iPhone

1. Deschide linkul aplicației în **Safari**
2. Share → **Add to Home Screen**
3. Deschide Kalvin de pe Home Screen

Datele se salvează local pe telefon (fă backup din Setări).

## Dezvoltare

```bash
npm install
npm run dev      # server local, accesibil și din rețea: http://<ip-calculator>:5173
npm run build    # build static în dist/ (se poate găzdui oriunde: GitHub Pages, Netlify, Vercel)
```
