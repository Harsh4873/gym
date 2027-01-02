import { resolvePersonalExerciseGuide, type FreeExerciseRecord } from './exerciseLibrary';
import { isSetFilled, normalizeName, workingSets } from './insights';
import { normalizeLog } from './storage';
import type { Exercise, LogsByDate } from './types';

export type MuscleGroup = 'Chest' | 'Back' | 'Legs' | 'Shoulders' | 'Arms' | 'Core';

export const MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
];

export interface MuscleSetTotal {
  group: MuscleGroup;
  sets: number;
}

const LIBRARY_MUSCLE_TO_GROUP: Record<string, MuscleGroup> = {
  chest: 'Chest',
  lats: 'Back',
  'middle back': 'Back',
  'lower back': 'Back',
  traps: 'Back',
  neck: 'Back',
  quadriceps: 'Legs',
  hamstrings: 'Legs',
  glutes: 'Legs',
  calves: 'Legs',
  abductors: 'Legs',
  adductors: 'Legs',
  feet: 'Legs',
  shoulders: 'Shoulders',
  'rear delts': 'Shoulders',
  'side delts': 'Shoulders',
  biceps: 'Arms',
  triceps: 'Arms',
  forearms: 'Arms',
  abdominals: 'Core',
};

const NAME_RULES: ReadonlyArray<readonly [RegExp, MuscleGroup]> = [
  [/bench|chest|pec|fly|flye|push[- ]?up/, 'Chest'],
  [/pulldown|pull[- ]?up|chin[- ]?up|\brow\b|lat\b|shrug|back extension|hyperextension/, 'Back'],
  [/squat|leg press|deadlift|rdl|lunge|hip thrust|glute|calf|tibialis|hamstring|leg curl|leg extension/, 'Legs'],
  [/shoulder|lateral raise|front raise|rear delt|face pull|military press|ohp|overhead press|arnold/, 'Shoulders'],
  [/curl|tricep|pushdown|skullcrusher|dip|extension/, 'Arms'],
  [/\bab\b|\babs\b|sit[- ]?up|leg raise|crunch|plank|knee raise|toes to bar|core/, 'Core'],
];

/** Maps an exercise to its main muscle group using the guide when loaded, with a name fallback for offline use. */
export function muscleGroupForExercise(
  name: string,
  library: FreeExerciseRecord[] = [],
  kind?: Exercise['kind'],
): MuscleGroup | null {
  if (kind === 'stretch') return null;
  const trimmed = name.trim();
  if (!trimmed) return null;

  const guide = resolvePersonalExerciseGuide(trimmed, library, kind ?? 'strength');
  if (guide.family === 'stretch') return null;
  for (const muscle of guide.primaryMuscles) {
    const group = LIBRARY_MUSCLE_TO_GROUP[normalizeName(muscle)];
    if (group) return group;
  }

  const normalized = normalizeName(trimmed);
  for (const [pattern, group] of NAME_RULES) {
    if (pattern.test(normalized)) return group;
  }
  return null;
}

/** Counts filled working sets per major muscle group across the given date keys, skipping rest/skipped days and stretches. */
export function buildMuscleSetTotals(
  logs: LogsByDate,
  dateKeys: readonly string[],
  getExercises: (dateKey: string) => Exercise[],
  library: FreeExerciseRecord[] = [],
): MuscleSetTotal[] {
  const counts = new Map<MuscleGroup, number>(MUSCLE_GROUPS.map((group) => [group, 0]));
  const cache = new Map<string, MuscleGroup | null>();

  for (const dateKey of dateKeys) {
    const raw = logs[dateKey];
    if (!raw) continue;
    const log = normalizeLog(dateKey, raw);
    if (log.daySkipped) continue;
    const exercises = log.exerciseSnapshot ?? getExercises(dateKey);
    const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

    for (const [exerciseId, detail] of Object.entries(log.details)) {
      const exercise = byId.get(exerciseId);
      const name = (detail.exerciseName || exercise?.name || '').trim();
      const kind = exercise?.kind;
      if (!name || kind === 'stretch') continue;
      const cacheKey = `${kind ?? 'strength'}::${normalizeName(name)}`;
      let group = cache.get(cacheKey);
      if (group === undefined) {
        group = muscleGroupForExercise(name, library, kind);
        cache.set(cacheKey, group);
      }
      if (!group) continue;
      const sets = workingSets(detail.sets, exercise?.target.setStructure).filter(isSetFilled).length;
      if (sets > 0) counts.set(group, (counts.get(group) ?? 0) + sets);
    }
  }

  return MUSCLE_GROUPS.map((group) => ({ group, sets: counts.get(group) ?? 0 }));
}
