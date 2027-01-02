import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_PROGRAM, LEGACY_SESSION_IDS, PROGRAM, PROGRAM_SESSION_IDS, RETIRED_WEEKDAY_STRETCH, SESSION_IDS, WEEK_DAYS } from './program';
import { createGymBackup, DEFAULT_PREFERENCES, isValidCalendarDateKey, normalizeLog, normalizePreferences, normalizeProgram, loadProgram, parseGymBackup, PROGRAM_SCHEMA_VERSION, PROGRAM_STORAGE_KEY, STORAGE_KEY, upgradeProgram } from './storage';
import type { Exercise, Weekday } from './types';

afterEach(() => vi.unstubAllGlobals());

function weekdayProgram(): Record<Weekday, Exercise[]> {
  const program = {} as Record<Weekday, Exercise[]>;
  WEEK_DAYS.forEach((day, index) => {
    program[day] = LEGACY_PROGRAM[LEGACY_SESSION_IDS[index]].map((exercise) => ({
      ...exercise, id: `${day.toLowerCase()}-${exercise.id.split('-').pop()}`, day,
    }));
  });
  return program;
}

describe('program migration', () => {
  it('upgrades a v20 local plan to the current one without touching logged history', () => {
    const oldProgram = structuredClone(LEGACY_PROGRAM);
    const snapshot = structuredClone(oldProgram['Upper A']);
    const rawLogs = JSON.stringify({ '2026-12-17': { completed: [snapshot[6].id], exerciseSnapshot: snapshot } });
    const stored = new Map([
      [PROGRAM_STORAGE_KEY, JSON.stringify({ version: 20, program: oldProgram })],
      [STORAGE_KEY, rawLogs],
    ]);
    vi.stubGlobal('window', { localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    } });
    const migrated = loadProgram();
    expect(Object.keys(migrated)).toEqual(PROGRAM_SESSION_IDS);
    expect(migrated['Mon CBAT']).toEqual(PROGRAM['Mon CBAT']);
    expect(stored.get(STORAGE_KEY)).toBe(rawLogs);
    expect(JSON.parse(stored.get(PROGRAM_STORAGE_KEY)!).version).toBe(PROGRAM_SCHEMA_VERSION);
    expect(loadProgram()).toEqual(migrated);
  });

  it('keeps a swapped default through local serialization and backup parsing', () => {
    const program = structuredClone(PROGRAM);
    const index = program['Thu LBSA'].findIndex((exercise) => exercise.name === 'DB Romanian Deadlift');
    const original = program['Thu LBSA'][index];
    const alternative = { ...original, id: 'thu-lbsa-20', name: 'Hip Thrust' };
    program['Thu LBSA'][index] = alternative;
    expect(normalizeProgram(JSON.parse(JSON.stringify(program)))['Thu LBSA'][index]).toEqual(alternative);
    const backup = createGymBackup({}, program, DEFAULT_PREFERENCES);
    expect(parseGymBackup(backup)?.program['Thu LBSA'][index]).toEqual(alternative);
    expect(upgradeProgram(normalizeProgram(program), 21)['Thu LBSA'][index]).toEqual(alternative);
  });

  it('moves a v21 plan to v22 by dropping only the weekday warm-up stretch', () => {
    const stretchFor = (session: (typeof SESSION_IDS)[number]) => [...RETIRED_WEEKDAY_STRETCH]
      .filter(([id]) => id.startsWith(session.toLowerCase().replace(' ', '-') + '-'))
      .map(([id, name]) => ({
        id, day: session, name, kind: 'stretch' as const, target: { sets: 1, restSeconds: 0 },
        workoutLabel: 'Stretch', blockOrder: 1,
      }));
    const v21 = structuredClone(PROGRAM);
    for (const session of SESSION_IDS) v21[session] = [...stretchFor(session), ...v21[session]];
    expect(v21['Mon CBAT'].slice(0, 6).map((exercise) => exercise.name)).toEqual(
      ['Cat-Cow', 'Bird Dog', 'Hip Flexor Stretch', 'Glute Bridge', "Child's Pose", 'Figure-4 Glute Stretch'],
    );
    const rdl = v21['Thu LBSA'].findIndex((exercise) => exercise.name === 'DB Romanian Deadlift');
    v21['Thu LBSA'][rdl] = { ...v21['Thu LBSA'][rdl], id: 'thu-lbsa-20', name: 'Hip Thrust' };
    const custom = { ...v21['Mon CBAT'][7], id: 'mon-cbat-custom-1', name: 'Cable Crunch' };
    v21['Mon CBAT'].push(custom);
    const renamed = { ...v21['Fri CBAT'][2], name: 'Wall Angels' };
    v21['Fri CBAT'][2] = renamed;

    const upgraded = upgradeProgram(normalizeProgram(v21), 21);
    for (const session of SESSION_IDS) {
      expect(upgraded[session].some((exercise) => exercise.kind === 'stretch' && exercise.id !== renamed.id), session).toBe(false);
    }
    expect(upgraded['Thu LBSA'].map((exercise) => exercise.name)).toEqual(['Hip Thrust', 'Cable Row', 'Face Pulls', 'Ab Machine']);
    expect(upgraded['Mon CBAT'][upgraded['Mon CBAT'].length - 1]).toEqual(custom);
    expect(upgraded['Tue LBSA']).toEqual(PROGRAM['Tue LBSA']);
    expect(upgraded['Dec 18 Bridge']).toEqual(v21['Dec 18 Bridge']);
  });

  it('accepts a v20 backup and migrates its program while retaining logged sets', () => {
    const old = Object.fromEntries(['Upper A','Lower A','Upper B','Lower B','Upper C'].map((day) => [day, LEGACY_PROGRAM[day as keyof typeof LEGACY_PROGRAM]]));
    const date = '2026-12-17';
    const snapshot = LEGACY_PROGRAM['Upper A'];
    const log = normalizeLog(date, { exerciseSnapshot: snapshot, details: {
      [snapshot[6].id]: { exerciseName: snapshot[6].name, sets: [{ id: 's1', weightMode: 'pounds', pounds: '100', reps: '8' }] },
    } });
    const imported = parseGymBackup({ version: 1, exportedAt: '2026-12-18T00:00:00.000Z', logs: { [date]: log },
      program: { ...old, 'Walk + Abs': LEGACY_PROGRAM['Walk + Abs'] }, preferences: DEFAULT_PREFERENCES });
    expect(imported?.program['Mon CBAT']).toEqual(PROGRAM['Mon CBAT']);
    expect(imported?.logs[date].details[snapshot[6].id].sets[0].pounds).toBe('100');
    expect(imported?.logs[date].exerciseSnapshot).toEqual(snapshot);
  });

  it('keeps historical snapshots and removes banned abs from active templates', () => {
    const snapshot = LEGACY_PROGRAM['Upper C'];
    const log = normalizeLog('2026-12-17', { exerciseSnapshot: snapshot, completed: [snapshot[6].id] });
    expect(log.exerciseSnapshot).toEqual(snapshot);
    const program = structuredClone(PROGRAM);
    program['Mon CBAT'].push({ ...program['Mon CBAT'][6], id: 'custom-ab', name: 'Ab Roller' });
    expect(normalizeProgram(program)['Mon CBAT'].some((exercise) => exercise.name === 'Ab Roller')).toBe(false);
  });
});

