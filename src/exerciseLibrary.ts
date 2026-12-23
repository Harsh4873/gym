import stretchAdditions from './stretchAdditions.json';
import { STRETCH_COACHING, type StretchCoaching } from './stretchCoaching';

export type ExerciseGuideSource = 'custom' | 'library' | 'saved';
export type ExerciseGuideFamily = 'strength' | 'stretch';

export interface FreeExerciseRecord {
  id: string;
  name: string;
  force: string | null;
  level: string;
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
}

export interface ExerciseGuideSegment {
  name: string;
  images: string[];
  instructions: string[];
}

export interface ExerciseGuide {
  id: string;
  name: string;
  libraryName?: string;
  recordId?: string;
  coaching?: StretchCoaching;
  assisted?: boolean;
  aliases?: string[];
  photoRecordId?: string;
  /** Shown when the photos are a close variation instead of the exact position. */
  photoNote?: string;
  source: ExerciseGuideSource;
  family: ExerciseGuideFamily;
  category: string;
  level?: string;
  equipment?: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  images: string[];
  /** Photographic demonstrations when a saved name covers more than one movement. */
  segments?: ExerciseGuideSegment[];
}

export const FREE_EXERCISE_DB_URL =
  `${import.meta.env.BASE_URL}data/exercises.json`;
export const STRETCH_EXERCISE_DB_URL =
  `${import.meta.env.BASE_URL}data/exercises-stretch.json`;
export const STRENGTH_EXERCISE_DB_URL =
  `${import.meta.env.BASE_URL}data/exercises-strength.json`;
export const FREE_EXERCISE_DB_PROJECT_URL = 'https://github.com/yuhonas/free-exercise-db';

function exercisePhotoUrls(record: FreeExerciseRecord): string[] {
  return record.images.map((image) => `${import.meta.env.BASE_URL}exercises/library/${image}`);
}

const libraryPhotos = (id: string): string[] => [0, 1].map((index) => `${import.meta.env.BASE_URL}exercises/library/${id}/${index}.jpg`);

function getSupplementalStretchImages(entry: { photoRecordId?: string }): string[] {
  return entry.photoRecordId ? libraryPhotos(entry.photoRecordId) : [];
}

const BANNED_AB = /^(ab roller|dead bug|pallof press)$/i;
const isBannedRecord = (record: FreeExerciseRecord) => BANNED_AB.test(record.name.replace(/_/g, ' '));

