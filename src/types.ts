export type Area = 'work' | 'personal';
export type Priority = 0 | 1 | 2 | 3; // none, low, medium, high
export type Status = 'todo' | 'doing' | 'done';
export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
  /** termen opțional (YYYY-MM-DD) */
  date?: string | null;
  /** sesiuni cronometrate pe acest subtask */
  timeLog?: TimeEntry[];
  /** HH:mm */
  time?: string | null;
  notes?: string;
  priority?: Priority;
  /** când a fost bifat (pentru istoric) */
  doneAt?: number | null;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  area: Area;
  projectId: string | null;
  goalId: string | null;
  categoryId: string | null;
  priority: Priority;
  /** YYYY-MM-DD — null = inbox / fără dată */
  date: string | null;
  /** folderul din proiect */
  sectionId?: string | null;
  /** ultima zi pentru taskuri pe mai multe zile (YYYY-MM-DD) — null = o singură zi */
  endDate: string | null;
  /** HH:mm — null = oricând în zi */
  time: string | null;
  /** durata în minute */
  duration: number;
  repeat: Repeat;
  /** zilele săptămânii pentru repeat='weekly' (0 = duminică) */
  repeatDays: number[];
  /** status pentru taskuri ne-recurente */
  status: Status;
  /** zilele bifate pentru taskuri recurente */
  doneDates: string[];
  completedAt: number | null;
  subtasks: Subtask[];
  createdAt: number;
  /** rolul față de obiectiv: acțiune (crește %) sau rutină de susținere (nu crește %) */
  goalRole: GoalRole;
  /** impactul acțiunii asupra obiectivului: 1 mic, 2 mediu, 3 mare */
  impact: Impact;
  /** timp estimat în minute (opțional) */
  estimate: number | null;
  /** sesiuni de lucru cronometrate (e = null → cronometru pornit) */
  timeLog: TimeEntry[];
}

export type GoalRole = 'action' | 'support';
export type Impact = 1 | 2 | 3;

export interface TimeEntry {
  s: number;
  e: number | null;
}

export interface MetricEntry {
  /** timestamp */
  t: number;
  value: number;
}

export interface Section {
  id: string;
  name: string;
  color: string;
  /** tag legat: taskurile cu acest tag (sau subtagurile lui) ajung automat aici */
  tagId?: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  area: Area;
  color: string;
  icon: string;
  /** logo / poză personalizată (data URL, max ~160px) — null = iconiță standard */
  image: string | null;
  /** foldere în proiect (ex: Vânzări, Development, Marketing) */
  sections?: Section[];
  goalId: string | null;
  archived: boolean;
  createdAt: number;
}

export interface Goal {
  id: string;
  title: string;
  /** S — descriere concretă a rezultatului */
  description: string;
  /** R — de ce contează */
  why: string;
  /** A — resurse / obstacole anticipate */
  obstacles: string;
  area: Area;
  color: string;
  icon: string;
  /** T — data de start (YYYY-MM-DD) */
  startDate: string;
  /** T — termen estimat */
  deadline: string | null;
  /** M — indicator măsurabil (opțional) */
  metric: GoalMetric | null;
  /** proiectul în care apar acțiunile obiectivului */
  projectId?: string | null;
  /** când a fost atins (timestamp) — oprește cronometrul obiectivului */
  achievedAt: number | null;
  archived: boolean;
  createdAt: number;
}

export interface GoalMetric {
  /** ex: „Venit lunar”, „Greutate” */
  name: string;
  /** ex: „lei”, „kg”, „clienți” */
  unit: string;
  start: number;
  target: number;
  /** istoricul valorilor (ultima = valoarea curentă) */
  log: MetricEntry[];
}

/** Tag (categorie). Cu parentId = subtag (ex: Social media › Video) */
export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  parentId?: string | null;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  area: Area;
  /** de câte ori pe zi */
  perDay: number;
  /** zilele active (0 = duminică) */
  days: number[];
  /** data -> număr de bifări */
  log: Record<string, number>;
  archived: boolean;
  createdAt: number;
}

export type ThemeId = 'glass' | 'clean';

/** Cum lucrează utilizatorul (ales la onboarding) */
export type WorkMode = 'fixed' | 'split' | 'shifts' | 'flexible' | 'none';
/** Pentru ce folosește aplicația mai mult */
export type FocusMode = 'work' | 'personal' | 'both';
export type PeakTime = 'morning' | 'afternoon' | 'evening' | 'varies';

/** Profilul personal completat la onboarding — personalizează aplicația */
export interface UserProfile {
  workMode: WorkMode;
  focus: FocusMode;
  /** cazuri de folosire alese (ex: 'job', 'clients', 'study', 'fitness') */
  uses: string[];
  peak: PeakTime;
  /** când a terminat onboarding-ul (timestamp) */
  completedAt: number | null;
}

export interface Settings {
  name: string;
  theme: ThemeId;
  onboarded: boolean;
  dayStart: number; // ora de start timeline
  dayEnd: number;
  /** program de lucru (HH:mm) — Kalvin „doarme” în afara lui */
  workStart: string;
  workEnd: string;
  /** zilele de lucru (0 = duminică) */
  workDays: number[];
  /** pauză în mijlocul programului (program „cu pauză”) — Kalvin se odihnește atunci */
  lunchStart: string | null;
  lunchEnd: string | null;
  /** profilul din onboarding */
  profile: UserProfile;
  /** pasul la care a rămas onboarding-ul (reluare după închidere) */
  onboardStep: number;
  /** concediu până la (inclusiv) YYYY-MM-DD */
  vacationUntil: string | null;
  /** pauză activă până la (timestamp) */
  breakUntil: number | null;
  /** cu câte ore înainte de termen te avertizează Kalvin (pentru prioritate mare) */
  warnHours: number;
  /** Kalvin plutitor */
  mascot: 'right' | 'left' | 'hidden';
}

/** Tipul unei intrări din jurnal */
export type JournalKind = 'thought' | 'idea' | 'note' | 'feeling';

/** Înregistrarea vocală atașată (fișierul stă în IndexedDB local + Firestore, pe bucăți) */
export interface JournalAudio {
  /** durata, în secunde */
  duration: number;
  mime: string;
  /** dimensiunea în octeți */
  size: number;
}

export interface JournalEntry {
  id: string;
  kind: JournalKind;
  area: Area;
  title: string;
  /** textul scris sau transcriptul (editabil) */
  text: string;
  /** starea de spirit 1–5 (opțional) */
  mood: number | null;
  audio: JournalAudio | null;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AppState {
  version: number;
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  categories: Category[];
  habits: Habit[];
  journal: JournalEntry[];
  settings: Settings;
}

export type AreaFilter = 'all' | Area;
