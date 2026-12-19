import { sampleFunction } from '@/graphing/sampling';
import { log10Error } from './convergence';
import { padRange, sketchCurve, type NumericFunction } from '@/plot/range';
import { PLOT_COLORS, type PlotLayer, type PlotPoint, type PlotSpec } from '@/plot/types';
import type { AdaptivePanel } from './quadrature';
import type { RootRun } from './roots';

const MAX_MARKED_ITERATES = 8;

function curveSpec(title: string, f: NumericFunction, xMin: number, xMax: number, extra: (yMin: number, yMax: number) => PlotLayer[], legend: PlotSpec['legend']): PlotSpec {
  const { yMin, yMax, segments } = sketchCurve(f, xMin, xMax);
  return {
    title,
    xLabel: 'x',
    yLabel: 'y',
    xMin,
    xMax,
    yMin,
    yMax,
    layers: [{ kind: 'line', segments, color: PLOT_COLORS.curve, width: 2.25 }, ...extra(yMin, yMax)],
    legend: [{ label: 'f(x)', color: PLOT_COLORS.curve }, ...legend],
  };
}

/** The curve with the bracket or the iterates of a root-finding run marked on it. */
export function rootPlot(f: NumericFunction, run: RootRun, bracket: { a: number; b: number } | null): PlotSpec {
  const marked = run.rows.slice(0, MAX_MARKED_ITERATES);
  let xMin: number;
  let xMax: number;
  if (bracket) {
    [xMin, xMax] = padRange(Math.min(bracket.a, bracket.b), Math.max(bracket.a, bracket.b), 0.1);
  } else {
    const xs = [...marked.flatMap((row) => [row.x, row.next ?? row.x]), run.root].filter((value) => Number.isFinite(value));
    [xMin, xMax] = padRange(Math.min(...xs), Math.max(...xs), 0.2);
    if (xMax - xMin < 1e-3) [xMin, xMax] = [run.root - 1, run.root + 1];
  }
  return curveSpec(
    run.method === 'bisection' ? 'Bracket and midpoints' : run.method === 'newton' ? 'Tangent steps' : 'Secant steps',
    f,
    xMin,
    xMax,
    () => {
      const layers: PlotLayer[] = [];
      if (bracket) {
        layers.push({ kind: 'vline', x: Math.min(bracket.a, bracket.b), color: PLOT_COLORS.muted, dash: '4 4' });
        layers.push({ kind: 'vline', x: Math.max(bracket.a, bracket.b), color: PLOT_COLORS.muted, dash: '4 4' });
      }
      if (run.method !== 'bisection') {
        for (const row of marked) {
          if (row.next === null || !Number.isFinite(row.fx)) continue;
          const start: PlotPoint = run.method === 'secant' && row.a !== null ? { x: row.a, y: f(row.a) } : { x: row.x, y: 0 };
          const path: PlotPoint[] = [start, { x: row.x, y: row.fx }, { x: row.next, y: 0 }];
          if (path.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))) layers.push({ kind: 'line', segments: [path], color: PLOT_COLORS.accent, width: 1.25 });
        }
      }
      layers.push({ kind: 'points', points: marked.filter((row) => Number.isFinite(row.fx)).map((row) => ({ x: row.x, y: row.fx })), color: PLOT_COLORS.accent, radius: 3.5 });
      if (run.converged) layers.push({ kind: 'vline', x: run.root, color: PLOT_COLORS.green, dash: '2 3' });
      return layers;
    },
    [
      { label: run.method === 'bisection' ? 'midpoints' : 'iterates', color: PLOT_COLORS.accent },
      ...(run.converged ? [{ label: 'root', color: PLOT_COLORS.green }] : []),
    ]
  );
}

/** log10 of the error against the iteration number, which shows the order of convergence as the slope. */
export function convergencePlot(run: RootRun): PlotSpec | null {
  const points = run.rows.filter((row) => Number.isFinite(row.error) && row.error > 0).map((row) => ({ x: row.n, y: log10Error(row.error) }));
  if (points.length < 2) return null;
  const [yMin, yMax] = padRange(Math.min(...points.map((point) => point.y)), Math.max(...points.map((point) => point.y)), 0.12);
  return {
    title: 'Convergence',
    xLabel: 'iteration',
    yLabel: 'log₁₀ error',
    xMin: 1,
    xMax: Math.max(2, points[points.length - 1].x),
    yMin,
    yMax,
    layers: [
      { kind: 'line', segments: [points], color: PLOT_COLORS.violet, width: 1.75 },
      { kind: 'points', points, color: PLOT_COLORS.violet, radius: 3 },
    ],
    legend: [{ label: run.errorKind === 'bound' ? 'error bound' : 'step size', color: PLOT_COLORS.violet }],
  };
}

export interface QuadratureDrawing {
  /** x-values of panel edges to mark, already limited to a drawable number. */
  readonly edges: readonly number[];
  /** Points of the rule on the curve. */
  readonly nodes?: readonly PlotPoint[];
  /** Join the nodes with straight lines, as the trapezoid rule does. */
  readonly connectNodes?: boolean;
}

/** The curve over [a, b] with the area under it shaded, plus whatever the rule contributes. */
export function areaPlot(f: NumericFunction, a: number, b: number, drawing: QuadratureDrawing): PlotSpec {
  const [xMin, xMax] = padRange(a, b, 0.08);
  return curveSpec(
    'Area under the curve',
    f,
    xMin,
    xMax,
    (yMin, yMax) => {
      const layers: PlotLayer[] = [];
      for (const segment of sampleFunction(f, a, b, yMin, yMax, 400)) {
        layers.push({ kind: 'fill', points: [{ x: segment[0].x, y: 0 }, ...segment, { x: segment[segment.length - 1].x, y: 0 }], color: PLOT_COLORS.curve, opacity: 0.14 });
      }
      for (const edge of drawing.edges) layers.push({ kind: 'vline', x: edge, color: PLOT_COLORS.muted, dash: '2 3' });
      if (drawing.nodes && drawing.nodes.length > 1) {
        if (drawing.connectNodes) layers.push({ kind: 'line', segments: [drawing.nodes], color: PLOT_COLORS.accent, width: 1.5 });
        layers.push({ kind: 'points', points: drawing.nodes, color: PLOT_COLORS.accent, radius: 2.5 });
      }
      return layers;
    },
    drawing.nodes ? [{ label: 'rule nodes', color: PLOT_COLORS.accent }] : []
  );
}

export const MAX_DRAWN_PANELS = 64;

export function edgesOf(a: number, b: number, panels: number): number[] {
  if (panels > MAX_DRAWN_PANELS) return [];
  return Array.from({ length: panels - 1 }, (_, i) => a + ((i + 1) * (b - a)) / panels);
}

export function adaptiveEdges(panels: readonly AdaptivePanel[]): number[] {
  if (panels.length > 160) return [];
  return panels.slice(1).map((panel) => panel.a);
}
