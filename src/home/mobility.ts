import { daysBetweenDateKeys } from '../program';
import { libraryFrame as library, libraryPhoto } from './homePlan';
import type { HomeMove, MoveVisual } from './homePlan';

/** Seconds on each move. The routine runs straight through with no rest. */
export const MOBILITY_WORK_SEC = 50;
export const MOBILITY_ROUNDS = 1;
export const MOBILITY_READY_SEC = 5;
export const MOBILITY_STORAGE_KEY = 'harsh-gym-mobility-v1';
const MAX_SAVED_DAYS = 400;

export interface MobilityMove extends HomeMove {
  /** A one-sided hold: the player calls the switch halfway through. */
  switchHalfway?: boolean;
}

const photos = (...frames: string[]): MoveVisual => ({ frames });

/**
 * The daily mobility and stretch routine: the standing mobility moves, then the
 * floor stretches, 50 seconds each, once through. Every picture is a real
 * person from the public-domain exercise library the rest of the app uses.
 */
export const MOBILITY_MOVES: MobilityMove[] = [
  {
    id: 'mobility-twists',
    name: 'Twists',
    cue: 'Feet shoulder width, knees soft. Turn your whole torso side to side. Let your arms swing loose across your body.',
    visual: libraryPhoto('Middle_Back_Stretch'),
    photoNote: 'The photos show hands on hips. Let your arms swing loose instead.',
    hold: true,
  },
  {
    id: 'mobility-arm-circles',
    name: 'Arm circles',
    cue: 'Arms straight out to the sides. Make big circles up over your head and back down. Switch direction halfway.',
    visual: libraryPhoto('Arm_Circles', { zoom: 1.5, x: 0.5, y: 0.35 }),
    hold: true,
  },
  {
    id: 'mobility-aura-farmers',
    name: 'Aura farmers',
    cue: 'Reach one arm straight up and the other straight out to the side. Switch arms each rep. Keep your chest tall.',
    visual: libraryPhoto('Dynamic_Back_Stretch'),
    photoNote: 'The photos raise both arms together. Send one up and one out to the side.',
    hold: true,
  },
  {
    id: 'mobility-back-crackers',
    name: 'Back crackers',
    cue: 'Keep your hips facing forward the whole time. Swing one arm across your chest while the other opens behind you. Switch sides each swing.',
    visual: libraryPhoto('Torso_Rotation'),
    photoNote: 'The photos use a ball. Do it without one.',
    hold: true,
  },
  {
    id: 'mobility-mcgregors',
    name: "McGregor's",
    cue: 'Swing both arms in so they cross in front of your chest. Fling them wide open behind you. Stay loose and roll through the shoulders.',
    visual: libraryPhoto('Dynamic_Chest_Stretch'),
    hold: true,
  },
  {
    id: 'mobility-body-waves',
    name: 'Body waves',
    cue: 'Fold forward with soft knees. Roll up slowly, one part of your back at a time. Reach your arms overhead and lean back a little.',
    visual: photos(library('Standing_Toe_Touches', 1), library('Standing_Toe_Touches', 0), library('Overhead_Stretch', 1)),
    hold: true,
  },
  {
    id: 'mobility-side-bends',
    name: 'Side bends',
    cue: 'Reach one arm overhead. Bend sideways and slide the other hand down your leg. Switch sides each rep.',
    visual: libraryPhoto('Standing_Lateral_Stretch'),
    hold: true,
  },
  {
    id: 'mobility-lunge-reaches',
    name: 'Lunge reaches',
    cue: "Step into a lunge with the back knee low. Reach the arm on the back leg's side up and over your head. Switch legs each rep.",
    visual: libraryPhoto('Standing_Hip_Flexors'),
    photoNote: 'The photos show the lunge. Add the reach up and over.',
    hold: true,
  },
  {
    id: 'mobility-monk-squats',
    name: 'Monk squats',
    cue: 'Sit into a deep squat with your heels flat. Hands together at your chest, elbows pushing your knees out. Rise a little and sink back down, slowly.',
    visual: libraryPhoto('Sit_Squats'),
    photoNote: 'Go deeper than the photos, all the way down with heels flat.',
    hold: true,
  },
  {
    id: 'mobility-cossack-squats',
    name: 'Cossack squats',
    cue: 'Take a wide stance. Sit into one bent leg, with the other leg straight and toes up. Keep your arms forward for balance and shift to the other side.',
    visual: libraryPhoto('Barbell_Side_Split_Squat'),
    photoNote: 'The photos use a barbell. Do it with no weight, arms forward.',
    hold: true,
  },
  {
    id: 'stretch-hip-flexor',
    name: 'Hip flexor stretch',
    cue: 'Kneel in a lunge with the back knee down. Squeeze the back glute and push your hips forward. Switch sides halfway.',
    // Step down from a lunge into the kneel, then shift the hips forward.
    visual: {
      frames: [library('Standing_Hip_Flexors', 1), library('Kneeling_Hip_Flexor', 0), library('Kneeling_Hip_Flexor', 1)],
      mirrored: [0],
    },
    photoNote: 'The photos show lowering into it. Stay down with the back knee on the floor.',
    hold: true,
    switchHalfway: true,
  },
  {
    id: 'stretch-cat-cow',
    name: 'Cat-cow',
    cue: 'Get on your hands and knees. Round your back up toward the ceiling. Then let it sink as you lift your chest, slowly, with your breath.',
    visual: libraryPhoto('Cat_Stretch'),
    hold: true,
  },
  {
    id: 'stretch-bird-dog',
    name: 'Bird dog',
    cue: 'Get on your hands and knees. Reach one arm forward and the opposite leg back, hips level. Bring them in and switch sides.',
    visual: libraryPhoto('Rear_Leg_Raises'),
    photoNote: 'The photos show the leg. Reach the opposite arm forward too.',
    hold: true,
  },
  {
    id: 'stretch-childs-pose',
    name: "Child's pose",
    cue: 'Kneel and sit your hips back to your heels. Arms long on the floor, forehead down. Breathe slowly into your back.',
    // Sit back from all fours into the pose.
    visual: photos(library('Cat_Stretch', 0), library('Childs_Pose', 0), library('Childs_Pose', 1)),
    photoNote: 'The photos show sitting back from all fours. Stay down once you get there.',
    hold: true,
  },
  {
    id: 'stretch-glute-bridge',
    name: 'Glute bridge',
    cue: 'Lie on your back with your feet flat. Drive your hips up and squeeze at the top. Lower slowly and repeat.',
    visual: libraryPhoto('Butt_Lift_Bridge'),
    hold: true,
  },
  {
    id: 'stretch-figure-four',
    name: 'Figure-4 glute stretch',
    cue: 'Lie on your back and cross one ankle over the other knee. Pull that leg toward your chest. Switch sides halfway.',
    visual: libraryPhoto('Ankle_On_The_Knee'),
    hold: true,
    switchHalfway: true,
  },
];

