import { describe, expect, it } from 'vitest';
import { formatSmall } from './format';

describe('formatSmall', () => {
  it('shows ordinary numbers in full and tidy', () => {
    expect(formatSmall(0.0025)).toBe('0.0025');
    expect(formatSmall(123.456)).toBe('123.456');
    expect(formatSmall(-0.5)).toBe('-0.5');
    expect(formatSmall(0)).toBe('0');
  });

  it('switches to compact scientific notation for tiny and huge values', () => {
    expect(formatSmall(1e-10)).toBe('1e-10');
    expect(formatSmall(1.59474291e-12)).toBe('1.59e-12');
    expect(formatSmall(1.5e-10)).toBe('1.5e-10');
    expect(formatSmall(1.05e-10)).toBe('1.05e-10');
    expect(formatSmall(2.5e8)).toBe('2.5e8');
    expect(formatSmall(1e6)).toBe('1e6');
  });

  it('names the non-finite cases', () => {
    expect(formatSmall(Infinity)).toBe('∞');
    expect(formatSmall(-Infinity)).toBe('−∞');
    expect(formatSmall(Number.NaN)).toBe('undefined');
  });
});
