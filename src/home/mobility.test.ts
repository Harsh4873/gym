import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MOBILITY_MOVES,
  MOBILITY_READY_SEC,
  MOBILITY_STORAGE_KEY,
  MOBILITY_WORK_SEC,
  buildMobilitySteps,
  isMobilityDone,
  loadMobilityDays,
  markMobilityDone,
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

describe('morning mobility routine', () => {
  it('has the ten moves in order, 30 seconds each, for five minutes', () => {
    expect(MOBILITY_MOVES.map((move) => move.name)).toEqual([
      'Twists', 'Arm circles', 'Aura farmers', 'Back crackers', "McGregor's",
      'Body waves', 'Side bends', 'Lunge reaches', 'Monk squats', 'Cossack squats',
    ]);
    expect(MOBILITY_WORK_SEC).toBe(30);
    expect(mobilityWorkSeconds()).toBe(5 * 60);
    expect(new Set(MOBILITY_MOVES.map((move) => move.id)).size).toBe(MOBILITY_MOVES.length);
  });

  it('runs a short get-ready and then every move back to back', () => {
    const steps = buildMobilitySteps();
    expect(steps[0]).toEqual({ kind: 'ready', seconds: MOBILITY_READY_SEC, moveIndex: 0 });
    expect(steps.slice(1)).toEqual(MOBILITY_MOVES.map((_, moveIndex) => ({ kind: 'work', seconds: 30, moveIndex })));
  });

  it('has a picture for every move, and every picture is in the app', () => {
    MOBILITY_MOVES.forEach((move) => {
      expect(move.visual.frames.length, move.name).toBeGreaterThanOrEqual(2);
      expect(move.cue.length, move.name).toBeGreaterThan(20);
      move.visual.frames.forEach((frame) => {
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
});
