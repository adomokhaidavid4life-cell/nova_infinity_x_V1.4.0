import type { ResultLine } from '@/algebra/result';
import { evalAt } from '@/calculus/evaluate';
import { formatNumber } from '@/math/format';
import type { PlotPoint, PlotSpec, ResultTable } from '@/plot/types';
import { analyzeSeries, type SeriesAnalysis, type SeriesVerdict } from './analysis';
import { SeriesError } from './errors';
import { estimateSum } from './estimate';
import { estimateLimit, exactLimit } from './limits';
import { identify } from './identify';
import { parseNumber, parseRecurrence, parseWhole } from './parse';
import { cobwebPlot, partialSumsPlot, termsPlot } from './plots';
import { runRecurrence } from './recurrence';
import { CompensatedSum } from './summation';
import { compileTerm, type TermFunction } from './term';
import type { SeriesInputs, SeriesOperation, SeriesResult } from './types';

const SCAN = 2000;
const PLOT_TERMS = 60;
const CHECKPOINTS = [100, 1000, 10_000, 100_000, 1_000_000];

const fmt = (value: number): string => (Number.isNaN(value) ? 'undefined' : value === Infinity ? '∞' : value === -Infinity ? '−∞' : formatNumber(value));
const sci = (value: number): string => (value === 0 ? '0' : value.toExponential(2));

function readCommon(inputs: SeriesInputs): { start: number; count: number } {
  return {
    start: parseWhole(inputs.start, 'The starting index', 0, 10_000),
    count: parseWhole(inputs.count, 'The number of terms to list', 1, PLOT_TERMS),
  };
}

function requireDefined(a: TermFunction, start: number, count: number): void {
  for (let n = start; n <= start + count + 1; n += 1) {
    const value = a(n);
    if (!Number.isFinite(value)) throw new SeriesError(`The formula is not defined at n = ${n} (it gives ${Number.isNaN(value) ? 'no number' : value > 0 ? '+∞' : '−∞'}). Change the starting index or the formula.`);
  }
}

function termRows(a: TermFunction, start: number, count: number): PlotPoint[] {
  return Array.from({ length: count }, (_, i) => ({ x: start + i, y: a(start + i) }));
}

/* ---------- sequence ---------- */

function monotonicity(a: TermFunction, start: number): string {
  let up = true;
  let down = true;
  let strictUp = true;
  let strictDown = true;
  let min = Infinity;
  let max = -Infinity;
  for (let n = start; n < start + SCAN; n += 1) {
    const here = a(n);
    const diff = a(n + 1) - here;
    const noise = 1e-15 * (1 + Math.abs(here));
    if (diff < -noise) up = false;
    if (diff > noise) down = false;
    if (diff <= noise) strictUp = false;
    if (diff >= -noise) strictDown = false;
    min = Math.min(min, here);
    max = Math.max(max, here);
  }
  const checked = `for the first ${SCAN} terms`;
  const range = `${fmt(min)} ≤ aₙ ≤ ${fmt(max)} ${checked}`;
  if (up && down) return `Constant. ${range}`;
  if (strictUp) return `Strictly increasing ${checked}. ${range}`;
  if (strictDown) return `Strictly decreasing ${checked}. ${range}`;
  if (up) return `Non-decreasing ${checked}. ${range}`;
  if (down) return `Non-increasing ${checked}. ${range}`;
  return `Not monotonic ${checked}. ${range}`;
}

