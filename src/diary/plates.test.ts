import { describe, expect, it } from 'vitest';
import { calculatePlates, formatPlateBreakdown } from './plates';

describe('plate calculator', () => {
  it('breaks down standard barbell loads per side', () => {
    expect(calculatePlates(135, 45)).toEqual({
      bar: 45,
      perSide: [{ weight: 45, count: 1 }],
      loadedPerSide: 45,
      total: 135,
      remainder: 0,
      tooLight: false,
    });
    expect(formatPlateBreakdown(calculatePlates(185, 45))).toBe('45 + 25 per side');
    expect(formatPlateBreakdown(calculatePlates(225, 45))).toBe('2×45 per side');
    expect(formatPlateBreakdown(calculatePlates(100, 45))).toBe('25 + 2.5 per side');
  });

  it('supports lighter bars and reports the empty bar', () => {
    expect(formatPlateBreakdown(calculatePlates(45, 45))).toBe('Empty 45 lb bar.');
    expect(formatPlateBreakdown(calculatePlates(85, 35))).toBe('25 per side');
    expect(formatPlateBreakdown(calculatePlates(45, 25))).toBe('10 per side');
  });

  it('handles weights below the bar and odd remainders honestly', () => {
    const tooLight = calculatePlates(30, 45);
    expect(tooLight.tooLight).toBe(true);
    expect(formatPlateBreakdown(tooLight)).toBe('Under a 45 lb bar.');

    const odd = calculatePlates(137, 45);
    expect(odd.total).toBe(135);
    expect(odd.remainder).toBe(2);
    expect(odd.perSide).toEqual([{ weight: 45, count: 1 }]);
  });
});
