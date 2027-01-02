import { describe, expect, it } from 'vitest';
import type { Exercise, ExerciseSet, LogsByDate, WorkoutLog } from '../types';
import { bestSetIndex, estimatedOneRepMaxForSet } from './useDiary';
import { bodyWeightHistory, bodyWeightOn, draftNextSet, formatLoggedSet, getLoadType, logLoadVolume, makeSetScorer, setLoadVolume } from './bodyweight';
import { buildPersonalRecords } from '../insights';

const exercise = (name: string, kind: Exercise['kind'] = 'strength'): Exercise => ({ id: name, day: 'CBL R1', name, kind, target: {} });
const set = (pounds: string, reps: string): ExerciseSet => ({ id: `${pounds}-${reps}`, weightMode: pounds ? 'pounds' : 'bodyweight', pounds, reps });
const log = (date: string, bodyWeight?: string): WorkoutLog => ({
  date, completed: [], skipped: [], details: {}, notes: '', prNote: '', supersets: [], daySkipped: false, updatedAt: '', ...(bodyWeight ? { bodyWeight } : {}),
});

describe('getLoadType', () => {
  it('treats lifts as weighted and bodyweight moves as body weight', () => {
    expect(getLoadType(exercise('Flat Bench'), {})).toBe('weighted');
    expect(getLoadType(exercise('Lat Pulldown'), {})).toBe('weighted');
    expect(getLoadType(exercise('Hack Squat'), {})).toBe('weighted');
    expect(getLoadType(exercise('Dips'), {})).toBe('bodyweight');
    expect(getLoadType(exercise('Leg Raises'), {})).toBe('bodyweight');
    expect(getLoadType(exercise('Ab Roller'), {})).toBe('bodyweight');
    expect(getLoadType(exercise('Tibialis Raise'), {})).toBe('bodyweight');
    expect(getLoadType(exercise('Back Extension + Incline Sit-Ups'), {})).toBe('bodyweight');
    expect(getLoadType(exercise('Pull-Ups'), {})).toBe('bodyweight');
    expect(getLoadType(exercise('Assisted Pull-Up Machine'), {})).toBe('weighted');
  });

  it('lets your own choice win', () => {
    expect(getLoadType(exercise('Dips'), { loadTypes: { dips: 'weighted' } })).toBe('weighted');
    expect(getLoadType(exercise('Tibialis Raise'), { loadTypes: { 'tibialis raise': 'bodyweight' } })).toBe('bodyweight');
  });

  it('uses the library only for an exact body only match', () => {
    const guide = { recordId: 'x', equipment: 'body only', source: 'library' as const };
    expect(getLoadType(exercise('Superman Hold'), {}, guide)).toBe('bodyweight');
    expect(getLoadType(exercise('Superman Hold'), {}, { equipment: 'body only', source: 'custom' })).toBe('weighted');
  });
});

describe('body weight helpers', () => {
  const logs: LogsByDate = {
    '2026-12-01': log('2026-12-01', '185'),
    '2026-12-05': log('2026-12-05'),
    '2026-12-08': log('2026-12-08', '183.4'),
  };

  it('finds the latest weigh-in on or before a day', () => {
    expect(bodyWeightOn('2026-12-05', logs)).toEqual({ pounds: 185, dateKey: '2026-12-01' });
    expect(bodyWeightOn('2026-12-10', logs)).toEqual({ pounds: 183.4, dateKey: '2026-12-08' });
    expect(bodyWeightOn('2026-11-30', logs)).toBeNull();
    expect(bodyWeightHistory(logs).map((point) => point.pounds)).toEqual([185, 183.4]);
  });

  it('counts body weight plus added load on body weight moves', () => {
    expect(setLoadVolume(set('', '10'), 'bodyweight', 180)).toBe(1800);
    expect(setLoadVolume(set('25', '8'), 'bodyweight', 180)).toBe(1640);
    expect(setLoadVolume(set('25', '8'), 'bodyweight', null)).toBe(200);
    expect(setLoadVolume(set('185', '5'), 'weighted', 180)).toBe(925);
    expect(setLoadVolume(set('', '10'), 'weighted', 180)).toBe(0);
  });

  it('reads sets the way you would say them', () => {
    expect(formatLoggedSet(set('185', '8'), 'weighted')).toBe('185 × 8');
    expect(formatLoggedSet(set('', '10'), 'weighted')).toBe('10 reps');
    expect(formatLoggedSet(set('', '12'), 'bodyweight')).toBe('BW × 12');
    expect(formatLoggedSet(set('25', '8'), 'bodyweight')).toBe('BW +25 × 8');
    expect(formatLoggedSet({ ...set('', ''), holdSeconds: '30' }, 'bodyweight', true)).toBe('30s');
  });
});