function runSequence(inputs: SeriesInputs): SeriesResult {
  const { start, count } = readCommon(inputs);
  const a = compileTerm(inputs.term);
  requireDefined(a, start, count);

  const lines: ResultLine[] = [];
  const notes: string[] = ['Numerical limit estimates come from evaluating the formula at large n. They are evidence, not a proof.'];
  const exact = exactLimit(inputs.term, a);
  const estimate = estimateLimit(a, start);
  let limitForPlot: number | null = null;

  if (exact?.kind === 'finite') {
    lines.push({ label: 'Limit (symbolic engine)', value: `aₙ → ${exact.text}`, tone: 'exact' });
    limitForPlot = exact.approx;
  } else if (exact?.kind === 'infinite') {
    lines.push({ label: 'Limit (symbolic engine)', value: `aₙ → ${exact.sign > 0 ? '+∞' : '−∞'}, so the sequence diverges`, tone: 'exact' });
  } else if (estimate.kind === 'converges' && estimate.reliable) {
    lines.push({ label: 'Limit (numerical estimate)', value: `aₙ → ${fmt(estimate.value)}, within about ${sci(estimate.error)}`, tone: 'approx' });
    limitForPlot = estimate.value;
    const closed = identify(estimate.value, estimate.error);
    if (closed) lines.push({ label: 'Matches', value: `${closed.text} (numerical match, not a proof)`, tone: 'approx' });
  } else if (estimate.kind === 'converges') {
    lines.push({ label: 'Limit', value: 'The terms appear to converge, but too slowly for a numerical estimate to be trusted.', tone: 'info' });
    notes.push(`The latest value computed was about ${fmt(estimate.value)}. Sequences like 1/ln n approach their limit so slowly that no estimate from finite n can be relied on.`);
  } else if (estimate.kind === 'diverges') {
    lines.push({ label: 'Behaviour', value: `The terms grow without bound towards ${estimate.sign > 0 ? '+∞' : '−∞'}, so there is no limit`, tone: 'info' });
  } else if (estimate.kind === 'oscillates') {
    lines.push({
      label: 'Behaviour',
      value:
        estimate.even !== null && estimate.odd !== null
          ? `The terms do not settle. The even-numbered terms approach ${fmt(estimate.even)} and the odd-numbered terms approach ${fmt(estimate.odd)}, so there is no limit`
          : 'The terms keep varying and do not settle, so there is no limit',
      tone: 'info',
    });
  } else {
    lines.push({ label: 'Limit', value: `Could not be decided numerically: ${estimate.reason}.`, tone: 'info' });
  }
  lines.push({ label: 'Shape', value: monotonicity(a, start), tone: 'info' });

  const rows = Array.from({ length: count }, (_, i) => {
    const n = start + i;
    return [String(n), fmt(a(n)), fmt(a(n + 1) - a(n))];
  });
  return {
    title: 'Sequence',
    lines,
    steps: [
      `List the terms aₙ from n = ${start}.`,
      'Ask the Calculus engine for the limit as n → ∞. It treats n as a real variable, so it is only trusted for finite and infinite limits it derives symbolically.',
      'Otherwise evaluate aₙ in windows of ten consecutive terms near n = 10, 100, …, 10⁶, and study how the values settle.',
    ],
    notes,
    table: { caption: 'Terms', columns: ['n', 'aₙ', 'aₙ₊₁ − aₙ'], rows },
    plots: [termsPlot(termRows(a, start, PLOT_TERMS), limitForPlot)],
  };
}

/* ---------- series ---------- */

const VERDICT_TEXT: Record<SeriesVerdict, string> = {
  'converges-absolutely': 'Converges absolutely',
  'converges-conditionally': 'Converges conditionally (Σ|aₙ| diverges)',
  converges: 'Converges',
  diverges: 'Diverges',
  unresolved: 'Could not be decided with these tests',
};

function partialSumRows(a: TermFunction, start: number, count: number): { rows: string[][]; plotPoints: PlotPoint[] } {
  const last = Math.max(start + count - 1, start + PLOT_TERMS - 1);
  const wanted = new Set<number>(CHECKPOINTS.filter((n) => n > start + count - 1));
  const needed = wanted.size > 0 ? Math.max(last, ...wanted) : last;
  const total = new CompensatedSum();
  const rows: string[][] = [];
  const plotPoints: PlotPoint[] = [];
  for (let n = start; n <= needed; n += 1) {
    const term = a(n);
    total.add(term);
    if (n <= start + count - 1 || wanted.has(n)) rows.push([String(n), fmt(term), fmt(total.value)]);
    if (n <= start + PLOT_TERMS - 1) plotPoints.push({ x: n, y: total.value });
    if (!Number.isFinite(total.value)) break;
  }
  return { rows, plotPoints };
}

