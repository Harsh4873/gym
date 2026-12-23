/**
 * Drawn move figures for home moves that have no matching photo. Each figure
 * is a side view of one person, facing right, built from two to three key
 * poses. Arms and legs are either aimed at a point (two-bone IK, so a planted
 * hand or foot stays put) or set by absolute angles. The renderer returns plain
 * shapes so the same frames can be drawn as SVG and checked in tests.
 */

export type Vec = [number, number];

/** Aim the hand or foot at a point; `bend` picks which way the elbow or knee folds; `s` shortens the limb when it points at the viewer. */
export interface TargetLimb {
  t: Vec;
  bend: 1 | -1;
  s?: number;
  flex?: number;
}

/** Absolute angles in degrees: 0 points right, 90 points down. */
export interface AngleLimb {
  a: [number, number];
  s?: number;
  flex?: number;
}

export type Limb = TargetLimb | AngleLimb;

export interface Pose {
  hip: Vec;
  /** Direction from hip to shoulder, in degrees. */
  torso: number;
  /** Head tilt relative to the torso line. */
  neck?: number;
  /** [near, far] */
  arms: [Limb, Limb];
  /** [near, far] */
  legs: [Limb, Limb];
}

export type Prop =
  | { kind: 'chair'; x: number; w: number; seat: number }
  | { kind: 'post'; x: number }
  | { kind: 'counter'; x: number; top: number };

export interface FigureSpec {
  poses: Pose[];
  /** Fixed drawings for positions a side view can't show, such as lying on your side. Used instead of poses. */
  frames?: Shape[][];
  props?: Prop[];
  /** Draw a towel from the near hand to the near foot. */
  towel?: boolean;
  /** Seconds for one full rep (there and back). */
  tempo?: number;
}

export type Tone = 'near' | 'far' | 'prop' | 'floor' | 'towel';

export type Shape =
  | { type: 'line'; points: Vec[]; width: number; tone: Tone }
  | { type: 'circle'; c: Vec; r: number; tone: Tone }
  | { type: 'rect'; x: number; y: number; w: number; h: number; tone: Tone };

export const VIEW_W = 240;
export const VIEW_H = 180;
export const FLOOR_Y = 164;

export const BODY = {
  torso: 40,
  neck: 13,
  head: 9,
  upperArm: 23,
  forearm: 21,
  thigh: 36,
  shin: 34,
  foot: 9,
} as const;

const rad = (deg: number) => (deg * Math.PI) / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpVec = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const from = (p: Vec, deg: number, len: number): Vec => [p[0] + Math.cos(rad(deg)) * len, p[1] + Math.sin(rad(deg)) * len];
const angleOf = (a: Vec, b: Vec) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

function isTarget(limb: Limb): limb is TargetLimb {
  return 't' in limb;
}

function lerpLimb(a: Limb, b: Limb, t: number): Limb {
  const s = lerp(a.s ?? 1, b.s ?? 1, t);
  const flex = lerp(a.flex ?? 0, b.flex ?? 0, t);
  if (isTarget(a) && isTarget(b)) {
    return { t: lerpVec(a.t, b.t, t), bend: t < 0.5 ? a.bend : b.bend, s, flex };
  }
  if (!isTarget(a) && !isTarget(b)) {
    return { a: [lerp(a.a[0], b.a[0], t), lerp(a.a[1], b.a[1], t)], s, flex };
  }
  return t < 0.5 ? a : b;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: lerpVec(a.hip, b.hip, t),
    torso: lerp(a.torso, b.torso, t),
    neck: lerp(a.neck ?? 0, b.neck ?? 0, t),
    arms: [lerpLimb(a.arms[0], b.arms[0], t), lerpLimb(a.arms[1], b.arms[1], t)],
    legs: [lerpLimb(a.legs[0], b.legs[0], t), lerpLimb(a.legs[1], b.legs[1], t)],
  };
}

