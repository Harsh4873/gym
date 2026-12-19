import { daysBetweenDateKeys } from '../program';
import type { FigureId } from './figures';

/** Library photos are two frames of the same move; drawn figures are animated poses. */
export type MoveVisual =
  | { kind: 'photo'; frames: string[] }
  | { kind: 'figure'; id: FigureId };

export interface HomeMove {
  id: string;
  name: string;
  cue: string;
  visual: MoveVisual;
  /** Timed hold, so there are no reps to count. */
  hold?: boolean;
}

export interface HomeDay {
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  short: string;
  title: string;
  /** The gym session this day stands in for. */
  standsInFor: string;
  workSec: number;
  restSec: number;
  rounds: number;
  moves: HomeMove[];
  note?: string;
}

const libraryPhoto = (folder: string): MoveVisual => ({
  kind: 'photo',
  frames: [0, 1].map((frame) => `exercises/library/${folder}/${frame}.jpg`),
});
const stillPhoto = (file: string): MoveVisual => ({ kind: 'photo', frames: [`exercises/${file}`] });
const figure = (id: FigureId): MoveVisual => ({ kind: 'figure', id });

/** Every home move, keyed by id. Photo paths are relative to the app's base URL. */
export const HOME_MOVES = {
  pushUps: { id: 'push-ups', name: 'Push-ups', cue: 'Hands under shoulders, body in one line, chest to the floor.', visual: libraryPhoto('Pushups') },
  towelCurls: { id: 'towel-curls', name: 'Towel curls', cue: 'Towel under one foot, curl up while the foot pushes down against you.', visual: figure('towel-curl') },
  diamondPushUps: { id: 'diamond-push-ups', name: 'Diamond push-ups', cue: 'Hands together under your chest, elbows tucked back.', visual: libraryPhoto('Push-Ups_-_Close_Triceps_Position') },
  inAndOuts: { id: 'in-and-outs', name: 'In-and-outs', cue: 'Sit back on your hands, pull knees to chest, then kick them out.', visual: figure('in-and-out') },
  legRaises: { id: 'leg-raises', name: 'Leg raises', cue: 'Lie flat, legs straight, raise to vertical and lower slowly.', visual: figure('lying-leg-raise') },
  sissySquats: { id: 'sissy-squats', name: 'Sissy squats', cue: 'Hold a door frame, rise on your toes, knees forward, lean back in one line.', visual: figure('sissy-squat') },
  doorFrameRows: { id: 'door-frame-rows', name: 'Door-frame rows', cue: 'Grip both sides of the frame, lean back with straight arms, pull your chest in.', visual: figure('door-frame-row') },
  splitSquats: { id: 'split-squats', name: 'Alternating split squats', cue: 'Long stance, drop the back knee toward the floor, switch legs each rep.', visual: libraryPhoto('Split_Squats') },
  pikePushUps: { id: 'pike-push-ups', name: 'Pike push-ups', cue: 'Hips high, lower the top of your head toward your hands.', visual: figure('pike-push-up') },
  mountainClimbers: { id: 'mountain-climbers', name: 'Mountain climbers', cue: 'High plank, drive knees to chest one at a time, fast.', visual: libraryPhoto('Mountain_Climbers') },
  declinePushUps: { id: 'decline-push-ups', name: 'Decline push-ups', cue: 'Feet up on a chair, hands on the floor, chest down.', visual: libraryPhoto('Decline_Push-Up') },
  towelHammerCurls: { id: 'towel-hammer-curls', name: 'Towel hammer curls', cue: 'Like towel curls, thumbs up, squeeze at the top.', visual: figure('towel-curl') },
  chairDips: { id: 'chair-dips', name: 'Chair dips', cue: 'Hands on the chair edge, lower until elbows reach 90°, press up.', visual: libraryPhoto('Bench_Dips') },
  proneYRaises: { id: 'prone-y-raises', name: 'Prone Y-raises', cue: 'Face down, arms in a Y, thumbs up, lift arms and chest.', visual: figure('prone-y-raise') },
  shoulderTaps: { id: 'plank-shoulder-taps', name: 'Plank shoulder taps', cue: 'High plank, tap the opposite shoulder, keep hips still.', visual: figure('plank-shoulder-tap') },
  singleLegRdl: { id: 'single-leg-rdls', name: 'Single-leg RDLs', cue: 'Hinge on one leg, back leg straight, 3 seconds down. Switch legs each round.', visual: figure('single-leg-rdl') },
  singleLegBridge: { id: 'single-leg-glute-bridges', name: 'Single-leg glute bridges', cue: 'One foot planted, drive hips up and squeeze. Switch legs each round.', visual: libraryPhoto('Single_Leg_Glute_Bridge') },
  snowAngels: { id: 'reverse-snow-angels', name: 'Reverse snow angels', cue: 'Face down, arms off the floor, sweep from overhead to your hips and back.', visual: figure('reverse-snow-angel') },
  supermans: { id: 'supermans', name: 'Supermans', cue: 'Face down, lift arms, chest and legs, pause, lower.', visual: libraryPhoto('Superman') },
  flutterKicks: { id: 'flutter-kicks', name: 'Flutter kicks', cue: 'On your back, legs straight and low, small fast kicks.', visual: figure('flutter-kicks') },
  widePushUps: { id: 'wide-push-ups', name: 'Wide push-ups', cue: 'Hands wider than shoulders, chest to the floor.', visual: libraryPhoto('Push-Up_Wide') },
  slowTowelCurls: { id: 'slow-towel-curls', name: 'Slow towel curls', cue: 'Towel curls with 3 seconds on the way down.', visual: figure('towel-curl') },
  counterTriceps: { id: 'counter-triceps-extensions', name: 'Counter triceps extensions', cue: 'Hands on a counter edge, bend only the elbows, press back up.', visual: figure('counter-triceps-extension') },
  reverseCrunches: { id: 'reverse-crunches', name: 'Reverse crunches', cue: 'Knees bent, curl hips off the floor toward your chest.', visual: libraryPhoto('Reverse_Crunch') },
  bicycleCrunches: { id: 'bicycle-crunches', name: 'Bicycle crunches', cue: 'Elbow to opposite knee, other leg straight, alternate.', visual: libraryPhoto('Air_Bike') },
  calfRaises: { id: 'calf-raises', name: 'Calf raises', cue: 'Hold a wall, rise high on your toes, lower slowly.', visual: figure('calf-raise') },
  gluteBridges: { id: 'glute-bridges', name: 'Glute bridges', cue: 'Feet flat, drive hips up, squeeze at the top.', visual: libraryPhoto('Butt_Lift_Bridge') },
  sidePlankLeft: { id: 'side-plank-left', name: 'Side plank, left', cue: 'On your left forearm, hips high, hold.', visual: libraryPhoto('Side_Bridge'), hold: true },
  sidePlankRight: { id: 'side-plank-right', name: 'Side plank, right', cue: 'On your right forearm, hips high, hold.', visual: libraryPhoto('Side_Bridge'), hold: true },
  squats: { id: 'squats', name: 'Squats', cue: 'Feet shoulder width, sit back and down, stand tall.', visual: libraryPhoto('Bodyweight_Squat') },
  catCow: { id: 'cat-cow', name: 'Cat-cow', cue: 'On hands and knees, round then arch your back slowly.', visual: stillPhoto('cat-cow.jpg'), hold: true },
  birdDog: { id: 'bird-dog', name: 'Bird dog', cue: 'Reach opposite arm and leg long, switch halfway.', visual: stillPhoto('bird-dog.jpg'), hold: true },
  openBook: { id: 'open-book', name: 'Open book', cue: 'On your side, open the top arm across, follow it with your eyes. Switch halfway.', visual: stillPhoto('open-book-t-spine.png'), hold: true },
  ninetyNinety: { id: 'ninety-ninety', name: '90/90 hips', cue: 'Both knees at 90°, sit tall over the front shin. Switch halfway.', visual: stillPhoto('ninety-ninety-front.jpg'), hold: true },
  figureFour: { id: 'figure-four', name: 'Seated figure four', cue: 'Ankle over the other knee, lean forward. Switch halfway.', visual: stillPhoto('seated-figure-four.jpg'), hold: true },
} satisfies Record<string, HomeMove>;