const CUSTOM_GUIDES: ExerciseGuide[] = [
  {
    id: 'custom:tibialis-raise',
    name: 'Tibialis Raise',
    source: 'custom',
    family: 'strength',
    category: 'strength',
    equipment: 'wall',
    primaryMuscles: ['calves'],
    secondaryMuscles: [],
    instructions: [
      'Stand with your back against a wall and place your feet slightly forward.',
      'Keep your heels planted as you lift your toes toward your shins.',
      'Lower your toes with control and repeat.',
    ],
    images: [],
  },
  ...stretchAdditions.map((entry): ExerciseGuide => ({
    id: `custom:${entry.id}`, name: entry.name, source: 'custom', family: 'stretch',
    category: entry.mode, level: ['couch', 'frog', 'supported-pigeon', 'ninety-ninety-front'].includes(entry.id) ? 'intermediate' : 'beginner',
    primaryMuscles: entry.primaryMuscles, secondaryMuscles: entry.secondaryMuscles,
    equipment: entry.equipment, instructions: entry.instructions, aliases: entry.aliases,
    images: getSupplementalStretchImages(entry), photoRecordId: entry.photoRecordId,
    ...(entry.photoNote ? { photoNote: entry.photoNote } : {}),
    coaching: { ...entry, mode: 'stretch', tags: entry.aliases },
  })),
  {
    id: 'custom:cat-cow',
    name: 'Cat-Cow',
    source: 'custom',
    family: 'stretch',
    category: 'stretch',
    level: 'beginner',
    equipment: 'exercise mat',
    primaryMuscles: ['middle back', 'abdominals'],
    secondaryMuscles: ['lower back', 'neck'],
    instructions: [
      'Start on hands and knees with wrists under shoulders, knees under hips, and a neutral spine.',
      'Exhale and gently round your back upward. Let your head follow the curve without forcing your chin down.',
      'Inhale and open your chest while tipping your pelvis. Keep the movement smooth and avoid cranking into your lower back.',
      'Move slowly between the two positions for the planned rounds. Stop if the motion causes sharp or radiating pain.',
    ],
    images: libraryPhotos('Cat_Stretch'),
    photoRecordId: 'Cat_Stretch',
  },
  {
    id: 'custom:bird-dog',
    name: 'Bird Dog',
    source: 'custom',
    family: 'stretch',
    category: 'core stability',
    level: 'beginner',
    equipment: 'exercise mat',
    primaryMuscles: ['abdominals', 'glutes'],
    secondaryMuscles: ['lower back', 'shoulders'],
    instructions: [
      'Start on hands and knees with hands under shoulders, knees under hips, and your ribs gently braced.',
      'Reach one arm forward and the opposite leg backward without letting your hips twist or your lower back arch.',
      'Pause while keeping a long line from the fingertips through the heel, then return with control.',
      'Alternate sides. Make the range smaller if you cannot keep your torso still or if your back feels pinched.',
    ],
    images: libraryPhotos('Rear_Leg_Raises'),
    photoRecordId: 'Rear_Leg_Raises',
    photoNote: 'The photos show the leg. Reach the opposite arm forward at the same time.',
  },
  {
    id: 'custom:open-book-t-spine',
    name: 'Open-Book T-Spine Stretch',
    source: 'custom',
    family: 'stretch',
    category: 'stretch',
    level: 'beginner',
    equipment: 'exercise mat',
    primaryMuscles: ['middle back'],
    secondaryMuscles: ['chest', 'shoulders', 'neck'],
    instructions: [
      'Lie on your side with hips and knees bent to ninety degrees, knees stacked, and both arms extended in front with palms together.',
      'Sweep the top arm up and across to the other side, letting your chest and head rotate with it while the knees stay glued together.',
      'Pause where the mid-back feels the stretch. The rotation should come from the ribcage, not from the lower back or the hips.',
      'Return with control and repeat, then switch sides. Keep the bottom arm and both knees in contact with the floor throughout.',
    ],
    images: libraryPhotos('Knee_Across_The_Body'),
    photoRecordId: 'Knee_Across_The_Body',
    photoNote: 'The photos show a similar twist on your back, with the knee crossing over.',
  },
];

const CUSTOM_GUIDE_ALIASES: Record<string, string> = {
  'bird dogs': 'custom:bird-dog',
  'open book t spine': 'custom:open-book-t-spine',
  'open book t spine stretch': 'custom:open-book-t-spine',
};

/** Display names in the new plan use the library's photos with these muscle cues. */
const PROGRAM_GUIDE_MUSCLES: Record<string, { primary: string[]; secondary: string[] }> = {
  'leg press': { primary: ['quadriceps', 'glutes'], secondary: ['hamstrings', 'calves'] },
  'face away cable curls': { primary: ['biceps'], secondary: ['forearms'] },
  'face pulls': { primary: ['shoulders'], secondary: ['rear delts', 'middle back'] },
  'lateral raises': { primary: ['shoulders'], secondary: ['side delts'] },
  'ab machine': { primary: ['abdominals'], secondary: [] },
  'cable flyes': { primary: ['chest'], secondary: ['shoulders'] },
  'skullcrushers': { primary: ['triceps'], secondary: ['forearms'] },
  'hip thrust': { primary: ['glutes'], secondary: ['hamstrings'] },
  'incline sit ups': { primary: ['abdominals'], secondary: ['hip flexors'] },
};

