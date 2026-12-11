import { describe, expect, it } from 'vitest';
import type { Exercise, ExerciseSet } from '../../types';
import { draftFor, formatClock, formatSet, targetLabel } from './usePreview';
import type { PreviewExercise } from './usePreview';

const bench = {
  id: 'bench',
  day: 'CBL',
  name: 'Flat Bench',
  kind: 'strength',
  target: { sets: 3, repMin: 8, repMax: 10, restSeconds: 120 },
} as unknown as Exercise;

const set = (pounds: string, reps: string, id = Math.random().toString(36)): ExerciseSet => ({
  id,
  weightMode: pounds ? 'pounds' : 'bodyweight',
  pounds,
  reps,
});

function item(sets: ExerciseSet[], previous: ExerciseSet[] = []): PreviewExercise {
  return {
    exercise: bench,
    sets,
    done: false,
    skipped: false,
    isStretch: false,
    previous,
    sectionKey: 'main',
    sectionLabel: 'Main',
    restSeconds: 120,
    filledCount: sets.filter((entry) => entry.reps || entry.pounds).length,
  };
}

describe('preview helpers', () => {
  it('formats sets for weight, body weight and holds', () => {
    expect(formatSet(set('135', '8'))).toBe('135 × 8');
    expect(formatSet(set('', '12'))).toBe('BW × 12');
    expect(formatSet({ ...set('', ''), holdSeconds: '30' }, true)).toBe('30s');
    expect(formatSet(set('', ''))).toBe('');
  });

  it('describes the target and formats the clock', () => {
    expect(targetLabel(bench, false)).toBe('3 sets · 8–10 reps');
    expect(formatClock(75)).toBe('1:15');
    expect(formatClock(3725)).toBe('1:02:05');
  });

  it('suggests the next set from last time, then from the set above', () => {
    const fresh = item([set('', ''), set('', ''), set('', '')], [set('135', '9'), set('135', '8')]);
    expect(draftFor(fresh)).toEqual({ pounds: '135', reps: '9' });

    const midway = item([set('140', '8'), set('', ''), set('', '')]);
    expect(draftFor(midway)).toEqual({ pounds: '140', reps: '8' });

    const firstTime = item([set('', ''), set('', ''), set('', '')]);
    expect(draftFor(firstTime)).toEqual({ pounds: '', reps: '10' });
  });
});
