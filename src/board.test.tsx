import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WorkoutPanel, buildCycleDays, parseAppHash, resolveDayExercises } from './App';
import { LEGACY_PROGRAM, PROGRAM, LEGACY_SESSION_IDS, SESSION_IDS, getSessionForDate } from './program';
import { createEmptyLog, DEFAULT_PREFERENCES } from './storage';
import type { Exercise } from './types';
import type { BoardLayout } from './layout';
import records from '../public/data/exercises.json';
import type { FreeExerciseRecord } from './exerciseLibrary';

const exercises: Exercise[] = [
  { id: 'stretch-1', day: 'CBL R1', name: 'Cat-Cow', kind: 'stretch', target: { sets: 1, restSeconds: 0 } },
  { id: 'lift-1', day: 'CBL R1', name: 'Flat Bench', kind: 'strength', target: { sets: 3, restSeconds: 90 } },
];

const render = (layout?: BoardLayout, library: FreeExerciseRecord[] = []) =>
  renderToStaticMarkup(
    <WorkoutPanel
      dateKey="2026-11-21"
      exercises={exercises}
      log={createEmptyLog('2026-11-21')}
      logs={{}}
      preferences={DEFAULT_PREFERENCES}
      todayKey="2026-11-21"
      getExercises={() => exercises}
      onReorder={() => undefined}
      onRename={() => undefined}
      canRenameTemplate={() => false}
      onUpdate={() => undefined}
      onClear={() => undefined}
      layout={layout}
      library={library}
    />,
  );

describe('logbook board', () => {
  it('draws blocks in the saved order and leaves hidden ones out', () => {
    const html = render({ order: ['recent', 'exercises', 'session', 'cycle', 'timer', 'notes'], hidden: ['notes', 'cycle'] });
    const recent = html.indexOf('block-recent');
    const exercisesAt = html.indexOf('block-exercises');
    const session = html.indexOf('block-session');
    expect(recent).toBeGreaterThan(-1);
    expect(recent).toBeLessThan(exercisesAt);
    expect(exercisesAt).toBeLessThan(session);
    expect(html).not.toContain('block-notes');
    expect(html).not.toContain('block-cycle');
  });

  it('keeps one set of session actions: no duplicate toolbars or always-on move buttons', () => {
    const html = render();
    expect(html).not.toContain('session-toolbar');
    expect(html).not.toContain('mobile-workout-tools');
    expect(html).not.toContain('Move Flat Bench up');
    expect(html).toContain('aria-label="More workout actions"');
    expect(html.match(/Start workout/g)?.length).toBe(1);
  });

  it('shows an exercise photo as the guide button when the library has one', () => {
    const html = render(undefined, records as FreeExerciseRecord[]);
    expect(html).toMatch(/exercise-visual-button has-image"[^>]*aria-label="View guide for Flat Bench"><img src="[^"]+"/);
  });

  it('shows planned set roles and the persistent swap choices in the log', () => {
    const day = '2026-12-24';
    const planned = PROGRAM['Thu LBSA'];
    const html = renderToStaticMarkup(<WorkoutPanel
      dateKey={day} exercises={planned} log={createEmptyLog(day)} logs={{}}
      preferences={DEFAULT_PREFERENCES} todayKey={day} getExercises={() => planned}
      onReorder={() => undefined} onRename={() => undefined} canRenameTemplate={() => false}
      onUpdate={() => undefined} onClear={() => undefined} onSwap={() => undefined}
    />);
    expect(html).toContain('aria-label="Swap DB Romanian Deadlift"');
    expect(html).toContain('Hip Thrust');
    expect(html).toContain('Warmup');
    expect(html).toContain('Main');
    expect(html).toContain('Heavy');
    expect(html).toContain('Drop');
    expect(html).toContain('1 warmup · 1 main · 1 heavy + drop set');
  });

  it('logs pounds with one field: blank means body weight', () => {
    const html = render();
    expect(html).toContain('placeholder="BW"');
    expect(html).not.toContain('Body weight</option>');
  });
});

describe('cycle strip', () => {
  it('returns the historical cycle that holds the date, starting at the first session', () => {
    const days = buildCycleDays('2026-11-21', {}, '2026-11-21', () => exercises);
    expect(days).toHaveLength(8);
    expect(days[0].session).toBe(LEGACY_SESSION_IDS[0]);
    expect(days.map((day) => day.session)).toEqual(LEGACY_SESSION_IDS.slice(0, 8));
    expect(days.some((day) => day.dateKey === '2026-11-21')).toBe(true);
    expect(getSessionForDate(days[days.length - 1].dateKey)).toBe(LEGACY_SESSION_IDS[7]);
  });

  it('skips Sundays on the weekly schedule and always holds the date', () => {
    const days = buildCycleDays('2026-12-22', {}, '2026-12-22', () => exercises);
    expect(days.map((day) => day.dateKey)).toEqual([
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25',
    ]);
    expect(days.map((day) => day.session)).toEqual([...SESSION_IDS]);

    const firstWeek = buildCycleDays('2026-12-11', {}, '2026-12-11', () => exercises);
    expect(firstWeek[0].dateKey).toBe('2026-12-11');
    expect(firstWeek.map((day) => day.dateKey)).not.toContain('2026-12-13');
  });
});

describe('routes', () => {
  it('sends old Week links to Calendar and keeps settings reachable', () => {
    expect(parseAppHash('#week').tab).toBe('calendar');
    expect(parseAppHash('#settings').tab).toBe('settings');
    expect(parseAppHash('#nope').tab).toBe('logbook');
  });
});

describe('saved day plans after the switch to the weekly calendar', () => {
  const stale = LEGACY_PROGRAM['CBL R1'];
  const today = LEGACY_PROGRAM['Upper A'];

  it('shows the calendar session over a snapshot saved under another session', () => {
    const log = { ...createEmptyLog('2026-12-11'), exerciseSnapshot: stale };
    expect(resolveDayExercises('2026-12-11', log, today)).toEqual(today);
  });

  it('shows the split session over a stale legacy snapshot on its first date', () => {
    const scheduled = LEGACY_PROGRAM['Upper A'];
    const log = { ...createEmptyLog('2026-12-17'), exerciseSnapshot: stale };
    expect(resolveDayExercises('2026-12-17', log, scheduled)).toEqual(scheduled);
  });

  it('keeps old exercises that already have logged work', () => {
    const bench = stale.find((exercise) => exercise.name === 'Flat Bench')!;
    const log = {
      ...createEmptyLog('2026-12-11'),
      exerciseSnapshot: stale,
      details: { [bench.id]: { sets: [{ id: 's1', weightMode: 'pounds' as const, pounds: '135', reps: '8' }] } },
    };
    expect(resolveDayExercises('2026-12-11', log, today)).toEqual([...today, bench]);
  });

  it('leaves history and matching snapshots alone', () => {
    const old = { ...createEmptyLog('2026-12-10'), exerciseSnapshot: stale };
    expect(resolveDayExercises('2026-12-10', old, today)).toBe(stale);
    const custom = [...today.slice(1)];
    const matching = { ...createEmptyLog('2026-12-17'), exerciseSnapshot: custom };
    expect(resolveDayExercises('2026-12-17', matching, today)).toBe(custom);
  });
});
