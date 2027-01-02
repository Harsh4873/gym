import { daysBetweenDateKeys } from '../program';

/** Where to zoom into the photos so the person fills the frame and the movement reads at a glance. */
export interface PhotoFocus {
  /** 1 shows the whole photo. */
  zoom: number;
  /** The point that stays put while zooming, as fractions of the width and height. */
  x: number;
  y: number;
}

/** Photos of a person doing the move. The frames play as a loop, so every move has at least two. */
export interface MoveVisual {
  frames: string[];
  focus?: PhotoFocus;
  /** Frames to flip left to right, so photos taken from opposite sides line up. */
  mirrored?: number[];
}

export interface HomeMove {
  id: string;
  name: string;
  cue: string;
  visual: MoveVisual;
  /** Timed hold, so there are no reps to count. */
  hold?: boolean;
  /** Where the photos differ from the move as described. */
  photoNote?: string;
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

const photos = (...frames: string[]): MoveVisual => ({ frames });
export const libraryFrame = (folder: string, frame: number) => `exercises/library/${folder}/${frame}.jpg`;
export const libraryPhoto = (folder: string, focus?: PhotoFocus): MoveVisual => ({
  frames: [libraryFrame(folder, 0), libraryFrame(folder, 1)],
  ...(focus ? { focus } : {}),
});

/** Every home move, keyed by id. Photo paths are relative to the app's base URL. */
export const HOME_MOVES = {
  pushUps: { id: 'push-ups', name: 'Push-ups', cue: 'Hands under shoulders, body in one line, chest to the floor.', visual: libraryPhoto('Pushups') },
  towelCurls: { id: 'towel-curls', name: 'Towel curls', cue: 'Towel under one foot, curl up while the foot pushes down against you.', visual: libraryPhoto('Dumbbell_Bicep_Curl', { zoom: 1.35, x: 0.5, y: 0.15 }), photoNote: 'The photos use dumbbells. Use a towel under one foot instead.' },
  diamondPushUps: { id: 'diamond-push-ups', name: 'Diamond push-ups', cue: 'Hands together under your chest, elbows tucked back.', visual: libraryPhoto('Push-Ups_-_Close_Triceps_Position') },
  inAndOuts: { id: 'in-and-outs', name: 'In-and-outs', cue: 'Sit back on your hands, pull knees to chest, then kick them out.', visual: libraryPhoto('Seated_Flat_Bench_Leg_Pull-In') },
  legRaises: { id: 'leg-raises', name: 'Leg raises', cue: 'Lie flat, legs straight, raise to vertical and lower slowly.', visual: libraryPhoto('Flat_Bench_Lying_Leg_Raise') },
  sissySquats: { id: 'sissy-squats', name: 'Sissy squats', cue: 'Hold a door frame, rise on your toes, knees forward, lean back in one line.', visual: libraryPhoto('Weighted_Sissy_Squat') },
  doorFrameRows: { id: 'door-frame-rows', name: 'Door-frame rows', cue: 'Grip both sides of the frame, lean back with straight arms, pull your chest in.', visual: libraryPhoto('Suspended_Row') },
  splitSquats: { id: 'split-squats', name: 'Alternating split squats', cue: 'Long stance, drop the back knee toward the floor, switch legs each rep.', visual: libraryPhoto('Split_Squats') },
  pikePushUps: { id: 'pike-push-ups', name: 'Pike push-ups', cue: 'Hips high, lower the top of your head toward your hands.', visual: photos('exercises/home/pike-0.jpg', 'exercises/home/pike-1.jpg') },
  mountainClimbers: { id: 'mountain-climbers', name: 'Mountain climbers', cue: 'High plank, drive knees to chest one at a time, fast.', visual: libraryPhoto('Mountain_Climbers') },
  declinePushUps: { id: 'decline-push-ups', name: 'Decline push-ups', cue: 'Feet up on a chair, hands on the floor, chest down.', visual: libraryPhoto('Decline_Push-Up') },
  towelHammerCurls: { id: 'towel-hammer-curls', name: 'Towel hammer curls', cue: 'Like towel curls, thumbs up, squeeze at the top.', visual: libraryPhoto('Hammer_Curls', { zoom: 1.35, x: 0.5, y: 0.15 }), photoNote: 'The photos use dumbbells. Use a towel instead.' },
  chairDips: { id: 'chair-dips', name: 'Chair dips', cue: 'Hands on the chair edge, lower until elbows reach 90°, press up.', visual: libraryPhoto('Bench_Dips') },
  proneYRaises: { id: 'prone-y-raises', name: 'Prone Y-raises', cue: 'Face down, arms in a Y, thumbs up. Lift your arms and chest, keep your legs down.', visual: libraryPhoto('Superman') },
  shoulderTaps: { id: 'plank-shoulder-taps', name: 'Plank shoulder taps', cue: 'High plank, tap the opposite shoulder, keep hips still.', visual: libraryPhoto('Alternating_Renegade_Row', { zoom: 1.3, x: 0.5, y: 0.55 }), photoNote: 'The photos row a kettlebell. Keep both hands on the floor and tap the opposite shoulder instead.' },
  singleLegRdl: { id: 'single-leg-rdls', name: 'Single-leg RDLs', cue: 'Hinge on one leg, back leg straight, 3 seconds down. Switch legs each round.', visual: libraryPhoto('Kettlebell_One-Legged_Deadlift') },
  singleLegBridge: { id: 'single-leg-glute-bridges', name: 'Single-leg glute bridges', cue: 'One foot planted, drive hips up and squeeze. Switch legs each round.', visual: libraryPhoto('Single_Leg_Glute_Bridge') },
  snowAngels: { id: 'reverse-snow-angels', name: 'Reverse snow angels', cue: 'Face down, arms off the floor, sweep from overhead to your hips and back.', visual: libraryPhoto('Superman'), photoNote: 'The photos lift the legs too. Keep your legs down and sweep your arms from overhead to your hips.' },
  supermans: { id: 'supermans', name: 'Supermans', cue: 'Face down, lift arms, chest and legs, pause, lower.', visual: libraryPhoto('Superman') },
  flutterKicks: { id: 'flutter-kicks', name: 'Flutter kicks', cue: 'On your back, legs straight and low, small fast kicks.', visual: libraryPhoto('Scissor_Kick') },
  widePushUps: { id: 'wide-push-ups', name: 'Wide push-ups', cue: 'Hands wider than shoulders, chest to the floor.', visual: libraryPhoto('Push-Up_Wide') },
  slowTowelCurls: { id: 'slow-towel-curls', name: 'Slow towel curls', cue: 'Towel curls with 3 seconds on the way down.', visual: libraryPhoto('Dumbbell_Bicep_Curl', { zoom: 1.35, x: 0.5, y: 0.15 }), photoNote: 'The photos use dumbbells. Use a towel under one foot instead.' },
  counterTriceps: { id: 'counter-triceps-extensions', name: 'Counter triceps extensions', cue: 'Hands on a counter edge, bend only the elbows, press back up.', visual: libraryPhoto('Body_Tricep_Press') },
  reverseCrunches: { id: 'reverse-crunches', name: 'Reverse crunches', cue: 'Knees bent, curl hips off the floor toward your chest.', visual: libraryPhoto('Reverse_Crunch') },
  bicycleCrunches: { id: 'bicycle-crunches', name: 'Bicycle crunches', cue: 'Elbow to opposite knee, other leg straight, alternate.', visual: libraryPhoto('Air_Bike') },
  calfRaises: { id: 'calf-raises', name: 'Calf raises', cue: 'Hold a wall, rise high on your toes, lower slowly.', visual: libraryPhoto('Calf_Raise_On_A_Dumbbell', { zoom: 2, x: 0.5, y: 0.85 }) },
  gluteBridges: { id: 'glute-bridges', name: 'Glute bridges', cue: 'Feet flat, drive hips up, squeeze at the top.', visual: libraryPhoto('Butt_Lift_Bridge') },
  sidePlankLeft: { id: 'side-plank-left', name: 'Side plank, left', cue: 'On your left forearm, hips high, hold.', visual: libraryPhoto('Side_Bridge'), hold: true },
  sidePlankRight: { id: 'side-plank-right', name: 'Side plank, right', cue: 'On your right forearm, hips high, hold.', visual: libraryPhoto('Side_Bridge'), hold: true },
  squats: { id: 'squats', name: 'Squats', cue: 'Feet shoulder width, sit back and down, stand tall.', visual: libraryPhoto('Bodyweight_Squat') },
  catCow: { id: 'cat-cow', name: 'Cat-cow', cue: 'On hands and knees, round then arch your back slowly.', visual: libraryPhoto('Cat_Stretch'), hold: true },
  birdDog: { id: 'bird-dog', name: 'Bird dog', cue: 'On hands and knees, stretch one leg back and the opposite arm forward. Switch halfway.', visual: libraryPhoto('Rear_Leg_Raises'), hold: true },
  lyingTwist: { id: 'lying-twist', name: 'Lying twist', cue: 'On your back, bring one knee across your body and keep both shoulders down. Switch halfway.', visual: libraryPhoto('Knee_Across_The_Body'), hold: true },
  seatedTwist: { id: 'seated-hip-twist', name: 'Seated hip twist', cue: 'Sit tall, cross one foot over the other leg, and turn toward the raised knee. Switch halfway.', visual: libraryPhoto('Dancers_Stretch'), hold: true },
  figureFour: { id: 'figure-four', name: 'Lying figure four', cue: 'On your back, ankle over the other knee, pull that leg toward your chest. Switch halfway.', visual: libraryPhoto('Ankle_On_The_Knee'), hold: true },
} satisfies Record<string, HomeMove>;

const M = HOME_MOVES;

export const HOME_PLAN: HomeDay[] = [
  {
    weekday: 0, short: 'Mon', title: 'Chest, biceps, triceps, abs', standsInFor: 'Mon CBAT',
    workSec: 30, restSec: 30, rounds: 3,
    moves: [M.pushUps, M.towelCurls, M.diamondPushUps, M.inAndOuts, M.legRaises],
  },
  {
    weekday: 1, short: 'Tue', title: 'Legs, back, shoulders, abs', standsInFor: 'Tue LBSA',
    workSec: 30, restSec: 30, rounds: 3,
    moves: [M.sissySquats, M.doorFrameRows, M.splitSquats, M.pikePushUps, M.mountainClimbers],
  },
  {
    weekday: 2, short: 'Wed', title: 'Chest, biceps, triceps, shoulders', standsInFor: 'Wed CBTS',
    workSec: 30, restSec: 30, rounds: 3,
    moves: [M.declinePushUps, M.towelHammerCurls, M.chairDips, M.proneYRaises, M.shoulderTaps],
  },
  {
    weekday: 3, short: 'Thu', title: 'Legs, back, shoulders, abs', standsInFor: 'Thu LBSA',
    workSec: 30, restSec: 30, rounds: 3,
    moves: [M.singleLegRdl, M.singleLegBridge, M.snowAngels, M.supermans, M.flutterKicks],
  },
  {
    weekday: 4, short: 'Fri', title: 'Chest, biceps, triceps, abs', standsInFor: 'Fri CBAT',
    workSec: 30, restSec: 30, rounds: 3,
    moves: [M.widePushUps, M.slowTowelCurls, M.counterTriceps, M.reverseCrunches, M.bicycleCrunches],
  },
  {
    weekday: 5, short: 'Sat', title: 'Easy legs and core', standsInFor: 'Rest day',
    workSec: 30, restSec: 30, rounds: 1,
    moves: [M.calfRaises, M.gluteBridges, M.sidePlankLeft, M.sidePlankRight, M.squats],
    note: 'Keep an easy pace.',
  },
  {
    // Sunday's stretch moved into the daily mobility and stretch routine.
    weekday: 6, short: 'Sun', title: 'Rest day', standsInFor: 'Rest day',
    workSec: 30, restSec: 30, rounds: 1,
    moves: [],
    note: 'No home workout today. Do the mobility and stretch, then walk or play badminton if you like.',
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
export const HOME_ROUNDS_STORAGE_KEY = 'harsh-gym-home-rounds-v1';
export const HOME_ROUND_CHOICES = [2, 3, 4] as const;
export const DEFAULT_HOME_ROUNDS = 3;
export type HomeRoundCount = (typeof HOME_ROUND_CHOICES)[number];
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

export function isHomeRoundCount(value: unknown): value is HomeRoundCount {
  return typeof value === 'number' && (HOME_ROUND_CHOICES as readonly number[]).includes(value);
}

export function loadHomeRounds(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): HomeRoundCount {
  const parsed = Number(storage?.getItem(HOME_ROUNDS_STORAGE_KEY));
  return isHomeRoundCount(parsed) ? parsed : DEFAULT_HOME_ROUNDS;
}

export function saveHomeRounds(
  rounds: HomeRoundCount,
  storage: Pick<Storage, 'setItem'> | undefined = safeStorage(),
) {
  try {
    storage?.setItem(HOME_ROUNDS_STORAGE_KEY, String(rounds));
  } catch {
    // Private mode or a full quota: the choice still works for this visit.
  }
}

export function withHomeRounds(day: HomeDay, rounds: HomeRoundCount): HomeDay {
  return day.rounds <= 1 ? day : { ...day, rounds };
}

function isLogEntry(value: unknown): value is HomeLogEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<HomeLogEntry>;
  return typeof entry.id === 'string'
    && typeof entry.dateKey === 'string'
    && typeof entry.weekday === 'number'
    && typeof entry.finishedAt === 'string'
    && !!entry.reps && typeof entry.reps === 'object' && !Array.isArray(entry.reps)
    && Object.values(entry.reps).every((rounds) => Array.isArray(rounds));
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
  const entry = log.find((item) => Array.isArray(item.reps[moveId]) && item.reps[moveId].some((value) => typeof value === 'number'));
  return entry ? entry.reps[moveId] : null;
}

export function totalReps(values: Array<number | null> | undefined): number {
  if (!Array.isArray(values)) return 0;
  return values.reduce<number>((sum, value) => sum + (typeof value === 'number' && Number.isFinite(value) ? value : 0), 0);
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
