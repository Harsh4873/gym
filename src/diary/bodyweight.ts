import type { ExerciseGuide } from '../exerciseLibrary';
import { normalizeName, workingSets } from '../insights';
import type { Exercise, ExerciseLoadType, ExerciseSet, LogsByDate, Preferences } from '../types';

/**
 * Movements where you lift yourself. Weight typed for these is extra load
 * (a belt or vest), not the whole weight moved.
 */
const BODYWEIGHT_NAME = new RegExp(
  [
    'push[- ]?ups?',
    'pull[- ]?ups?',
    'chin[- ]?ups?',
    '\\bdips?\\b',
    'plank',
    'crunch',
    'sit[- ]?ups?',
    'leg raises?',
    'ab roller',
    'tibialis raises?',
    'knee raises?',
    'toes to bar',
    'hanging',
    'burpee',
    'mountain climber',
    'inverted row',
    'back extension',
    'hyperextension',
    'pistol',
    'air squat',
    'bodyweight',
    'body weight',
    'muscle[- ]?up',
    'l[- ]?sit',
    'dead bug',
    'hollow',
    'nordic',
    'jump',
    'v[- ]?ups?',
  ].join('|'),
  'i',
);

/** Words that mean a load is in your hands or on a machine, even if the movement could be body weight. */
const LOADED_NAME = /barbell|dumbbell|\bdb\b|\bez\b|machine|smith|cable|kettlebell|\bkb\b|sled|press|bench|curl|row|pulldown|deadlift|squat rack|hack|leg press|extension machine|raise machine|pec deck|fly|flye/i;

export function loadTypeKey(name: string): string {
  return normalizeName(name);
}

/**
 * Body weight or weighted. Your own choice wins, then the exercise's name,
 * then the library's equipment for an exact match. Anything unknown counts
 * as weighted, so a lift never shows a made-up "BW".
 */
export function getLoadType(
  exercise: { name: string; kind?: Exercise['kind'] },
  preferences: Pick<Preferences, 'loadTypes'>,
  guide?: Pick<ExerciseGuide, 'recordId' | 'equipment' | 'source'>,
): ExerciseLoadType {
  const chosen = preferences.loadTypes?.[loadTypeKey(exercise.name)];
  if (chosen) return chosen;
  if (exercise.kind === 'stretch') return 'bodyweight';
  if (BODYWEIGHT_NAME.test(exercise.name) && !/machine|assisted|weighted/i.test(exercise.name)) return 'bodyweight';
  if (LOADED_NAME.test(exercise.name)) return 'weighted';
  if (guide?.recordId && guide.source === 'library' && /body only/i.test(guide.equipment ?? '')) return 'bodyweight';
  return 'weighted';
}

/** Your most recent weigh-in on or before this day, with the day it was logged. */
export function bodyWeightOn(dateKey: string, logs: LogsByDate): { pounds: number; dateKey: string } | null {
  let best: { pounds: number; dateKey: string } | null = null;
  for (const [key, log] of Object.entries(logs)) {
    if (key > dateKey || !log?.bodyWeight) continue;
    const pounds = Number(log.bodyWeight);
    if (!Number.isFinite(pounds) || pounds <= 0) continue;
    if (!best || key > best.dateKey) best = { pounds, dateKey: key };
  }
  return best;
}

/** Weigh-ins oldest first. */
export function bodyWeightHistory(logs: LogsByDate, fromDateKey = '0000-00-00'): Array<{ dateKey: string; pounds: number }> {
  return Object.entries(logs)
    .filter(([key, log]) => key >= fromDateKey && Number(log?.bodyWeight) > 0)
    .map(([key, log]) => ({ dateKey: key, pounds: Number(log.bodyWeight) }))
    .sort((left, right) => left.dateKey.localeCompare(right.dateKey));
}

/**
 * Pounds moved in one set. On a body weight exercise that is your body weight
 * plus any added load; without a weigh-in it is only the added load.
 */
export function setLoadVolume(set: ExerciseSet, loadType: ExerciseLoadType, bodyWeight: number | null): number {
  if ((set.holdSeconds ?? '').trim()) return 0;
  const reps = Number(set.reps);
  if (!Number.isFinite(reps) || reps <= 0) return 0;
  const typed = set.weightMode === 'pounds' ? Number(set.pounds) : 0;
  const added = Number.isFinite(typed) && typed > 0 ? typed : 0;
  if (loadType === 'bodyweight') return Math.round(((bodyWeight ?? 0) + added) * reps);
  return Math.round(added * reps);
}