const LIBRARY_ALIASES: Record<string, string> = {
  'ab machine': 'Ab_Crunch_Machine',
  'back extension': 'Hyperextensions_Back_Extensions',
  'incline sit ups': 'Sit-Up',
  bench: 'Barbell_Bench_Press_-_Medium_Grip',
  'bicep stretch': 'Standing_Biceps_Stretch',
  'cable fly': 'Flat_Bench_Cable_Flyes',
  'cable flyes': 'Flat_Bench_Cable_Flyes',
  'cable row': 'Seated_Cable_Rows',
  'cable triceps pushdown': 'Triceps_Pushdown',
  'calf raise': 'Standing_Calf_Raises',
  'calf raises': 'Standing_Calf_Raises',
  'chest stretch triceps stretch': 'Dynamic_Chest_Stretch',
  child: 'Childs_Pose',
  'child s pose': 'Childs_Pose',
  dips: 'Dips_-_Triceps_Version',
  'dumbbell bench press': 'Dumbbell_Bench_Press',
  'dumbbell shoulder press': 'Dumbbell_Shoulder_Press',
  'db romanian deadlift': 'Stiff-Legged_Dumbbell_Deadlift',
  'doorway chest stretch': 'Dynamic_Chest_Stretch',
  'dynamic warm up': 'Worlds_Greatest_Stretch',
  'face away cable curls': 'High_Cable_Curls',
  'face pulls': 'Face_Pull',
  'ez bar curls': 'EZ-Bar_Curl',
  'flat bench': 'Barbell_Bench_Press_-_Medium_Grip',
  'flat bench press': 'Barbell_Bench_Press_-_Medium_Grip',
  'flat db bench': 'Dumbbell_Bench_Press',
  'forward fold': 'Standing_Toe_Touches',
  'front raises': 'Front_Dumbbell_Raise',
  'full body stretch': 'Worlds_Greatest_Stretch',
  'glute bridge': 'Butt_Lift_Bridge',
  'glute bridges': 'Butt_Lift_Bridge',
  'goblet squat': 'Goblet_Squat',
  'hack squat': 'Hack_Squat',
  'hammer curl': 'Hammer_Curls',
  'hammer curls': 'Hammer_Curls',
  'hip thrust': 'Barbell_Hip_Thrust',
  'in n outs': 'Leg_Pull-In',
  'incline bicep curls': 'Alternate_Incline_Dumbbell_Curl',
  'incline curls': 'Alternate_Incline_Dumbbell_Curl',
  'incline bench': 'Incline_Dumbbell_Press',
  'incline db': 'Incline_Dumbbell_Press',
  'incline db press': 'Incline_Dumbbell_Press',
  'incline db row': 'Dumbbell_Incline_Row',
  'incline dumbbell row': 'Dumbbell_Incline_Row',
  'incline dumbbell press': 'Incline_Dumbbell_Press',
  'incline smith bench': 'Smith_Machine_Incline_Bench_Press',
  'lat pulldowns': 'Wide-Grip_Lat_Pulldown',
  'lat pulldown': 'Wide-Grip_Lat_Pulldown',
  'lat stretch': 'Overhead_Lat',
  'lateral raises': 'Side_Lateral_Raise',
  'lateral raises dumbbell': 'Side_Lateral_Raise',
  'lateral raises machine': 'Side_Lateral_Raise',
  'leg press': 'Leg_Press',
  'leg raises': 'Flat_Bench_Lying_Leg_Raise',
  'low row': 'Seated_Cable_Rows',
  lunges: 'Dumbbell_Lunges',
  'machine chest': 'Machine_Bench_Press',
  'machine chest press': 'Machine_Bench_Press',
  'military press': 'Standing_Military_Press',
  'neck stretch': 'Side_Neck_Stretch',
  'outs n ins': 'Leg_Pull-In',
  'overhead extension': 'Cable_Rope_Overhead_Triceps_Extension',
  'overhead triceps extension': 'Cable_Rope_Overhead_Triceps_Extension',
  'preacher curl': 'Preacher_Curl',
  'push ups': 'Pushups',
  'rear delt fly': 'Cable_Rear_Delt_Fly',
  'reverse lunge': 'Dumbbell_Rear_Lunge',
  rdl: 'Romanian_Deadlift',
  'rope pushdown': 'Triceps_Pushdown_-_Rope_Attachment',
  'reverse lunges': 'Dumbbell_Rear_Lunge',
  'cross body shoulder stretch': 'Shoulder_Stretch',
  'seated calf raise': 'Seated_Calf_Raise',
  'shoulder stretch': 'Shoulder_Stretch',
  'single arm lat row': 'Kneeling_Single-Arm_High_Pulley_Row',
  'single arm row': 'Kneeling_Single-Arm_High_Pulley_Row',
  'skull crushers': 'EZ-Bar_Skullcrusher',
  skullcrushers: 'EZ-Bar_Skullcrusher',
  'standing calf raise': 'Standing_Calf_Raises',
  'standing figure 4 glute stretch': 'IT_Band_and_Glute_Stretch',
  'standing hamstring stretch with heel elevated': 'Standing_Hamstring_and_Calf_Stretch',
  'standing hamstring stretch': 'Standing_Hamstring_and_Calf_Stretch',
  'standing hip flexor stretch': 'Intermediate_Hip_Flexor_and_Quad_Stretch',
  'hip flexor stretch': 'Kneeling_Hip_Flexor',
  'half kneeling hip flexor stretch': 'Kneeling_Hip_Flexor',
  'figure 4 glute stretch': 'Ankle_On_The_Knee',
  'lying figure 4': 'Ankle_On_The_Knee',
  'triceps stretch': 'Triceps_Stretch',
  'lateral band walks': 'Monster_Walk',
  'leg curl': 'Seated_Leg_Curl',
  'leg extension': 'Leg_Extensions',
  'bulgarian split squat': 'Split_Squat_with_Dumbbells',
  'standing quad stretch': 'Quad_Stretch',
  'tibialis stretch': 'Posterior_Tibialis_Stretch',
  'trap stretch': 'Upper_Back_Stretch',
  'tricep pushdown': 'Triceps_Pushdown',
  'triceps 7x7': 'EZ-Bar_Skullcrusher',
  'zottman curls': 'Zottman_Curl',
  'zottman curl': 'Zottman_Curl',
  'wall calf stretch': 'Calf_Stretch_Hands_Against_Wall',
};

