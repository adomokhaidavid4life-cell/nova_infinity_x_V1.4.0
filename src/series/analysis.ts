import { pointTarget } from '@/calculus/bounds';
import { computeImproper } from '@/calculus/improper';
import { neg, num, parseExpression, type Expr } from '@/calculus/expr';
import { evaluationGrid, WINDOW } from './grid';
import { estimateLimit, exactLimit } from './limits';
import { compileTerm, toCalculusSource, type TermFunction } from './term';

export type Verdict = 'converges' | 'diverges' | 'inconclusive';
export type Rigor = 'exact' | 'numerical';
export type SignPattern = 'positive' | 'negative' | 'alternating' | 'mixed' | 'zero';

export interface TestOutcome {
  readonly name: string;
  readonly verdict: Verdict | 'not applicable';
  readonly detail: string;
  readonly rigor: Rigor;
}

export type SeriesVerdict = 'converges-absolutely' | 'converges-conditionally' | 'converges' | 'diverges' | 'unresolved';

export interface GeometricInfo {
  readonly first: number;
  readonly ratio: number;
}

export interface SeriesAnalysis {
  readonly verdict: SeriesVerdict;
  readonly tests: readonly TestOutcome[];
  readonly signs: SignPattern;
  /** The limit of |a(n+1)/a(n)| when it settles, otherwise null. */
  readonly ratio: number | null;
  /** The exponent p when |a(n)| behaves like n^-p, otherwise null. */
  readonly exponent: number | null;
  readonly geometric: GeometricInfo | null;
}

const SCAN = 2000;

const fmt = (value: number): string => (Math.abs(value) >= 1e-4 && Math.abs(value) < 1e6 ? String(Number(value.toPrecision(6))) : value.toExponential(3));

/* ---------- helpers ---------- */

function windowMax(a: TermFunction, start: number, n: number): number {
  let max = 0;
  for (let i = 0; i < WINDOW; i += 1) {
    const value = Math.abs(a(Math.max(n, start) + i));
    if (!Number.isFinite(value)) return Number.NaN;
    max = Math.max(max, value);
  }
  return max;
}

/** Largest |a(n)| for n in [from, to), or NaN when a term is not finite. */
function blockMax(a: TermFunction, from: number, to: number): number {
  let max = 0;
  for (let n = from; n < to; n += 1) {
    const value = Math.abs(a(n));
    if (!Number.isFinite(value)) return Number.NaN;
    if (value > max) max = value;
  }
  return max;
}

export function signPattern(a: TermFunction, start: number): SignPattern {
  const samples: number[] = [];
  for (let n = start; n < start + 400; n += 1) samples.push(a(n));
  for (const grid of [1e3, 1e4, 1e5, 1e6]) for (let i = 0; i < WINDOW; i += 1) samples.push(a(Math.max(grid, start) + i));
  const consecutive = samples.slice(0, 400);
  const nonzero = samples.filter((value) => value !== 0 && Number.isFinite(value));
  if (nonzero.length === 0) return 'zero';
  if (nonzero.every((value) => value > 0)) return 'positive';
  if (nonzero.every((value) => value < 0)) return 'negative';
  const alternating = consecutive.slice(1).every((value, i) => Number.isFinite(value) && value !== 0 && consecutive[i] !== 0 && Math.sign(value) !== Math.sign(consecutive[i]));
  return alternating ? 'alternating' : 'mixed';
}

/** True when |a(n)| never increases from some n onwards, over a long stretch and at large n. */
function eventuallyDecreasing(abs: TermFunction, start: number): { decreasing: boolean; from: number } {
  let lastIncrease = start - 1;
  for (let n = start; n < start + SCAN; n += 1) {
    const here = abs(n);
    const next = abs(n + 1);
    if (!Number.isFinite(here) || !Number.isFinite(next)) return { decreasing: false, from: start };
    if (next > here * (1 + 1e-12)) lastIncrease = n;
  }
  const decreasingAtLarge = [1e3, 1e4, 1e5, 1e6].every((n) => abs(Math.max(n, start) + 1) <= abs(Math.max(n, start)) * (1 + 1e-12));
  return { decreasing: lastIncrease < start + SCAN * 0.75 && decreasingAtLarge, from: lastIncrease + 1 };
}