const M = HOME_MOVES;

export const HOME_PLAN: HomeDay[] = [
  {
    weekday: 0, short: 'Mon', title: 'Chest · Biceps · Triceps · Abs', standsInFor: 'Mon CBAT',
    workSec: 30, restSec: 30, rounds: 2,
    moves: [M.pushUps, M.towelCurls, M.diamondPushUps, M.inAndOuts, M.legRaises],
  },
  {
    weekday: 1, short: 'Tue', title: 'Legs · Back · Shoulders · Abs', standsInFor: 'Tue LBSA',
    workSec: 30, restSec: 30, rounds: 2,
    moves: [M.sissySquats, M.doorFrameRows, M.splitSquats, M.pikePushUps, M.mountainClimbers],
  },
  {
    weekday: 2, short: 'Wed', title: 'Chest · Biceps · Triceps · Shoulders', standsInFor: 'Wed CBTS',
    workSec: 30, restSec: 30, rounds: 2,
    moves: [M.declinePushUps, M.towelHammerCurls, M.chairDips, M.proneYRaises, M.shoulderTaps],
  },
  {
    weekday: 3, short: 'Thu', title: 'Legs · Back · Shoulders · Abs', standsInFor: 'Thu LBSA',
    workSec: 30, restSec: 30, rounds: 2,
    moves: [M.singleLegRdl, M.singleLegBridge, M.snowAngels, M.supermans, M.flutterKicks],
  },
  {
    weekday: 4, short: 'Fri', title: 'Chest · Biceps · Triceps · Abs', standsInFor: 'Fri CBAT',
    workSec: 30, restSec: 30, rounds: 2,
    moves: [M.widePushUps, M.slowTowelCurls, M.counterTriceps, M.reverseCrunches, M.bicycleCrunches],
  },
  {
    weekday: 5, short: 'Sat', title: 'Easy legs · Core', standsInFor: 'Rest day',
    workSec: 30, restSec: 30, rounds: 1,
    moves: [M.calfRaises, M.gluteBridges, M.sidePlankLeft, M.sidePlankRight, M.squats],
    note: 'Easy pace. Badminton or a walk fits around it.',
  },
  {
    weekday: 6, short: 'Sun', title: 'Mobility', standsInFor: 'Rest day',
    workSec: 45, restSec: 15, rounds: 1,
    moves: [M.catCow, M.birdDog, M.openBook, M.ninetyNinety, M.figureFour],
    note: 'Walk or badminton today, then this stretch flow.',
  },
];

