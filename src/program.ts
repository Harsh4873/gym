import type { Exercise, ExerciseKind, ExerciseTarget, LegacySessionId, ProgramDay, ScheduledSessionId, SessionId, Weekday } from './types';

export const WEEK_DAYS: Weekday[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const SESSION_IDS: SessionId[] = [
  'Mon CBAT', 'Tue LBSA', 'Wed CBTS', 'Thu LBSA', 'Fri CBAT',
];

export const LEGACY_CYCLE_SESSION_IDS: LegacySessionId[] = [
  'CBL R1', 'SARMS R1', 'CBL R2', 'SARMS R2', 'CBL R3', 'SARMS R3', 'CBL R4', 'SARMS R4',
];
export const LEGACY_SESSION_IDS: LegacySessionId[] = [
  ...LEGACY_CYCLE_SESSION_IDS, 'Upper A', 'Lower A', 'Upper B', 'Lower B', 'Upper C', 'Walk + Abs',
];

export const BRIDGE_SESSION: SessionId = 'Dec 18 Bridge';
export const REST_DAY_SESSION: SessionId = 'Rest / Walk / Badminton';
export const PROGRAM_SESSION_IDS: SessionId[] = [...SESSION_IDS, BRIDGE_SESSION, REST_DAY_SESSION];

export const SESSION_MUSCLE_LABELS: Partial<Record<SessionId, string>> = {
  'Mon CBAT': 'Chest, biceps, abs, triceps',
  'Tue LBSA': 'Legs, back, shoulders, abs',
  'Wed CBTS': 'Chest, biceps, triceps, shoulders',
  'Thu LBSA': 'Legs, back, shoulders, abs',
  'Fri CBAT': 'Chest, biceps, abs, triceps',
  'Dec 18 Bridge': 'Chest, back, legs, abs',
};

export function sessionDisplayLabel(session: string): string {
  if (session === REST_DAY_SESSION) return 'Rest day';
  const known = SESSION_MUSCLE_LABELS[session as SessionId];
  if (known) return known;
  // Codes from the older rotation.
  if (session.startsWith('CBL ')) return 'Chest, back, legs';
  if (session.startsWith('SARMS ')) return 'Shoulders and arms';
  if (/^(?:Upper|Lower) [ABC]$/.test(session)) return `${session.slice(0, 5)} body`;
  return session;
}

/** One word for a calendar square: the first muscle group, or Rest. */
export function sessionShortLabel(session: string): string {
  if (session === REST_DAY_SESSION) return 'Rest';
  return session.startsWith('SARMS ') ? 'Arms' : sessionDisplayLabel(session).split(/[ ,]/)[0];
}

export const CYCLE_LENGTH = SESSION_IDS.length;
const LEGACY_CYCLE_LENGTH = LEGACY_CYCLE_SESSION_IDS.length;
export const CYCLE_ANCHOR_DATE = '2026-11-21';
export const CYCLE_ANCHOR_SESSION: LegacySessionId = 'CBL R3';
export const PROGRAM_TIME_ZONE = 'America/Chicago';
export const PROGRAM_NOTES =
  'Upper body: one warm-up set, one main set, then one heavy set with a drop set, both close to failure. Legs: stop 1–2 reps before failure. Abs: 3 sets of 10–15.';

export function isWeekday(value: string): value is Weekday {
  return (WEEK_DAYS as readonly string[]).includes(value);
}

export function isSessionId(value: string): value is SessionId {
  return (PROGRAM_SESSION_IDS as readonly string[]).includes(value);
}

export function isProgramDay(value: string): value is ProgramDay {
  return isSessionId(value) || (LEGACY_SESSION_IDS as readonly string[]).includes(value) || isWeekday(value);
}

export function programDaySlug(day: string): string {
  return day.toLowerCase().replace(/\s+/g, '-');
}

/** Whole calendar days between two YYYY-MM-DD keys, using UTC date parts so DST cannot shift the count. */
export function daysBetweenDateKeys(fromKey: string, toKey: string): number {
  const [fromYear, fromMonth, fromDay] = fromKey.split('-').map(Number);
  const [toYear, toMonth, toDay] = toKey.split('-').map(Number);
  return Math.round(
    (Date.UTC(toYear, toMonth - 1, toDay) - Date.UTC(fromYear, fromMonth - 1, fromDay)) / 86_400_000,
  );
}

/**
 * The first day the Mon-Sat calendar schedule applies. Earlier dates keep the
 * old daily cycle so logged history shows the session it was logged under.
 */
export const WEEKLY_SCHEDULE_START = '2026-12-11';
export const SPLIT_SCHEDULE_START = '2026-12-17';
export const NEW_SCHEDULE_START = '2026-12-18';
export const WEEKLY_FIVE_DAY_START = '2026-12-21';
/** A Monday, and the session the Mon-Sat rotation starts from on that day. */
export const WEEKLY_ANCHOR_DATE = '2026-12-14';
export const WEEKLY_ANCHOR_SESSION: LegacySessionId = 'CBL R4';
/** The Friday and Saturday before the first anchored week. */
const WEEKLY_SCHEDULE_OVERRIDES: Readonly<Record<string, LegacySessionId>> = {
  '2026-12-11': 'SARMS R3',
  '2026-12-12': 'CBL R3',
};

function getDailyCycleSession(dateKey: string): LegacySessionId {
  const anchorIndex = LEGACY_CYCLE_SESSION_IDS.indexOf(CYCLE_ANCHOR_SESSION);
  const offset = daysBetweenDateKeys(CYCLE_ANCHOR_DATE, dateKey);
  const index = ((offset + anchorIndex) % LEGACY_CYCLE_LENGTH + LEGACY_CYCLE_LENGTH) % LEGACY_CYCLE_LENGTH;
  return LEGACY_CYCLE_SESSION_IDS[index];
}

/** Walk and abs days on the calendar schedule. */
export function isScheduleRestDay(dateKey: string): boolean {
  if (dateKey < WEEKLY_SCHEDULE_START) {
    return false;
  }
  const offset = daysBetweenDateKeys(WEEKLY_ANCHOR_DATE, dateKey);
  if (dateKey >= WEEKLY_FIVE_DAY_START) {
    const weekday = ((offset % 7) + 7) % 7;
    return weekday >= 5;
  }
  if (dateKey >= NEW_SCHEDULE_START) return dateKey === '2026-12-19' || dateKey === '2026-12-20';
  if (dateKey >= SPLIT_SCHEDULE_START) return false;
  return ((offset % 7) + 7) % 7 === 6;
}

/**
 * Resolve a calendar date. Earlier dates retain the historical daily and
 * Monday-Saturday cycles; the split uses a fixed weekday map from its start.
 */
export function getSessionForDate(dateKey: string): ScheduledSessionId {
  if (dateKey >= WEEKLY_FIVE_DAY_START) {
    const weekday = ((daysBetweenDateKeys(WEEKLY_FIVE_DAY_START, dateKey) % 7) + 7) % 7;
    return weekday >= 5 ? REST_DAY_SESSION : SESSION_IDS[weekday];
  }
  if (dateKey >= NEW_SCHEDULE_START) {
    return dateKey === NEW_SCHEDULE_START ? BRIDGE_SESSION : REST_DAY_SESSION;
  }
  if (dateKey === SPLIT_SCHEDULE_START) return 'Upper A';
  if (dateKey < WEEKLY_SCHEDULE_START) {
    return getDailyCycleSession(dateKey);
  }

  if (isScheduleRestDay(dateKey)) {
    return 'Walk + Abs';
  }

  const override = WEEKLY_SCHEDULE_OVERRIDES[dateKey];
  if (override) {
    return override;
  }

  const offset = daysBetweenDateKeys(WEEKLY_ANCHOR_DATE, dateKey);
  const weeks = Math.floor(offset / 7);
  const dayOfWeek = offset - weeks * 7;
  const trainingDays = weeks * 6 + Math.min(dayOfWeek, 5);
  const anchorIndex = LEGACY_CYCLE_SESSION_IDS.indexOf(WEEKLY_ANCHOR_SESSION);
  return LEGACY_CYCLE_SESSION_IDS[((trainingDays + anchorIndex) % LEGACY_CYCLE_LENGTH + LEGACY_CYCLE_LENGTH) % LEGACY_CYCLE_LENGTH];
}

export function isStretchSectionLabel(label: string | undefined): boolean {
  return label === 'Stretch' || label === 'Morning Stretch';
}

/**
 * The app tracks strength and stretch exercises. Court sports used to live in the
 * program as cardio entries; the names are still recognised here so migrations
 * and log normalisation can strip them from data written by older versions.
 */
export function isBannedAbExercise(name: string): boolean {
  return /^(ab roller|dead bug|pallof press)$/i.test(name.trim());
}

export function isRetiredCourtSport(name: string): boolean {
  return /basketball|badminton/i.test(name);
}

export function isStretchExercise(name: string): boolean {
  return /stretch|fold|mobility|pose|cat.?cow|bird.?dog|open.?book|hip switches|adductor rock.?back|thoracic rotation|warm-?up/i.test(name);
}

export function inferExerciseKind(name: string): ExerciseKind {
  return isStretchExercise(name) ? 'stretch' : 'strength';
}

export function createDefaultExerciseTarget(name: string, kind = inferExerciseKind(name)): ExerciseTarget {
  if (kind === 'stretch') {
    return {
      sets: 2,
      restSeconds: 30,
    };
  }

  return {
    sets: 3,
    repMin: 8,
    repMax: 12,
    restSeconds: 90,
  };
}

function buildExerciseId(day: ProgramDay, slot: number): string {
  return `${programDaySlug(day)}-${slot}`;
}

/**
 * A slot is an exercise's permanent identity inside a day. Exercise ids are
 * built as `${day}-${slot}`, and logged sets are stored under that id, so a slot
 * must never be renumbered or handed to a different movement — reordering a day
 * is free, but reusing a slot would point old weights and reps at the wrong
 * exercise. New movements always take the next unused slot.
 */
interface ProgramEntry {
  slot: number;
  name: string;
  /** Only for entries whose name does not classify them, like a timed routine. */
  kind?: ExerciseKind;
  target?: ExerciseTarget;
  workoutBlock?: 1 | 2;
  workoutLabel?: string;
  /** Order of this block among all blocks (including external) for the day. */
  blockOrder?: number;
  extra?: boolean;
}

const CALF_TARGET: ExerciseTarget = { sets: 2, repMin: 15, repMax: 20, restSeconds: 60 };
export const LOWER_BODY_TARGET: ExerciseTarget = { sets: 3, repMin: 10, repMax: 12, restSeconds: 90 };
/** What LOWER_BODY_TARGET shipped as before v19, so untouched copies follow the new one. */
export const LOWER_BODY_TARGET_V18: ExerciseTarget = { sets: 2, repMin: 10, repMax: 12, restSeconds: 90 };
/** Hinges and rows that sit between strength and hypertrophy work. */
const MID_RANGE_TARGET: ExerciseTarget = { sets: 3, repMin: 8, repMax: 10, restSeconds: 90 };
const WALK_TARGET: ExerciseTarget = { sets: 1, restSeconds: 0 };
/** Isolation and abs: lighter loads, more reps, short rest. */
const HYPERTROPHY_TARGET: ExerciseTarget = { sets: 3, repMin: 10, repMax: 15, restSeconds: 60 };
/** Compound presses, pulls, and dips: heavier loads with full rest. */
const STRENGTH_TARGET: ExerciseTarget = { sets: 4, repMin: 6, repMax: 10, restSeconds: 120 };
export const SPLIT_TARGET: ExerciseTarget = { sets: 2, repMin: 8, repMax: 12, restSeconds: STRENGTH_TARGET.restSeconds };
export const PUMP_TARGET: ExerciseTarget = { sets: 2, repMin: 12, repMax: 15, restSeconds: HYPERTROPHY_TARGET.restSeconds };
const TRICEPS_7X7_TARGET: ExerciseTarget = { sets: 7, repMin: 7, repMax: 7, restSeconds: 60 };

function buildWorkoutBlock(
  workoutBlock: 1 | 2,
  workoutLabel: string,
  blockOrder: number,
  entries: Array<Omit<ProgramEntry, 'workoutBlock' | 'workoutLabel' | 'blockOrder'>>,
): ProgramEntry[] {
  return entries.map((entry) => ({ ...entry, workoutBlock, workoutLabel, blockOrder }));
}

const DAILY_STRETCH_TARGET: ExerciseTarget = { sets: 1, restSeconds: 0 };

/** Stretch stays separate from abs and lifting. */
function stretchBlock(
  blockOrder: number,
  entries: Array<{ slot: number; name: string }>,
): ProgramEntry[] {
  return entries.map(({ slot, name }) => ({
    slot,
    name,
    kind: 'stretch' as ExerciseKind,
    target: DAILY_STRETCH_TARGET,
    workoutLabel: 'Stretch',
    blockOrder,
  }));
}

/** Keep distinct workout sections separate even when they share a block number. */
export function getWorkoutSectionKey(exercise: {
  workoutLabel?: string;
  blockOrder?: number;
  workoutBlock?: 1 | 2;
}): string {
  return `${getWorkoutSectionOrder(exercise)}::${exercise.workoutLabel ?? ''}`;
}

export function getWorkoutSectionOrder(exercise: {
  blockOrder?: number;
  workoutBlock?: 1 | 2;
}): number {
  return exercise.blockOrder ?? exercise.workoutBlock ?? 1;
}

/**
 * Session order follows the stored list. Finished work sinks inside its own
 * section, so a completed morning stretch stays under that heading.
 */
export function orderExercisesForSession(exercises: Exercise[], finishedIds: ReadonlySet<string>): Exercise[] {
  const sections: Exercise[][] = [];
  for (const exercise of exercises) {
    const section = sections[sections.length - 1];
    const lead = section?.[0];
    if (section && lead && getWorkoutSectionKey(exercise) === getWorkoutSectionKey(lead)) {
      section.push(exercise);
    } else {
      sections.push([exercise]);
    }
  }

  return sections.flatMap((section) => {
    const pending: Exercise[] = [];
    const finished: Exercise[] = [];
    for (const exercise of section) {
      if (finishedIds.has(exercise.id)) finished.push(exercise);
      else pending.push(exercise);
    }
    return [...pending, ...finished];
  });
}

/** An exercise added at the end of a day joins that day's last block, not Morning Stretch. */
export function sectionFieldsForAddedExercise(
  dayExercises: Exercise[],
  kind: ExerciseKind,
): Pick<Exercise, 'workoutBlock' | 'workoutLabel' | 'blockOrder'> {
  const last = dayExercises[dayExercises.length - 1];
  if (!last) return {};

  if (isStretchSectionLabel(last.workoutLabel) && kind !== 'stretch') {
    return {
      workoutBlock: last.workoutBlock ?? 1,
      workoutLabel: 'Strength',
      blockOrder: getWorkoutSectionOrder(last) + 1,
    };
  }

  if (!last.workoutLabel && last.blockOrder === undefined && last.workoutBlock === undefined) {
    return {};
  }

  return {
    ...(last.workoutBlock ? { workoutBlock: last.workoutBlock } : {}),
    ...(last.workoutLabel ? { workoutLabel: last.workoutLabel } : {}),
    blockOrder: getWorkoutSectionOrder(last),
  };
}

/** Apply the morning schedule to older snapshots without replacing their exercises. */
export function moveStretchToMorning(exercises: Exercise[]): Exercise[] {
  const stretches = exercises.filter((exercise) => exercise.workoutLabel === 'Stretch');
  if (stretches.length === 0) return exercises;
  const stretchIsPrefix = stretches.every((exercise, index) => exercises[index] === exercise);
  if (stretchIsPrefix) return exercises;

  const remaining = exercises.filter((exercise) => exercise.workoutLabel !== 'Stretch');
  const sectionOrders = [...new Set(remaining.map(getWorkoutSectionOrder))].sort((a, b) => a - b);
  return [
    ...stretches.map((exercise) => ({ ...exercise, workoutLabel: 'Morning Stretch', blockOrder: 1 })),
    ...remaining.map((exercise) => ({
      ...exercise,
      blockOrder: sectionOrders.indexOf(getWorkoutSectionOrder(exercise)) + 2,
    })),
  ];
}

export function listWorkoutSectionLabels(exercises: Array<{
  workoutLabel?: string;
  blockOrder?: number;
  workoutBlock?: 1 | 2;
}>): string[] {
  const labels: string[] = [];
  const seen = new Set<string>();

  for (const exercise of exercises) {
    if (!exercise.workoutLabel) {
      continue;
    }

    const key = getWorkoutSectionKey(exercise);
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    labels.push(exercise.workoutLabel);
  }

  return labels;
}

const STRETCH_ROUTINE: Array<{ slot: number; name: string }> = [
  { slot: 1, name: 'Cat-Cow' },
  { slot: 2, name: 'Bird Dog' },
  { slot: 3, name: 'Hip Flexor Stretch' },
  { slot: 4, name: 'Glute Bridge' },
  { slot: 5, name: "Child's Pose" },
  { slot: 6, name: 'Figure-4 Glute Stretch' },
];

function sessionStretch(): ProgramEntry[] {
  return stretchBlock(1, STRETCH_ROUTINE);
}

function sessionLifts(session: ScheduledSessionId, entries: Array<Omit<ProgramEntry, 'workoutBlock' | 'workoutLabel' | 'blockOrder'>>): ProgramEntry[] {
  return buildWorkoutBlock(1, session, 2, entries);
}

/**
 * SHIPPED_DEFAULT_PROGRAM_V3..V9 and V12–V16 below stay populated on purpose — they
 * are the signature tables `reconcileProgramWithDefaults` uses to recognise
 * entries that older versions shipped, so devices that already store them are
 * migrated instead of stranded. V18 is the date-anchored CBL/SARMS cycle.
 */
export const LEGACY_DEFAULT_PROGRAM: Partial<Record<ProgramDay, ProgramEntry[]>> = {
  'CBL R1': [
    ...sessionStretch(),
    ...sessionLifts('CBL R1', [
      { slot: 7, name: 'Flat Bench', target: STRENGTH_TARGET },
      { slot: 8, name: 'Lat Pulldown', target: STRENGTH_TARGET },
      { slot: 9, name: 'Hack Squat', target: LOWER_BODY_TARGET },
      { slot: 10, name: 'Ab Machine', target: HYPERTROPHY_TARGET },
      { slot: 11, name: 'Calf Raises', target: CALF_TARGET, extra: true },
      { slot: 12, name: 'Tibialis Raise', target: CALF_TARGET, extra: true },
    ]),
  ],
  'SARMS R1': [
    ...sessionStretch(),
    ...sessionLifts('SARMS R1', [
      { slot: 7, name: 'Dumbbell Shoulder Press', target: STRENGTH_TARGET },
      { slot: 11, name: 'Lateral Raises', target: HYPERTROPHY_TARGET },
      { slot: 8, name: 'Incline Curls', target: HYPERTROPHY_TARGET },
      { slot: 9, name: 'Overhead Extension', target: HYPERTROPHY_TARGET },
      { slot: 10, name: 'Leg Raises', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'CBL R2': [
    ...sessionStretch(),
    ...sessionLifts('CBL R2', [
      { slot: 7, name: 'Flat DB Bench', target: STRENGTH_TARGET },
      { slot: 8, name: 'Low Row', target: STRENGTH_TARGET },
      { slot: 9, name: 'Hip Thrust', target: LOWER_BODY_TARGET },
      { slot: 11, name: 'RDL', target: MID_RANGE_TARGET },
      { slot: 10, name: 'Back Extension + Incline Sit-Ups', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'SARMS R2': [
    ...sessionStretch(),
    ...sessionLifts('SARMS R2', [
      { slot: 7, name: 'Military Press', target: STRENGTH_TARGET },
      { slot: 8, name: 'Preacher Curl', target: HYPERTROPHY_TARGET },
      { slot: 9, name: 'Dips', target: STRENGTH_TARGET },
      { slot: 10, name: 'Ab Machine', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'CBL R3': [
    ...sessionStretch(),
    ...sessionLifts('CBL R3', [
      { slot: 7, name: 'Incline Bench', target: STRENGTH_TARGET },
      { slot: 11, name: 'Cable Row', target: MID_RANGE_TARGET },
      { slot: 9, name: 'Bulgarian Split Squat', target: LOWER_BODY_TARGET },
      { slot: 12, name: 'RDL', target: MID_RANGE_TARGET },
      { slot: 10, name: 'Leg Raises', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'SARMS R3': [
    ...sessionStretch(),
    ...sessionLifts('SARMS R3', [
      { slot: 7, name: 'Lateral Raises', target: HYPERTROPHY_TARGET },
      { slot: 8, name: 'Hammer Curl', target: HYPERTROPHY_TARGET },
      { slot: 9, name: 'Triceps 7x7', target: TRICEPS_7X7_TARGET },
      { slot: 10, name: 'Back Extension + Incline Sit-Ups', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'CBL R4': [
    ...sessionStretch(),
    ...sessionLifts('CBL R4', [
      { slot: 7, name: 'Incline Smith Bench', target: STRENGTH_TARGET },
      { slot: 8, name: 'Lat Pulldown', target: STRENGTH_TARGET },
      { slot: 9, name: 'Hack Squat', target: LOWER_BODY_TARGET },
      { slot: 10, name: 'Ab Machine', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'SARMS R4': [
    ...sessionStretch(),
    ...sessionLifts('SARMS R4', [
      { slot: 12, name: 'Lateral Raises', target: HYPERTROPHY_TARGET },
      { slot: 8, name: 'EZ Bar Curls', target: HYPERTROPHY_TARGET },
      { slot: 9, name: 'Zottman Curls', target: HYPERTROPHY_TARGET, extra: true },
      { slot: 10, name: 'Overhead Extension', target: HYPERTROPHY_TARGET },
      { slot: 11, name: 'Leg Raises', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'Walk + Abs': [
    ...sessionStretch(),
    ...sessionLifts('Walk + Abs', [
      { slot: 7, name: 'Walk', kind: 'stretch', target: WALK_TARGET },
      { slot: 8, name: 'Leg Raises', target: HYPERTROPHY_TARGET },
    ]),
  ],
};

const V20_DEFAULT_PROGRAM: Record<'Upper A' | 'Lower A' | 'Upper B' | 'Lower B' | 'Upper C' | 'Walk + Abs', ProgramEntry[]> = {
  'Upper A': [
    ...sessionStretch(),
    ...sessionLifts('Upper A', [
      { slot: 7, name: 'Flat Bench', target: SPLIT_TARGET },
      { slot: 8, name: 'Low Row', target: SPLIT_TARGET },
      { slot: 9, name: 'Dumbbell Shoulder Press', target: SPLIT_TARGET },
      { slot: 10, name: 'Incline Curls', target: SPLIT_TARGET },
      { slot: 11, name: 'Overhead Extension', target: SPLIT_TARGET },
      { slot: 12, name: 'Leg Raises', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'Lower A': [
    ...sessionStretch(),
    ...sessionLifts('Lower A', [
      { slot: 7, name: 'RDL', target: SPLIT_TARGET },
      { slot: 8, name: 'Bulgarian Split Squat', target: SPLIT_TARGET },
      { slot: 9, name: 'Goblet Squat', target: SPLIT_TARGET, extra: true },
      { slot: 10, name: 'Calf Raises', target: CALF_TARGET, extra: true },
      { slot: 11, name: 'Leg Raises', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'Upper B': [
    ...sessionStretch(),
    ...sessionLifts('Upper B', [
      { slot: 7, name: 'Incline Bench', target: SPLIT_TARGET },
      { slot: 8, name: 'Lat Pulldown', target: SPLIT_TARGET },
      { slot: 9, name: 'Lateral Raises', target: SPLIT_TARGET },
      { slot: 10, name: 'EZ Bar Curls', target: SPLIT_TARGET },
      { slot: 11, name: 'Dips', target: SPLIT_TARGET },
      { slot: 12, name: 'Back Extension + Incline Sit-Ups', target: HYPERTROPHY_TARGET },
    ]),
  ],
  'Lower B': [
    ...sessionStretch(),
    ...sessionLifts('Lower B', [
      { slot: 7, name: 'DB Romanian Deadlift', target: SPLIT_TARGET },
      { slot: 8, name: 'Hip Thrust', target: SPLIT_TARGET },
      { slot: 9, name: 'Lunges', target: SPLIT_TARGET },
      { slot: 10, name: 'Tibialis Raise', target: CALF_TARGET, extra: true },
    ]),
  ],
  'Upper C': [
    ...sessionStretch(),
    ...sessionLifts('Upper C', [
      { slot: 7, name: 'Incline DB Press', target: PUMP_TARGET },
      { slot: 8, name: 'Cable Row', target: PUMP_TARGET },
      { slot: 9, name: 'Lateral Raises', target: PUMP_TARGET },
      { slot: 10, name: 'Hammer Curl', target: PUMP_TARGET },
      { slot: 11, name: 'Rope Pushdown', target: PUMP_TARGET },
    ]),
  ],
  'Walk + Abs': LEGACY_DEFAULT_PROGRAM['Walk + Abs']!,
};

export const UPPER_DROP_TARGET: ExerciseTarget = { sets: 4, repMin: 8, repMax: 12, restSeconds: 90, setStructure: 'upper-drop' };
export const LEGS_TARGET: ExerciseTarget = { sets: 3, repMin: 8, repMax: 12, restSeconds: 90, setStructure: 'legs' };
export const ABS_TARGET: ExerciseTarget = { sets: 3, repMin: 10, repMax: 15, restSeconds: 60, setStructure: 'standard' };

export const DEFAULT_PROGRAM: Record<SessionId, ProgramEntry[]> = {
  'Mon CBAT': [...sessionLifts('Mon CBAT', [
    { slot: 7, name: 'Flat Bench', target: UPPER_DROP_TARGET },
    { slot: 8, name: 'Incline Curls', target: UPPER_DROP_TARGET },
    { slot: 9, name: 'Rope Pushdown', target: UPPER_DROP_TARGET },
    { slot: 10, name: 'Leg Raises', target: ABS_TARGET },
  ])],
  'Tue LBSA': [...sessionLifts('Tue LBSA', [
    { slot: 7, name: 'Leg Press', target: LEGS_TARGET },
    { slot: 8, name: 'Lat Pulldown', target: UPPER_DROP_TARGET },
    { slot: 9, name: 'Dumbbell Shoulder Press', target: UPPER_DROP_TARGET },
    { slot: 10, name: 'Incline Sit-Ups', target: ABS_TARGET },
  ])],
  'Wed CBTS': [...sessionLifts('Wed CBTS', [
    { slot: 7, name: 'Incline DB Press', target: UPPER_DROP_TARGET },
    { slot: 8, name: 'Face-Away Cable Curls', target: UPPER_DROP_TARGET },
    { slot: 9, name: 'Overhead Extension', target: UPPER_DROP_TARGET },
    { slot: 10, name: 'Lateral Raises', target: UPPER_DROP_TARGET },
  ])],
  'Thu LBSA': [...sessionLifts('Thu LBSA', [
    { slot: 7, name: 'DB Romanian Deadlift', target: LEGS_TARGET },
    { slot: 8, name: 'Cable Row', target: UPPER_DROP_TARGET },
    { slot: 9, name: 'Face Pulls', target: UPPER_DROP_TARGET },
    { slot: 10, name: 'Ab Machine', target: ABS_TARGET },
  ])],
  'Fri CBAT': [...sessionLifts('Fri CBAT', [
    { slot: 7, name: 'Cable Flyes', target: UPPER_DROP_TARGET },
    { slot: 8, name: 'Hammer Curls', target: UPPER_DROP_TARGET },
    { slot: 9, name: 'Dips', target: UPPER_DROP_TARGET },
    { slot: 10, name: 'Leg Raises', target: ABS_TARGET },
  ])],
  'Dec 18 Bridge': [...sessionStretch(), ...sessionLifts('Dec 18 Bridge', [
    { slot: 7, name: 'Flat Bench', target: UPPER_DROP_TARGET },
    { slot: 8, name: 'Lat Pulldown', target: UPPER_DROP_TARGET },
    { slot: 9, name: 'Leg Press', target: LEGS_TARGET },
    { slot: 10, name: 'Leg Raises', target: ABS_TARGET },
  ])],
  'Rest / Walk / Badminton': [],
};

/** Each option has its own permanent slot, so a swapped movement never inherits another movement's logged sets. */
export const SWAP_GROUPS: Partial<Record<SessionId, ReadonlyArray<ReadonlyArray<{ slot: number; name: string; target: ExerciseTarget }>>>> = {
  'Thu LBSA': [
    [{ slot: 7, name: 'DB Romanian Deadlift', target: LEGS_TARGET }, { slot: 20, name: 'Hip Thrust', target: LEGS_TARGET }],
    [{ slot: 9, name: 'Face Pulls', target: UPPER_DROP_TARGET }, { slot: 21, name: 'Dumbbell Shoulder Press', target: UPPER_DROP_TARGET }, { slot: 22, name: 'Lateral Raises', target: UPPER_DROP_TARGET }],
  ],
  'Tue LBSA': [[{ slot: 9, name: 'Dumbbell Shoulder Press', target: UPPER_DROP_TARGET }, { slot: 20, name: 'Lateral Raises', target: UPPER_DROP_TARGET }, { slot: 21, name: 'Face Pulls', target: UPPER_DROP_TARGET }]],
  'Fri CBAT': [[{ slot: 9, name: 'Dips', target: UPPER_DROP_TARGET }, { slot: 20, name: 'Skullcrushers', target: UPPER_DROP_TARGET }]],
};

export function swapOptions(exercise: Exercise): Exercise[] {
  if (!isSessionId(exercise.day)) return [];
  const group = SWAP_GROUPS[exercise.day]?.find((options) => options.some((option) => buildExerciseId(exercise.day, option.slot) === exercise.id));
  return group?.map((option) => ({ ...exercise, id: buildExerciseId(exercise.day, option.slot), name: option.name, target: { ...option.target } })) ?? [];
}

/**
 * Every id the default program has ever shipped, so a migration can tell three
 * cases apart: an id still in DEFAULT_PROGRAM is the same movement, an id only
 * here was retired on purpose, and an id in neither was added by hand in the
 * app and must be kept. The stored name is compared against this too, so a slot
 * renamed in the default picks up its new name while a rename made in the app
 * is kept.
 *
 * This record is cumulative. Retiring a movement means removing it from
 * DEFAULT_PROGRAM and leaving its entry here — dropping it from both would
 * strand the exercise on devices that already store it, because the migration
 * would read it as hand-added. Entries are grouped by the schema version that
 * introduced them.
 */
const SHIPPED_DEFAULT_PROGRAM_V3: Record<Weekday, string[]> = {
  Monday: [
    'Flat Bench Press',
    'Wall Calf Stretch',
    'Standing Hamstring Stretch with Heel Elevated',
    'Incline Dumbbell Press',
    'Standing Quad Stretch',
    'Standing Hip Flexor Stretch',
    'Standing Figure 4 Glute Stretch',
    'Cable Flyes',
    'Forward Fold',
    'Tibialis Stretch',
    'Basketball 60 Minutes',
  ],
  Tuesday: [
    'Incline Bicep Curls',
    'Ab Machine',
    'Face Away Cable Curls',
    'Back Extensions + Incline Sit-Ups',
    'EZ Bar Curls + Concentration Curls',
    'Leg Raises',
    'Basketball 30 Minutes',
  ],
  Wednesday: [
    'Dumbbell Shoulder Press',
    'Wall Calf Stretch',
    'Lateral Raises',
    'Standing Hamstring Stretch with Heel Elevated',
    'Standing Quad Stretch',
    'Front Raises',
    'Standing Hip Flexor Stretch',
    'Standing Figure 4 Glute Stretch',
    'Face Pulls',
    'Forward Fold',
    'Tibialis Stretch',
    'Basketball 60 Minutes',
  ],
  Thursday: [
    'Tricep Superset',
    'Cable Triceps Pushdown',
    'Overhead Triceps Extension',
    'Dips',
    'Ab Machine',
    'Back Extensions + Incline Sit-Ups',
    'Leg Raises',
    'Basketball 30 Minutes',
  ],
  Friday: [
    'Low Row',
    'Lat Pulldowns',
    'Shoulder Stretch',
    'Single Arm Lat Row',
    'Lat Stretch',
    'Single Arm Lat Pull',
    'Trap Stretch',
    'Forward Fold',
    'Standing Hamstring Stretch with Heel Elevated',
    'Basketball 60 Minutes',
  ],
  Saturday: ['Full Body Stretch'],
  Sunday: ['Back Extension', 'Abs Circuit', 'Incline Sit-Ups', 'Ab Machine', 'Leg Raises', 'Ab Rolls'],
};

/** Slots v4 introduced, keyed by the exact slot number each was given. */
const SHIPPED_DEFAULT_PROGRAM_V4: Record<Weekday, Record<number, string>> = {
  Monday: {
    12: 'Seated Calf Raise',
    13: 'Tibialis Raise',
    14: 'Bent-Knee Calf Stretch',
  },
  Tuesday: {
    8: 'Badminton 60 Minutes',
    9: 'Dead Bug',
    10: 'Hip Thrust',
  },
  Wednesday: {
    13: 'Rear Delt Fly',
    14: 'Leg Press',
    15: 'Standing Calf Raise',
    16: 'Open-Book T-Spine Stretch',
  },
  Thursday: {
    9: 'Pallof Press',
    10: 'Badminton 60 Minutes',
  },
  Friday: {
    11: 'Seated Calf Raise',
  },
  Saturday: {},
  Sunday: {
    7: 'Pallof Press',
    8: 'Wall Calf Stretch',
    9: 'Bent-Knee Calf Stretch',
    10: 'Standing Hamstring Stretch with Heel Elevated',
    11: 'Standing Hip Flexor Stretch',
    12: 'Standing Figure 4 Glute Stretch',
    13: '90/90 Hip Stretch',
    14: 'Knee-to-Wall Ankle Stretch',
    15: 'Open-Book T-Spine Stretch',
    16: 'Forward Fold',
  },
};

/** Slots v5 introduced. */
const SHIPPED_DEFAULT_PROGRAM_V5: Record<Weekday, Record<number, string>> = {
  Monday: {},
  Tuesday: {
    11: 'Ab Rolls',
  },
  Wednesday: {
    17: 'Hip Thrust',
  },
  Thursday: {},
  Friday: {},
  Saturday: {},
  Sunday: {
    17: 'Full Body Stretch',
  },
};

/** Slots and names shipped immediately before the current weekly-plan reset. */
const SHIPPED_DEFAULT_PROGRAM_V6: Record<Weekday, Record<number, string>> = {
  Monday: {
    4: 'Incline Dumbbell Press',
    6: 'Standing Hip Flexor Stretch',
    7: 'Standing Figure 4 Glute Stretch',
    8: 'Cable Flyes',
    11: 'Basketball 60 Minutes',
    15: 'Machine Chest Press',
    16: 'Cable Triceps Pushdown',
    17: 'Overhead Triceps Extension',
    18: 'Dynamic Warm-Up',
  },
  Tuesday: {
    1: 'Incline Bicep Curls',
    2: 'Ab Machine',
    3: 'Face Away Cable Curls',
    8: 'Badminton 60 Minutes',
    11: 'Ab Rolls',
    12: 'Hammer Curls',
    13: 'Lateral Raises',
    14: 'Rear Delt Fly',
    15: 'Dynamic Warm-Up',
    16: 'Standing Hip Flexor Stretch',
  },
  Wednesday: {
    7: 'Standing Hip Flexor Stretch',
    8: 'Standing Figure 4 Glute Stretch',
    12: 'Basketball 60 Minutes',
    18: 'Dumbbell Bench Press',
    19: 'Incline Dumbbell Press',
    20: 'Dips',
    21: 'Tricep Superset',
    22: 'Shoulder Stretch',
  },
  Thursday: {
    5: 'Ab Machine',
    7: 'Leg Raises',
    10: 'Badminton 60 Minutes',
    11: 'Dumbbell Shoulder Press',
    12: 'Face Pulls',
    13: 'EZ Bar Curls + Concentration Curls',
    14: 'Preacher Curl',
    15: 'Standing Hip Flexor Stretch',
  },
  Friday: {
    1: 'Low Row',
    2: 'Lat Pulldowns',
    4: 'Single Arm Lat Row',
    9: 'Standing Hamstring Stretch with Heel Elevated',
    12: 'Leg Press',
    13: 'Hip Thrust',
    14: 'Standing Calf Raise',
    15: 'Back Extension',
    16: 'Ab Machine',
    17: 'Standing Hip Flexor Stretch',
  },
  Saturday: {
    2: 'Abs Circuit',
    3: 'Push-Ups',
    4: '10 Min Ab Workout',
  },
  Sunday: {
    8: 'Wall Calf Stretch',
    10: 'Standing Hamstring Stretch with Heel Elevated',
    11: 'Standing Hip Flexor Stretch',
    12: 'Standing Figure 4 Glute Stretch',
    17: 'Full Body Stretch',
    18: 'Cat-Cow',
    19: "Child's Pose",
  },
};

/**
 * Slots the v7 weekly-plan reset introduced or renamed. These were missing from
 * the map when v7 shipped, so v8's retirements are the first to depend on them.
 * Renamed slots appear here under their v7 names; the flattened map keeps every
 * name a slot has ever shipped under, so neither the old nor the new default
 * name reads as a personal rename.
 */
const SHIPPED_DEFAULT_PROGRAM_V7: Record<Weekday, Record<number, string>> = {
  Monday: {
    6: 'Hip Flexor Stretch',
    7: 'Figure-4 Glute Stretch',
    19: 'Standing Biceps Stretch',
    20: 'Tricep Superset',
    21: 'Doorway Chest Stretch',
    22: 'Cross-Body Shoulder Stretch',
    23: 'Lat Stretch',
    24: 'Cat-Cow',
    25: 'Bird Dogs',
    26: 'Glute Bridges',
    27: "World's Greatest Stretch",
    28: 'Reverse Lunges',
    29: 'Lateral Band Walks',
  },
  Tuesday: {
    3: 'Face-Away Cable Curls',
    16: 'Hip Flexor Stretch',
    17: 'Cat-Cow',
    18: 'Bird Dogs',
    19: 'Glute Bridges',
    20: "World's Greatest Stretch",
    21: 'Reverse Lunges',
    22: 'Lateral Band Walks',
    23: 'Figure-4 Glute Stretch',
  },
  Wednesday: {
    7: 'Hip Flexor Stretch',
    8: 'Figure-4 Glute Stretch',
    23: 'Flat Bench Press',
    24: 'Skullcrushers',
    25: 'Standing Biceps Stretch',
    26: 'Doorway Chest Stretch',
    27: 'Cross-Body Shoulder Stretch',
    28: 'Lat Stretch',
    29: 'Cat-Cow',
    30: 'Bird Dogs',
    31: 'Glute Bridges',
    32: "World's Greatest Stretch",
    33: 'Reverse Lunges',
    34: 'Lateral Band Walks',
  },
  Thursday: {
    15: 'Hip Flexor Stretch',
    16: 'Cat-Cow',
    17: 'Bird Dogs',
    18: 'Glute Bridges',
    19: "World's Greatest Stretch",
    20: 'Reverse Lunges',
    21: 'Lateral Band Walks',
    22: 'Figure-4 Glute Stretch',
  },
  Friday: {
    2: 'Lat Pulldown',
    18: 'Hack Squat',
    19: 'Leg Curl',
    20: 'Bulgarian Split Squat',
  },
  Saturday: {
    4: '10-Minute Ab Workout',
  },
  Sunday: {
    12: 'Figure-4 Glute Stretch',
    20: '10-Minute Stretch Video',
    21: 'Half-Kneeling Hip Flexor Stretch',
  },
};

/**
 * Slots the v8 weekly-plan reset introduced. This version reorganises the site
 * to show exercises only, dropping court sports and extraneous stretches while
 * keeping the daily stretch routine.
 */
const SHIPPED_DEFAULT_PROGRAM_V8: Record<Weekday, Record<number, string>> = {
  Monday: {
    1: 'Bench',
    4: 'Incline DB',
    6: 'Hip Flexor Stretch',
    7: 'Figure-4 Glute Stretch',
    8: 'Cable Fly',
    15: 'Machine Chest',
    16: 'Tricep Pushdown',
    17: 'Overhead Extension',
    24: 'Cat-Cow',
    25: 'Bird Dog',
    26: 'Glute Bridge',
    30: 'Dips',
    31: "Child's Pose",
    32: 'Standing Hamstring Stretch',
    33: 'Hip Flexor Stretch',
    34: 'Glute Bridge',
    35: "Child's Pose",
    36: 'Figure-4 Glute Stretch',
  },
  Tuesday: {
    1: 'Incline Curls',
    2: 'Ab Machine',
    6: 'Leg Raises',
    9: 'Dead Bug',
    11: 'Ab Rolls',
    12: 'Hammer Curls',
    16: 'Hip Flexor Stretch',
    17: 'Cat-Cow',
    18: 'Bird Dog',
    19: 'Glute Bridge',
    23: 'Figure-4 Glute Stretch',
    24: 'Lat Pulldown',
    25: 'Low Row',
    26: 'Single-Arm Row',
    27: 'Face Pulls',
    28: 'Preacher Curl',
    29: "Child's Pose",
  },
  Wednesday: {
    7: 'Hip Flexor Stretch',
    8: 'Figure-4 Glute Stretch',
    16: 'Open-Book T-Spine',
    19: 'Incline DB',
    20: 'Dips',
    23: 'Bench',
    29: 'Cat-Cow',
    30: 'Bird Dog',
    31: 'Glute Bridge',
    35: 'Machine Chest',
    36: 'Cable Fly',
    37: 'Tricep Pushdown',
    38: 'Overhead Extension',
    39: "Child's Pose",
    40: 'Shoulder Stretch',
    41: 'Cat-Cow',
    42: 'Bird Dog',
  },
  Thursday: {
    5: 'Ab Machine',
    7: 'Leg Raises',
    12: 'Face Pulls',
    14: 'Preacher Curl',
    15: 'Hip Flexor Stretch',
    16: 'Cat-Cow',
    17: 'Bird Dog',
    18: 'Glute Bridge',
    22: 'Figure-4 Glute Stretch',
    23: 'Ab Rolls',
    24: 'Dead Bug',
    25: 'Lat Pulldown',
    26: 'Low Row',
    27: 'Single-Arm Row',
    28: 'Incline Curls',
    29: 'Hammer Curls',
    30: "Child's Pose",
  },
  Friday: {
    12: 'Leg Press',
    13: 'Hip Thrust',
    14: 'Calf Raise',
    15: 'Back Extension',
    17: 'Hip Flexor Stretch',
    18: 'Hack Squat',
    19: 'Leg Curl',
    20: 'Bulgarian Split Squat',
    21: 'Cat-Cow',
    22: 'Bird Dog',
    23: 'Glute Bridge',
    24: "Child's Pose",
    25: 'Figure-4 Glute Stretch',
  },
  Saturday: {
    5: 'Ab Machine',
    6: 'Leg Raises',
    7: 'Ab Rolls',
    8: 'Dead Bug',
    9: 'Cat-Cow',
    10: 'Bird Dog',
    11: 'Hip Flexor Stretch',
    12: 'Glute Bridge',
    13: "Child's Pose",
    14: 'Figure-4 Glute Stretch',
  },
  Sunday: {
    11: 'Hip Flexor Stretch',
    12: 'Figure-4 Glute Stretch',
    18: 'Cat-Cow',
    19: "Child's Pose",
    22: 'Bird Dog',
    23: 'Glute Bridge',
  },
};

/**
 * Slots the v9 follow-up changes. Retain the prior names in V8 so stored
 * default exercises can be recognised and migrated, while these replacements
 * keep Thursday's existing Abs slots stable.
 */
const SHIPPED_DEFAULT_PROGRAM_V9: Record<Weekday, Record<number, string>> = {
  Monday: {},
  Tuesday: {},
  Wednesday: {},
  Thursday: {
    23: 'Back Extension',
    24: 'Incline Sit-Ups',
  },
  Friday: {},
  Saturday: {},
  Sunday: {},
};

/** Slots v12 renamed for the Tuesday and Thursday Biceps + Shoulders lifts. */
const SHIPPED_DEFAULT_PROGRAM_V12: Record<Weekday, Record<number, string>> = {
  Monday: {},
  Tuesday: {
    24: 'Dumbbell Shoulder Press',
    25: 'Military Press',
    26: 'Lateral Raises Machine',
    12: 'Lateral Raises Dumbbell',
    1: 'Front Raises',
    27: 'Face Pulls',
  },
  Wednesday: {},
  Thursday: {
    25: 'Dumbbell Shoulder Press',
    26: 'Military Press',
    28: 'Lateral Raises Machine',
    29: 'Lateral Raises Dumbbell',
    14: 'Front Raises',
    12: 'Face Pulls',
  },
  Friday: {},
  Saturday: {},
  Sunday: {},
};

/**
 * Slots v13 renamed or reintroduced so Tuesday/Thursday stop shipping duplicate
 * shoulder work, actually include biceps, and every abs day has a full circuit.
 * Names are the search-tab movements already in the library.
 */
const SHIPPED_DEFAULT_PROGRAM_V13: Record<Weekday, Record<number, string>> = {
  Monday: {},
  Tuesday: {
    1: 'Incline Curls',
    12: 'Hammer Curls',
    26: 'Lateral Raises',
    28: 'Preacher Curl',
    30: 'Front Raises',
    31: 'Incline Sit-Ups',
    32: 'Abs Circuit',
  },
  Wednesday: {},
  Thursday: {
    28: 'Lateral Raises',
    31: 'Incline Curls',
    32: 'Hammer Curls',
    33: 'Preacher Curl',
    34: 'Abs Circuit',
  },
  Friday: {},
  Saturday: {
    2: 'Abs Circuit',
    15: 'Incline Sit-Ups',
  },
  Sunday: {},
};

/** Slots v14 kept on the shortened Monday so today's lift can drop the extra chest and evening stretch. */
const SHIPPED_DEFAULT_PROGRAM_V14: Record<Weekday, Record<number, string>> = {
  Monday: {
    1: 'Bench',
    3: 'Standing Hamstring Stretch with Heel Elevated',
    4: 'Incline DB',
    17: 'Overhead Extension',
    30: 'Dips',
  },
  Tuesday: {},
  Wednesday: {},
  Thursday: {},
  Friday: {},
  Saturday: {},
  Sunday: {},
};

/**
 * Slots v15 introduced for the locked weekly remap. New movements take the next
 * unused slot. Prior v15 names stay here after later retirements so stored
 * defaults still migrate.
 */
const SHIPPED_DEFAULT_PROGRAM_V15: Record<Weekday, Record<number, string>> = {
  Monday: {
    1: 'Flat Bench',
    4: 'Incline Bench',
    37: 'Ab Machine',
    38: 'Leg Raises',
    39: 'Incline Sit-Ups',
    40: 'Back Extension + Incline Sit-Ups',
  },
  Tuesday: {
    12: 'Hammer Curl',
    33: 'Tricep Pushdown',
    34: 'Overhead Extension',
    35: 'Dips',
  },
  Wednesday: {
    43: 'Ab Machine',
    44: 'Leg Raises',
    45: 'Incline Sit-Ups',
    46: 'Back Extension + Incline Sit-Ups',
  },
  Thursday: {
    27: 'Single Arm Row',
    35: 'Low Row',
    36: 'Lat Pulldown',
    37: 'Bench',
    38: 'Incline DB',
    39: 'Cable Fly',
    40: 'Flat DB Bench',
    41: 'Incline Smith Bench',
  },
  Friday: {
    26: 'Tibialis Raise',
  },
  Saturday: {
    4: '10 min ab workout',
    16: 'Incline Curls',
    17: 'Hammer Curls',
    18: 'Tricep Pushdown',
    19: 'Zottman Curls',
    20: 'Triceps 7x7',
    21: 'Nippard Superset',
    22: 'EZ Bar Curl + Concentration Curl',
  },
  Sunday: {},
};

/** Slots v16 introduced for Sunday EXTRA shoulders. New movements take unused slots. */
const SHIPPED_DEFAULT_PROGRAM_V16: Record<Weekday, Record<number, string>> = {
  Monday: {},
  Tuesday: {},
  Wednesday: {},
  Thursday: {},
  Friday: {},
  Saturday: {},
  Sunday: {
    24: 'Military Press',
    25: 'Lateral Raises',
    26: 'Front Raises',
    27: 'Incline DB Row',
  },
};

/** Slots v18 introduced for the date-anchored CBL/SARMS cycle. */
const SHIPPED_DEFAULT_PROGRAM_V18: Partial<Record<LegacySessionId, Record<number, string>>> = {
  'CBL R1': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Flat Bench',
    8: 'Lat Pulldown',
    9: 'Hack Squat',
    10: 'Ab Machine',
    11: 'Calf Raises',
    12: 'Tibialis Raise',
  },
  'SARMS R1': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Dumbbell Shoulder Press',
    8: 'Incline Curls',
    9: 'Overhead Extension',
    10: 'Leg Raises',
  },
  'CBL R2': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Flat DB Bench',
    8: 'Low Row',
    9: 'Hip Thrust',
    10: 'Back Extension + Incline Sit-Ups',
  },
  'SARMS R2': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Military Press',
    8: 'Preacher Curl',
    9: 'Dips',
    10: 'Ab Machine',
  },
  'CBL R3': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Incline Bench',
    8: 'Face Pulls',
    9: 'Bulgarian Split Squat',
    10: 'Leg Raises',
  },
  'SARMS R3': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Lateral Raises',
    8: 'Hammer Curl',
    9: 'Triceps 7x7',
    10: 'Back Extension + Incline Sit-Ups',
  },
  'CBL R4': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Incline Smith Bench',
    8: 'Lat Pulldown',
    9: 'Hack Squat',
    10: 'Ab Machine',
  },
  'SARMS R4': {
    1: 'Cat-Cow',
    2: 'Bird Dog',
    3: 'Hip Flexor Stretch',
    4: 'Glute Bridge',
    5: "Child's Pose",
    6: 'Figure-4 Glute Stretch',
    7: 'Front Raises',
    8: 'EZ Bar Curls',
    9: 'Zottman Curls',
    10: 'Overhead Extension',
    11: 'Leg Raises',
  },
};

/**
 * The daily stretch block v21 shipped at the start of each weekday session.
 * v22 folds it into the guided mobility and stretch routine, so these slots are
 * retired: a stored copy is recognised here and dropped at the next migration.
 */
const SHIPPED_DEFAULT_PROGRAM_V21_STRETCH: Partial<Record<SessionId, Record<number, string>>> = Object.fromEntries(
  SESSION_IDS.map((session) => [session, Object.fromEntries(STRETCH_ROUTINE.map(({ slot, name }) => [slot, name]))]),
);

/** Exercise id to name for every weekday stretch slot v22 retired. */
export const RETIRED_WEEKDAY_STRETCH: ReadonlyMap<string, string> = new Map(
  SESSION_IDS.flatMap((session) => STRETCH_ROUTINE.map(({ slot, name }) => [buildExerciseId(session, slot), name] as const)),
);

/**
 * A stored copy of a retired weekday stretch: its slot id, still a stretch or
 * still under the name it shipped with. A slot renamed into a lift is kept.
 */
export function isRetiredWeekdayStretch(exercise: Pick<Exercise, 'id' | 'name' | 'kind'>): boolean {
  const shippedName = RETIRED_WEEKDAY_STRETCH.get(exercise.id);
  return shippedName !== undefined && (exercise.kind === 'stretch' || exercise.name === shippedName);
}

const SHIPPED_SLOT_GROUPS: Record<Weekday, Record<number, string>>[] = [
  SHIPPED_DEFAULT_PROGRAM_V4,
  SHIPPED_DEFAULT_PROGRAM_V5,
  SHIPPED_DEFAULT_PROGRAM_V6,
  SHIPPED_DEFAULT_PROGRAM_V7,
  SHIPPED_DEFAULT_PROGRAM_V8,
  SHIPPED_DEFAULT_PROGRAM_V9,
  SHIPPED_DEFAULT_PROGRAM_V12,
  SHIPPED_DEFAULT_PROGRAM_V13,
  SHIPPED_DEFAULT_PROGRAM_V14,
  SHIPPED_DEFAULT_PROGRAM_V15,
  SHIPPED_DEFAULT_PROGRAM_V16,
];

/**
 * Every name each slot has ever shipped under. A stored name found in its
 * slot's set was written by a default, not by hand, so it may follow the
 * current default; anything else is a personal rename and wins.
 */
export const SHIPPED_DEFAULT_EXERCISE_NAMES: ReadonlyMap<string, ReadonlySet<string>> = (() => {
  const names = new Map<string, Set<string>>();
  const record = (id: string, name: string) => {
    const existing = names.get(id);
    if (existing) {
      existing.add(name);
    } else {
      names.set(id, new Set([name]));
    }
  };

  for (const day of WEEK_DAYS) {
    SHIPPED_DEFAULT_PROGRAM_V3[day].forEach((name, index) => record(buildExerciseId(day, index + 1), name));
    for (const group of SHIPPED_SLOT_GROUPS) {
      for (const [slot, name] of Object.entries(group[day])) {
        record(buildExerciseId(day, Number(slot)), name);
      }
    }
  }

  for (const session of LEGACY_SESSION_IDS) {
    for (const [slot, name] of Object.entries(SHIPPED_DEFAULT_PROGRAM_V18[session] ?? {})) {
      record(buildExerciseId(session, Number(slot)), name);
    }
    for (const entry of [...(LEGACY_DEFAULT_PROGRAM[session] ?? []), ...(V20_DEFAULT_PROGRAM[session as keyof typeof V20_DEFAULT_PROGRAM] ?? [])]) {
      record(buildExerciseId(session, entry.slot), entry.name);
    }
  }

  for (const session of PROGRAM_SESSION_IDS) {
    for (const [slot, name] of Object.entries(SHIPPED_DEFAULT_PROGRAM_V21_STRETCH[session] ?? {})) {
      record(buildExerciseId(session, Number(slot)), name);
    }
  }

  // The current default counts as shipped too, so a rename made in the app is
  // still recognised as personal at the next migration.
  for (const session of PROGRAM_SESSION_IDS) {
    for (const entry of DEFAULT_PROGRAM[session]) {
      record(buildExerciseId(session, entry.slot), entry.name);
    }
  }

  return names;
})();

function buildProgram<K extends ScheduledSessionId>(days: K[], defaults: Partial<Record<ProgramDay, ProgramEntry[]>>): Record<K, Exercise[]> {
  return days.reduce((program, day) => {
    program[day] = (defaults[day] ?? []).map((entry) => {
      const kind = entry.kind ?? inferExerciseKind(entry.name);

      return {
        id: buildExerciseId(day, entry.slot),
        day,
        name: entry.name,
        kind,
        target: entry.target ? { ...entry.target } : createDefaultExerciseTarget(entry.name, kind),
        ...(entry.workoutBlock ? { workoutBlock: entry.workoutBlock } : {}),
        ...(entry.workoutLabel ? { workoutLabel: entry.workoutLabel } : {}),
        ...(entry.blockOrder ? { blockOrder: entry.blockOrder } : {}),
        ...(entry.extra ? { extra: true } : {}),
      };
    });

    return program;
  }, {} as Record<K, Exercise[]>);
}

export const PROGRAM = buildProgram(PROGRAM_SESSION_IDS, DEFAULT_PROGRAM);
export const LEGACY_PROGRAM = buildProgram(LEGACY_SESSION_IDS, { ...LEGACY_DEFAULT_PROGRAM, ...V20_DEFAULT_PROGRAM });

export function programExercisesForDate(dateKey: string, program: Partial<Record<SessionId, Exercise[]>> = PROGRAM): Exercise[] {
  const session = getSessionForDate(dateKey);
  return isSessionId(session) ? program[session] ?? PROGRAM[session] : LEGACY_PROGRAM[session];
}
