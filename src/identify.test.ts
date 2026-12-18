import { describe, expect, it } from 'vitest';
import { bestRational, identify } from './identify';

describe('best rational approximation', () => {
  it('finds exact fractions and signs', () => {
    expect(bestRational(0.75, 100)).toEqual({ p: 3, q: 4 });
    expect(bestRational(-2.5, 100)).toEqual({ p: -5, q: 2 });
    expect(bestRational(7, 100)).toEqual({ p: 7, q: 1 });
    expect(bestRational(1 / 3, 100)).toEqual({ p: 1, q: 3 });
  });

  it('respects the denominator limit', () => {
    const { q } = bestRational(Math.PI, 10);
    expect(q).toBeLessThanOrEqual(10);
    expect(bestRational(Math.PI, 10)).toEqual({ p: 22, q: 7 });
  });
});

describe('closed-form identification', () => {
  const name = (value: number, error = 1e-13) => identify(value, error)?.text ?? null;

  it('recognises fractions', () => {
    expect(name(1)).toBe('1');
    expect(name(0.5)).toBe('1/2');
    expect(name(4)).toBe('4');
    expect(name(-3 / 7)).toBe('−3/7');
    expect(name(22 / 7)).toBe('22/7');
  });

  it('recognises the classic sums', () => {
    expect(name(Math.PI ** 2 / 6)).toBe('π²/6');
    expect(name(Math.PI ** 2 / 12)).toBe('π²/12');
    expect(name(Math.PI ** 4 / 90)).toBe('π⁴/90');
    expect(name(Math.PI / 4)).toBe('π/4');
    expect(name(Math.LN2)).toBe('ln 2');
    expect(name(Math.E - 1)).toBe('e − 1');
    expect(name(1 - 1 / Math.E)).toBe('1 − 1/e');
    expect(name((3 * Math.PI ** 3) / 32)).toBe('3π³/32');
    expect(name(1.2020569031595942)).toBe('ζ(3)');
    expect(name(0.915965594177219)).toBe('G');
    expect(name((1 + Math.sqrt(5)) / 2)).toBe('φ');
    expect(name(Math.SQRT2)).toBe('√2');
    expect(name(3 * Math.LN2)).toBe('3 ln 2');
  });

  it('does not match arbitrary numbers', () => {
    expect(name(0.8603335890193798)).toBeNull();
    expect(name(1.0766740474685812)).toBeNull();
    expect(name(2.2360679775 * 1.0001)).toBeNull();
    expect(name(0.123456789012)).toBeNull();
  });

  it('refuses to match a number that is not known precisely enough', () => {
    expect(identify(Math.PI ** 2 / 6, 1e-5)).toBeNull();
    expect(identify(1.6449340668 + 3e-7, 1e-6)).toBeNull();
  });

  it('refuses non-finite input', () => {
    expect(identify(Number.NaN, 0)).toBeNull();
    expect(identify(Infinity, 0)).toBeNull();
  });

  it('tolerates the stated error', () => {
    expect(identify(Math.PI ** 2 / 6 + 5e-11, 1e-10)?.text).toBe('π²/6');
  });
});
