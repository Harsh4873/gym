import { libraryFrame as library, libraryPhoto } from './homePlan';
import type { HomeMove, MoveVisual } from './homePlan';

/** Seconds on each move. The routine runs straight through with no rest. */
export const MOBILITY_WORK_SEC = 30;
export const MOBILITY_ROUNDS = 2;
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
 * floor stretches, 30 seconds each, done twice through. Every picture is a real
 * person from the public-domain exercise library the rest of the app uses.
 */
export const MOBILITY_MOVES: MobilityMove[] = [
  {
    id: 'mobility-twists',
    name: 'Twists',
    cue: 'Feet shoulder width, knees soft. Turn your whole torso side to side and let your arms swing across your chest. Loosens the spine and obliques.',
    visual: libraryPhoto('Middle_Back_Stretch'),
    photoNote: 'The photos show hands on hips. Let your arms swing loose instead.',
    hold: true,
  },
  {
    id: 'mobility-arm-circles',
    name: 'Arm circles',
    cue: 'Straight arms out to the sides. Make big circles up overhead and back down, and switch direction halfway. Shoulder mobility.',
    visual: libraryPhoto('Arm_Circles', { zoom: 1.5, x: 0.5, y: 0.35 }),
    hold: true,
  },
  {
    id: 'mobility-aura-farmers',
    name: 'Aura farmers',
    cue: 'Reach one arm straight overhead and the other straight out to the side, then switch. Opens the shoulders and upper back.',
    visual: libraryPhoto('Dynamic_Back_Stretch'),
    photoNote: 'The photos raise both arms together. Send one up and one out to the side.',
    hold: true,
  },
  {
    id: 'mobility-back-crackers',
    name: 'Back crackers',
    cue: 'Hips face forward. Rotate your upper back, swinging one arm across your chest while the other opens behind you. Switch sides each swing.',
    visual: libraryPhoto('Torso_Rotation'),
    photoNote: 'The photos use a ball. Do it without one.',
    hold: true,
  },
  {
    id: 'mobility-mcgregors',
    name: "McGregor's",
    cue: 'Swing both arms across your chest, then fling them wide open, rolling through the shoulders. Opens the chest and shoulders.',
    visual: libraryPhoto('Dynamic_Chest_Stretch'),
    hold: true,
  },
  {
    id: 'mobility-body-waves',
    name: 'Body waves',
    cue: 'Fold forward, roll up through your spine with knees soft, then reach your arms overhead and arch back a little. Flexion into extension.',
    visual: photos(library('Standing_Toe_Touches', 1), library('Standing_Toe_Touches', 0), library('Overhead_Stretch', 1)),
    hold: true,
  },
  {
    id: 'mobility-side-bends',
    name: 'Side bends',
    cue: 'Reach one arm overhead and bend sideways, sliding the other hand down your leg. Switch sides. Stretches the side of your torso.',
    visual: libraryPhoto('Standing_Lateral_Stretch'),
    hold: true,
  },
  {
    id: 'mobility-lunge-reaches',
    name: 'Lunge reaches',
    cue: "Drop into a lunge, back knee low, and reach the arm on the back leg's side up and over. Switch legs. Hip flexors plus a rotation.",
    visual: libraryPhoto('Standing_Hip_Flexors'),
    photoNote: 'The photos show the lunge. Add the reach up and over.',
    hold: true,
  },
  {
    id: 'mobility-monk-squats',
    name: 'Monk squats',
    cue: 'Sit into a deep squat, heels down, hands clasped at your chest and elbows pushing your knees out. Rise and sink again slowly. Hips and ankles.',
    visual: libraryPhoto('Sit_Squats'),
    photoNote: 'Go deeper than the photos, all the way down with heels flat.',
    hold: true,
  },
  {
    id: 'mobility-cossack-squats',
    name: 'Cossack squats',
    cue: 'Wide stance. Sit into one bent leg with the other straight out to the side, toes up, arms forward for balance. Shift side to side. Inner thighs, hips and ankles.',
    visual: libraryPhoto('Barbell_Side_Split_Squat'),
    photoNote: 'The photos use a barbell. Do it with no weight, arms forward.',
    hold: true,
  },
  {
    id: 'stretch-hip-flexor',
    name: 'Hip flexor stretch',
    cue: 'Kneel in a lunge with the back knee down. Squeeze the back glute and shift your hips forward. Switch sides halfway.',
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
    cue: 'On hands and knees, round your back up, then let it sink as you lift your chest. Move slowly with your breath.',
    visual: libraryPhoto('Cat_Stretch'),
    hold: true,
  },
  {
    id: 'stretch-bird-dog',
    name: 'Bird dog',
    cue: 'On hands and knees, reach one arm forward and the opposite leg back, hips level. Alternate sides.',
    visual: libraryPhoto('Rear_Leg_Raises'),
    photoNote: 'The photos show the leg. Reach the opposite arm forward too.',
    hold: true,
  },
  {
    id: 'stretch-childs-pose',
    name: "Child's pose",
    cue: 'Sit your hips back to your heels, arms long on the floor, forehead down. Breathe into your back.',
    // Sit back from all fours into the pose.
    visual: photos(library('Cat_Stretch', 0), library('Childs_Pose', 0), library('Childs_Pose', 1)),
    photoNote: 'The photos show sitting back from all fours. Stay down once you get there.',
    hold: true,
  },
  {
    id: 'stretch-glute-bridge',
    name: 'Glute bridge',
    cue: 'On your back with feet flat. Drive your hips up, squeeze at the top, and lower slowly.',
    visual: libraryPhoto('Butt_Lift_Bridge'),
    hold: true,
  },
  {
    id: 'stretch-figure-four',
    name: 'Figure-4 glute stretch',
    cue: 'On your back, cross one ankle over the other knee and pull that leg toward your chest. Switch sides halfway.',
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
