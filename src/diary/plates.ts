export const BAR_WEIGHTS = [45, 35, 25] as const;
export type BarWeight = (typeof BAR_WEIGHTS)[number];

export const STANDARD_PLATES = [45, 25, 10, 5, 2.5] as const;

export interface PlateLoad {
  weight: number;
  count: number;
}

export interface PlateBreakdown {
  bar: number;
  perSide: PlateLoad[];
  loadedPerSide: number;
  total: number;
  remainder: number;
  tooLight: boolean;
}

/**
 * Exact plates needed on each side of a barbell to reach `targetPounds`.
 * Reports any leftover weight that cannot be built from standard 2.5 lb+ plates.
 */
export function calculatePlates(
  targetPounds: number,
  barPounds: number = 45,
  available: readonly number[] = STANDARD_PLATES,
): PlateBreakdown {
  const bar = Number.isFinite(barPounds) && barPounds > 0 ? barPounds : 45;
  const target = Number.isFinite(targetPounds) && targetPounds > 0 ? Math.round(targetPounds * 10) / 10 : 0;

  if (target < bar) {
    return { bar, perSide: [], loadedPerSide: 0, total: bar, remainder: 0, tooLight: true };
  }

  let left = Math.round(((target - bar) / 2) * 100) / 100;
  const perSide: PlateLoad[] = [];

  for (const plate of available) {
    if (plate <= 0) continue;
    const count = Math.floor((left + 1e-6) / plate);
    if (count > 0) {
      perSide.push({ weight: plate, count });
      left = Math.round((left - count * plate) * 100) / 100;
    }
  }

  const loadedPerSide = Math.round(perSide.reduce((sum, item) => sum + item.weight * item.count, 0) * 100) / 100;
  const total = Math.round((bar + loadedPerSide * 2) * 10) / 10;
  const remainder = Math.round((target - total) * 10) / 10;

  return { bar, perSide, loadedPerSide, total, remainder, tooLight: false };
}

export function formatPlateBreakdown(breakdown: PlateBreakdown): string {
  if (breakdown.tooLight) return `Under a ${breakdown.bar} lb bar.`;
  if (breakdown.perSide.length === 0) return `Empty ${breakdown.bar} lb bar.`;
  return breakdown.perSide
    .map((item) => (item.count > 1 ? `${item.count}×${item.weight}` : `${item.weight}`))
    .join(' + ') + ' per side';
}