/** Removes a leading or trailing (-1)^n-style factor from a formula, so that |aₙ| can be handed to the Calculus engine. */
export function stripAlternatingFactor(source: string): string | null {
  const text = source.replace(/\s+/g, '').replace(/−/g, '-');
  const lead = /^\(-1\)\^(\([^()]*\)|n)/.exec(text);
  if (lead) {
    const rest = text.slice(lead[0].length);
    if (rest === '') return '1';
    if (rest[0] === '*' && rest.length > 1) return rest.slice(1);
    if (rest[0] === '/') return `1${rest}`;
    return null;
  }
  const trail = /^(.+)\*\(-1\)\^(\([^()]*\)|n)$/.exec(text);
  return trail ? trail[1] : null;
}

/* ---------- individual tests ---------- */

function nthTermTest(source: string, a: TermFunction, start: number): TestOutcome {
  const name = 'nth-term test';
  const exact = exactLimit(source, a);
  if (exact?.kind === 'finite' && Math.abs(exact.approx) > 1e-12) {
    return { name, verdict: 'diverges', detail: `The terms tend to ${exact.text}, not 0, so the series diverges.`, rigor: 'exact' };
  }
  if (exact?.kind === 'infinite') {
    return { name, verdict: 'diverges', detail: 'The terms grow without bound, so they do not tend to 0 and the series diverges.', rigor: 'exact' };
  }
  if (exact?.kind === 'finite') {
    return { name, verdict: 'inconclusive', detail: 'The terms tend to 0. That is necessary for convergence but does not prove it.', rigor: 'exact' };
  }

  const grid = evaluationGrid(a, start);
  if (grid.length === 0) return { name, verdict: 'inconclusive', detail: 'The terms could not be evaluated for large n.', rigor: 'numerical' };
  const maxima = grid.map((n) => windowMax(a, start, n));
  const m = maxima[maxima.length - 1];
  const early = maxima[maxima.length - 3];
  if (!maxima.every((value) => Number.isFinite(value))) return { name, verdict: 'inconclusive', detail: 'The terms could not be evaluated for large n.', rigor: 'numerical' };
  if (m >= 0.01 && m >= 0.9 * early && m >= 0.9 * maxima[0]) {
    return {
      name,
      verdict: 'diverges',
      detail: `The size of the terms does not shrink: |aₙ| is about ${fmt(m)} even for very large n. Terms that do not tend to 0 make the series diverge. (Numerical evidence.)`,
      rigor: 'numerical',
    };
  }
  if (m < 1e-3) return { name, verdict: 'inconclusive', detail: `The terms are already below ${fmt(Math.max(m, 1e-3))} for large n and appear to tend to 0. That does not settle convergence.`, rigor: 'numerical' };
  return { name, verdict: 'inconclusive', detail: 'The terms shrink, but too slowly to tell numerically whether they tend to 0.', rigor: 'numerical' };
}

function detectGeometric(a: TermFunction, start: number): GeometricInfo | null {
  const first = a(start);
  const second = a(start + 1);
  if (!Number.isFinite(first) || !Number.isFinite(second) || first === 0) return null;
  const ratio = second / first;
  if (!Number.isFinite(ratio) || ratio === 0) return null;
  for (let k = 1; k < 25; k += 1) {
    const current = a(start + k);
    const next = a(start + k + 1);
    if (!Number.isFinite(next) || current === 0) return null;
    if (Math.abs(next / current - ratio) > 1e-9 * Math.abs(ratio)) return null;
  }
  return { first, ratio };
}

function geometricTest(info: GeometricInfo | null): TestOutcome {
  const name = 'Geometric series';
  if (!info) return { name, verdict: 'not applicable', detail: 'The ratio of consecutive terms is not constant.', rigor: 'numerical' };
  const { ratio } = info;
  return Math.abs(ratio) < 1
    ? { name, verdict: 'converges', detail: `Each term is ${fmt(ratio)} times the one before, and |${fmt(ratio)}| < 1, so the series converges.`, rigor: 'numerical' }
    : { name, verdict: 'diverges', detail: `Each term is ${fmt(ratio)} times the one before, and |${fmt(ratio)}| ≥ 1, so the series diverges.`, rigor: 'numerical' };
}

interface RatioResult {
  readonly outcome: TestOutcome;
  readonly limit: number | null;
}

