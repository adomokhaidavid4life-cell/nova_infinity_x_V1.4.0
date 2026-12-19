import type { ResultLine } from '@/algebra/result';
import { CalculusError } from '@/calculus/errors';
import { computeDefinite } from '@/calculus/definite';
import { differentiate } from '@/calculus/differentiate';
import { evalAt } from '@/calculus/evaluate';
import type { Expr } from '@/calculus/expr';
import { formatExpr } from '@/calculus/format';
import { simplify } from '@/calculus/simplify';
import { formatNumber } from '@/math/format';
import type { PlotSpec, ResultTable } from '@/plot/types';
import { linearRate, observedOrder } from './convergence';
import { NumericsError } from './errors';
import { parseConstant, parseCount, parseFunction, parseTolerance } from './parse';
import { areaPlot, adaptiveEdges, convergencePlot, edgesOf, MAX_DRAWN_PANELS, rootPlot } from './plots';
import { adaptiveSimpson, romberg, runFixedRule, type FixedRule } from './quadrature';
import { bisection, newton, secant, type RootRun } from './roots';
import type { NumericsInputs, NumericsOperation, NumericsResult } from './types';

const MAX_TABLE_ROWS = 60;

const fmt = (value: number | null): string => (value === null ? '—' : Number.isNaN(value) ? 'undefined' : formatNumber(value));
const sci = (value: number | null): string => (value === null || Number.isNaN(value) ? '—' : value === 0 ? '0' : value.toExponential(3));

function capRows(rows: readonly (readonly string[])[]): { rows: readonly (readonly string[])[]; footnote?: string } {
  if (rows.length <= MAX_TABLE_ROWS) return { rows };
  return { rows: rows.slice(0, MAX_TABLE_ROWS), footnote: `Showing the first ${MAX_TABLE_ROWS} of ${rows.length} rows.` };
}

function describeOrder(order: number): string {
  if (order >= 1.8) return 'quadratic';
  if (order >= 1.35) return 'superlinear';
  return 'linear';
}

/* ---------- root finding ---------- */

function rootTable(run: RootRun): ResultTable {
  const header: Record<RootRun['method'], string[]> = {
    bisection: ['n', 'a', 'b', 'c = midpoint', 'f(c)', 'Error bound'],
    newton: ['n', 'xₙ', 'f(xₙ)', 'f′(xₙ)', 'xₙ₊₁', '|step|'],
    secant: ['n', 'xₙ₋₁', 'xₙ', 'f(xₙ)', 'xₙ₊₁', '|step|'],
  };
  const rows = run.rows.map((row) => {
    switch (run.method) {
      case 'bisection':
        return [String(row.n), fmt(row.a), fmt(row.b), fmt(row.x), sci(row.fx), sci(row.error)];
      case 'newton':
        return [String(row.n), fmt(row.x), sci(row.fx), sci(row.dfx), fmt(row.next), sci(row.error)];
      case 'secant':
        return [String(row.n), fmt(row.a), fmt(row.x), sci(row.fx), fmt(row.next), sci(row.error)];
    }
  });
  const capped = capRows(rows);
  return { caption: 'Iterations', columns: header[run.method], rows: capped.rows, footnote: capped.footnote };
}

function numericalDerivative(f: (x: number) => number): (x: number) => number {
  return (x) => {
    const h = 1e-6 * Math.max(1, Math.abs(x));
    return (f(x + h) - f(x - h)) / (2 * h);
  };
}