let freeExerciseLibraryPromise: Promise<FreeExerciseRecord[]> | undefined;

export function normalizeExerciseName(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function toTitleCase(value: string): string {
  return value
    .split(/\s+/)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');
}

export function getExerciseGuideFamily(category: string, name = ''): ExerciseGuideFamily {
  const normalizedCategory = normalizeExerciseName(category);
  const normalizedName = normalizeExerciseName(name);

  if (/stretch|mobility|pose|warm up|cat cow|bird dog|fold/.test(`${normalizedCategory} ${normalizedName}`)) {
    return 'stretch';
  }

  return 'strength';
}

export function getCustomExerciseGuides(): ExerciseGuide[] {
  return CUSTOM_GUIDES.filter((guide) => !BANNED_AB.test(guide.name)).map((guide) => ({ ...guide, images: [...guide.images] }));
}

export function toExerciseGuide(record: FreeExerciseRecord, displayName?: string): ExerciseGuide {
  const muscleCue = PROGRAM_GUIDE_MUSCLES[normalizeExerciseName(displayName ?? record.name)];
  const coaching = STRETCH_COACHING[record.id];
  const name = displayName ?? coaching?.name ?? record.name;
  const assisted = !coaching && /partner|helper/i.test(record.instructions.join(' '));
  return {
    id: `library:${record.id}:${normalizeExerciseName(name)}`,
    recordId: record.id,
    name,
    libraryName: normalizeExerciseName(name) === normalizeExerciseName(record.name) ? undefined : record.name,
    source: 'library',
    family: STRENGTH_RECORDS.has(record.id)
      ? 'strength'
      : coaching?.mode === 'stretch'
        ? 'stretch'
        : getExerciseGuideFamily(record.category, name),
    category: coaching?.mode ?? record.category,
    level: coaching ? (record.id === 'Inchworm' ? 'intermediate' : 'beginner') : record.level,
    equipment: coaching?.equipment ?? (assisted ? 'partner assistance' : record.equipment ?? 'body only'),
    primaryMuscles: muscleCue?.primary ?? (['Kneeling_Hip_Flexor', 'Standing_Hip_Flexors'].includes(record.id) ? ['hip flexors'] : record.primaryMuscles),
    secondaryMuscles: muscleCue?.secondary ?? record.secondaryMuscles,
    instructions: coaching?.instructions ?? record.instructions,
    images: exercisePhotoUrls(record),
    coaching,
    assisted,
  };
}

function getFallbackGuide(name: string, family?: ExerciseGuideFamily): ExerciseGuide {
  const resolvedFamily = family ?? getExerciseGuideFamily('', name);
  return {
    id: `saved:${normalizeExerciseName(name)}`,
    name,
    source: 'saved',
    family: resolvedFamily,
    category: resolvedFamily,
    primaryMuscles: [],
    secondaryMuscles: [],
    instructions: [],
    images: [],
  };
}

const COMBINED_LIBRARY_IDS: Record<string, readonly string[]> = {
  'back extension incline sit ups': ['Hyperextensions_Back_Extensions', 'Sit-Up'],
  'back extensions incline sit ups': ['Hyperextensions_Back_Extensions', 'Sit-Up'],
  'ez bar curl concentration curl': ['EZ-Bar_Curl', 'Concentration_Curls'],
  'ez bar curls concentration curls': ['EZ-Bar_Curl', 'Concentration_Curls'],
};

function uniqueStrings(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

/** A programmed stretch keeps the Stretch family even when the photo record is filed under strength. */
function withSavedFamily(guide: ExerciseGuide, family?: ExerciseGuideFamily): ExerciseGuide {
  if (family === 'stretch' && guide.family !== 'stretch') {
    return { ...guide, family: 'stretch' };
  }
  return guide;
}

function toCombinedExerciseGuide(
  name: string,
  records: FreeExerciseRecord[],
  family?: ExerciseGuideFamily,
): ExerciseGuide {
  const parts = records.map((record) => toExerciseGuide(record));
  const first = parts[0];
  const primaryMuscles = uniqueStrings(parts.flatMap((part) => part.primaryMuscles));
  return {
    id: `library:combined:${normalizeExerciseName(name)}`,
    name,
    libraryName: parts.map((part) => part.name).join(' + '),
    source: 'library',
    family: family ?? 'strength',
    category: first.category,
    level: first.level,
    equipment: uniqueStrings(parts.map((part) => part.equipment)).join(', '),
    primaryMuscles,
    secondaryMuscles: uniqueStrings(parts.flatMap((part) => part.secondaryMuscles)).filter(
      (muscle) => !primaryMuscles.includes(muscle),
    ),
    instructions: parts.flatMap((part) => part.instructions),
    images: parts.flatMap((part) => part.images),
    segments: parts.map((part) => ({
      name: part.name,
      images: [...part.images],
      instructions: [...part.instructions],
    })),
  };
}

export function resolvePersonalExerciseGuide(
  name: string,
  library: FreeExerciseRecord[],
  family?: ExerciseGuideFamily,
): ExerciseGuide {
  const normalizedName = normalizeExerciseName(name);
  const customGuideId = CUSTOM_GUIDE_ALIASES[normalizedName];
  const customGuide = CUSTOM_GUIDES.find((guide) => (
    guide.id === customGuideId || normalizeExerciseName(guide.name) === normalizedName
    || guide.aliases?.some((alias) => normalizeExerciseName(alias) === normalizedName)
  ));
  if (customGuide) {
    return withSavedFamily({ ...customGuide, name, images: [...customGuide.images] }, family);
  }

  if (isExerciseRoutinePlaceholder(name)) {
    return getFallbackGuide(name, family);
  }

  const byId = new Map(library.map((record) => [record.id, record]));
  const combinedIds = COMBINED_LIBRARY_IDS[normalizedName];
  if (combinedIds) {
    const combinedRecords = combinedIds.map((id) => byId.get(id));
    if (combinedRecords.every((record): record is FreeExerciseRecord => Boolean(record))) {
      return withSavedFamily(toCombinedExerciseGuide(name, combinedRecords, family), family);
    }
  }

  const aliasId = LIBRARY_ALIASES[normalizedName];
  const aliasedRecord = aliasId ? byId.get(aliasId) : undefined;
  if (aliasedRecord) {
    return withSavedFamily(toExerciseGuide(aliasedRecord, name), family);
  }

  const exactRecord = library.find(
    (record) => normalizeExerciseName(record.name) === normalizedName
      || normalizeExerciseName(STRETCH_COACHING[record.id]?.name ?? '') === normalizedName,
  );
  return exactRecord
    ? withSavedFamily(toExerciseGuide(exactRecord, name), family)
    : getFallbackGuide(name, family);
}

export function matchesExerciseGuide(guide: ExerciseGuide, query: string): boolean {
  const normalizedQuery = normalizeExerciseName(query)
    .split(' ').map((term) => SEARCH_SYNONYMS[term] ?? term).join(' ');
  if (!normalizedQuery) {
    return true;
  }

  const haystack = normalizeExerciseName(
    [
      guide.name,
      guide.libraryName,
      guide.category,
      guide.equipment,
      getGuideDiscipline(guide),
      ...(guide.coaching?.tags ?? []),
      ...(guide.aliases ?? []),
      ...[...guide.primaryMuscles, ...guide.secondaryMuscles].flatMap((muscle) => MUSCLE_SEARCH_TERMS[muscle] ?? []),
      ...guide.primaryMuscles,
      ...guide.secondaryMuscles,
    ]
      .filter(Boolean)
      .join(' '),
  );
  return normalizedQuery.split(' ').every((term) => haystack.includes(term));
}

export function getGuideMetaLabel(guide: ExerciseGuide): string {
  if (guide.primaryMuscles.length > 0) {
    return guide.primaryMuscles.map(toTitleCase).join(', ');
  }

  return guide.family === 'stretch' ? 'Stretch guide' : 'Saved workout';
}

function fetchExerciseRecords(url: string): Promise<FreeExerciseRecord[]> {
  return fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(`Exercise library returned ${response.status}`);
    }
    return response.json() as Promise<FreeExerciseRecord[]>;
  });
}

