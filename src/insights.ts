import { normalizeLog } from './storage';
import { addDays, parseDateKey, toDateKey } from './dateUtils';
import type { Exercise, ExerciseSet, LogsByDate } from './types';

export function isSetFilled(set: ExerciseSet): boolean {
  return Boolean(
    set.reps.trim()
    || (set.holdSeconds ?? '').trim()
    || (set.weightMode === 'pounds' && set.pounds.trim()),
  );
}

export function getSetVolume(set: ExerciseSet): number {
  if ((set.holdSeconds ?? '').trim()) {
    return 0;
  }

  const reps = Number(set.reps);
  const pounds = Number(set.pounds);
  if (!Number.isFinite(reps) || reps <= 0) {
    return 0;
  }

  if (set.weightMode !== 'pounds' || !Number.isFinite(pounds) || pounds <= 0) {
    return 0;
  }

  return pounds * reps;
}

export function getSetReps(set: ExerciseSet): number {
  if ((set.holdSeconds ?? '').trim()) {
    return 0;
  }

  const reps = Number(set.reps);
  return Number.isFinite(reps) && reps > 0 ? reps : 0;
}

/** Epley estimated one-rep max for sets of 1 to 12 reps. Returns null past 12 reps where the estimate gets noisy. */
export function estimateOneRepMax(pounds: number, reps: number): number | null {
  if (!Number.isFinite(pounds) || pounds <= 0 || !Number.isFinite(reps) || reps <= 0) {
    return null;
  }
  const wholeReps = Math.round(reps);
  if (wholeReps === 1) return Math.round(pounds);
  if (wholeReps > 12) return null;
  return Math.round(pounds * (1 + wholeReps / 30));
}

/** Warmups are logged and visible, but only main, heavy, and drop sets count as work. */
export function workingSets(sets: ExerciseSet[], structure: Exercise['target']['setStructure']): ExerciseSet[] {
  return structure === 'upper-drop' || structure === 'legs' ? sets.slice(1) : sets;
}

export function normalizeName(name: string | undefined): string {
  return (name ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export interface TopSet {
  pounds: number;
  reps: number;
  volume: number;
}

export interface ExerciseSession {
  dateKey: string;
  sets: ExerciseSet[];
  /** Complete logged rows for per-position prefill; sets above contain working rows only. */
  allSets?: ExerciseSet[];
  volume: number;
  reps: number;
  topSet: TopSet | null;
  heaviest: number;
}

function topSetOf(sets: ExerciseSet[]): TopSet | null {
  let best: TopSet | null = null;
  for (const set of sets) {
    const volume = getSetVolume(set);
    if (volume <= 0) continue;
    if (!best || volume > best.volume) {
      best = { pounds: Number(set.pounds), reps: Number(set.reps), volume };
    }
  }
  return best;
}

type GetExercises = (dateKey: string) => Exercise[];

/** Every day this exercise was logged, newest first. Matches by name so renamed copies on other days still count. */
export function collectExerciseSessions(
  name: string,
  logs: LogsByDate,
  getExercises?: GetExercises,
): ExerciseSession[] {
  const wanted = normalizeName(name);
  if (!wanted) return [];
  const sessions: ExerciseSession[] = [];

  for (const dateKey of Object.keys(logs).sort((a, b) => b.localeCompare(a))) {
    const log = normalizeLog(dateKey, logs[dateKey]);
    if (log.daySkipped) continue;
    const exercises = log.exerciseSnapshot ?? getExercises?.(dateKey) ?? [];
    const nameById = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));
    const structureById = new Map(exercises.map((exercise) => [exercise.id, exercise.target.setStructure]));
    const sets: ExerciseSet[] = [];
    const allSets: ExerciseSet[] = [];
    for (const [exerciseId, detail] of Object.entries(log.details)) {
      const detailName = detail.exerciseName ?? nameById.get(exerciseId);
      if (normalizeName(detailName) !== wanted) continue;
      allSets.push(...detail.sets.filter(isSetFilled));
      sets.push(...workingSets(detail.sets, structureById.get(exerciseId)).filter(isSetFilled));
    }
    if (sets.length === 0) continue;
    const volume = sets.reduce((total, set) => total + getSetVolume(set), 0);
    const reps = sets.reduce((total, set) => total + getSetReps(set), 0);
    const heaviest = Math.max(0, ...sets.map((set) => (set.weightMode === 'pounds' ? Number(set.pounds) || 0 : 0)));
    sessions.push({ dateKey, sets, allSets, volume, reps, topSet: topSetOf(sets), heaviest });
  }

  return sessions;
}

export interface PersonalRecord {
  name: string;
  dateKey: string;
  topSet: TopSet;
  sessions: number;
  /** How the best set reads, such as "BW +25 × 8", when a scorer was given. */
  label?: string;
}

