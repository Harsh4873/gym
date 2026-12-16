import { describe, expect, it } from 'vitest';
import {
  CYCLE_ANCHOR_DATE, CYCLE_ANCHOR_SESSION, CYCLE_LENGTH, DEFAULT_PROGRAM, daysBetweenDateKeys,
  getSessionForDate, isProgramDay, isScheduleRestDay, isSessionId, LEGACY_PROGRAM, LEGACY_SESSION_IDS,
  listWorkoutSectionLabels, orderExercisesForSession, PROGRAM, PROGRAM_NOTES,
  PROGRAM_SESSION_IDS, PUMP_TARGET, sectionFieldsForAddedExercise, SESSION_IDS,
  SHIPPED_DEFAULT_EXERCISE_NAMES, SPLIT_SCHEDULE_START, SPLIT_TARGET,
  programExercisesForDate,
} from './program';
import { getTodayDateKey } from './dateUtils';

const lifts: Record<string, string[]> = {
  'Upper A': ['Flat Bench', 'Low Row', 'Dumbbell Shoulder Press', 'Incline Curls', 'Overhead Extension', 'Leg Raises'],
  'Lower A': ['RDL', 'Bulgarian Split Squat', 'Goblet Squat', 'Calf Raises', 'Leg Raises'],
  'Upper B': ['Incline Bench', 'Lat Pulldown', 'Lateral Raises', 'EZ Bar Curls', 'Dips', 'Back Extension + Incline Sit-Ups'],
  'Lower B': ['DB Romanian Deadlift', 'Hip Thrust', 'Lunges', 'Tibialis Raise', 'Ab Roller'],
  'Upper C': ['Incline DB Press', 'Cable Row', 'Lateral Raises', 'Hammer Curl', 'Rope Pushdown', 'Ab Roller'],
};
const stretches = ['Cat-Cow', 'Bird Dog', 'Hip Flexor Stretch', 'Glute Bridge', "Child's Pose", 'Figure-4 Glute Stretch'];

function names(day: string, label: string) {
  return PROGRAM[day as keyof typeof PROGRAM].filter((exercise) => exercise.workoutLabel === label).map((exercise) => exercise.name);
}

describe('calendar schedule', () => {
  it('keeps the retired cycle and weekly schedule through December 16', () => {
    expect(CYCLE_ANCHOR_DATE).toBe('2026-11-21');
    expect(CYCLE_ANCHOR_SESSION).toBe('CBL R3');
    expect(LEGACY_SESSION_IDS).toEqual(['CBL R1', 'SARMS R1', 'CBL R2', 'SARMS R2', 'CBL R3', 'SARMS R3', 'CBL R4', 'SARMS R4']);
    expect(isSessionId('CBL R1')).toBe(false);
    expect(isProgramDay('CBL R1')).toBe(true);
    const historical = [
      ['2026-11-20', 'SARMS R2'], ['2026-11-21', 'CBL R3'], ['2026-11-22', 'SARMS R3'],
      ['2026-11-28', 'SARMS R2'], ['2026-12-10', 'SARMS R4'], ['2026-12-11', 'SARMS R3'],
      ['2026-12-12', 'CBL R3'], ['2026-12-13', 'Walk + Abs'], ['2026-12-14', 'CBL R4'],
      ['2026-12-15', 'SARMS R4'], ['2026-12-16', 'CBL R1'],
    ];
    for (const [date, session] of historical) expect(getSessionForDate(date), date).toBe(session);
    expect(isScheduleRestDay('2026-12-13')).toBe(true);
    expect(isScheduleRestDay('2026-12-16')).toBe(false);
    expect(daysBetweenDateKeys('2026-11-21', '2026-11-29')).toBe(8);
    expect(daysBetweenDateKeys('2026-11-29', '2026-11-21')).toBe(-8);
    expect(programExercisesForDate('2026-12-16')).toEqual(LEGACY_PROGRAM['CBL R1']);
  });

  it('uses the fixed five-day split and two rest days from December 17', () => {
    expect(SPLIT_SCHEDULE_START).toBe('2026-12-17');
    expect(SESSION_IDS).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B', 'Upper C']);
    expect(CYCLE_LENGTH).toBe(5);
    expect(PROGRAM_SESSION_IDS).toEqual([...SESSION_IDS, 'Walk + Abs']);
    const dates = [
      ['2026-12-17', 'Upper A'], ['2026-12-18', 'Lower A'], ['2026-12-19', 'Upper B'],
      ['2026-12-20', 'Walk + Abs'], ['2026-12-21', 'Lower B'], ['2026-12-22', 'Upper C'],
      ['2026-12-23', 'Walk + Abs'], ['2026-12-24', 'Upper A'],
    ];
    for (const [date, session] of dates) {
      expect(getSessionForDate(date), date).toBe(session);
      expect(isScheduleRestDay(date), date).toBe(session === 'Walk + Abs');
    }
  });

  it('computes the civil date in the program time zone', () => {
    expect(getTodayDateKey(new Date('2026-11-21T06:00:00.000Z'))).toBe('2026-11-21');
    expect(getTodayDateKey(new Date('2026-11-21T05:59:00.000Z'))).toBe('2026-11-20');
  });
});

