import { sampleFunction } from '@/graphing/sampling';
import { extent, padRange, robustYRange, sketchCurve, type NumericFunction } from '@/plot/range';
import { PLOT_COLORS, type PlotPoint, type PlotSpec } from '@/plot/types';
import type { FixedPoint } from './recurrence';

function pointsRange(points: readonly PlotPoint[], extraY: readonly number[] = []): { xMin: number; xMax: number; yMin: number; yMax: number } {
  const xs = extent(points.map((point) => point.x)) ?? [0, 1];
  const [yMin, yMax] = padRange(...(extent([...points.map((point) => point.y), ...extraY]) ?? ([0, 1] as [number, number])), 0.12);
  const [xMin, xMax] = padRange(xs[0], xs[1], 0.04);
  return { xMin, xMax, yMin, yMax };
}

/** Terms aₙ as dots, with a dashed line at the limit when there is one. */
export function termsPlot(points: readonly PlotPoint[], limit: number | null, yLabel = 'aₙ'): PlotSpec {
  const range = pointsRange(points, limit === null ? [] : [limit]);
  return {
    title: 'Terms',
    xLabel: 'n',
    yLabel,
    ...range,
    layers: [
      ...(limit === null ? [] : [{ kind: 'hline' as const, y: limit, color: PLOT_COLORS.green, dash: '5 4' }]),
      { kind: 'points', points, color: PLOT_COLORS.curve, radius: 3.5 },
    ],
    legend: [{ label: yLabel, color: PLOT_COLORS.curve }, ...(limit === null ? [] : [{ label: 'limit', color: PLOT_COLORS.green }])],
  };
}

/** Partial sums Sₙ, joined by a line, with a dashed line at the sum when it is known. */
export function partialSumsPlot(points: readonly PlotPoint[], sum: number | null): PlotSpec {
  const range = pointsRange(points, sum === null ? [] : [sum]);
  return {
    title: 'Partial sums',
    xLabel: 'n',
    yLabel: 'Sₙ',
    ...range,
    layers: [
      ...(sum === null ? [] : [{ kind: 'hline' as const, y: sum, color: PLOT_COLORS.green, dash: '5 4' }]),
      { kind: 'line', segments: [points], color: PLOT_COLORS.violet, width: 1.5 },
      { kind: 'points', points, color: PLOT_COLORS.violet, radius: 2.5 },
    ],
    legend: [{ label: 'Sₙ', color: PLOT_COLORS.violet }, ...(sum === null ? [] : [{ label: 'sum', color: PLOT_COLORS.green }])],
  };
}

const COBWEB_STEPS = 40;

/** y = f(x), the line y = x, and the path an orbit takes between them. Fixed points are marked. */
export function cobwebPlot(f: NumericFunction, orbit: readonly number[], fixedPoints: readonly FixedPoint[]): PlotSpec {
  const shown = orbit.slice(0, COBWEB_STEPS + 1).filter((value) => Number.isFinite(value) && Math.abs(value) < 1e6);
  const nearby = fixedPoints.map((point) => point.x).filter((x) => Number.isFinite(x));
  const extentX = extent([...shown, ...nearby.filter((x) => shown.length === 0 || (x >= Math.min(...shown) - 2 && x <= Math.max(...shown) + 2))]) ?? [-1, 1];
  const [xMin, xMax] = padRange(extentX[0], extentX[1], 0.2);
  const curve = sketchCurve(f, xMin, xMax, false);
  const [yLow, yHigh] = robustYRange([curve.yMin, curve.yMax, xMin, xMax]);
  const yMin = Math.min(curve.yMin, xMin, yLow);
  const yMax = Math.max(curve.yMax, xMax, yHigh);
  const path: PlotPoint[] = [{ x: orbit[0], y: 0 }];
  for (let k = 0; k < Math.min(orbit.length - 1, COBWEB_STEPS); k += 1) {
    path.push({ x: orbit[k], y: orbit[k + 1] }, { x: orbit[k + 1], y: orbit[k + 1] });
  }
  return {
    title: 'Cobweb diagram',
    xLabel: 'x',
    yLabel: 'y',
    xMin,
    xMax,
    yMin,
    yMax,
    layers: [
      { kind: 'line', segments: [[{ x: xMin, y: xMin }, { x: xMax, y: xMax }]], color: PLOT_COLORS.muted, width: 1.25, dash: '5 4' },
      { kind: 'line', segments: sampleFunction(f, xMin, xMax, yMin, yMax, 600), color: PLOT_COLORS.curve, width: 2.25 },
      { kind: 'line', segments: [path.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))], color: PLOT_COLORS.accent, width: 1.25 },
      {
        kind: 'points',
        points: fixedPoints.filter((point) => point.x >= xMin && point.x <= xMax).map((point) => ({ x: point.x, y: point.x })),
        color: PLOT_COLORS.green,
        radius: 4,
      },
    ],
    legend: [
      { label: 'y = f(x)', color: PLOT_COLORS.curve },
      { label: 'y = x', color: PLOT_COLORS.muted },
      { label: 'orbit', color: PLOT_COLORS.accent },
      { label: 'fixed point', color: PLOT_COLORS.green },
    ],
  };
}