/** Optional scoring for best sets, so body weight moves can rank by the weight actually moved. */
export type SetScorer = (
  set: ExerciseSet,
  exercise: { name: string; kind?: Exercise['kind'] },
  dateKey: string,
) => { score: number; label: string } | null;

/** Best single set (pounds x reps) per exercise across all logs, newest record first. */
export function buildPersonalRecords(logs: LogsByDate, getExercises?: GetExercises, scoreSet?: SetScorer): PersonalRecord[] {
  const records = new Map<string, PersonalRecord>();
  const sessionCounts = new Map<string, Set<string>>();

  for (const dateKey of Object.keys(logs).sort()) {
    const log = normalizeLog(dateKey, logs[dateKey]);
    if (log.daySkipped) continue;
    const exercises = log.exerciseSnapshot ?? getExercises?.(dateKey) ?? [];
    const nameById = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));
    const structureById = new Map(exercises.map((exercise) => [exercise.id, exercise.target.setStructure]));
    const kindById = new Map(exercises.map((exercise) => [exercise.id, exercise.kind]));
    for (const [exerciseId, detail] of Object.entries(log.details)) {
      const name = (detail.exerciseName ?? nameById.get(exerciseId) ?? '').trim();
      const key = normalizeName(name);
      if (!key) continue;
      const filled = workingSets(detail.sets, structureById.get(exerciseId)).filter(isSetFilled);
      if (filled.length === 0) continue;
      const days = sessionCounts.get(key) ?? new Set<string>();
      days.add(dateKey);
      sessionCounts.set(key, days);
      if (scoreSet) {
        let best: { set: ExerciseSet; score: number; label: string } | null = null;
        for (const set of filled) {
          const scored = scoreSet(set, { name, kind: kindById.get(exerciseId) }, dateKey);
          if (scored && (!best || scored.score > best.score)) best = { set, ...scored };
        }
        if (!best) continue;
        const current = records.get(key);
        if (!current || best.score > current.topSet.volume) {
          records.set(key, {
            name,
            dateKey,
            topSet: { pounds: Number(best.set.pounds) || 0, reps: Number(best.set.reps) || 0, volume: best.score },
            sessions: 0,
            label: best.label,
          });
        }
        continue;
      }
      const top = topSetOf(filled);
      if (!top) continue;
      const current = records.get(key);
      if (!current || top.volume > current.topSet.volume) {
        records.set(key, { name, dateKey, topSet: top, sessions: 0 });
      }
    }
  }

  return [...records.entries()]
    .map(([key, record]) => ({ ...record, sessions: sessionCounts.get(key)?.size ?? 0 }))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.topSet.volume - a.topSet.volume);
}

/** Monday-start weeks ending with the week that holds `todayKey`, oldest first. */
export function heatmapWeeks(todayKey: string, weeks: number): string[][] {
  const today = parseDateKey(todayKey);
  const mondayOffset = (today.getDay() + 6) % 7;
  const lastMonday = addDays(today, -mondayOffset);
  return Array.from({ length: weeks }, (_, weekIndex) => {
    const start = addDays(lastMonday, -7 * (weeks - 1 - weekIndex));
    return Array.from({ length: 7 }, (_, day) => toDateKey(addDays(start, day)));
  });
}

/** Points for a small sparkline: one value per session, oldest first, scaled to a 0..1 range. */
export function sparklinePoints(values: number[]): number[] {
  if (values.length === 0) return [];
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min;
  return values.map((value) => (span === 0 ? 0.5 : (value - min) / span));
}

/**
 * What one tap on an empty set's number should fill in: the same set from last
 * time, else the set just above it today, else last time's final set, else the
 * target reps at body weight. Returns null when there is nothing to copy.
 */
export function quickSetValues(
  todaySets: ExerciseSet[],
  setIndex: number,
  previousSets: ExerciseSet[],
  targetReps: number | undefined,
  isStretch: boolean,
): Partial<ExerciseSet> | null {
  const filledPrevious = previousSets.filter(isSetFilled);
  const sameSlot = previousSets[setIndex];
  const earlierToday = todaySets.slice(0, setIndex).reverse().find(isSetFilled);
  const source = (sameSlot && isSetFilled(sameSlot) ? sameSlot : undefined)
    ?? earlierToday
    ?? filledPrevious[filledPrevious.length - 1];

  if (source) {
    if (isStretch) {
      const hold = (source.holdSeconds ?? '').trim() || source.reps.trim();
      return hold ? { holdSeconds: hold, reps: '' } : null;
    }
    return {
      weightMode: source.weightMode,
      pounds: source.weightMode === 'pounds' ? source.pounds : '',
      reps: source.reps,
    };
  }

  if (!isStretch && targetReps && targetReps > 0) {
    return { weightMode: 'bodyweight', pounds: '', reps: String(targetReps) };
  }
  return null;
}