function ratioTest(a: TermFunction, start: number): RatioResult {
  const name = 'Ratio test';
  const grid = evaluationGrid(a, start, true);
  const values = grid.map((n) => Math.abs(a(n + 1) / a(n)));
  if (grid.length === 0 || !values.every((value) => Number.isFinite(value))) {
    return { outcome: { name, verdict: 'not applicable', detail: 'Some terms are zero or undefined, so the ratio of consecutive terms is not defined.', rigor: 'numerical' }, limit: null };
  }
  const raw = values[values.length - 1];
  const before = values[values.length - 2];
  if (Math.abs(raw - before) > 0.002 + 0.02 * Math.abs(raw - 1)) {
    return { outcome: { name, verdict: 'inconclusive', detail: 'The ratio |aₙ₊₁/aₙ| does not settle to a limit.', rigor: 'numerical' }, limit: null };
  }
  // The ratio usually approaches its limit like c/n, so Richardson extrapolation removes that error.
  const spacing = grid[grid.length - 1] / grid[grid.length - 2];
  const last = spacing > 1 ? raw + (raw - before) / (spacing - 1) : raw;
  if (last < 0.99) {
    return { outcome: { name, verdict: 'converges', detail: `|aₙ₊₁/aₙ| → about ${fmt(last)}, which is below 1, so the series converges absolutely. (Estimated from large n.)`, rigor: 'numerical' }, limit: last };
  }
  if (last > 1.01) {
    return { outcome: { name, verdict: 'diverges', detail: `|aₙ₊₁/aₙ| → about ${fmt(last)}, which is above 1, so the terms grow and the series diverges. (Estimated from large n.)`, rigor: 'numerical' }, limit: last };
  }
  return { outcome: { name, verdict: 'inconclusive', detail: `|aₙ₊₁/aₙ| is within 0.01 of 1 (it is about ${fmt(last)}), which is the case where the ratio test cannot decide.`, rigor: 'numerical' }, limit: last };
}

function rootTest(a: TermFunction, start: number): TestOutcome {
  const name = 'Root test';
  const grid = evaluationGrid(a, start, true).slice(-3);
  const values = grid.map((n) => Math.abs(a(n)) ** (1 / n));
  if (grid.length === 0 || !values.every((value) => Number.isFinite(value))) return { name, verdict: 'not applicable', detail: 'The nth root of |aₙ| could not be evaluated.', rigor: 'numerical' };
  const last = values[values.length - 1];
  if (Math.abs(last - values[values.length - 2]) > 0.002 + 0.02 * Math.abs(last - 1)) return { name, verdict: 'inconclusive', detail: 'The nth root of |aₙ| does not settle to a limit.', rigor: 'numerical' };
  if (last < 0.99) return { name, verdict: 'converges', detail: `|aₙ|^(1/n) → about ${fmt(last)}, below 1, so the series converges absolutely. (Estimated from large n.)`, rigor: 'numerical' };
  if (last > 1.01) return { name, verdict: 'diverges', detail: `|aₙ|^(1/n) → about ${fmt(last)}, above 1, so the series diverges. (Estimated from large n.)`, rigor: 'numerical' };
  return { name, verdict: 'inconclusive', detail: '|aₙ|^(1/n) is within 0.01 of 1, where the root test cannot decide.', rigor: 'numerical' };
}

interface PowerResult {
  readonly outcome: TestOutcome;
  readonly exponent: number | null;
}

/**
 * Fits the envelope of |a(n)| as C·n^-p, using the largest term in [N, 2N) and in [2N, 4N) at three scales N.
 * Using the largest term makes it work for terms that change sign, such as sin(n)/n². The limit comparison test
 * is applied only when p is steady across the scales; a logarithmic factor makes p drift, and then it is skipped.
 */
