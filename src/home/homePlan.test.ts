import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HOME_ROUNDS,
  HOME_LOG_STORAGE_KEY,
  HOME_PLAN,
  HOME_ROUND_CHOICES,
  HOME_ROUNDS_STORAGE_KEY,
  appendHomeLog,
  buildCircuit,
  circuitSeconds,
  homeDayForDate,
  lastRepsFor,
  loadHomeLog,
  loadHomeRounds,
  loadTrainingMode,
  saveHomeRounds,
  saveTrainingMode,
  withHomeRounds,
  type HomeLogEntry,
} from './homePlan';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}


describe('home plan', () => {
  it('has seven days in weekday order', () => {
    expect(HOME_PLAN.map((day) => day.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    HOME_PLAN.forEach((day, index) => expect(day.weekday).toBe(index));
  });

  it('keeps Monday to Friday at three rounds by default', () => {
    HOME_PLAN.slice(0, 5).forEach((day) => {
      expect(day.rounds).toBe(DEFAULT_HOME_ROUNDS);
      const seconds = circuitSeconds(day);
      expect(seconds).toBeGreaterThanOrEqual(14 * 60);
      expect(seconds).toBeLessThanOrEqual(16 * 60);
    });
  });

  it('includes sissy squats and in-and-outs', () => {
    const names = HOME_PLAN.flatMap((day) => day.moves.map((move) => move.name));
    expect(names).toContain('Sissy squats');
    expect(names).toContain('In-and-outs');
  });

  it('shows moving photos of a person for every move', () => {
    HOME_PLAN.flatMap((day) => day.moves).forEach((move) => {
      expect(move.visual.frames.length, move.name).toBeGreaterThanOrEqual(2);
      expect(new Set(move.visual.frames).size, move.name).toBe(move.visual.frames.length);
      (move.visual.mirrored ?? []).forEach((index) => expect(index, move.name).toBeLessThan(move.visual.frames.length));
      if (move.visual.focus) expect(move.visual.focus.zoom, move.name).toBeGreaterThanOrEqual(1);
      move.visual.frames.forEach((frame) => {
        expect(frame, move.name).toMatch(/\.jpg$/);
        expect(existsSync(resolve('public', frame)), frame).toBe(true);
      });
    });
  });

  it('maps dates to weekdays', () => {
    expect(homeDayForDate('2026-12-21').short).toBe('Mon');
    expect(homeDayForDate('2026-12-19').short).toBe('Sat');
    expect(homeDayForDate('2026-12-20').short).toBe('Sun');
    expect(homeDayForDate('2027-01-01').short).toBe('Fri');
  });
});

describe('circuit timeline', () => {
  it('starts with a get-ready step and alternates work and rest', () => {
    const day = HOME_PLAN[0];
    const steps = buildCircuit(day);
    expect(steps[0].kind).toBe('ready');
    const body = steps.slice(1);
    expect(body.filter((step) => step.kind === 'work')).toHaveLength(day.moves.length * day.rounds);
    expect(body.filter((step) => step.kind === 'rest')).toHaveLength(day.moves.length * day.rounds - 1);
    body.forEach((step, index) => expect(step.kind).toBe(index % 2 === 0 ? 'work' : 'rest'));
    expect(steps[steps.length - 1].kind).toBe('work');
  });

  it('points each rest at the move just done and the move coming up', () => {
    const steps = buildCircuit(HOME_PLAN[1]);
    const restAfterLastMoveOfRoundOne = steps.find((step) => step.kind === 'rest' && step.previousMoveIndex === 4);
    expect(restAfterLastMoveOfRoundOne).toMatchObject({ moveIndex: 0, round: 2 });
  });

  it('uses the chosen round count for work steps', () => {
    const day = HOME_PLAN[0];
    HOME_ROUND_CHOICES.forEach((rounds) => {
      const steps = buildCircuit(withHomeRounds(day, rounds));
      expect(steps.filter((step) => step.kind === 'work')).toHaveLength(day.moves.length * rounds);
    });
  });

  it('keeps Saturday and Sunday at one round even when two, three, or four is stored', () => {
    const weekend = [homeDayForDate('2026-12-19'), homeDayForDate('2026-12-20')];
    expect(weekend.map((day) => day.short)).toEqual(['Sat', 'Sun']);
    HOME_ROUND_CHOICES.forEach((rounds) => {
      weekend.forEach((day) => {
        expect(day.rounds).toBe(1);
        const resolved = withHomeRounds(day, rounds);
        expect(resolved.rounds).toBe(1);
        expect(resolved).toBe(day);
        expect(buildCircuit(resolved).filter((step) => step.kind === 'work')).toHaveLength(day.moves.length);
      });
    });
  });
});

describe('home log', () => {
  const entry = (id: string, reps: HomeLogEntry['reps']): HomeLogEntry => ({
    id, dateKey: '2026-12-21', weekday: 0, title: 'Mon', finishedAt: '2026-12-21T18:00:00.000Z', completed: true, reps,
  });

  it('remembers the mode and defaults to gym', () => {
    const storage = memoryStorage();
    expect(loadTrainingMode(storage)).toBe('gym');
    saveTrainingMode('home', storage);
    expect(loadTrainingMode(storage)).toBe('home');
  });

  it('defaults home rounds to three and remembers two, three, or four', () => {
    const storage = memoryStorage();
    expect(DEFAULT_HOME_ROUNDS).toBe(3);
    expect(HOME_ROUND_CHOICES).toEqual([2, 3, 4]);
    expect(loadHomeRounds(storage)).toBe(3);
    saveHomeRounds(2, storage);
    expect(loadHomeRounds(storage)).toBe(2);
    saveHomeRounds(4, storage);
    expect(loadHomeRounds(storage)).toBe(4);
    storage.setItem(HOME_ROUNDS_STORAGE_KEY, '1');
    expect(loadHomeRounds(storage)).toBe(3);
    storage.setItem(HOME_ROUNDS_STORAGE_KEY, 'nope');
    expect(loadHomeRounds(storage)).toBe(3);
  });

  it('saves newest first and finds the last reps for a move', () => {
    const storage = memoryStorage();
    appendHomeLog(entry('a', { 'push-ups': [20, 18] }), storage);
    appendHomeLog(entry('b', { 'leg-raises': [15, null] }), storage);
    const log = loadHomeLog(storage);
    expect(log.map((item) => item.id)).toEqual(['b', 'a']);
    expect(lastRepsFor(log, 'push-ups')).toEqual([20, 18]);
    expect(lastRepsFor(log, 'squats')).toBeNull();
  });

  it('ignores broken saved data', () => {
    const storage = memoryStorage();
    storage.setItem(HOME_LOG_STORAGE_KEY, '{not json');
    expect(loadHomeLog(storage)).toEqual([]);
    storage.setItem(HOME_LOG_STORAGE_KEY, JSON.stringify([{ id: 1 }, { ...entry('bad', {}), reps: { 'push-ups': 'nope' } }, entry('ok', {})]));
    expect(loadHomeLog(storage).map((item) => item.id)).toEqual(['ok']);
  });
});
