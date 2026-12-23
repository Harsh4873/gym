import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BODY, FIGURES, buildSkeleton, figureImage, figureShapes, poseAt } from './figures';
import {
  HOME_LOG_STORAGE_KEY,
  HOME_PLAN,
  appendHomeLog,
  buildCircuit,
  circuitSeconds,
  homeDayForDate,
  lastRepsFor,
  loadHomeLog,
  loadTrainingMode,
  saveTrainingMode,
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

const distance = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('home plan', () => {
  it('has seven days in weekday order', () => {
    expect(HOME_PLAN.map((day) => day.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    HOME_PLAN.forEach((day, index) => expect(day.weekday).toBe(index));
  });

  it('keeps Monday to Friday at about ten minutes', () => {
    HOME_PLAN.slice(0, 5).forEach((day) => {
      const seconds = circuitSeconds(day);
      expect(seconds).toBeGreaterThanOrEqual(9 * 60);
      expect(seconds).toBeLessThanOrEqual(10 * 60 + 30);
    });
  });

  it('includes sissy squats and in-and-outs', () => {
    const names = HOME_PLAN.flatMap((day) => day.moves.map((move) => move.name));
    expect(names).toContain('Sissy squats');
    expect(names).toContain('In-and-outs');
  });

  it('gives every move a real photo or a drawn figure', () => {
    HOME_PLAN.flatMap((day) => day.moves).forEach((move) => {
      if (move.visual.kind === 'photo') {
        expect(move.visual.frames.length).toBeGreaterThan(0);
        move.visual.frames.forEach((frame) => expect(existsSync(resolve('public', frame)), frame).toBe(true));
      } else {
        expect(FIGURES[move.visual.id], move.visual.id).toBeDefined();
      }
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
});

describe('figures', () => {
  it('keeps bone lengths fixed through the whole motion', () => {
    Object.entries(FIGURES).filter(([, spec]) => !spec.frames).forEach(([id, spec]) => {
      for (let cycle = 0; cycle < 1; cycle += 0.1) {
        const skeleton = buildSkeleton(poseAt(spec, cycle));
        const [hip, knee, ankle] = skeleton.legs[1];
        expect(distance(hip, knee), id).toBeCloseTo(BODY.thigh, 3);
        expect(distance(knee, ankle), id).toBeCloseTo(BODY.shin, 3);
        expect(distance(skeleton.hip, skeleton.shoulder), id).toBeCloseTo(BODY.torso, 3);
      }
    });
  });

  it('draws two different pictures for each fixed drawing', () => {
    const drawn = Object.keys(FIGURES).filter((id) => FIGURES[id].frames);
    expect(drawn.sort()).toEqual(['ninety-ninety', 'open-book']);
    drawn.forEach((id) => expect(figureImage(id, 0)).not.toBe(figureImage(id, 0.5)));
  });

  it('draws finite shapes for every frame', () => {
    Object.values(FIGURES).forEach((spec) => {
      figureShapes(spec, 0.37).forEach((shape) => {
        const numbers = shape.type === 'line' ? shape.points.flat() : shape.type === 'circle' ? shape.c : [shape.x, shape.y];
        numbers.forEach((value) => expect(Number.isFinite(value)).toBe(true));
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
    storage.setItem(HOME_LOG_STORAGE_KEY, JSON.stringify([{ id: 1 }, entry('ok', {})]));
    expect(loadHomeLog(storage).map((item) => item.id)).toEqual(['ok']);
  });
});

describe('figure framing', () => {
  it('frames every figure at 4:3 with the floor in view', async () => {
    const { figureViewBox, FLOOR_Y } = await import('./figures');
    Object.entries(FIGURES).forEach(([id, spec]) => {
      const [, y, width, height] = figureViewBox(spec);
      expect(width / height, id).toBeCloseTo(4 / 3, 5);
      expect(y + height, id).toBeGreaterThan(FLOOR_Y);
    });
  });
});