/** How a set reads: "185 × 8", "BW × 12", "BW +25 × 8", or "30s". */
export function formatLoggedSet(set: ExerciseSet, loadType: ExerciseLoadType, isStretch = false): string {
  if (isStretch || (set.holdSeconds ?? '').trim()) {
    const hold = (set.holdSeconds ?? '').trim() || set.reps.trim();
    return hold ? `${hold}s` : '';
  }
  const reps = set.reps.trim();
  const pounds = set.weightMode === 'pounds' ? set.pounds.trim() : '';
  if (loadType === 'bodyweight') {
    const load = pounds ? `BW +${pounds}` : 'BW';
    return reps ? `${load} × ${reps}` : load;
  }
  if (pounds) return reps ? `${pounds} × ${reps}` : `${pounds} lb`;
  return reps ? `${reps} reps` : '';
}

export interface SetDraft {
  pounds: string;
  reps: string;
}

/**
 * What to put in the boxes for the next set. The set you just logged above
 * first, then the same slot from last time, then last time's final set, then
 * target reps. A weighted lift never gets a guessed weight: if there is no
 * number to copy the box stays empty.
 */
export function draftNextSet(options: {
  sets: ExerciseSet[];
  previous: ExerciseSet[];
  loadType: ExerciseLoadType;
  isStretch: boolean;
  targetReps?: number;
}): SetDraft {
  const { sets, previous, loadType, isStretch, targetReps } = options;
  const filled = (set?: ExerciseSet) => Boolean(set && (set.reps.trim() || (set.holdSeconds ?? '').trim() || (set.weightMode === 'pounds' && set.pounds.trim())));
  const index = sets.findIndex((set) => !filled(set));
  const slot = index === -1 ? sets.length : index;
  const above = [...sets.slice(0, slot)].reverse().find(filled);
  const sameSlot = previous[slot];
  const lastPrevious = [...previous].reverse().find(filled);

  if (isStretch) {
    const source = [sameSlot, above, lastPrevious].find((set) => set && filled(set));
    const hold = (source?.holdSeconds ?? '').trim() || source?.reps.trim() || '30';
    return { pounds: '', reps: hold };
  }

  const pick = (set?: ExerciseSet) => (set && filled(set) ? set : undefined);
  const source = pick(above) ?? pick(sameSlot) ?? pick(lastPrevious);
  const sourcePounds = source?.weightMode === 'pounds' ? source.pounds.trim() : '';
  const reps = source?.reps.trim() || (targetReps ? String(targetReps) : '');

  // On a body weight move the box holds extra load only, so a blank box means plain body weight.
  void loadType;
  return { pounds: sourcePounds, reps };
}

/** Name and kind of each exercise on a log, from its saved snapshot or the plan for that day. */
function exerciseFacts(
  log: { exerciseSnapshot?: Exercise[] },
  dateKey: string,
  getExercises?: (dateKey: string) => Exercise[],
): Map<string, Pick<Exercise, 'name' | 'kind' | 'target'>> {
  const exercises = log.exerciseSnapshot ?? getExercises?.(dateKey) ?? [];
  return new Map(exercises.map((exercise) => [exercise.id, exercise]));
}

/** Pounds moved on one day, counting body weight for body weight moves. Skipped days count 0. */
export function logLoadVolume(
  dateKey: string,
  logs: LogsByDate,
  preferences: Pick<Preferences, 'loadTypes'>,
  getExercises?: (dateKey: string) => Exercise[],
): number {
  const log = logs[dateKey];
  if (!log || log.daySkipped) return 0;
  const facts = exerciseFacts(log, dateKey, getExercises);
  const bodyWeight = bodyWeightOn(dateKey, logs)?.pounds ?? null;
  let total = 0;
  for (const [exerciseId, detail] of Object.entries(log.details ?? {})) {
    const fact = facts.get(exerciseId);
    const name = detail.exerciseName ?? fact?.name ?? '';
    const loadType = getLoadType({ name, kind: fact?.kind }, preferences);
    for (const set of workingSets(detail.sets, fact?.target?.setStructure)) total += setLoadVolume(set, loadType, bodyWeight);
  }
  return total;
}

/**
 * Scores a set for "best set" lists so body weight moves rank by the weight
 * actually moved, and labels it the way the diary shows it.
 */
export function makeSetScorer(
  logs: LogsByDate,
  preferences: Pick<Preferences, 'loadTypes'>,
) {
  return (set: ExerciseSet, exercise: { name: string; kind?: Exercise['kind'] }, dateKey: string) => {
    if ((set.holdSeconds ?? '').trim() || exercise.kind === 'stretch') return null;
    const reps = Number(set.reps);
    if (!Number.isFinite(reps) || reps <= 0) return null;
    const loadType = getLoadType(exercise, preferences);
    const volume = setLoadVolume(set, loadType, bodyWeightOn(dateKey, logs)?.pounds ?? null);
    if (volume <= 0 && loadType === 'weighted') return null;
    return { score: volume > 0 ? volume : reps / 1000, label: formatLoggedSet(set, loadType) };
  };
}
