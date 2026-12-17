export type Weekday =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

/** Editable sessions in the current program. */
export type SessionId =
  | 'Mon CBAT'
  | 'Tue LBSA'
  | 'Wed CBTS'
  | 'Thu LBSA'
  | 'Fri CBAT'
  | 'Dec 18 Bridge'
  | 'Rest / Walk / Badminton';

/** Retired sessions retained for dates and logged snapshots before the split. */
export type LegacySessionId =
  | 'CBL R1'
  | 'SARMS R1'
  | 'CBL R2'
  | 'SARMS R2'
  | 'CBL R3'
  | 'SARMS R3'
  | 'CBL R4'
  | 'SARMS R4'
  | 'Upper A'
  | 'Lower A'
  | 'Upper B'
  | 'Lower B'
  | 'Upper C'
  | 'Walk + Abs';

export type ScheduledSessionId = SessionId | LegacySessionId;

/** Historical log snapshots may name retired sessions or weekdays. */
export type ProgramDay = ScheduledSessionId | Weekday;

export type TabId = 'week' | 'calendar' | 'milestones' | 'logbook' | 'search' | 'settings';

export type ThemeMode = 'dark' | 'light';

export type DayStatus = 'completed' | 'partial' | 'planned' | 'skipped' | 'unlogged' | 'future';

export type WeightMode = 'bodyweight' | 'pounds';

export type ExerciseKind = 'strength' | 'stretch';

export type SetStructure = 'upper-drop' | 'legs' | 'standard';

export interface ExerciseTarget {
  setStructure?: SetStructure;
  sets?: number;
  repMin?: number;
  repMax?: number;
  restSeconds?: number;
}

export interface Exercise {
  id: string;
  day: ProgramDay;
  name: string;
  kind: ExerciseKind;
  target: ExerciseTarget;
  workoutBlock?: 1 | 2;
  workoutLabel?: string;
  blockOrder?: number;
  extra?: boolean;
}

export interface SupersetPair {
  id: string;
  exerciseIds: [string, string];
}

export interface ExerciseSet {
  id: string;
  weightMode: WeightMode;
  pounds: string;
  reps: string;
  /** Stretch holds. Older logs kept this number in `reps`. */
  holdSeconds?: string;
}

export interface ExerciseDetail {
  exerciseName?: string;
  sets: ExerciseSet[];
  legacyNote?: string;
}

export interface WorkoutLog {
  date: string;
  completed: string[];
  skipped: string[];
  details: Record<string, ExerciseDetail>;
  notes: string;
  prNote: string;
  supersets: SupersetPair[];
  daySkipped: boolean;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
  exerciseSnapshot?: Exercise[];
  /** Morning weigh-in in pounds, as typed. */
  bodyWeight?: string;
}

export type LogbookViewMode = 'log' | 'checklist';

export interface Preferences {
  weeklySessionGoal: number;
  defaultRestSeconds: number;
  logbookView: LogbookViewMode;
  /** Per-exercise override, keyed by lowercase exercise name: does it use body weight or a load? */
  loadTypes?: Record<string, ExerciseLoadType>;
}

export type ExerciseLoadType = 'bodyweight' | 'weighted';

export interface GymBackup {
  version: 1;
  exportedAt: string;
  logs: LogsByDate;
  program: ProgramByDay;
  preferences: Preferences;
}

export type LogsByDate = Record<string, WorkoutLog>;

export type ExerciseOrderByDay = Record<SessionId, string[]>;

export type ProgramByDay = Record<SessionId, Exercise[]>;