function runRoot(operation: 'bisection' | 'newton' | 'secant', expr: Expr, inputs: NumericsInputs): NumericsResult {
  const f = (x: number): number => evalAt(expr, x);
  const tolerance = parseTolerance(inputs.tolerance);
  const maxIterations = parseCount(inputs.maxIterations, 'Maximum iterations', 1, 200);
  const steps: string[] = [];
  const notes: string[] = [];
  const lines: ResultLine[] = [];
  let run: RootRun;
  let bracket: { a: number; b: number } | null = null;

  if (operation === 'bisection') {
    const a = parseConstant(inputs.a, 'a').value;
    const b = parseConstant(inputs.b, 'b').value;
    run = bisection(f, a, b, tolerance, maxIterations);
    bracket = { a, b };
    const width = Math.abs(b - a);
    steps.push(
      `f(a) and f(b) have opposite signs, so a continuous f has at least one root in [${fmt(Math.min(a, b))}, ${fmt(Math.max(a, b))}].`,
      'Take the midpoint c of the bracket and keep the half whose ends still have opposite signs.',
      `Each step halves the bracket, so after n steps the midpoint is within ${fmt(width)} / 2ⁿ of a root. Reaching ${sci(tolerance)} needs ${Math.max(1, Math.ceil(Math.log2(width / tolerance)))} steps.`
    );
    notes.push('Bisection assumes f is continuous on the bracket. If the sign change comes from a pole, the run is reported as not converged.');
  } else if (operation === 'newton') {
    const x0 = parseConstant(inputs.x0, 'the starting value x₀').value;
    let derivative: (x: number) => number;
    try {
      const symbolic = differentiate(expr);
      derivative = (x) => evalAt(symbolic.expr, x);
      lines.push({ label: 'Derivative used', value: `f′(x) = ${formatExpr(simplify(symbolic.expr))}`, tone: 'exact' });
    } catch (error) {
      if (!(error instanceof CalculusError)) throw error;
      derivative = numericalDerivative(f);
      notes.push('The symbolic engine could not differentiate this function, so f′ was approximated with a central difference.');
    }
    run = newton(f, derivative, x0, tolerance, maxIterations);
    steps.push(
      'Newton’s method replaces f by its tangent line at xₙ and moves to where that line crosses zero: xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ).',
      'Near a simple root the number of correct digits roughly doubles each step.'
    );
    notes.push('Newton’s method can fail when f′ is zero near the iterate, or converge to a different root than the one you wanted. The start value decides which.');
  } else {
    const x0 = parseConstant(inputs.x0, 'the first starting value x₀').value;
    const x1 = parseConstant(inputs.x1, 'the second starting value x₁').value;
    run = secant(f, x0, x1, tolerance, maxIterations);
    steps.push(
      'The secant method draws the line through the last two points on the curve and moves to where it crosses zero: xₙ₊₁ = xₙ − f(xₙ)(xₙ − xₙ₋₁) / (f(xₙ) − f(xₙ₋₁)).',
      'It needs no derivative. Its order of convergence is about 1.618 near a simple root.'
    );
    notes.push('Unlike bisection, the secant method does not keep a bracket, so it can leave the region you chose and is not guaranteed to converge.');
  }
  steps.push(`Stopped: ${run.reason}`);

  const errors = run.rows.map((row) => row.error).filter((error) => Number.isFinite(error));
  const order = observedOrder(errors);
  const rate = linearRate(errors);

  lines.unshift(
    { label: 'Status', value: run.converged ? 'Converged' : 'Did not converge', tone: 'info' },
    { label: run.converged ? 'Root estimate' : 'Last iterate', value: `x ≈ ${fmt(run.root)}`, tone: 'approx' },
    run.errorKind === 'bound'
      ? { label: 'Error bound (guaranteed)', value: `≤ ${sci(run.error)}`, tone: 'info' }
      : Number.isFinite(run.error)
        ? { label: 'Estimated error (last step)', value: `≈ ${sci(run.error)}`, tone: 'approx' }
        : { label: 'Estimated error', value: 'Not available, because no step could be taken', tone: 'info' },
    { label: 'Residual', value: `|f(x)| = ${sci(run.residual)}`, tone: 'approx' },
    { label: 'Iterations', value: String(run.rows.length), tone: 'info' }
  );
  if (operation === 'bisection' && rate !== null && run.rows.length >= 3) {
    lines.push({ label: 'Convergence', value: `linear, the bracket shrinks by a factor of ${rate.toFixed(2)} each step`, tone: 'info' });
  } else if (order !== null) {
    lines.push({ label: 'Observed order of convergence', value: `≈ ${order.toFixed(2)} (${describeOrder(order)})`, tone: 'info' });
    if (operation !== 'bisection' && order < 1.3 && rate !== null && rate > 0.3 && rate < 0.95) {
      notes.push(
        `Convergence is only linear, with the error shrinking by about ${rate.toFixed(2)} per step. That is typical of a repeated root, where f and f′ both vanish. The multiplicity is roughly ${Math.round(1 / (1 - rate))}.`
      );
    }
  }

  const plots: PlotSpec[] = [rootPlot(f, run, bracket)];
  const convergence = convergencePlot(run);
  if (convergence) plots.push(convergence);
  const title = operation === 'bisection' ? 'Bisection method' : operation === 'newton' ? 'Newton’s method' : 'Secant method';
  return { title, lines, steps, notes, table: run.rows.length > 0 ? rootTable(run) : null, plots };
}

/* ---------- quadrature ---------- */

