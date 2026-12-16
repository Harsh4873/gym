import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_PROGRAM, LEGACY_SESSION_IDS, moveStretchToMorning, PROGRAM, PROGRAM_SESSION_IDS, SESSION_IDS, WEEK_DAYS, listWorkoutSectionLabels } from './program';
import { createGymBackup, DEFAULT_PREFERENCES, normalizeLog, normalizePreferences, normalizeProgram, loadProgram, parseGymBackup, PROGRAM_SCHEMA_VERSION, PROGRAM_STORAGE_KEY, STORAGE_KEY, upgradeProgram } from './storage';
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
  it('migrates a v19 stored cycle to the split, preserves Walk + Abs edits and leaves logs untouched', () => {
    const oldProgram = { ...structuredClone(LEGACY_PROGRAM), 'Walk + Abs': structuredClone(PROGRAM['Walk + Abs']) };
    const walk = oldProgram['Walk + Abs'];
    walk[7] = { ...walk[7], name: 'Custom Abs', target: { sets: 4, repMin: 10, repMax: 15, restSeconds: 60 } };
    const snapshot = oldProgram['CBL R1'];
    const rawLogs = JSON.stringify({ '2026-12-16': { completed: [snapshot[6].id], exerciseSnapshot: snapshot } });
    const stored = new Map([
      [PROGRAM_STORAGE_KEY, JSON.stringify({ version: 19, program: oldProgram })],
      [STORAGE_KEY, rawLogs],
    ]);
    vi.stubGlobal('window', { localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    } });
    const migrated = loadProgram();
    expect(Object.keys(migrated)).toEqual(PROGRAM_SESSION_IDS);
    for (const day of SESSION_IDS) expect(migrated[day]).toEqual(PROGRAM[day]);
    expect(migrated['Walk + Abs'][7].name).toBe('Custom Abs');
    expect(migrated['Walk + Abs'][7].target.sets).toBe(4);
    expect(stored.get(STORAGE_KEY)).toBe(rawLogs);
    expect(JSON.parse(stored.get(PROGRAM_STORAGE_KEY)!).version).toBe(PROGRAM_SCHEMA_VERSION);
    expect(loadProgram()).toEqual(migrated);
  });

  it('replaces weekday and retired program days with current templates', () => {
    const fromWeekdays = upgradeProgram(normalizeProgram(weekdayProgram()), 17);
    const fromCycle = upgradeProgram(normalizeProgram(LEGACY_PROGRAM), 18);
    expect(Object.keys(fromWeekdays)).toEqual(PROGRAM_SESSION_IDS);
    expect(Object.keys(fromCycle)).toEqual(PROGRAM_SESSION_IDS);
    expect(fromWeekdays['Upper A']).toEqual(PROGRAM['Upper A']);
    expect(fromCycle['Lower B']).toEqual(PROGRAM['Lower B']);
    expect(upgradeProgram(fromCycle, PROGRAM_SCHEMA_VERSION)).toBe(fromCycle);
  });

  it('moves an older stretch block to morning without mutating its snapshot', () => {
    const snapshot = LEGACY_PROGRAM['CBL R3'];
    const evening = [...snapshot.slice(6), ...snapshot.slice(0, 6)];
    const moved = moveStretchToMorning(evening);
    expect(listWorkoutSectionLabels(moved)).toEqual(['Morning Stretch', 'CBL R3']);
    expect(moved.map((entry) => entry.id).sort()).toEqual(snapshot.map((entry) => entry.id).sort());
    expect(moveStretchToMorning(snapshot)).toBe(snapshot);
  });
});

describe('legacy data and backups', () => {
  it('normalizes old snapshot mobility entries and imports a current backup', () => {
    const date = '2026-12-16';
    const legacy = structuredClone(LEGACY_PROGRAM['CBL R1']);
    (legacy[0] as { kind: string }).kind = 'mobility';
    const log = normalizeLog(date, { exerciseSnapshot: legacy });
    expect(log.exerciseSnapshot![0].kind).toBe('stretch');
    expect(log.exerciseSnapshot![0].day).toBe('CBL R1');
    const backup = createGymBackup({ [date]: log }, PROGRAM, DEFAULT_PREFERENCES);
    const imported = parseGymBackup(backup);
    expect(imported?.logs[date].exerciseSnapshot).toEqual(log.exerciseSnapshot);
    expect(Object.keys(imported!.program)).toEqual(PROGRAM_SESSION_IDS);
  });

  it('accepts old cycle and weekday backups while retaining log snapshots', () => {
    const date = '2026-09-28';
    const snapshot = LEGACY_PROGRAM['SARMS R1'];
    const log = normalizeLog(date, { exerciseSnapshot: snapshot, completed: [snapshot[6].id] });
    for (const oldProgram of [LEGACY_PROGRAM, weekdayProgram()]) {
      const backup = {
        version: 1, exportedAt: '2026-09-28T12:00:00.000Z',
        logs: { [date]: log }, program: oldProgram, preferences: DEFAULT_PREFERENCES,
      };
      const imported = parseGymBackup(backup);
      expect(imported).not.toBeNull();
      expect(imported!.logs[date].exerciseSnapshot).toEqual(snapshot);
      expect(Object.keys(imported!.program)).toEqual(PROGRAM_SESSION_IDS);
      expect(imported!.program['Upper A']).toEqual(PROGRAM['Upper A']);
    }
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