function describeAnalysis(analysis: SeriesAnalysis): { steps: string[]; notes: string[] } {
  const steps = analysis.tests.map((test) => `${test.name}: ${test.detail}`);
  const notes = ['The tests apply standard theorems. Where a step says estimated or checked numerically, it rests on evaluating the terms at large n, which is evidence rather than proof.'];
  if (analysis.verdict === 'unresolved') notes.push('None of the tests available here settled this series. That does not mean the question has no answer, only that these tests did not decide it.');
  if (analysis.verdict === 'converges' && analysis.signs === 'alternating') notes.push('Absolute convergence was not settled: only convergence of the alternating series was established.');
  return { steps, notes };
}

function runSeriesOperation(inputs: SeriesInputs): SeriesResult {
  const { start, count } = readCommon(inputs);
  const a = compileTerm(inputs.term);
  requireDefined(a, start, count);
  const analysis = analyzeSeries(inputs.term, a, start);
  const { steps, notes } = describeAnalysis(analysis);
  const lines: ResultLine[] = [{ label: 'Verdict', value: VERDICT_TEXT[analysis.verdict], tone: 'info' }];
  const converges = analysis.verdict.startsWith('converges');
  let sumForPlot: number | null = null;

  if (converges) {
    const sum = estimateSum(a, start, analysis);
    if (sum.kind === 'sum') {
      sumForPlot = sum.value;
      lines.push({ label: 'Sum', value: `Σ aₙ ≈ ${fmt(sum.value)}`, tone: 'approx' });
      lines.push({ label: 'Estimated error', value: `≈ ${sci(sum.error)}`, tone: 'approx' });
      const closed = identify(sum.value, sum.error);
      if (closed) lines.push({ label: 'Matches', value: `${closed.text} (numerical match, not a proof)`, tone: 'approx' });
      steps.push(`Sum estimated by ${sum.method}.`);
    } else {
      lines.push({ label: 'Partial sum only', value: `Sum of the first ${sum.lastIndex - start + 1} terms ≈ ${fmt(sum.value)}`, tone: 'approx' });
      notes.push('The series converges, but this one approaches its sum too slowly for the sum to be estimated reliably here. The partial sum shown is not close to the true sum.');
    }
  } else if (analysis.verdict === 'diverges' && analysis.signs !== 'alternating') {
    notes.push('The partial sums below grow without settling.');
  }

  const { rows, plotPoints } = partialSumRows(a, start, count);
  const table: ResultTable = { caption: 'Terms and partial sums', columns: ['n', 'aₙ', 'Sₙ (partial sum)'], rows };
  const plots: PlotSpec[] = [partialSumsPlot(plotPoints, sumForPlot), termsPlot(termRows(a, start, PLOT_TERMS), 0, 'aₙ')];
  return { title: 'Series', lines, steps, notes, table, plots };
}

/* ---------- recurrence ---------- */