function exactComparison(expr: Expr, lower: Expr, upper: Expr, approx: number): { lines: ResultLine[]; notes: string[] } {
  try {
    const outcome = computeDefinite(expr, lower, upper);
    if (outcome.kind === 'exact') {
      return {
        lines: [
          { label: 'Exact value (symbolic engine)', value: formatExpr(simplify(outcome.value)), tone: 'exact' },
          { label: 'Actual error', value: sci(Math.abs(approx - outcome.approx)), tone: 'approx' },
        ],
        notes: [],
      };
    }
  } catch (error) {
    if (!(error instanceof CalculusError)) throw error;
  }
  return { lines: [], notes: ['No exact antiderivative was found, so the estimated error cannot be compared with a true value.'] };
}

function limits(inputs: NumericsInputs) {
  const lower = parseConstant(inputs.a, 'the lower limit a');
  const upper = parseConstant(inputs.b, 'the upper limit b');
  if (!(lower.value < upper.value)) throw new NumericsError('The lower limit a must be smaller than the upper limit b.');
  return { lower, upper };
}

function runFixed(rule: FixedRule, expr: Expr, inputs: NumericsInputs): NumericsResult {
  const f = (x: number): number => evalAt(expr, x);
  const { lower, upper } = limits(inputs);
  const a = lower.value;
  const b = upper.value;
  const n = parseCount(inputs.panels, 'The number of panels', rule === 'simpson' ? 2 : 1, 100000);
  if (rule === 'simpson' && n % 2 !== 0) throw new NumericsError('Simpson’s rule needs an even number of panels.');
  const run = runFixedRule(rule, f, a, b, n);
  const exact = exactComparison(expr, lower.expr, upper.expr, run.value);
  const h = (b - a) / n;

  const nodes = n <= MAX_DRAWN_PANELS ? Array.from({ length: n + 1 }, (_, i) => ({ x: a + i * h, y: f(a + i * h) })) : undefined;
  const refinement = capRows(
    run.refinement.map((row) => [String(row.panels), fmt(row.value), row.change === null ? '—' : sci(row.change), row.order === null ? '—' : row.order.toFixed(2)])
  );
  return {
    title: rule === 'trapezoid' ? 'Trapezoid rule' : 'Simpson’s rule',
    lines: [
      { label: `Approximation (${n} panels)`, value: `≈ ${fmt(run.value)}`, tone: 'approx' },
      { label: 'Estimated error', value: `≈ ${sci(run.errorEstimate)}`, tone: 'approx' },
      ...exact.lines,
      { label: 'Function evaluations (with the refinement table)', value: String(run.evaluations), tone: 'info' },
    ],
    steps:
      rule === 'trapezoid'
        ? [
            `Split [${fmt(a)}, ${fmt(b)}] into ${n} panels of width h = (b − a)/n = ${fmt(h)}.`,
            'Replace f on each panel by the straight line through its end points and add the trapezoid areas: T = h·[f(a)/2 + f(x₁) + … + f(xₙ₋₁) + f(b)/2].',
            'The error of this rule shrinks like h², so doubling the panels should cut the error by about 4.',
          ]
        : [
            `Split [${fmt(a)}, ${fmt(b)}] into ${n} panels of width h = (b − a)/n = ${fmt(h)}.`,
            'Fit a parabola through each pair of panels: S = (h/3)·[f(a) + 4f(x₁) + 2f(x₂) + 4f(x₃) + … + 4f(xₙ₋₁) + f(b)].',
            'The error of this rule shrinks like h⁴, so doubling the panels should cut the error by about 16. It is exact for cubic polynomials.',
          ],
    notes: [
      `The error estimate compares ${n} panels with ${2 * n}: |I(n) − I(2n)| × ${rule === 'trapezoid' ? '4/3' : '16/15'}. It assumes f is smooth on [a, b], and it is an estimate, not a bound.`,
      ...exact.notes,
    ],
    table: { caption: 'Refinement: the value should settle as the panels double', columns: ['Panels', 'Approximation', 'Change', 'Observed order'], rows: refinement.rows, footnote: refinement.footnote },
    plots: [areaPlot(f, a, b, { edges: edgesOf(a, b, n), nodes, connectNodes: rule === 'trapezoid' })],
  };
}

