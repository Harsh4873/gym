import { describe, expect, it } from 'vitest';
import { buildPersonalRecords, collectExerciseSessions, heatmapWeeks, sparklinePoints } from './insights';
import { createEmptyLog } from './storage';
import type { Exercise, LogsByDate, WorkoutLog } from './types';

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
