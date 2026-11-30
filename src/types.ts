export type Area = 'work' | 'personal';
export type Priority = 0 | 1 | 2 | 3; // none, low, medium, high
export type Status = 'todo' | 'doing' | 'done';
export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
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
}

export interface Project {
  id: string;
  name: string;
  description: string;
  area: Area;
  color: string;
  icon: string;
  goalId: string | null;
  archived: boolean;
  createdAt: number;
}

export interface Goal {
  id: string;
  title: string;
  why: string;
  area: Area;
  color: string;
  icon: string;
  deadline: string | null;
  archived: boolean;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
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

export interface Settings {
  name: string;
  theme: ThemeId;
  onboarded: boolean;
  dayStart: number; // ora de start timeline
  dayEnd: number;
}

export interface AppState {
  version: number;
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  categories: Category[];
  habits: Habit[];
  settings: Settings;
}

export type AreaFilter = 'all' | Area;