let stretchExerciseLibraryPromise: Promise<FreeExerciseRecord[]> | undefined;
let strengthExerciseLibraryPromise: Promise<FreeExerciseRecord[]> | undefined;

export function loadStretchExerciseLibrary(): Promise<FreeExerciseRecord[]> {
  if (!stretchExerciseLibraryPromise) {
    stretchExerciseLibraryPromise = fetchExerciseRecords(STRETCH_EXERCISE_DB_URL).catch((error) => {
      stretchExerciseLibraryPromise = undefined;
      throw error;
    });
  }

  return stretchExerciseLibraryPromise;
}

export function loadStrengthExerciseLibrary(): Promise<FreeExerciseRecord[]> {
  if (!strengthExerciseLibraryPromise) {
    strengthExerciseLibraryPromise = fetchExerciseRecords(STRENGTH_EXERCISE_DB_URL).then((records) => records.filter((record) => !isBannedRecord(record))).catch((error) => {
      strengthExerciseLibraryPromise = undefined;
      throw error;
    });
  }

  return strengthExerciseLibraryPromise;
}

export function loadFreeExerciseLibrary(): Promise<FreeExerciseRecord[]> {
  if (!freeExerciseLibraryPromise) {
    freeExerciseLibraryPromise = Promise.all([
      loadStretchExerciseLibrary(),
      loadStrengthExerciseLibrary(),
    ])
      .then(([stretch, strength]) => [...stretch, ...strength])
      .catch((error) => {
        freeExerciseLibraryPromise = undefined;
        throw error;
      });
  }

  return freeExerciseLibraryPromise;
}