describe('split program', () => {
  it('ships the specified exercises, stretch block, targets, and optional lifts', () => {
    expect(Object.keys(PROGRAM)).toEqual(PROGRAM_SESSION_IDS);
    expect(SPLIT_TARGET).toEqual({ sets: 2, repMin: 8, repMax: 12, restSeconds: 120 });
    expect(PUMP_TARGET).toEqual({ sets: 2, repMin: 12, repMax: 15, restSeconds: 60 });
    for (const day of SESSION_IDS) {
      expect(listWorkoutSectionLabels(PROGRAM[day])).toEqual(['Stretch', day]);
      expect(names(day, 'Stretch')).toEqual(stretches);
      expect(names(day, day)).toEqual(lifts[day]);
      const slots = DEFAULT_PROGRAM[day]!.map((entry) => entry.slot);
      expect(new Set(slots).size).toBe(slots.length);
      for (const exercise of PROGRAM[day]) {
        expect(SHIPPED_DEFAULT_EXERCISE_NAMES.get(exercise.id)?.has(exercise.name)).toBe(true);
        if (exercise.workoutLabel === 'Stretch') expect(exercise.kind).toBe('stretch');
        else expect(exercise.kind).toBe('strength');
      }
    }
    expect(PROGRAM['Lower A'].filter((entry) => entry.extra).map((entry) => entry.name)).toEqual(['Goblet Squat', 'Calf Raises']);
    expect(PROGRAM['Lower B'].filter((entry) => entry.extra).map((entry) => entry.name)).toEqual(['Tibialis Raise']);
    for (const day of SESSION_IDS) {
      for (const exercise of PROGRAM[day].filter((entry) => entry.workoutLabel === day)) {
        const target = exercise.name === 'Calf Raises' || exercise.name === 'Tibialis Raise'
          ? { sets: 2, repMin: 15, repMax: 20, restSeconds: 60 }
          : ['Leg Raises', 'Ab Roller', 'Back Extension + Incline Sit-Ups'].includes(exercise.name)
            ? { sets: 3, repMin: 10, repMax: 15, restSeconds: 60 }
            : day === 'Upper C' ? PUMP_TARGET : SPLIT_TARGET;
        expect(exercise.target, `${day}: ${exercise.name}`).toEqual(target);
      }
    }
    expect(names('Walk + Abs', 'Walk + Abs')).toEqual(['Walk', 'Leg Raises']);
    expect(PROGRAM_NOTES).toContain('Leave 2-3 reps');
  });

  it('keeps section order when finished work sinks', () => {
    const session = PROGRAM['Upper A'];
    const lift = session.find((entry) => entry.name === 'Incline Curls')!;
    const stretch = session[0];
    const reordered = [lift, stretch, ...session.filter((entry) => entry !== lift && entry !== stretch)];
    expect(orderExercisesForSession(reordered, new Set()).map((entry) => entry.id)).toEqual(reordered.map((entry) => entry.id));
    expect(orderExercisesForSession(session, new Set([stretch.id])).slice(0, 6).map((entry) => entry.name)).toEqual([...stretches.slice(1), stretches[0]]);
    expect(sectionFieldsForAddedExercise(session, 'strength')).toMatchObject({ workoutLabel: 'Upper A', blockOrder: 2 });
  });
});