function runAdaptive(expr: Expr, inputs: NumericsInputs): NumericsResult {
  const f = (x: number): number => evalAt(expr, x);
  const { lower, upper } = limits(inputs);
  const tolerance = parseTolerance(inputs.tolerance);
  const run = adaptiveSimpson(f, lower.value, upper.value, tolerance);
  const exact = exactComparison(expr, lower.expr, upper.expr, run.value);
  const rows = capRows(
    run.panels.map((panel, index) => [String(index + 1), fmt(panel.a), fmt(panel.b), sci(panel.b - panel.a), fmt(panel.value), String(panel.depth)])
  );
  const notes = [
    'Each panel is accepted when Simpson’s rule on its halves agrees with the whole to within 15 × its share of the tolerance. Panels are small where f changes quickly and large where it is smooth.',
    ...exact.notes,
  ];
  if (run.depthLimited) notes.push('Some panels reached the depth limit before meeting their tolerance, so the error estimate may be optimistic near those panels. The integrand may have a singularity or a kink.');
  return {
    title: 'Adaptive Simpson',
    lines: [
      { label: 'Approximation', value: `≈ ${fmt(run.value)}`, tone: 'approx' },
      { label: 'Estimated error', value: `≈ ${sci(run.errorEstimate)}`, tone: 'approx' },
      ...exact.lines,
      { label: 'Panels used', value: String(run.panels.length), tone: 'info' },
      { label: 'Function evaluations', value: String(run.evaluations), tone: 'info' },
    ],
    steps: [
      `Start with Simpson’s rule on the whole interval [${fmt(lower.value)}, ${fmt(upper.value)}] and on its two halves.`,
      'If the two answers differ by more than 15 × tolerance, split the interval and repeat on each half with half the tolerance. Otherwise accept the halves, plus a Richardson correction of one fifteenth of the difference.',
    ],
    notes,
    table: { caption: 'Accepted panels', columns: ['#', 'Left', 'Right', 'Width', 'Contribution', 'Depth'], rows: rows.rows, footnote: rows.footnote },
    plots: [areaPlot(f, lower.value, upper.value, { edges: adaptiveEdges(run.panels) })],
  };
}

function runRomberg(expr: Expr, inputs: NumericsInputs): NumericsResult {
  const f = (x: number): number => evalAt(expr, x);
  const { lower, upper } = limits(inputs);
  const tolerance = parseTolerance(inputs.tolerance);
  const run = romberg(f, lower.value, upper.value, tolerance);
  const exact = exactComparison(expr, lower.expr, upper.expr, run.value);
  const columns = Math.min(run.table.length, 6);
  const table: ResultTable = {
    caption: 'Romberg table: column j has had j Richardson steps',
    columns: ['Panels', ...Array.from({ length: columns }, (_, j) => `R(k,${j})`)],
    rows: run.table.map((row, k) => [String(2 ** k), ...Array.from({ length: columns }, (_, j) => (j < row.length ? fmt(row[j]) : ''))]),
    footnote: run.table.length > 0 && run.table[run.table.length - 1].length > columns ? `Columns beyond R(k,${columns - 1}) are used but not shown.` : undefined,
  };
  return {
    title: 'Romberg integration',
    lines: [
      { label: 'Approximation', value: `≈ ${fmt(run.value)}`, tone: 'approx' },
      { label: 'Estimated error', value: `≈ ${sci(run.errorEstimate)}`, tone: 'approx' },
      ...exact.lines,
      { label: 'Status', value: run.converged ? 'Reached the tolerance' : 'Stopped at the level limit without reaching the tolerance', tone: 'info' },
      { label: 'Function evaluations', value: String(run.evaluations), tone: 'info' },
    ],
    steps: [
      'Column 0 holds trapezoid estimates with 1, 2, 4, 8, … panels.',
      'Each later column removes the leading error term of the one before it: R(k,j) = R(k,j−1) + (R(k,j−1) − R(k−1,j−1)) / (4ʲ − 1). Column 1 is Simpson’s rule, column 2 is Boole’s rule.',
      'The diagonal R(k,k) is the best estimate. The change along the diagonal is the error estimate.',
    ],
    notes: ['Romberg integration is very accurate for smooth functions, and its error estimate is only meaningful when f is smooth on the whole interval.', ...exact.notes],
    table,
    plots: [areaPlot(f, lower.value, upper.value, { edges: [] })],
  };
}

export function runNumerics(operation: NumericsOperation, inputs: NumericsInputs): NumericsResult {
  const expr = parseFunction(inputs.f);
  switch (operation) {
    case 'bisection':
    case 'newton':
    case 'secant':
      return runRoot(operation, expr, inputs);
    case 'trapezoid':
    case 'simpson':
      return runFixed(operation, expr, inputs);
    case 'adaptive':
      return runAdaptive(expr, inputs);
    case 'romberg':
      return runRomberg(expr, inputs);
  }
}