export interface MobilityStep {
  kind: 'ready' | 'work';
  seconds: number;
  moveIndex: number;
  round: number;
}

/** A short get-ready, then every move back to back, for each round. */
export function buildMobilitySteps(moves: HomeMove[] = MOBILITY_MOVES, rounds = MOBILITY_ROUNDS): MobilityStep[] {
  const steps: MobilityStep[] = [{ kind: 'ready', seconds: MOBILITY_READY_SEC, moveIndex: 0, round: 1 }];
  for (let round = 1; round <= rounds; round += 1) {
    moves.forEach((_, moveIndex) => steps.push({ kind: 'work', seconds: MOBILITY_WORK_SEC, moveIndex, round }));
  }
  return steps;
}

export function mobilityWorkSeconds(moves: HomeMove[] = MOBILITY_MOVES, rounds = MOBILITY_ROUNDS): number {
  return moves.length * rounds * MOBILITY_WORK_SEC;
}

/* ------------------------------------------------------------- done days */

function safeStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** Date keys (YYYY-MM-DD) the routine was finished on, newest first. Kept on this device only. */
export function loadMobilityDays(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): string[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(MOBILITY_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((day): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) : [];
  } catch {
    return [];
  }
}

export function isMobilityDone(dateKey: string, storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): boolean {
  return loadMobilityDays(storage).includes(dateKey);
}

export function markMobilityDone(
  dateKey: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = safeStorage(),
): string[] {
  const next = [...new Set([dateKey, ...loadMobilityDays(storage)])]
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, MAX_SAVED_DAYS);
  try {
    storage?.setItem(MOBILITY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private mode or a full quota: the check mark still shows for this visit.
  }
  return next;
}

function shiftKey(dateKey: string, deltaDays: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Consecutive days with mobility done ending on `todayKey` (today does not break it until the day ends). */
export function mobilityStreak(days: readonly string[], todayKey: string): number {
  const set = new Set(days);
  let cursor = set.has(todayKey) ? todayKey : shiftKey(todayKey, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftKey(cursor, -1);
  }
  return streak;
}

export interface MobilityWeekDot {
  dateKey: string;
  label: string;
  done: boolean;
  isSelected: boolean;
}

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

/** Monday-to-Sunday completion dots for the week containing `dateKey`. */
export function mobilityWeekDots(days: readonly string[], dateKey: string): MobilityWeekDot[] {
  const set = new Set(days);
  const weekday = ((daysBetweenDateKeys('2026-12-14', dateKey) % 7) + 7) % 7;
  const monday = shiftKey(dateKey, -weekday);
  return WEEK_LABELS.map((label, offset) => {
    const key = shiftKey(monday, offset);
    return { dateKey: key, label, done: set.has(key), isSelected: key === dateKey };
  });
}
