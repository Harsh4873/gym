import { daysBetweenDateKeys } from '../program';
import { libraryFrame as library, libraryPhoto } from './homePlan';
import type { HomeMove, MoveVisual } from './homePlan';

/** Default/reference seconds per move, transition breather between moves, and rounds. */
export const MOBILITY_WORK_SEC = 40;
export const MOBILITY_REST_SEC = 8;
export const MOBILITY_ROUNDS = 1;
export const MOBILITY_READY_SEC = 5;
export const MOBILITY_STORAGE_KEY = 'harsh-gym-mobility-v1';
const MAX_SAVED_DAYS = 400;

export interface MobilityMove extends HomeMove {
  /** Recommended duration in seconds for this move. */
  seconds: number;
  /** Rep or hold guidance shown in the list and guided player. */
  target: string;
  /** A one-sided hold: the player calls the switch halfway through. */
  switchHalfway?: boolean;
}

const photos = (...frames: string[]): MoveVisual => ({ frames });
const mobilityPhoto = (slug: string): MoveVisual => ({
  frames: [`exercises/mobility/${slug}-0.jpg`, `exercises/mobility/${slug}-1.jpg`],
});

/**
 * Daily mobility and stretch routine: all 16 moves reordered to alternate upper
 * body, spine, and hips before easing onto the mat, with short 8-second transitions
 * and suggested rep/hold targets so the clock stays a loose guide.
 */
export const MOBILITY_MOVES: MobilityMove[] = [
  {
    id: 'mobility-arm-circles',
    name: 'Arm circles',
    seconds: 35,
    target: '8–10 slow circles each way',
    cue: 'Arms straight out to the sides. Make big circles up over your head and back down. Switch direction halfway.',
    visual: libraryPhoto('Arm_Circles', { zoom: 1.5, x: 0.5, y: 0.35 }),
    hold: true,
  },
  {
    id: 'mobility-side-bends',
    name: 'Side bends',
    seconds: 35,
    target: '6–8 slow bends each side',
    cue: 'Reach one arm straight overhead. Bend sideways and slide the other hand down your leg. Switch sides each rep.',
    visual: mobilityPhoto('side-bends'),
    hold: true,
  },
  {
    id: 'mobility-twists',
    name: 'Twists',
    seconds: 35,
    target: '8–10 loose twists each side',
    cue: 'Feet shoulder width, knees soft. Turn your whole torso side to side. Let your arms swing loose across your body.',
    visual: mobilityPhoto('twists'),
    hold: true,
  },
  {
    id: 'mobility-monk-squats',
    name: 'Monk squats',
    seconds: 35,
    target: '5–6 slow reps or hold low',
    cue: 'Sit into a deep squat with your heels flat. Hands together at your chest, elbows pushing your knees out. Rise a little and sink back down, slowly.',
    visual: libraryPhoto('Sit_Squats'),
    photoNote: 'Go deeper than the photos, all the way down with heels flat and elbows inside your knees.',
    hold: true,
  },
  {
    id: 'mobility-mcgregors',
    name: "McGregor's",
    seconds: 35,
    target: '10–12 loose swings',
    cue: 'Swing both arms in so they cross in front of your chest. Fling them wide open behind you. Stay loose and roll through the shoulders.',
    visual: libraryPhoto('Dynamic_Chest_Stretch'),
    hold: true,
  },
  {
    id: 'mobility-lunge-reaches',
    name: 'Lunge reaches',
    seconds: 40,
    target: '5–6 slow reps each side',
    cue: "Step into a lunge with the back knee low. Reach the arm on the back leg's side up and over your head. Switch legs each rep.",
    visual: mobilityPhoto('lunge-reaches'),
    hold: true,
  },
  {
    id: 'mobility-aura-farmers',
    name: 'Aura farmers',
    seconds: 35,
    target: '8–10 reaches each side',
    cue: 'Reach one arm straight up and the other straight out to the side. Switch arms each rep. Keep your chest tall.',
    visual: mobilityPhoto('aura-farmers'),
    hold: true,
  },
  {
    id: 'mobility-body-waves',
    name: 'Body waves',
    seconds: 40,
    target: '5–6 slow waves',
    cue: 'Fold forward with soft knees. Roll up slowly, one part of your back at a time. Reach your arms overhead and lean back a little.',
    visual: photos(library('Standing_Toe_Touches', 1), library('Standing_Toe_Touches', 0), 'exercises/mobility/body-waves-2.jpg'),
    photoNote: 'All frames stay side-view: roll up smoothly from the fold to the overhead reach.',
    hold: true,
  },
  {
    id: 'mobility-cossack-squats',
    name: 'Cossack squats',
    seconds: 40,
    target: '5–6 slow reps each side',
    cue: 'Take a wide stance. Sit into one bent leg, with the other leg straight and toes up. Keep your arms forward for balance and shift to the other side.',
    visual: libraryPhoto('Barbell_Side_Split_Squat'),
    photoNote: 'The photos use a barbell. Do it with no weight, arms forward, straight-leg toes up.',
    hold: true,
  },
  {
    id: 'mobility-back-crackers',
    name: 'Back crackers',
    seconds: 35,
    target: '8–10 swings each side',
    cue: 'Keep your hips facing forward the whole time. Swing one arm across your chest while the other opens behind you. Switch sides each swing.',
    visual: mobilityPhoto('back-crackers'),
    hold: true,
  },
  {
    id: 'stretch-hip-flexor',
    name: 'Hip flexor stretch',
    seconds: 40,
    target: 'Easy hold · 20s each side',
    cue: 'Kneel in a lunge with the back knee down. Squeeze the back glute and push your hips forward. Switch sides halfway.',
    visual: libraryPhoto('Kneeling_Hip_Flexor'),
    hold: true,
    switchHalfway: true,
  },
  {
    id: 'stretch-cat-cow',
    name: 'Cat-cow',
    seconds: 40,
    target: '6–8 slow breaths',
    cue: 'Get on your hands and knees. Round your back up toward the ceiling. Then let it sink as you lift your chest, slowly, with your breath.',
    visual: libraryPhoto('Cat_Stretch'),
    photoNote: 'Photos show neutral and rounded cat. On the inhale, let your belly sink lower and lift your chest.',
    hold: true,
  },
  {
    id: 'stretch-bird-dog',
    name: 'Bird dog',
    seconds: 40,
    target: '6–8 slow reps each side',
    cue: 'Get on your hands and knees. Reach one arm forward and the opposite leg back, hips level. Bring them in and switch sides.',
    visual: libraryPhoto('Rear_Leg_Raises'),
    photoNote: 'The photos show the leg. Reach the opposite arm forward too.',
    hold: true,
  },
  {
    id: 'stretch-childs-pose',
    name: "Child's pose",
    seconds: 40,
    target: 'Easy hold · breathe slow',
    cue: 'Kneel and sit your hips back to your heels. Arms long on the floor, forehead down. Breathe slowly into your back.',
    visual: libraryPhoto('Childs_Pose'),
    photoNote: 'Stretch your arms long straight out in front on the mat rather than keeping them tucked in.',
    hold: true,
  },
  {
    id: 'stretch-glute-bridge',
    name: 'Glute bridge',
    seconds: 40,
    target: '10–12 slow reps',
    cue: 'Lie on your back with your feet flat. Drive your hips up and squeeze at the top. Lower slowly and repeat.',
    visual: libraryPhoto('Butt_Lift_Bridge'),
    hold: true,
  },
  {
    id: 'stretch-figure-four',
    name: 'Figure-4 glute stretch',
    seconds: 45,
    target: 'Easy hold · ~22s each side',
    cue: 'Lie on your back and cross one ankle over the other knee. Pull that leg toward your chest. Switch sides halfway.',
    visual: libraryPhoto('Ankle_On_The_Knee'),
    hold: true,
    switchHalfway: true,
  },
];