function powerLawTest(a: TermFunction, start: number): PowerResult {
  const name = 'Comparison with 1/nᵖ';
  const estimates = [1e4, 4e4, 1.6e5].map((n) => {
    const base = Math.max(n, start);
    const here = blockMax(a, base, 2 * base);
    const there = blockMax(a, 2 * base, 4 * base);
    return here > 0 && there > 0 ? -Math.log2(there / here) : Number.NaN;
  });
  if (!estimates.every((value) => Number.isFinite(value))) {
    return { outcome: { name, verdict: 'not applicable', detail: 'The terms do not decay like a power of n.', rigor: 'numerical' }, exponent: null };
  }
  const [p1, p2, p3] = estimates;
  const steady = Math.abs(p3 - p2) <= 0.005 && Math.abs(p2 - p1) <= 0.01;
  if (!steady) {
    // A logarithmic factor makes the fitted exponent drift slowly. If it stays well clear of 1 on one side while
    // drifting only a little, the comparison is still safe: n^-p (ln n)^k is below n^-(1+δ) once p > 1 + δ.
    const drift = Math.abs(p3 - p1);
    if (drift <= 0.15 && Math.min(p1, p2, p3) >= 1.3) {
      return { outcome: { name, verdict: 'converges', detail: `|aₙ| is bounded by about C/n^p with p ≈ ${p3.toFixed(2)} > 1 (the fitted exponent drifts slightly, as it does when a logarithm is involved), so by comparison with the p-series the series converges absolutely. (Estimated from large n.)`, rigor: 'numerical' }, exponent: p3 };
    }
    if (drift <= 0.15 && Math.max(p1, p2, p3) <= 0.8) {
      return { outcome: { name, verdict: 'diverges', detail: `|aₙ| is at least about C/n^p with p ≈ ${p3.toFixed(2)} < 1 (the fitted exponent drifts slightly, as it does when a logarithm is involved), so Σ|aₙ| diverges by comparison with the p-series. (Estimated from large n.)`, rigor: 'numerical' }, exponent: null };
    }
    return { outcome: { name, verdict: 'inconclusive', detail: 'The terms do not follow a steady power of n (a logarithm may be involved), so comparison with 1/nᵖ cannot decide.', rigor: 'numerical' }, exponent: null };
  }
  if (p3 >= 1.1) {
    return { outcome: { name, verdict: 'converges', detail: `|aₙ| is bounded by about C/n^p with p ≈ ${p3.toFixed(3)} > 1, so by comparison with the p-series the series converges absolutely. (Exponent estimated from large n.)`, rigor: 'numerical' }, exponent: p3 };
  }
  if (p3 <= 0.9) {
    return { outcome: { name, verdict: 'diverges', detail: `|aₙ| behaves like C/n^p with p ≈ ${p3.toFixed(3)} ≤ 1, so by limit comparison with the p-series Σ|aₙ| diverges. (Exponent estimated from large n.)`, rigor: 'numerical' }, exponent: p3 };
  }
  return { outcome: { name, verdict: 'inconclusive', detail: `|aₙ| behaves like C/n^p with p ≈ ${p3.toFixed(3)}, too close to 1 to decide by comparison.`, rigor: 'numerical' }, exponent: p3 };
}

function integralTest(source: string, a: TermFunction, start: number, signs: SignPattern): TestOutcome {
  const name = 'Integral test';
  let working = source;
  if (signs === 'alternating') {
    const stripped = stripAlternatingFactor(source);
    if (stripped === null) return { name, verdict: 'not applicable', detail: 'The alternating sign could not be separated from the formula, so |aₙ| cannot be handed to the Calculus engine.', rigor: 'exact' };
    working = stripped;
  } else if (signs === 'mixed') {
    return { name, verdict: 'not applicable', detail: 'The terms change sign irregularly, so there is no positive decreasing sequence to test.', rigor: 'exact' };
  }
  const calculusSource = toCalculusSource(working);
  if (calculusSource === null) return { name, verdict: 'not applicable', detail: 'The Calculus engine cannot read this formula (for example it contains a factorial).', rigor: 'exact' };
  const abs = (n: number) => Math.abs(a(n));
  const shape = eventuallyDecreasing(abs, start);
  if (!shape.decreasing) return { name, verdict: 'not applicable', detail: 'The terms are not (eventually) decreasing in size, which the integral test needs.', rigor: 'numerical' };
  try {
    let expr: Expr = parseExpression(calculusSource);
    const probe = compileTerm(working)(Math.max(start, shape.from));
    if (signs === 'negative' || probe < 0) expr = neg(expr);
    const result = computeImproper(expr, pointTarget(num(shape.from)), { kind: 'infinity', sign: 1 });
    if (result.verdict === 'convergent') {
      return { name, verdict: 'converges', detail: `The integral of |aₙ| from ${shape.from} to ∞ converges, and |aₙ| is decreasing (checked numerically), so the series converges absolutely.`, rigor: 'exact' };
    }
    if (result.verdict === 'divergent') {
      return { name, verdict: 'diverges', detail: `The integral of |aₙ| from ${shape.from} to ∞ diverges, and |aₙ| is decreasing (checked numerically), so Σ|aₙ| diverges.`, rigor: 'exact' };
    }
  } catch {
    // fall through to the inconclusive result below
  }
  return { name, verdict: 'inconclusive', detail: 'The Calculus engine could not settle the improper integral of the terms.', rigor: 'exact' };
}

/** If n·|aₙ| is not shrinking, |aₙ| ≥ c/n eventually and Σ|aₙ| diverges by comparison with the harmonic series. */
function harmonicComparison(a: TermFunction, start: number): TestOutcome {
  const name = 'Comparison with 1/n';
  const u = [1e4, 1e5, 1e6].map((n) => Math.max(n, start) * Math.abs(a(Math.max(n, start))));
  if (!u.every((value) => Number.isFinite(value))) return { name, verdict: 'not applicable', detail: 'The terms could not be evaluated for large n.', rigor: 'numerical' };
  if (u[2] > 0 && u[2] >= 0.9999 * u[1] && u[1] >= 0.9995 * u[0]) {
    return { name, verdict: 'diverges', detail: `n·|aₙ| does not decrease (it is about ${fmt(u[2])} for large n), so |aₙ| stays above a constant multiple of 1/n and Σ|aₙ| diverges by comparison with the harmonic series. (Numerical evidence.)`, rigor: 'numerical' };
  }
  return { name, verdict: 'inconclusive', detail: 'n·|aₙ| decreases, so comparison with the harmonic series cannot show divergence.', rigor: 'numerical' };
}

