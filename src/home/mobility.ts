import type { HomeMove, MoveVisual } from './homePlan';

/** Seconds on each move. The routine runs straight through with no rest. */
export const MOBILITY_WORK_SEC = 30;
export const MOBILITY_READY_SEC = 5;
export const MOBILITY_STORAGE_KEY = 'harsh-gym-mobility-v1';
const MAX_SAVED_DAYS = 400;

const photos = (...frames: string[]): MoveVisual => ({ frames });
const libraryPhoto = (folder: string): MoveVisual => photos(...[0, 1].map((frame) => `exercises/library/${folder}/${frame}.jpg`));
const rendered = (name: string, count = 2): MoveVisual =>
  photos(...Array.from({ length: count }, (_, frame) => `exercises/mobility/${name}-${frame}.jpg`));

/** The 5-minute morning routine, in order. Each move is 30 seconds. */
export const MOBILITY_MOVES: HomeMove[] = [
  {
    id: 'mobility-twists',
    name: 'Twists',
    cue: 'Feet shoulder width, knees soft. Turn your whole torso side to side and let your arms swing across your chest. Loosens the spine and obliques.',
    visual: rendered('twists'),
    hold: true,
  },
  {
    id: 'mobility-arm-circles',
    name: 'Arm circles',
    cue: 'Straight arms out to the sides. Make big circles up overhead and back down, and switch direction halfway. Shoulder mobility.',
    visual: libraryPhoto('Arm_Circles'),
    hold: true,
  },
  {
    id: 'mobility-aura-farmers',
    name: 'Aura farmers',
    cue: 'Reach one arm straight overhead and the other straight out to the side, then switch. Opens the shoulders and upper back.',
    visual: rendered('aura-farmers'),
    hold: true,
  },
  {
    id: 'mobility-back-crackers',
    name: 'Back crackers',
    cue: 'Hips face forward. Rotate your upper back, swinging one arm across your chest while the other opens behind you. Switch sides each swing.',
    visual: rendered('back-crackers'),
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
    cue: 'Fold forward, roll up through your spine with knees soft, then arch back with your arms overhead. Flexion into extension.',
    visual: rendered('body-waves', 3),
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
    visual: rendered('lunge-reaches'),
    hold: true,
  },
  {
    id: 'mobility-monk-squats',
    name: 'Monk squats',
    cue: 'Sit into a deep squat, heels down, hands clasped at your chest and elbows pushing your knees out. Rise and sink again slowly. Hips and ankles.',
    visual: rendered('monk-squats'),
    hold: true,
  },
  {
    id: 'mobility-cossack-squats',
    name: 'Cossack squats',
    cue: 'Wide stance. Sit into one bent leg with the other straight out to the side, toes up, arms forward for balance. Shift side to side. Inner thighs, hips and ankles.',
    visual: rendered('cossack-squats'),
    hold: true,
  },
];

export interface MobilityStep {
  kind: 'ready' | 'work';
  seconds: number;
  moveIndex: number;
}

/** A short get-ready, then every move back to back. */
export function buildMobilitySteps(moves: HomeMove[] = MOBILITY_MOVES): MobilityStep[] {
  return [
    { kind: 'ready', seconds: MOBILITY_READY_SEC, moveIndex: 0 },
    ...moves.map((_, moveIndex) => ({ kind: 'work' as const, seconds: MOBILITY_WORK_SEC, moveIndex })),
  ];
}

export function mobilityWorkSeconds(moves: HomeMove[] = MOBILITY_MOVES): number {
  return moves.length * MOBILITY_WORK_SEC;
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