export interface MobilityStep {
  kind: 'ready' | 'work' | 'rest';
  seconds: number;
  moveIndex: number;
  round: number;
}

/** A short get-ready, then each move with a brief breather between moves to switch positions cleanly. */
export function buildMobilitySteps(moves: MobilityMove[] = MOBILITY_MOVES, rounds = MOBILITY_ROUNDS): MobilityStep[] {
  if (!moves.length || rounds <= 0) return [];
  const steps: MobilityStep[] = [{ kind: 'ready', seconds: MOBILITY_READY_SEC, moveIndex: 0, round: 1 }];
  const total = rounds * moves.length;
  for (let n = 0; n < total; n += 1) {
    const round = Math.floor(n / moves.length) + 1;
    const moveIndex = n % moves.length;
    steps.push({ kind: 'work', seconds: moves[moveIndex].seconds, moveIndex, round });
    if (n < total - 1 && MOBILITY_REST_SEC > 0) {
      const next = n + 1;
      steps.push({
        kind: 'rest',
        seconds: MOBILITY_REST_SEC,
        moveIndex: next % moves.length,
        round: Math.floor(next / moves.length) + 1,
      });
    }
  }
  return steps;
}

export function mobilityWorkSeconds(moves: MobilityMove[] = MOBILITY_MOVES, rounds = MOBILITY_ROUNDS): number {
  return moves.reduce((sum, move) => sum + move.seconds, 0) * rounds;
}

export function mobilityTotalSeconds(moves: MobilityMove[] = MOBILITY_MOVES, rounds = MOBILITY_ROUNDS): number {
  return buildMobilitySteps(moves, rounds).reduce((sum, step) => sum + step.seconds, 0);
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
