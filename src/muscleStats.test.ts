import { describe, expect, it } from 'vitest';
import { buildMuscleSetTotals, muscleGroupForExercise } from './muscleStats';
import { createEmptyLog } from './storage';
import type { Exercise, LogsByDate } from './types';

const ex = (id: string, name: string, kind: Exercise['kind'] = 'strength', setStructure?: Exercise['target']['setStructure']): Exercise => ({
  id,
  day: 'Mon CBAT',
  name,
  kind,
  target: { sets: setStructure === 'upper-drop' ? 4 : 3, setStructure },
});

const filled = (reps: string, pounds = '100') => ({
  id: `s-${Math.random()}`,
  weightMode: pounds ? ('pounds' as const) : ('bodyweight' as const),
  pounds,
  reps,
});

describe('muscle set totals', () => {
  it('maps exercises using name fallbacks even before the library loads', () => {
    expect(muscleGroupForExercise('Flat Bench')).toBe('Chest');
    expect(muscleGroupForExercise('Lat Pulldown')).toBe('Back');
    expect(muscleGroupForExercise('Leg Press')).toBe('Legs');
    expect(muscleGroupForExercise('Dumbbell Shoulder Press')).toBe('Shoulders');
    expect(muscleGroupForExercise('Incline Curls')).toBe('Arms');
    expect(muscleGroupForExercise('Leg Raises')).toBe('Core');
    expect(muscleGroupForExercise('Cat-Cow', [], 'stretch')).toBeNull();
  });

  it('counts working sets only and ignores skipped days and stretches', () => {
    const bench = ex('bench', 'Flat Bench', 'strength', 'upper-drop');
    const press = ex('press', 'Leg Press', 'strength', 'legs');
    const stretch = ex('cat', 'Cat-Cow', 'stretch');
    const logs: LogsByDate = {
      '2026-12-21': {
        ...createEmptyLog('2026-12-21'),
        exerciseSnapshot: [bench, press, stretch],
        details: {
          bench: { exerciseName: 'Flat Bench', sets: [filled('10', '45'), filled('8', '135'), filled('6', '155'), filled('12', '105')] },
          press: { exerciseName: 'Leg Press', sets: [filled('10', '90'), filled('10', '180'), filled('8', '225')] },
          cat: { exerciseName: 'Cat-Cow', sets: [{ id: 'h1', weightMode: 'bodyweight', pounds: '', reps: '', holdSeconds: '30' }] },
        },
      },
      '2026-12-22': {
        ...createEmptyLog('2026-12-22'),
        daySkipped: true,
        exerciseSnapshot: [bench],
        details: {
          bench: { exerciseName: 'Flat Bench', sets: [filled('10', '45'), filled('8', '135')] },
        },
      },
    };

    const totals = Object.fromEntries(
      buildMuscleSetTotals(logs, ['2026-12-21', '2026-12-22'], () => []).map((item) => [item.group, item.sets]),
    );
    expect(totals.Chest).toBe(3);
    expect(totals.Legs).toBe(2);
    expect(totals.Back).toBe(0);
    expect(totals.Core).toBe(0);
  });
});
