import { describe, expect, it } from 'vitest';
import { DEFAULT_PROGRAM, getSessionForDate, isBannedAbExercise, isScheduleRestDay, LEGACY_PROGRAM, PROGRAM, PROGRAM_NOTES, PROGRAM_SESSION_IDS, SESSION_IDS, swapOptions } from './program';
import { getTodayDateKey } from './dateUtils';

const planned: Record<string, string[]> = {
  'Mon CBAT': ['Flat Bench', 'Incline Curls', 'Rope Pushdown', 'Leg Raises'],
  'Tue LBSA': ['Leg Press', 'Lat Pulldown', 'Dumbbell Shoulder Press', 'Incline Sit-Ups'],
  'Wed CBTS': ['Incline DB Press', 'Face-Away Cable Curls', 'Overhead Extension', 'Lateral Raises'],
  'Thu LBSA': ['DB Romanian Deadlift', 'Cable Row', 'Face Pulls', 'Ab Machine'],
  'Fri CBAT': ['Cable Flyes', 'Hammer Curls', 'Dips', 'Leg Raises'],
  'Dec 18 Bridge': ['Flat Bench', 'Lat Pulldown', 'Leg Press', 'Leg Raises'],
};

const lifts = (day: keyof typeof PROGRAM) => PROGRAM[day].filter((exercise) => exercise.kind === 'strength');

describe('calendar program', () => {
  it('keeps all earlier date mapping and starts the bridge and weekly rhythm', () => {
    const dates = [
      ['2026-11-21','CBL R3'], ['2026-12-11','SARMS R3'], ['2026-12-13','Walk + Abs'],
      ['2026-12-16','CBL R1'], ['2026-12-17','Upper A'], ['2026-12-18','Dec 18 Bridge'],
      ['2026-12-19','Rest / Walk / Badminton'], ['2026-12-20','Rest / Walk / Badminton'],
      ['2026-12-21','Mon CBAT'], ['2026-12-22','Tue LBSA'], ['2026-12-23','Wed CBTS'],
      ['2026-12-24','Thu LBSA'], ['2026-12-25','Fri CBAT'],
      ['2026-12-26','Rest / Walk / Badminton'], ['2026-12-27','Rest / Walk / Badminton'],
      ['2026-12-28','Mon CBAT'], ['2027-01-07','Thu LBSA'],
    ];
    for (const [date, day] of dates) expect(getSessionForDate(date), date).toBe(day);
    expect(isScheduleRestDay('2026-12-19')).toBe(true);
    expect(isScheduleRestDay('2026-12-23')).toBe(false);
    expect(getTodayDateKey(new Date('2026-11-21T05:59:00Z'))).toBe('2026-11-20');
    expect(LEGACY_PROGRAM['Upper A'].some((item) => item.name === 'Flat Bench')).toBe(true);
  });

  it('ships each movement with the correct set roles and no banned abs', () => {
    expect(Object.keys(PROGRAM)).toEqual(PROGRAM_SESSION_IDS);
    expect(SESSION_IDS).toEqual(['Mon CBAT','Tue LBSA','Wed CBTS','Thu LBSA','Fri CBAT']);
    for (const [day, names] of Object.entries(planned)) {
      expect(lifts(day as keyof typeof PROGRAM).map((exercise) => exercise.name)).toEqual(names);
      expect(new Set(DEFAULT_PROGRAM[day as keyof typeof PROGRAM].map((entry) => entry.slot)).size).toBe(DEFAULT_PROGRAM[day as keyof typeof PROGRAM].length);
      for (const exercise of lifts(day as keyof typeof PROGRAM)) {
        expect(isBannedAbExercise(exercise.name)).toBe(false);
        const structure = ['Leg Press','DB Romanian Deadlift','Hip Thrust'].includes(exercise.name) ? 'legs' : ['Leg Raises','Incline Sit-Ups','Ab Machine'].includes(exercise.name) ? 'standard' : 'upper-drop';
        expect(exercise.target.setStructure).toBe(structure);
        expect(exercise.target.sets).toBe(structure === 'upper-drop' ? 4 : 3);
        expect(exercise.target.repMin).toBe(structure === 'standard' ? 10 : 8);
      }
    }
    expect(PROGRAM['Rest / Walk / Badminton']).toEqual([]);
    expect(PROGRAM_NOTES).toContain('close to failure');
  });

  it('gives each alternative a permanent id and matching structure', () => {
    const groups = [
      [PROGRAM['Thu LBSA'].find((item) => item.name === 'DB Romanian Deadlift')!, ['DB Romanian Deadlift','Hip Thrust']],
      [PROGRAM['Fri CBAT'].find((item) => item.name === 'Dips')!, ['Dips','Skullcrushers']],
      [PROGRAM['Tue LBSA'].find((item) => item.name === 'Dumbbell Shoulder Press')!, ['Dumbbell Shoulder Press','Lateral Raises','Face Pulls']],
    ] as const;
    for (const [exercise, names] of groups) {
      const options = swapOptions(exercise);
      expect(options.map((option) => option.name)).toEqual(names);
      expect(new Set(options.map((option) => option.id)).size).toBe(names.length);
      expect(options.every((option) => option.target.setStructure === exercise.target.setStructure)).toBe(true);
      expect(swapOptions(options[options.length - 1])).toEqual(options);
    }
  });
});
