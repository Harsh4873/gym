import { describe, expect, it } from 'vitest';
import { buildPersonalRecords, collectExerciseSessions, estimateOneRepMax, heatmapWeeks, quickSetValues, sparklinePoints } from './insights';
import { trainingCreditForLog } from './App';
import { createEmptyLog } from './storage';
import type { Exercise, ExerciseSet, LogsByDate, WorkoutLog } from './types';

const bench: Exercise = { id: 'bench', day: 'CBL R1', name: 'Flat Bench', kind: 'strength', target: { sets: 3 } };

function logWith(date: string, sets: Array<[string, string]>, extra: Partial<WorkoutLog> = {}): WorkoutLog {
  return {
    ...createEmptyLog(date),
    exerciseSnapshot: [bench],
    details: {
      bench: {
        exerciseName: 'Flat Bench',
        sets: sets.map(([pounds, reps], index) => ({ id: `s${index}`, weightMode: 'pounds', pounds, reps })),
      },
    },
    ...extra,
  };
}

describe('exercise history', () => {
  const logs: LogsByDate = {
    '2026-12-01': logWith('2026-12-01', [['135', '8'], ['135', '6']]),
    '2026-12-05': logWith('2026-12-05', [['145', '6']]),
    '2026-12-07': logWith('2026-12-07', [['185', '5']], { daySkipped: true }),
    '2026-12-08': logWith('2026-12-08', [['', '']]),
  };

  it('lists logged days newest first and leaves skipped or empty days out', () => {
    const sessions = collectExerciseSessions('flat  bench', logs);
    expect(sessions.map((session) => session.dateKey)).toEqual(['2026-12-05', '2026-12-01']);
    expect(sessions[1].volume).toBe(135 * 8 + 135 * 6);
    expect(sessions[1].topSet).toEqual({ pounds: 135, reps: 8, volume: 1080 });
    expect(sessions[0].heaviest).toBe(145);
  });

  it('keeps the best single set per exercise with the day it happened', () => {
    const records = buildPersonalRecords(logs);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ name: 'Flat Bench', dateKey: '2026-12-01', sessions: 2 });
    expect(records[0].topSet.volume).toBe(1080);
  });
});

describe('working set totals', () => {
  it('excludes the warmup from volume, reps, and personal records', () => {
    const date = '2026-12-21';
    const upper: Exercise = { ...bench, id: 'mon-cbat-7', day: 'Mon CBAT', target: { sets: 4, setStructure: 'upper-drop' } };
    const entries: ExerciseSet[] = [['200','8'], ['100','10'], ['120','8'], ['70','12']].map(([pounds,reps], index) => ({ id: `s${index}`, weightMode: 'pounds', pounds, reps }));
    const log: WorkoutLog = { ...createEmptyLog(date), exerciseSnapshot: [upper], details: { [upper.id]: { exerciseName: upper.name, sets: entries } } };
    const logs = { [date]: log };
    expect(trainingCreditForLog(log)).toMatchObject({ volume: 1000 + 960 + 840, reps: 30 });
    expect(collectExerciseSessions('Flat Bench', logs)[0].sets).toHaveLength(3);
    expect(buildPersonalRecords(logs)[0].topSet.pounds).toBe(100);
  });
});

describe('visual helpers', () => {
  it('builds Monday-start weeks ending with this week', () => {
    const weeks = heatmapWeeks('2026-12-10', 3);
    expect(weeks).toHaveLength(3);
    expect(weeks[2][0]).toBe('2026-12-07');
    expect(weeks[2][3]).toBe('2026-12-10');
    expect(weeks[0][0]).toBe('2026-11-23');
  });

  it('scales sparkline points to 0..1 and centers a flat line', () => {
    expect(sparklinePoints([100, 150, 200])).toEqual([0, 0.5, 1]);
    expect(sparklinePoints([5, 5])).toEqual([0.5, 0.5]);
    expect(sparklinePoints([])).toEqual([]);
  });
});

describe('quickSetValues', () => {
  const lifted = (pounds: string, reps: string): ExerciseSet => ({ id: pounds + reps, weightMode: 'pounds', pounds, reps });
  const empty: ExerciseSet = { id: 'e', weightMode: 'bodyweight', pounds: '', reps: '' };

  it('copies the same set from last time first', () => {
    expect(quickSetValues([lifted('100', '8'), empty], 1, [lifted('95', '10'), lifted('105', '6')], 10, false))
      .toEqual({ weightMode: 'pounds', pounds: '105', reps: '6' });
  });

  it('falls back to the set above, then last final set, then target reps', () => {
    expect(quickSetValues([lifted('100', '8'), empty, empty], 2, [lifted('95', '10')], 10, false))
      .toEqual({ weightMode: 'pounds', pounds: '100', reps: '8' });
    expect(quickSetValues([empty], 0, [], 12, false)).toEqual({ weightMode: 'bodyweight', pounds: '', reps: '12' });
    expect(quickSetValues([empty], 0, [], undefined, false)).toBeNull();
  });

  it('copies holds for stretches', () => {
    const hold: ExerciseSet = { id: 'h', weightMode: 'bodyweight', pounds: '', reps: '', holdSeconds: '30' };
    expect(quickSetValues([empty], 0, [hold], undefined, true)).toEqual({ holdSeconds: '30', reps: '' });
  });
});

describe('estimateOneRepMax', () => {
  it('uses Epley for 1 to 12 reps and returns null above 12 or invalid input', () => {
    expect(estimateOneRepMax(200, 1)).toBe(200);
    expect(estimateOneRepMax(150, 10)).toBe(200);
    expect(estimateOneRepMax(135, 8)).toBe(171);
    expect(estimateOneRepMax(135, 13)).toBeNull();
    expect(estimateOneRepMax(0, 5)).toBeNull();
    expect(estimateOneRepMax(135, 0)).toBeNull();
  });
});
