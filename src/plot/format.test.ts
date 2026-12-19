import { describe, expect, it } from 'vitest';
import { formatTick } from './format';

describe('axis tick labels', () => {
  it('writes ordinary numbers tidily, without floating-point dust', () => {
    expect(formatTick(0)).toBe('0');
    expect(formatTick(0.1 + 0.2)).toBe('0.3');
    expect(formatTick(-2.5)).toBe('-2.5');
    expect(formatTick(1200)).toBe('1200');
    expect(formatTick(3.14159265)).toBe('3.1416');
  });

  it('uses scientific notation at the extremes', () => {
    expect(formatTick(2e-5)).toBe('2e-5');
    expect(formatTick(5e6)).toBe('5e6');
    expect(formatTick(-1e-4)).toBe('-1e-4');
  });
});