function alternatingTest(source: string, a: TermFunction, start: number): TestOutcome {
  const name = 'Alternating series test';
  const abs = (n: number) => Math.abs(a(n));
  const shape = eventuallyDecreasing(abs, start);
  const stripped = stripAlternatingFactor(source);
  const limit = stripped === null ? null : exactLimit(stripped, abs);
  let tendsToZero: boolean | null = null;
  let rigor: Rigor = 'numerical';
  if (limit?.kind === 'finite') {
    tendsToZero = Math.abs(limit.approx) < 1e-12;
    rigor = 'exact';
  } else if (limit?.kind === 'infinite') {
    tendsToZero = false;
    rigor = 'exact';
  }
  if (tendsToZero === null) {
    const estimate = estimateLimit(abs, start);
    if (estimate.kind === 'converges') tendsToZero = Math.abs(estimate.value) <= Math.max(estimate.error, 1e-6);
  }
  if (shape.decreasing && tendsToZero) {
    return { name, verdict: 'converges', detail: `The signs alternate, |aₙ| decreases${shape.from > start ? ` from n = ${shape.from}` : ''} and tends to 0, so the series converges. (Decrease checked numerically.)`, rigor };
  }
  return {
    name,
    verdict: 'inconclusive',
    detail: !shape.decreasing ? 'The signs alternate, but |aₙ| is not steadily decreasing, so the alternating series test cannot be applied.' : 'The signs alternate, but it is not clear that |aₙ| tends to 0.',
    rigor: 'numerical',
  };
}

/* ---------- putting it together ---------- */

export function analyzeSeries(source: string, a: TermFunction, start: number): SeriesAnalysis {
  const signs = signPattern(a, start);
  const tests: TestOutcome[] = [];
  const empty = { ratio: null, exponent: null, geometric: null } as const;

  if (signs === 'zero') {
    return { verdict: 'converges', tests: [{ name: 'Zero terms', verdict: 'converges', detail: 'Every term is zero, so the sum is 0.', rigor: 'exact' }], signs, ...empty };
  }

  const nth = nthTermTest(source, a, start);
  tests.push(nth);
  if (nth.verdict === 'diverges') return { verdict: 'diverges', tests, signs, ...empty };

  const geometricInfo = detectGeometric(a, start);
  const ratio = ratioTest(a, start);
  const absoluteTests: TestOutcome[] = [geometricTest(geometricInfo), ratio.outcome];
  const decided = () => absoluteTests.some((test) => test.verdict === 'converges' || test.verdict === 'diverges');
  const sameSign = signs === 'positive' || signs === 'negative';

  if (!decided()) absoluteTests.push(rootTest(a, start));
  let power: PowerResult | null = null;
  if (!decided()) {
    power = powerLawTest(a, start);
    absoluteTests.push(power.outcome);
  }
  if (!decided()) absoluteTests.push(integralTest(source, a, start, signs));
  if (!decided() && (sameSign || signs === 'alternating')) absoluteTests.push(harmonicComparison(a, start));
  tests.push(...absoluteTests.filter((test) => test.verdict !== 'not applicable'));

  const definitive = absoluteTests.find((test) => test.verdict === 'converges' || test.verdict === 'diverges');
  const absolute: Verdict = definitive ? (definitive.verdict as Verdict) : 'inconclusive';
  const info = { ratio: ratio.limit, exponent: (power ?? powerLawTest(a, start)).exponent, geometric: geometricInfo };

  if (sameSign) return { verdict: absolute === 'converges' ? 'converges' : absolute === 'diverges' ? 'diverges' : 'unresolved', tests, signs, ...info };
  if (absolute === 'converges') return { verdict: 'converges-absolutely', tests, signs, ...info };

  if (signs === 'alternating') {
    const alternating = alternatingTest(source, a, start);
    tests.push(alternating);
    if (alternating.verdict === 'converges') return { verdict: absolute === 'diverges' ? 'converges-conditionally' : 'converges', tests, signs, ...info };
  }
  return { verdict: 'unresolved', tests, signs, ...info };
}