describe('preferences', () => {
  it('keeps the logbook on the full log unless checklist is stored', () => {
    expect(normalizePreferences(undefined).logbookView).toBe('log');
    expect(normalizePreferences({}).logbookView).toBe('log');
    expect(normalizePreferences({ logbookView: 'checklist' }).logbookView).toBe('checklist');
    expect(normalizePreferences({ logbookView: 'todo' }).logbookView).toBe('log');
    expect(normalizePreferences({ weeklySessionGoal: 4 }).weeklySessionGoal).toBe(4);
    expect(DEFAULT_PREFERENCES.logbookView).toBe('log');
  });
});

describe('body weight fields', () => {
  it('keeps a sane weigh-in and drops junk', () => {
    expect(normalizeLog('2026-12-11', { bodyWeight: '182.46' }).bodyWeight).toBe('182.5');
    expect(normalizeLog('2026-12-11', { bodyWeight: '12' }).bodyWeight).toBeUndefined();
    expect(normalizeLog('2026-12-11', { bodyWeight: 'heavy' }).bodyWeight).toBeUndefined();
    expect('bodyWeight' in normalizeLog('2026-12-11', {})).toBe(false);
  });

  it('keeps per-exercise load choices keyed by name', () => {
    expect(normalizePreferences({ loadTypes: { '  Dips ': 'weighted', curls: 'bogus' } }).loadTypes).toEqual({ dips: 'weighted' });
    expect('loadTypes' in normalizePreferences({})).toBe(false);
  });
});

describe('backup validation', () => {
  it('rejects impossible calendar dates and malformed holdSeconds', () => {
    expect(isValidCalendarDateKey('2026-02-28')).toBe(true);
    expect(isValidCalendarDateKey('2026-02-31')).toBe(false);
    expect(isValidCalendarDateKey('2024-02-29')).toBe(true);
    expect(isValidCalendarDateKey('2026-13-01')).toBe(false);

    const backup = createGymBackup({
      '2026-02-31': normalizeLog('2026-02-31', {}),
    }, PROGRAM, DEFAULT_PREFERENCES);
    expect(parseGymBackup(backup)).toBeNull();

    const badHold = createGymBackup({
      '2026-12-21': normalizeLog('2026-12-21', {
        details: { x: { sets: [{ id: 's1', weightMode: 'bodyweight', pounds: '', reps: '' }] } },
      }),
    }, PROGRAM, DEFAULT_PREFERENCES);
    (badHold.logs['2026-12-21'].details.x.sets[0] as unknown as Record<string, unknown>).holdSeconds = 42;
    expect(parseGymBackup(badHold)).toBeNull();
  });
});