export const DISCIPLINES = [
  { id: 'stretch', label: 'Stretch', description: 'Stretches and gentle movement.' },
  { id: 'strength', label: 'Strength', description: 'Lifts, bodyweight work, and power training.' },
] as const;
export type ExerciseDiscipline = typeof DISCIPLINES[number]['id'];
export const BODY_REGIONS = [
  { id: 'all', label: 'All muscles', hint: 'Whole body', muscles: [] },
  { id: 'hip-flexors', label: 'Hip flexors', hint: 'Front of hips', muscles: ['hip flexors'] },
  { id: 'glutes', label: 'Glutes', hint: 'Butt & outer hips', muscles: ['glutes', 'abductors'] },
  { id: 'hamstrings', label: 'Hamstrings', hint: 'Back of thighs', muscles: ['hamstrings'] },
  { id: 'quads', label: 'Quads', hint: 'Front of thighs', muscles: ['quadriceps'] },
  { id: 'groin', label: 'Inner thighs', hint: 'Adductors', muscles: ['adductors'] },
  { id: 'calves', label: 'Calves', hint: 'Lower legs', muscles: ['calves'] },
  { id: 'back', label: 'Back', hint: 'Spine & mid-back', muscles: ['lower back', 'middle back'] },
  { id: 'lats', label: 'Lats', hint: 'Sides of back', muscles: ['lats'] },
  { id: 'chest', label: 'Chest', hint: 'Pecs', muscles: ['chest'] },
  { id: 'shoulders', label: 'Shoulders', hint: 'Delts', muscles: ['shoulders'] },
  { id: 'neck', label: 'Neck', hint: 'Neck & traps', muscles: ['neck', 'traps'] },
  { id: 'forearms', label: 'Wrists', hint: 'Forearms & hands', muscles: ['forearms'] },
  { id: 'biceps', label: 'Biceps', hint: 'Front of arms', muscles: ['biceps'] },
  { id: 'triceps', label: 'Triceps', hint: 'Back of arms', muscles: ['triceps'] },
  { id: 'core', label: 'Core', hint: 'Abs & side body', muscles: ['abdominals'] },
  { id: 'feet', label: 'Feet', hint: 'Toes & arches', muscles: ['feet'] },
] as const;
export type BodyRegion = typeof BODY_REGIONS[number]['id'];
const MUSCLE_SEARCH_TERMS: Record<string, string[]> = {
  glutes: ['hips', 'buttocks'], abductors: ['hips', 'outer hip'], adductors: ['hips', 'groin', 'inner thighs'],
  'hip flexors': ['hips'], hamstrings: ['legs', 'thighs', 'back of thigh'], quadriceps: ['legs', 'thighs', 'quads', 'front of thigh'],
  calves: ['calf', 'ankles', 'feet', 'shin', 'achilles'], 'lower back': ['spine', 'lumbar'],
  'middle back': ['spine', 'thoracic', 'upper back'], lats: ['back'], shoulders: ['delts'], chest: ['pecs'],
  traps: ['neck', 'upper back'], forearms: ['wrists', 'arms', 'hands'], biceps: ['arms'], triceps: ['arms'],
  abdominals: ['core', 'abs', 'obliques'],
};
const SEARCH_SYNONYMS: Record<string, string> = {
  stretching: 'stretch', stretches: 'stretch', stretchs: 'stretch', mobility: 'stretch', mobiltiy: 'stretch',
  strenght: 'strength', stretngth: 'strength', hip: 'hips', glute: 'glutes',
  quad: 'quadriceps', quads: 'quadriceps', hamstring: 'hamstrings', shoulder: 'shoulders',
  wrist: 'wrists', ankle: 'ankles', foot: 'feet', butt: 'glutes',
  dumbbells: 'dumbbell', bands: 'band', bodyweight: 'body only',
};

