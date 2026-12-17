import { sampleFunction, type PlotSegment } from '@/graphing/sampling';

export type NumericFunction = (x: number) => number;

/** Widens [min, max] by a fraction of its width. A zero-width range becomes a unit-wide one. */
export function padRange(min: number, max: number, fraction = 0.08): [number, number] {
  const width = max - min;
  if (!(width > 0)) {
    const centre = Number.isFinite(min) ? min : 0;
    return [centre - 1, centre + 1];
  }
  return [min - width * fraction, max + width * fraction];
}

/**
 * A y-range that ignores the extreme 1% of finite values, so a pole does not flatten the rest of the curve.
 * Zero is always included when includeZero is set, which keeps the x-axis visible.
 */
export function robustYRange(values: readonly number[], includeZero = false): [number, number] {
  const finite = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (finite.length === 0) return padRange(0, 0);
  const low = finite[Math.floor(0.01 * (finite.length - 1))];
  const high = finite[Math.ceil(0.99 * (finite.length - 1))];
  const min = includeZero ? Math.min(low, 0) : low;
  const max = includeZero ? Math.max(high, 0) : high;
  return padRange(min, max, 0.1);
}

/** Samples f over [xMin, xMax] to choose a y-range, then returns that range and the clipped curve pieces. */
export function sketchCurve(f: NumericFunction, xMin: number, xMax: number, includeZero = true): { yMin: number; yMax: number; segments: PlotSegment[] } {
  const probes = 240;
  const values: number[] = [];
  for (let i = 0; i <= probes; i += 1) values.push(f(xMin + ((xMax - xMin) * i) / probes));
  const [yMin, yMax] = robustYRange(values, includeZero);
  return { yMin, yMax, segments: sampleFunction(f, xMin, xMax, yMin, yMax, 600) };
}

/** Smallest and largest of the finite values, or null when there are none. */
export function extent(values: readonly number[]): [number, number] | null {
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) return null;
  return [Math.min(...finite), Math.max(...finite)];
}
