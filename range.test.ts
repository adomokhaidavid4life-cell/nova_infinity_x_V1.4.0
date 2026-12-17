import { describe, expect, it } from 'vitest';
import { evalAt } from '@/calculus/evaluate';
import { parseExpression } from '@/calculus/expr';
import { extent, padRange, robustYRange, sketchCurve } from './range';

describe('plot ranges', () => {
  it('pads a range and rescues a degenerate one', () => {
    expect(padRange(0, 10, 0.1)).toEqual([-1, 11]);
    expect(padRange(3, 3)).toEqual([2, 4]);
  });

  it('ignores extreme outliers and keeps zero visible on request', () => {
    const values = Array.from({ length: 200 }, (_, i) => i / 10);
    values.push(1e9);
    const [low, high] = robustYRange(values, true);
    expect(low).toBeLessThan(0);
    expect(high).toBeLessThan(40);
    expect(robustYRange([Number.NaN, Infinity])).toEqual([-1, 1]);
  });

  it('finds the extent of finite values only', () => {
    expect(extent([3, Number.NaN, -2, Infinity, 5])).toEqual([-2, 5]);
    expect(extent([Number.NaN])).toBeNull();
  });

  it('sketches 1/x across its pole as two separate pieces with a sane range', () => {
    const expr = parseExpression('1/x');
    const { yMin, yMax, segments } = sketchCurve((x) => evalAt(expr, x), -2, 2);
    expect(segments.length).toBeGreaterThanOrEqual(2);
    expect(yMax - yMin).toBeLessThan(100);
  });
});