const STRENGTH_RECORDS = new Set(['Superman', 'Scissor_Kick', 'Toe_Touchers', 'Stomach_Vacuum', 'Pelvic_Tilt_Into_Bridge']);

export function getGuideDiscipline(guide: ExerciseGuide): ExerciseDiscipline {
  return guide.family;
}

export function getGuideRegions(guide: ExerciseGuide): BodyRegion[] {
  return BODY_REGIONS.filter((region) => region.muscles.some((muscle) => guide.primaryMuscles.includes(muscle))).map((region) => region.id);
}

export function isExerciseRoutinePlaceholder(name: string): boolean {
  return /\bvideo\b|\bsuperset\b|\bcircuit\b|\b\d+[ -]*(min|minute)s?\b/i.test(name);
}

export interface GuideFilters {
  query: string;
  discipline: 'all' | ExerciseDiscipline;
  region: 'all' | BodyRegion;
  equipment: 'all' | 'body only' | 'support' | 'equipment';
  beginner: boolean;
}

export function filterExerciseGuides(guides: ExerciseGuide[], filters: GuideFilters): ExerciseGuide[] {
  return guides.filter((guide) => {
    if (BANNED_AB.test(guide.name)) return false;
    const equipment = guide.equipment ?? '';
    const bodyOnly = /^(body only|exercise mat)$/.test(equipment);
    const support = /wall|doorway|chair|strap|towel/.test(equipment);
    return (filters.discipline === 'all' || getGuideDiscipline(guide) === filters.discipline)
      && (filters.region === 'all' || getGuideRegions(guide).includes(filters.region))
      && (!filters.beginner || (guide.level === 'beginner' && !guide.assisted))
      && (filters.equipment === 'all'
        || (filters.equipment === 'body only' && bodyOnly)
        || (filters.equipment === 'support' && support)
        || (filters.equipment === 'equipment' && !bodyOnly && !support))
      && matchesExerciseGuide(guide, filters.query);
  });
}

