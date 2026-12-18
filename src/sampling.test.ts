import { describe, expect, it } from 'vitest';
import { sampleFunction, type PlotSegment } from './sampling';

const Y_MIN = -10;
const Y_MAX = 10;
const X_MIN = -5;
const X_MAX = 5;

const sample = (f: (x: number) => number, xMin = X_MIN, xMax = X_MAX) => sampleFunction(f, xMin, xMax, Y_MIN, Y_MAX, 1000);

const crossesGap = (segments: PlotSegment[], gapStart: number, gapEnd: number): boolean =>
  segments.some(
    (segment) =>
      segment.some((point) => point.x < gapStart) &&
      segment.some((point) => point.x > gapEnd),
  );

describe('sampleFunction', () => {
  it('returns one continuous piece for a polynomial across the whole range', () => {
    const segments = sample((x) => x * x - 1);
    expect(segments).toHaveLength(1);
    expect(segments[0][0].x).toBeCloseTo(X_MIN, 9);
    expect(segments[0][segments[0].length - 1].x).toBeCloseTo(X_MAX, 9);
  });

  it('never joins the two branches of 1/x across the pole at zero', () => {
    const segments = sample((x) => 1 / x);
    expect(segments.length).toBeGreaterThanOrEqual(2);
    expect(crossesGap(segments, -1e-3, 1e-3)).toBe(false);
  });

  it('splits abs(x)/x into two separate horizontal pieces', () => {
    const segments = sample((x) => Math.abs(x) / x);
    expect(segments).toHaveLength(2);
    expect(segments[0].every((point) => point.y === -1)).toBe(true);
    expect(segments[1].every((point) => point.y === 1)).toBe(true);
  });

  it('stops tan(x) on each side of every pole', () => {
    const segments = sample(Math.tan, -4, 4);
    expect(segments.length).toBeGreaterThanOrEqual(3);
    for (const segment of segments) {
      expect(segment.every((point) => Math.abs(point.y) <= 50 * (Y_MAX - Y_MIN))).toBe(true);
    }
    expect(crossesGap(segments, -Math.PI / 2, Math.PI / 2)).toBe(false);
  });

  it('starts the square root curve at its domain edge', () => {
    const segments = sample((x) => Math.sqrt(x), -2, 4);
    expect(segments).toHaveLength(1);
    expect(segments[0][0].x).toBeGreaterThanOrEqual(0);
    expect(segments[0][0].x).toBeLessThan(1e-6);
  });

  it('covers only the domain of the logarithm', () => {
    const segments = sample((x) => Math.log(x), -1, 3);
    expect(segments).toHaveLength(1);
    expect(segments[0].every((point) => point.x > 0)).toBe(true);
  });

  it('returns no pieces when the function is undefined everywhere', () => {
    expect(sample(() => NaN)).toEqual([]);
  });

  it('keeps a steep but continuous curve connected', () => {
    const segments = sample((x) => Math.atan(200 * x), -1, 1);
    expect(segments).toHaveLength(1);
  });
});
