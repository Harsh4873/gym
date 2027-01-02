import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MOBILITY_MOVES,
  MOBILITY_READY_SEC,
  MOBILITY_REST_SEC,
  MOBILITY_ROUNDS,
  MOBILITY_STORAGE_KEY,
  buildMobilitySteps,
  isMobilityDone,
  loadMobilityDays,
  markMobilityDone,
  mobilityStreak,
  mobilityTotalSeconds,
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
  it('keeps all 16 moves, alternating upper, spine, and hips before easing onto the mat', () => {
    expect(MOBILITY_MOVES.map((move) => move.name)).toEqual([
      'Arm circles', 'Side bends', 'Twists', 'Monk squats', "McGregor's",
      'Lunge reaches', 'Aura farmers', 'Body waves', 'Cossack squats', 'Back crackers',
      'Hip flexor stretch', 'Cat-cow', 'Bird dog', "Child's pose", 'Glute bridge', 'Figure-4 glute stretch',
    ]);
    expect(MOBILITY_ROUNDS).toBe(1);
    expect(MOBILITY_REST_SEC).toBe(8);
    expect(mobilityWorkSeconds()).toBe(MOBILITY_MOVES.reduce((sum, move) => sum + move.seconds, 0));
    expect(mobilityTotalSeconds()).toBe(MOBILITY_READY_SEC + mobilityWorkSeconds() + (MOBILITY_MOVES.length - 1) * MOBILITY_REST_SEC);
    expect(new Set(MOBILITY_MOVES.map((move) => move.id)).size).toBe(MOBILITY_MOVES.length);
    MOBILITY_MOVES.forEach((move) => {
      expect(move.seconds, move.name).toBeGreaterThanOrEqual(35);
      expect(move.seconds, move.name).toBeLessThanOrEqual(45);
      expect(move.target.length, move.name).toBeGreaterThan(5);
    });
  });

  it('runs a short get-ready and adds rest breathers between moves', () => {
    const steps = buildMobilitySteps();
    expect(steps[0]).toEqual({ kind: 'ready', seconds: MOBILITY_READY_SEC, moveIndex: 0, round: 1 });
    expect(steps.filter((step) => step.kind === 'work')).toEqual(
      MOBILITY_MOVES.map((move, moveIndex) => ({ kind: 'work', seconds: move.seconds, moveIndex, round: 1 })),
    );
    expect(steps.filter((step) => step.kind === 'rest')).toHaveLength(MOBILITY_MOVES.length - 1);
    expect(buildMobilitySteps(MOBILITY_MOVES, 2).filter((step) => step.kind === 'work')).toHaveLength(2 * MOBILITY_MOVES.length);
    expect(buildMobilitySteps([], 1)).toEqual([]);
  });

  it('calls the switch only on one-sided holds', () => {
    expect(MOBILITY_MOVES.filter((move) => move.switchHalfway).map((move) => move.name))
      .toEqual(['Hip flexor stretch', 'Figure-4 glute stretch']);
  });

  it('uses existing library or mobility demonstration photos for every move', () => {
    MOBILITY_MOVES.forEach((move) => {
      expect(move.visual.frames.length, move.name).toBeGreaterThanOrEqual(2);
      expect(new Set(move.visual.frames).size, move.name).toBe(move.visual.frames.length);
      expect(move.cue.length, move.name).toBeGreaterThan(20);
      move.visual.frames.forEach((frame) => {
        expect(frame, frame).toMatch(/^exercises\/(library\/[\w-]+\/[01]|mobility\/[\w-]+)\.jpg$/);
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