export function recordsForDiscovery(
  library: FreeExerciseRecord[],
  discipline: 'all' | ExerciseDiscipline,
): FreeExerciseRecord[] {
  if (discipline === 'all') {
    return library.filter((record) => !isBannedRecord(record));
  }

  const coachedStretch = new Set(Object.keys(STRETCH_COACHING));
  if (discipline === 'stretch') {
    return library.filter((record) => !isBannedRecord(record) && (record.category === 'stretching' || coachedStretch.has(record.id)));
  }

  return library.filter((record) =>
    !isBannedRecord(record) && (record.category !== 'stretching' || STRENGTH_RECORDS.has(record.id)) && !coachedStretch.has(record.id),
  );
}

export function buildDiscoveryGuides(library: FreeExerciseRecord[]): ExerciseGuide[] {
  const custom = getCustomExerciseGuides();
  const names = new Set(custom.flatMap((guide) => [guide.name, ...(guide.aliases ?? [])]).map(normalizeExerciseName));
  return [...custom, ...library.filter((record) => record.images.length > 0 && record.instructions.length > 0 && !isBannedRecord(record))
    .map((record) => toExerciseGuide(record))
    .filter((guide) => !names.has(normalizeExerciseName(guide.name)) && !isExerciseRoutinePlaceholder(guide.name))]
    .sort((a, b) => Number(Boolean(b.coaching)) - Number(Boolean(a.coaching)) || a.name.localeCompare(b.name));
}
