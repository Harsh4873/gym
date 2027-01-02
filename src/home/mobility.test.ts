import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MOBILITY_MOVES,
  MOBILITY_READY_SEC,
  MOBILITY_ROUNDS,
  MOBILITY_STORAGE_KEY,
  MOBILITY_WORK_SEC,
  buildMobilitySteps,
  isMobilityDone,
  loadMobilityDays,
  markMobilityDone,
  mobilityStreak,
  mobilityWeekDots,
  mobilityWorkSeconds,
} from './mobility';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}

describe('mobility and stretch routine', () => {
  it('runs the ten mobility moves, then the six stretches, 50 seconds each, once through', () => {
    expect(MOBILITY_MOVES.map((move) => move.name)).toEqual([
      'Twists', 'Arm circles', 'Aura farmers', 'Back crackers', "McGregor's",
      'Body waves', 'Side bends', 'Lunge reaches', 'Monk squats', 'Cossack squats',
      'Hip flexor stretch', 'Cat-cow', 'Bird dog', "Child's pose", 'Glute bridge', 'Figure-4 glute stretch',
    ]);
    expect(MOBILITY_WORK_SEC).toBe(50);
    expect(MOBILITY_ROUNDS).toBe(1);
    expect(mobilityWorkSeconds()).toBe(16 * 50);
    expect(new Set(MOBILITY_MOVES.map((move) => move.id)).size).toBe(MOBILITY_MOVES.length);
  });

  it('runs a short get-ready and then every move back to back', () => {
    const steps = buildMobilitySteps();
    expect(steps[0]).toEqual({ kind: 'ready', seconds: MOBILITY_READY_SEC, moveIndex: 0, round: 1 });
    expect(steps.slice(1)).toEqual(MOBILITY_MOVES.map((_, moveIndex) => ({ kind: 'work', seconds: 50, moveIndex, round: 1 })));
    expect(buildMobilitySteps(MOBILITY_MOVES, 2)).toHaveLength(1 + 2 * MOBILITY_MOVES.length);
  });

  it('calls the switch only on one-sided holds', () => {
    expect(MOBILITY_MOVES.filter((move) => move.switchHalfway).map((move) => move.name))
      .toEqual(['Hip flexor stretch', 'Figure-4 glute stretch']);
  });

  it('shows real people from the exercise library for every move, and every photo is in the app', () => {
    MOBILITY_MOVES.forEach((move) => {
      expect(move.visual.frames.length, move.name).toBeGreaterThanOrEqual(2);
      expect(new Set(move.visual.frames).size, move.name).toBe(move.visual.frames.length);
      expect(move.cue.length, move.name).toBeGreaterThan(20);
      move.visual.frames.forEach((frame) => {
        expect(frame, frame).toMatch(/^exercises\/library\/[\w-]+\/[01]\.jpg$/);
        expect(existsSync(resolve(__dirname, '../../public', frame)), frame).toBe(true);
      });
    });
  });
});

describe('mobility done days', () => {
  it('remembers each finished day, newest first, without repeats', () => {
    const storage = memoryStorage();
    expect(isMobilityDone('2026-12-27', storage)).toBe(false);
    markMobilityDone('2026-12-26', storage);
    markMobilityDone('2026-12-27', storage);
    markMobilityDone('2026-12-27', storage);
    expect(loadMobilityDays(storage)).toEqual(['2026-12-27', '2026-12-26']);
    expect(isMobilityDone('2026-12-27', storage)).toBe(true);
  });

  it('ignores a broken or foreign saved value', () => {
    expect(loadMobilityDays(memoryStorage({ [MOBILITY_STORAGE_KEY]: 'not json' }))).toEqual([]);
    expect(loadMobilityDays(memoryStorage({ [MOBILITY_STORAGE_KEY]: '[1, "x", "2026-12-27"]' }))).toEqual(['2026-12-27']);
  });

  it('keeps working when storage refuses the write', () => {
    const storage = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(markMobilityDone('2026-12-27', storage)).toEqual(['2026-12-27']);
  });

  it('computes the streak and Monday-start week dots without breaking on today', () => {
    const days = ['2026-12-26', '2026-12-25', '2026-12-24'];
    expect(mobilityStreak(days, '2026-12-27')).toBe(3);
    expect(mobilityStreak([...days, '2026-12-27'], '2026-12-27')).toBe(4);
    expect(mobilityStreak(['2026-12-24'], '2026-12-27')).toBe(0);

    const dots = mobilityWeekDots(['2026-12-21', '2026-12-23'], '2026-12-23');
    expect(dots).toHaveLength(7);
    expect(dots[0]).toMatchObject({ dateKey: '2026-12-21', label: 'M', done: true, isSelected: false });
    expect(dots[2]).toMatchObject({ dateKey: '2026-12-23', label: 'W', done: true, isSelected: true });
    expect(dots[6]).toMatchObject({ dateKey: '2026-12-27', label: 'S', done: false, isSelected: false });
  });
});