function runRecurrenceOperation(inputs: SeriesInputs): SeriesResult {
  const { start, count } = readCommon(inputs);
  const expr = parseRecurrence(inputs.recurrence);
  const x0 = parseNumber(inputs.initial, 'the first term');
  const run = runRecurrence(expr, x0);
  const f = (x: number): number => evalAt(expr, x);
  const lines: ResultLine[] = [];
  const notes: string[] = [];
  const outcome = run.outcome;

  switch (outcome.kind) {
    case 'converges': {
      lines.push({ label: outcome.slow ? 'Outcome (slow convergence)' : 'Outcome', value: `Converges to ${fmt(outcome.limit)}${outcome.slow ? ' very slowly' : ` after about ${outcome.steps} steps`}`, tone: 'approx' });
      const closed = identify(outcome.limit, 1e-13);
      if (closed && !outcome.slow) lines.push({ label: 'Matches', value: `${closed.text} (numerical match, not a proof)`, tone: 'approx' });
      if (outcome.slow) notes.push('The step size is tiny but still shrinking slowly after 5000 iterations. This is typical of a neutral fixed point, where |f′| = 1.');
      break;
    }
    case 'diverges':
      lines.push({ label: 'Outcome', value: `Diverges: the terms grow without bound${outcome.sign === 0 ? '' : outcome.sign > 0 ? ' towards +∞' : ' towards −∞'}`, tone: 'info' });
      break;
    case 'cycles':
      lines.push({ label: 'Outcome', value: `Settles into a cycle of period ${outcome.period}: ${outcome.cycle.map((value) => fmt(value)).join(' → ')} → …`, tone: 'approx' });
      break;
    case 'bounded':
      lines.push({ label: 'Outcome', value: 'Stays bounded but neither converges nor falls into a short cycle (the behaviour looks chaotic)', tone: 'info' });
      break;
    case 'undefined':
      lines.push({ label: 'Outcome', value: `The rule leaves its domain at step ${outcome.step}, where f gives no real number`, tone: 'info' });
      break;
  }
  if (run.derivativeText !== null) lines.push({ label: 'Derivative', value: `f′(x) = ${run.derivativeText}`, tone: 'exact' });
  else notes.push('The symbolic engine could not differentiate f, so f′ was approximated numerically.');
  run.fixedPoints.forEach((point, index) => {
    const closed = identify(point.x, 1e-12);
    const showClosed = closed !== null && closed.text !== fmt(point.x);
    lines.push({
      label: `Fixed point ${index + 1}`,
      value: `x ≈ ${fmt(point.x)}${showClosed ? ` = ${closed.text}` : ''}, ${point.stability}, f′ ≈ ${fmt(point.slope)}`,
      tone: 'approx',
    });
  });
  if (run.fixedPoints.length === 0) lines.push({ label: 'Fixed points', value: 'None found in the window searched', tone: 'info' });
  notes.push('A fixed point L satisfies f(L) = L. If |f′(L)| < 1 the iteration is pulled towards L from nearby starts; if |f′(L)| > 1 it is pushed away. Fixed points are searched for in a window around the orbit, so ones far outside it can be missed.');

  // List the requested number of terms even after the orbit has settled, since the sequence itself carries on.
  const terms: number[] = [x0];
  while (terms.length < PLOT_TERMS + 1) {
    const next = f(terms[terms.length - 1]);
    if (!Number.isFinite(next) || Math.abs(next) > 1e100) break;
    terms.push(next);
  }
  const rows = terms.slice(0, count).map((here, i) => [String(start + i), fmt(here), terms[i + 1] === undefined ? '—' : fmt(terms[i + 1] - here)]);
  const limit = outcome.kind === 'converges' ? outcome.limit : null;
  const points: PlotPoint[] = terms.slice(0, PLOT_TERMS).map((value, i) => ({ x: start + i, y: value }));
  return {
    title: 'Recurrence',
    lines,
    steps: [
      `Start from the first term ${fmt(x0)} (at n = ${start}) and repeat aₙ₊₁ = f(aₙ).`,
      'A fixed point of f is a value where f(L) = L. If the iteration converges, its limit must be one.',
      'In the cobweb diagram each step goes vertically to the curve y = f(x) and horizontally to the line y = x.',
    ],
    notes,
    table: { caption: 'Terms', columns: ['n', 'aₙ', 'aₙ₊₁ − aₙ'], rows },
    plots: [cobwebPlot(f, run.orbit, run.fixedPoints), termsPlot(points, limit)],
  };
}

export function runSeries(operation: SeriesOperation, inputs: SeriesInputs): SeriesResult {
  switch (operation) {
    case 'sequence':
      return runSequence(inputs);
    case 'series':
      return runSeriesOperation(inputs);
    case 'recurrence':
      return runRecurrenceOperation(inputs);
  }
}
