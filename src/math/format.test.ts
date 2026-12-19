import { describe, expect, it } from 'vitest';
import { autoCloseParentheses } from './parser';
import { formatNumber, toFraction } from './format';

describe('formatNumber', () => {
  it('rounds to twelve significant digits', () => {
    expect(formatNumber(1 / 3)).toBe('0.333333333333');
    expect(formatNumber(0.1 + 0.2)).toBe('0.3');
    expect(formatNumber(-0)).toBe('0');
  });

  it('uses scientific notation at extreme magnitudes', () => {
    expect(formatNumber(1e15)).toBe('1 × 10^15');
    expect(formatNumber(0.0000001)).toBe('1 × 10^-7');
  });
});

describe('toFraction', () => {
  it('finds exact fractions for simple decimals', () => {
    expect(toFraction(0.5)).toEqual({ numerator: 1, denominator: 2 });
    expect(toFraction(0.75)).toEqual({ numerator: 3, denominator: 4 });
    expect(toFraction(1 / 3)).toEqual({ numerator: 1, denominator: 3 });
    expect(toFraction(-2.5)).toEqual({ numerator: -5, denominator: 2 });
  });

  it('returns null for integers and non-finite values', () => {
    expect(toFraction(4)).toBeNull();
    expect(toFraction(Infinity)).toBeNull();
  });
});

describe('autoCloseParentheses', () => {
  it('closes open parentheses', () => {
    expect(autoCloseParentheses('sin(sqrt((2')).toBe('sin(sqrt((2)))');
    expect(autoCloseParentheses('2+3')).toBe('2+3');
  });
});