/** Returns [root, joint, end]; bone lengths never change. */
export function solveLimb(root: Vec, limb: Limb, len1: number, len2: number): [Vec, Vec, Vec] {
  const scale = limb.s ?? 1;
  const l1 = len1 * scale;
  const l2 = len2 * scale;
  if (!isTarget(limb)) {
    const joint = from(root, limb.a[0], l1);
    return [root, joint, from(joint, limb.a[1], l2)];
  }
  const dx = limb.t[0] - root[0];
  const dy = limb.t[1] - root[1];
  const reach = Math.hypot(dx, dy);
  const d = Math.min(Math.max(reach, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const bendAngle = Math.acos(Math.max(-1, Math.min(1, cos)));
  const jointAngle = base + limb.bend * bendAngle;
  const joint: Vec = [root[0] + Math.cos(jointAngle) * l1, root[1] + Math.sin(jointAngle) * l1];
  const endAngle = Math.atan2(root[1] + Math.sin(base) * d - joint[1], root[0] + Math.cos(base) * d - joint[0]);
  return [root, joint, [joint[0] + Math.cos(endAngle) * l2, joint[1] + Math.sin(endAngle) * l2]];
}

export interface Skeleton {
  hip: Vec;
  shoulder: Vec;
  head: Vec;
  arms: [Vec[], Vec[]];
  legs: [Vec[], Vec[]];
}

export function buildSkeleton(pose: Pose): Skeleton {
  const shoulder = from(pose.hip, pose.torso, BODY.torso);
  const head = from(shoulder, pose.torso + (pose.neck ?? 0), BODY.neck);
  const arms: [Vec[], Vec[]] = [
    solveLimb(shoulder, pose.arms[0], BODY.upperArm, BODY.forearm),
    solveLimb(shoulder, pose.arms[1], BODY.upperArm, BODY.forearm),
  ];
  const leg = (limb: Limb): Vec[] => {
    const [hip, knee, ankle] = solveLimb(pose.hip, limb, BODY.thigh, BODY.shin);
    const toe = from(ankle, angleOf(knee, ankle) - 90 + (limb.flex ?? 0), BODY.foot * (limb.s ?? 1));
    return [hip, knee, ankle, toe];
  };
  const legs: [Vec[], Vec[]] = [leg(pose.legs[0]), leg(pose.legs[1])];
  return { hip: pose.hip, shoulder, head, arms, legs };
}

/** Eased ping-pong through the key poses: 0 → 1 → … → last → … → 0 over one cycle. */
export function poseAt(spec: FigureSpec, cycle: number): Pose {
  const { poses } = spec;
  if (poses.length === 1) return poses[0];
  const legs = poses.length - 1;
  const phase = ((cycle % 1) + 1) % 1;
  const along = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  const eased = (1 - Math.cos(Math.PI * along)) / 2;
  const scaled = eased * legs;
  const index = Math.min(Math.floor(scaled), legs - 1);
  return lerpPose(poses[index], poses[index + 1], scaled - index);
}

function propShapes(prop: Prop): Shape[] {
  if (prop.kind === 'post') {
    return [{ type: 'rect', x: prop.x - 3, y: 22, w: 6, h: FLOOR_Y - 22, tone: 'prop' }];
  }
  if (prop.kind === 'counter') {
    return [{ type: 'rect', x: prop.x, y: prop.top, w: VIEW_W + 200 - prop.x, h: FLOOR_Y - prop.top, tone: 'prop' }];
  }
  const legTop = prop.seat + 5;
  return [
    { type: 'rect', x: prop.x, y: prop.seat, w: prop.w, h: 6, tone: 'prop' },
    { type: 'rect', x: prop.x + 2, y: legTop, w: 4, h: FLOOR_Y - legTop, tone: 'prop' },
    { type: 'rect', x: prop.x + prop.w - 6, y: legTop, w: 4, h: FLOOR_Y - legTop, tone: 'prop' },
  ];
}

export function figureShapes(spec: FigureSpec, cycle: number): Shape[] {
  if (spec.frames) {
    const phase = ((cycle % 1) + 1) % 1;
    return spec.frames[Math.min(spec.frames.length - 1, Math.floor(phase * spec.frames.length))];
  }
  const skeleton = buildSkeleton(poseAt(spec, cycle));
  const limb = 7;
  const shapes: Shape[] = [
    { type: 'line', points: [[-200, FLOOR_Y + 3], [VIEW_W + 200, FLOOR_Y + 3]], width: 3, tone: 'floor' },
    ...(spec.props ?? []).flatMap(propShapes),
    { type: 'line', points: skeleton.legs[1], width: limb, tone: 'far' },
    { type: 'line', points: skeleton.arms[1], width: limb - 1, tone: 'far' },
    { type: 'line', points: [skeleton.hip, skeleton.shoulder], width: 11, tone: 'near' },
    { type: 'circle', c: skeleton.head, r: BODY.head, tone: 'near' },
    { type: 'line', points: skeleton.legs[0], width: limb, tone: 'near' },
    { type: 'line', points: skeleton.arms[0], width: limb - 1, tone: 'near' },
  ];
  if (spec.towel) {
    shapes.push({ type: 'line', points: [skeleton.arms[0][2], skeleton.legs[0][2]], width: 3, tone: 'towel' });
  }
  return shapes;
}

/**
 * A 4:3 window around the figure across its whole motion, so the person fills
 * the frame instead of sitting small in a wide scene. The floor stays in view.
 */
export function figureViewBox(spec: FigureSpec): [number, number, number, number] {
  if (spec.frames) return [16, 22, 208, 156];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  const take = ([x, y]: Vec, pad = 0) => {
    minX = Math.min(minX, x - pad);
    maxX = Math.max(maxX, x + pad);
    minY = Math.min(minY, y - pad);
  };
  for (let step = 0; step <= 20; step += 1) {
    const skeleton = buildSkeleton(poseAt(spec, step / 40));
    take(skeleton.head, BODY.head + 2);
    [...skeleton.arms, ...skeleton.legs].flat().forEach((point) => take(point, 5));
  }
  (spec.props ?? []).forEach((prop) => {
    if (prop.kind === 'post') take([prop.x, minY], 5);
    if (prop.kind === 'counter') take([prop.x + 22, prop.top], 2);
    if (prop.kind === 'chair') {
      take([prop.x, prop.seat], 2);
      take([prop.x + prop.w, prop.seat], 2);
    }
  });
  const pad = 14;
  const bottom = FLOOR_Y + 12;
  let width = Math.max(maxX - minX + pad * 2, 150);
  let height = Math.max(bottom - (minY - pad), 112);
  if (width / height > 4 / 3) height = (width * 3) / 4;
  else width = (height * 4) / 3;
  const centerX = (minX + maxX) / 2;
  return [centerX - width / 2, bottom - height, width, height];
}

/* ---------------------------------------------------------------- poses */

const STAND_HIP: Vec = [120, 94];
const STAND_FOOT_Y = FLOOR_Y - 2;
const plant = (x: number, bend: 1 | -1 = -1, flex = 0): TargetLimb => ({ t: [x, STAND_FOOT_Y], bend, flex });

const line = (tone: Tone, width: number, ...points: Vec[]): Shape => ({ type: 'line', points, width, tone });
const mat: Shape = { type: 'rect', x: 26, y: 58, w: 188, h: 88, tone: 'floor' };

/** Lying on one side, seen from above: knees stay stacked while the top arm opens. */
const openBook = (topArm: Vec[]): Shape[] => [
  mat,
  line('far', 6, [88, 84], [92, 106], [92, 128]),
  line('near', 11, [84, 84], [128, 84]),
  { type: 'circle', c: [66, 82], r: BODY.head, tone: 'near' },
  line('far', 7, [128, 86], [134, 118], [166, 126]),
  line('near', 7, [128, 84], [138, 114], [170, 120]),
  line('near', 6, ...topArm),
];

/** Sitting between two bent legs, seen from the front. */
const ninetyNinety = (lean: number): Shape[] => [
  line('floor', 3, [-200, FLOOR_Y + 3], [VIEW_W + 200, FLOOR_Y + 3]),
  line('far', 7, [112, 134], [70, 146], [46, 122]),
  line('far', 6, [106 + lean, 84 + lean / 2], [92 + lean / 2, 116], [88 + lean / 2, 158]),
  line('near', 11, [118, 134], [118 + lean, 80 + lean / 2]),
  { type: 'circle', c: [118 + lean * 1.4, 64 + lean], r: BODY.head, tone: 'near' },
  line('near', 8, [106 + lean, 84 + lean / 2], [130 + lean, 84 + lean / 2]),
  line('near', 7, [122, 136], [172, 150], [118, 160]),
  line('near', 6, [130 + lean, 84 + lean / 2], [150 + lean / 2, 114], [154 + lean / 2, 158]),
];

export const FIGURES: Record<string, FigureSpec> = {
  'bird-dog': {
    tempo: 4,
    poses: [
      {
        hip: [112, 126], torso: -10, neck: -4,
        arms: [{ a: [90, 90] }, { a: [90, 90] }],
        legs: [{ a: [90, 178], flex: 90 }, { a: [90, 178], flex: 90 }],
      },
      {
        hip: [112, 126], torso: -10, neck: -4,
        arms: [{ a: [-8, -8] }, { a: [90, 90] }],
        legs: [{ a: [90, 178], flex: 90 }, { a: [184, 184], flex: 0 }],
      },
    ],
  },
  'standing-quad': {
    props: [{ kind: 'post', x: 166 }],
    tempo: 4,
    poses: [
      {
        hip: [120, 92.2], torso: -90, neck: 0,
        arms: [{ a: [100, 92] }, { t: [162, 72], bend: 1 }],
        legs: [{ a: [94, 150] }, plant(121)],
      },
      {
        hip: [120, 92.2], torso: -90, neck: 0,
        arms: [{ t: [110, 96], bend: 1 }, { t: [162, 72], bend: 1 }],
        legs: [{ a: [92, 252], flex: 60 }, plant(121)],
      },
    ],
  },
  'seated-figure-four': {
    props: [{ kind: 'chair', x: 82, w: 46, seat: 134 }],
    tempo: 4,
    poses: [
      {
        hip: [102, 127], torso: -90, neck: 0,
        arms: [{ t: [126, 122], bend: 1 }, { t: [136, 124], bend: 1 }],
        legs: [{ t: [138, 122], bend: 1, s: 0.62, flex: 60 }, { a: [2, 90] }],
      },
      {
        hip: [102, 127], torso: -58, neck: 6,
        arms: [{ t: [132, 121], bend: 1 }, { t: [140, 124], bend: 1 }],
        legs: [{ t: [138, 122], bend: 1, s: 0.62, flex: 60 }, { a: [2, 90] }],
      },
    ],
  },
  'open-book': {
    tempo: 4,
    poses: [],
    frames: [
      openBook([[86, 84], [98, 104], [98, 126]]),
      openBook([[86, 84], [80, 62], [74, 40]]),
    ],
  },
  'ninety-ninety': {
    tempo: 4,
    poses: [],
    frames: [ninetyNinety(0), ninetyNinety(16)],
  },
  'towel-curl': {
    towel: true,
    tempo: 2.2,
    poses: [
      {
        hip: STAND_HIP, torso: -90, neck: 8,
        arms: [{ a: [74, 78] }, { a: [72, 76] }],
        legs: [{ a: [-4, 96], flex: 10 }, plant(118)],
      },
      {
        hip: STAND_HIP, torso: -92, neck: 8,
        arms: [{ a: [86, -78] }, { a: [84, -80] }],
        legs: [{ a: [-4, 96], flex: 10 }, plant(118)],
      },
    ],
  },
  'lying-leg-raise': {
    tempo: 2.4,
    poses: [
      {
        hip: [112, 156], torso: 180, neck: -6,
        arms: [{ a: [2, 2] }, { a: [2, 2] }],
        legs: [{ a: [-3, -3], flex: 25 }, { a: [-3, -3], flex: 25 }],
      },
      {
        hip: [112, 156], torso: 180, neck: -6,
        arms: [{ a: [2, 2] }, { a: [2, 2] }],
        legs: [{ a: [-82, -82], flex: 25 }, { a: [-82, -82], flex: 25 }],
      },
    ],
  },
  'in-and-out': {
    tempo: 1.6,
    poses: [
      {
        hip: [118, 157], torso: -138, neck: 20,
        arms: [{ t: [84, 160], bend: 1 }, { t: [88, 160], bend: 1 }],
        legs: [{ a: [-12, -12], flex: 20 }, { a: [-10, -10], flex: 20 }],
      },
      {
        hip: [118, 157], torso: -116, neck: 10,
        arms: [{ t: [84, 160], bend: 1 }, { t: [88, 160], bend: 1 }],
        legs: [{ a: [-62, 38], flex: 20 }, { a: [-60, 40], flex: 20 }],
      },
    ],
  },
  'sissy-squat': {
    props: [{ kind: 'post', x: 168 }],
    tempo: 2.8,
    poses: [
      {
        hip: [120, 92], torso: -92, neck: 4,
        arms: [{ t: [165, 82], bend: 1 }, { a: [96, 90] }],
        legs: [plant(124, -1, 35), plant(120, -1, 35)],
      },
      {
        hip: [104, 120], torso: -136, neck: 34,
        arms: [{ t: [165, 98], bend: 1 }, { a: [70, 100] }],
        legs: [plant(124, -1, 50), plant(120, -1, 50)],
      },
    ],
  },
  'door-frame-row': {
    props: [{ kind: 'post', x: 162 }],
    tempo: 2.2,
    poses: [
      {
        hip: [126, 98], torso: -114, neck: 8,
        arms: [{ t: [160, 64], bend: -1 }, { t: [160, 68], bend: -1 }],
        legs: [plant(154, -1), plant(150, -1)],
      },
      {
        hip: [142, 93], torso: -100, neck: 4,
        arms: [{ t: [160, 64], bend: -1 }, { t: [160, 68], bend: -1 }],
        legs: [plant(154, -1), plant(150, -1)],
      },
    ],
  },
  'pike-push-up': {
    tempo: 2.2,
    poses: [
      {
        hip: [114, 96], torso: 57, neck: 20,
        arms: [{ t: [166, 161], bend: 1 }, { t: [162, 161], bend: 1 }],
        legs: [{ t: [90, STAND_FOOT_Y], bend: -1, flex: 30 }, { t: [86, STAND_FOOT_Y], bend: -1, flex: 30 }],
      },
      {
        hip: [120, 102], torso: 70, neck: 20,
        arms: [{ t: [166, 161], bend: 1 }, { t: [162, 161], bend: 1 }],
        legs: [{ t: [90, STAND_FOOT_Y], bend: -1, flex: 30 }, { t: [86, STAND_FOOT_Y], bend: -1, flex: 30 }],
      },
    ],
  },
  'prone-y-raise': {
    tempo: 2.4,
    poses: [
      {
        hip: [96, 159], torso: 0, neck: -4,
        arms: [{ a: [-4, -4] }, { a: [-2, -2] }],
        legs: [{ a: [180, 180], flex: 90 }, { a: [180, 180], flex: 90 }],
      },
      {
        hip: [96, 159], torso: -9, neck: -8,
        arms: [{ a: [-34, -34] }, { a: [-32, -32] }],
        legs: [{ a: [180, 180], flex: 90 }, { a: [180, 180], flex: 90 }],
      },
    ],
  },
  'reverse-snow-angel': {
    tempo: 3.2,
    poses: [
      {
        hip: [96, 159], torso: -8, neck: -6,
        arms: [{ t: [178, 140], bend: -1 }, { t: [176, 142], bend: -1 }],
        legs: [{ a: [180, 180], flex: 90 }, { a: [180, 180], flex: 90 }],
      },
      {
        hip: [96, 159], torso: -8, neck: -6,
        arms: [{ t: [135, 145], bend: -1, s: 0.22 }, { t: [135, 147], bend: -1, s: 0.22 }],
        legs: [{ a: [180, 180], flex: 90 }, { a: [180, 180], flex: 90 }],
      },
      {
        hip: [96, 159], torso: -8, neck: -6,
        arms: [{ t: [94, 143], bend: -1 }, { t: [96, 145], bend: -1 }],
        legs: [{ a: [180, 180], flex: 90 }, { a: [180, 180], flex: 90 }],
      },
    ],
  },
  'plank-shoulder-tap': {
    tempo: 1.6,
    poses: [
      {
        hip: [106, 126], torso: -12, neck: 8,
        arms: [{ t: [150, 162], bend: 1 }, { t: [146, 162], bend: 1 }],
        legs: [{ t: [42, STAND_FOOT_Y], bend: 1, flex: 70 }, { t: [38, STAND_FOOT_Y], bend: 1, flex: 70 }],
      },
      {
        hip: [106, 126], torso: -12, neck: 8,
        arms: [{ t: [142, 124], bend: 1 }, { t: [146, 162], bend: 1 }],
        legs: [{ t: [42, STAND_FOOT_Y], bend: 1, flex: 70 }, { t: [38, STAND_FOOT_Y], bend: 1, flex: 70 }],
      },
    ],
  },
  'single-leg-rdl': {
    tempo: 3,
    poses: [
      {
        hip: STAND_HIP, torso: -90, neck: 4,
        arms: [{ a: [94, 92] }, { a: [92, 90] }],
        legs: [{ a: [94, 94], flex: 0 }, plant(120)],
      },
      {
        hip: [116, 98], torso: -14, neck: -10,
        arms: [{ a: [86, 88] }, { a: [84, 86] }],
        legs: [{ a: [168, 168], flex: 80 }, plant(120)],
      },
    ],
  },
  'flutter-kicks': {
    tempo: 1,
    poses: [
      {
        hip: [112, 156], torso: 182, neck: -14,
        arms: [{ a: [6, 6] }, { a: [6, 6] }],
        legs: [{ a: [-26, -26], flex: 25 }, { a: [-8, -8], flex: 25 }],
      },
      {
        hip: [112, 156], torso: 182, neck: -14,
        arms: [{ a: [6, 6] }, { a: [6, 6] }],
        legs: [{ a: [-8, -8], flex: 25 }, { a: [-26, -26], flex: 25 }],
      },
    ],
  },
  'counter-triceps-extension': {
    props: [{ kind: 'counter', x: 176, top: 104 }],
    tempo: 2.4,
    poses: [
      {
        hip: [102, 118], torso: -36, neck: 4,
        arms: [{ t: [180, 102], bend: -1 }, { t: [178, 102], bend: -1 }],
        legs: [{ t: [48, STAND_FOOT_Y], bend: 1, flex: 45 }, { t: [44, STAND_FOOT_Y], bend: 1, flex: 45 }],
      },
      {
        hip: [108, 125], torso: -26, neck: 8,
        arms: [{ t: [180, 102], bend: -1 }, { t: [178, 102], bend: -1 }],
        legs: [{ t: [48, STAND_FOOT_Y], bend: 1, flex: 45 }, { t: [44, STAND_FOOT_Y], bend: 1, flex: 45 }],
      },
    ],
  },
  'calf-raise': {
    props: [{ kind: 'post', x: 160 }],
    tempo: 1.8,
    poses: [
      {
        hip: STAND_HIP, torso: -90, neck: 0,
        arms: [{ t: [157, 92], bend: 1 }, { a: [92, 90] }],
        legs: [plant(122), plant(118)],
      },
      {
        hip: [120, 82], torso: -90, neck: 0,
        arms: [{ t: [157, 84], bend: 1 }, { a: [92, 90] }],
        legs: [{ t: [122, STAND_FOOT_Y - 12], bend: -1, flex: 56 }, { t: [118, STAND_FOOT_Y - 12], bend: -1, flex: 56 }],
      },
    ],
  },
};

export type FigureId = keyof typeof FIGURES;

const IMAGE_COLORS: Record<Tone, string> = {
  near: '#2f6bd0', far: '#9dbbe8', prop: '#b4bdca', floor: '#cfd6e0', towel: '#e0a33a',
};

/** The same drawing as a picture, for the exercise library. */
export function figureImage(id: string, cycle: number): string {
  const spec = FIGURES[id];
  const [x, y, width, height] = figureViewBox(spec);
  const shapes = figureShapes(spec, cycle).map((shape) => {
    const color = IMAGE_COLORS[shape.tone];
    if (shape.type === 'line') {
      return `<polyline points="${shape.points.map((point) => point.map((value) => value.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${shape.width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    if (shape.type === 'circle') return `<circle cx="${shape.c[0].toFixed(1)}" cy="${shape.c[1].toFixed(1)}" r="${shape.r}" fill="${color}"/>`;
    return `<rect x="${shape.x}" y="${shape.y}" width="${shape.w}" height="${shape.h}" rx="2" fill="${color}"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x, y, width, height].map((value) => value.toFixed(1)).join(' ')}" width="800" height="600"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#eef1f6"/>${shapes}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