/** A Monday, used to turn a date key into a weekday without time-zone drift. */
const MONDAY_KEY = '2026-12-14';

export function weekdayIndex(dateKey: string): number {
  return ((daysBetweenDateKeys(MONDAY_KEY, dateKey) % 7) + 7) % 7;
}

export function homeDayForDate(dateKey: string): HomeDay {
  return HOME_PLAN[weekdayIndex(dateKey)];
}

export type StepKind = 'ready' | 'work' | 'rest';

export interface CircuitStep {
  kind: StepKind;
  seconds: number;
  /** The move being done, or for rest and ready, the move coming up next. */
  moveIndex: number;
  round: number;
  /** For rest: the move just finished. */
  previousMoveIndex?: number;
}

export const READY_SECONDS = 5;

/** Ready, then every move in order each round with a rest between, and no rest after the last move. */
export function buildCircuit(day: HomeDay): CircuitStep[] {
  const steps: CircuitStep[] = [{ kind: 'ready', seconds: READY_SECONDS, moveIndex: 0, round: 1 }];
  const total = day.rounds * day.moves.length;
  for (let n = 0; n < total; n += 1) {
    const round = Math.floor(n / day.moves.length) + 1;
    const moveIndex = n % day.moves.length;
    steps.push({ kind: 'work', seconds: day.workSec, moveIndex, round });
    if (n < total - 1) {
      const next = n + 1;
      steps.push({
        kind: 'rest',
        seconds: day.restSec,
        moveIndex: next % day.moves.length,
        round: Math.floor(next / day.moves.length) + 1,
        previousMoveIndex: moveIndex,
      });
    }
  }
  return steps;
}

export function circuitSeconds(day: HomeDay): number {
  return buildCircuit(day).reduce((sum, step) => sum + step.seconds, 0);
}

export function formatMinutes(seconds: number): string {
  return `${Math.round(seconds / 60)} min`;
}

/* ------------------------------------------------------------- the log */

export const HOME_MODE_STORAGE_KEY = 'harsh-gym-mode-v1';
export const HOME_LOG_STORAGE_KEY = 'harsh-gym-home-log-v1';
const MAX_LOG_ENTRIES = 300;

export type TrainingMode = 'gym' | 'home';

export interface HomeLogEntry {
  id: string;
  dateKey: string;
  weekday: number;
  title: string;
  finishedAt: string;
  completed: boolean;
  /** Reps per round for each move id; null when not entered. */
  reps: Record<string, Array<number | null>>;
}

export function loadTrainingMode(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): TrainingMode {
  return storage?.getItem(HOME_MODE_STORAGE_KEY) === 'home' ? 'home' : 'gym';
}

export function saveTrainingMode(mode: TrainingMode, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()) {
  try {
    storage?.setItem(HOME_MODE_STORAGE_KEY, mode);
  } catch {
    // Private mode or a full quota: the toggle still works for this visit.
  }
}

function isLogEntry(value: unknown): value is HomeLogEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<HomeLogEntry>;
  return typeof entry.id === 'string'
    && typeof entry.dateKey === 'string'
    && typeof entry.weekday === 'number'
    && typeof entry.finishedAt === 'string'
    && !!entry.reps && typeof entry.reps === 'object';
}

export function loadHomeLog(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): HomeLogEntry[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(HOME_LOG_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isLogEntry) : [];
  } catch {
    return [];
  }
}

export function appendHomeLog(
  entry: HomeLogEntry,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = safeStorage(),
): HomeLogEntry[] {
  const next = [entry, ...loadHomeLog(storage).filter((item) => item.id !== entry.id)].slice(0, MAX_LOG_ENTRIES);
  try {
    storage?.setItem(HOME_LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Keep the in-memory copy even if storage refuses the write.
  }
  return next;
}

/** Reps from the most recent session that logged this move. */
export function lastRepsFor(log: HomeLogEntry[], moveId: string): Array<number | null> | null {
  const entry = log.find((item) => item.reps[moveId]?.some((value) => typeof value === 'number'));
  return entry ? entry.reps[moveId] : null;
}

export function totalReps(values: Array<number | null> | undefined): number {
  return (values ?? []).reduce<number>((sum, value) => sum + (typeof value === 'number' ? value : 0), 0);
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