describe('draftNextSet', () => {
  it('never guesses a weight for a lift with no history', () => {
    expect(draftNextSet({ sets: [set('', ''), set('', '')], previous: [], loadType: 'weighted', isStretch: false, targetReps: 10 }))
      .toEqual({ pounds: '', reps: '10' });
  });

  it('copies the set you just did, then last time', () => {
    expect(draftNextSet({ sets: [set('135', '8'), set('', '')], previous: [set('125', '10'), set('125', '9')], loadType: 'weighted', isStretch: false }))
      .toEqual({ pounds: '135', reps: '8' });
    expect(draftNextSet({ sets: [set('', ''), set('', '')], previous: [set('125', '10')], loadType: 'weighted', isStretch: false }))
      .toEqual({ pounds: '125', reps: '10' });
  });

  it('keeps added weight on body weight moves and suggests a hold for stretches', () => {
    expect(draftNextSet({ sets: [set('', '')], previous: [set('25', '8')], loadType: 'bodyweight', isStretch: false }))
      .toEqual({ pounds: '25', reps: '8' });
    expect(draftNextSet({ sets: [set('', '')], previous: [], loadType: 'bodyweight', isStretch: true }))
      .toEqual({ pounds: '', reps: '30' });
  });
});

describe('progress with body weight', () => {
  const plain = (reps: string, pounds = '') => ({
    id: `s${reps}${pounds}`,
    weightMode: pounds ? ('pounds' as const) : ('bodyweight' as const),
    pounds,
    reps,
  });
  const logs = {
    '2026-12-10': {
      date: '2026-12-10',
      completed: [],
      skipped: [],
      details: {
        dips: { exerciseName: 'Dips', sets: [plain('10'), plain('12', '25')] },
        bench: { exerciseName: 'Flat Bench', sets: [plain('10', '135')] },
      },
      notes: '',
      prNote: '',
      bodyWeight: '180',
    },
  } as unknown as Parameters<typeof logLoadVolume>[1];

  it('counts body weight on body weight moves only', () => {
    expect(logLoadVolume('2026-12-10', logs, {})).toBe(180 * 10 + 205 * 12 + 135 * 10);
  });

  it('ranks body weight sets by the weight moved and labels them', () => {
    const records = buildPersonalRecords(logs, undefined, makeSetScorer(logs, {}));
    const dips = records.find((record) => record.name === 'Dips');
    expect(dips?.label).toBe('BW +25 × 12');
    expect(records.find((record) => record.name === 'Flat Bench')?.label).toBe('135 × 10');
  });

  it('picks the longest stretch hold and highest-rep bodyweight set when volume ties at zero', () => {
    const stretches: ExerciseSet[] = [
      { id: '1', weightMode: 'bodyweight', pounds: '', reps: '', holdSeconds: '20' },
      { id: '2', weightMode: 'bodyweight', pounds: '', reps: '', holdSeconds: '45' },
      { id: '3', weightMode: 'bodyweight', pounds: '', reps: '', holdSeconds: '30' },
    ];
    expect(bestSetIndex(stretches, 'bodyweight', null, true)).toBe(1);

    const bwSets: ExerciseSet[] = [set('', '8'), set('', '15'), set('', '12')];
    expect(bestSetIndex(bwSets, 'bodyweight', null, false)).toBe(1);
    expect(estimatedOneRepMaxForSet(set('135', '8'), 'weighted', null)).toBe(171);
    expect(estimatedOneRepMaxForSet(set('25', '8'), 'bodyweight', 175)).toBe(253);
  });
});
