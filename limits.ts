import { computeLimit } from '@/calculus/limits';
import { parseExpression, type Expr } from '@/calculus/expr';
import { formatApprox, formatExpr } from '@/calculus/format';
import { simplify } from '@/calculus/simplify';
import { evaluationGrid, WINDOW } from './grid';
import { toCalculusSource, type TermFunction } from './term';

export type LimitEstimate =
  /**
   * `reliable` is false when the values approach their limit too slowly (each decade of n removes less than half of
   * the remaining change, as for 1/ln n). The value is then only the latest term and the error is not a bound.
   */
  | { readonly kind: 'converges'; readonly value: number; readonly error: number; readonly reliable: boolean }
  | { readonly kind: 'diverges'; readonly sign: 1 | -1 }
  /** The values keep moving. When the even and odd terms each settle, their two limits are given. */
  | { readonly kind: 'oscillates'; readonly even: number | null; readonly odd: number | null; readonly spread: number }
  | { readonly kind: 'unclear'; readonly reason: string };


interface Window {
  readonly from: number;
  readonly values: readonly number[];
  readonly mean: number;
  readonly spread: number;
  readonly signChanges: number;
}

function windowAt(a: TermFunction, start: number, n: number): Window {
  const from = Math.max(n, start);
  const values = Array.from({ length: WINDOW }, (_, i) => a(from + i));
  const finite = values.filter((value) => Number.isFinite(value));
  const mean = finite.length === values.length ? values.reduce((total, value) => total + value, 0) / values.length : Number.NaN;
  const spread = finite.length === values.length ? Math.max(...values) - Math.min(...values) : Number.NaN;
  let signChanges = 0;
  let previousSign = 0;
  for (let i = 1; i < values.length; i += 1) {
    const sign = Math.sign(values[i] - values[i - 1]);
    if (sign !== 0 && previousSign !== 0 && sign !== previousSign) signChanges += 1;
    if (sign !== 0) previousSign = sign;
  }
  return { from, values, mean, spread, signChanges };
}

const average = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0) / values.length;
const spreadOf = (values: readonly number[]): number => Math.max(...values) - Math.min(...values);

/**
 * Numerical evidence about the limit of a(n) as n grows, from windows of ten consecutive terms near
 * n = 10, 100, ..., 10^6. This is evidence, not a proof: a sequence that grows extremely slowly,
 * such as ln(ln n), can look convergent, and one that wanders slowly can look unclear.
 */
export function estimateLimit(a: TermFunction, start: number): LimitEstimate {
  const top = Math.max(1e6, start);
  const topValues = Array.from({ length: WINDOW }, (_, i) => a(top + i));
  if (topValues.every((value) => value === Infinity)) return { kind: 'diverges', sign: 1 };
  if (topValues.every((value) => value === -Infinity)) return { kind: 'diverges', sign: -1 };
  if (topValues.some((value) => value === Infinity || value === -Infinity) && topValues.every((value) => !Number.isNaN(value))) {
    return { kind: 'oscillates', even: null, odd: null, spread: Infinity };
  }

  const grid = evaluationGrid(a, start);
  if (grid.length === 0) return { kind: 'unclear', reason: 'the formula is undefined or too large to evaluate for large n' };
  const windows = grid.map((n) => windowAt(a, start, n));

  const end = windows[windows.length - 1];
  const earlier = windows[windows.length - 3];
  const scale = 1 + Math.abs(end.mean);

  if (end.signChanges >= 3 && end.spread > 1e-9 * scale && end.spread >= 0.5 * earlier.spread) {
    const evens = end.values.filter((_, i) => (end.from + i) % 2 === 0);
    const odds = end.values.filter((_, i) => (end.from + i) % 2 === 1);
    const settled = (values: readonly number[]) => spreadOf(values) <= 1e-6 * (1 + Math.abs(average(values)));
    const evenOk = settled(evens);
    const oddOk = settled(odds);
    return { kind: 'oscillates', even: evenOk && oddOk ? average(evens) : null, odd: evenOk && oddOk ? average(odds) : null, spread: end.spread };
  }

  const means = windows.map((window) => window.mean);
  const d = means.slice(1).map((value, i) => value - means[i]);
  const tiny = 1e-12 * scale;
  const [d2, d3, d4] = d.slice(-3);
  const m3 = means[means.length - 3];
  const m4 = means[means.length - 2];
  const m5 = means[means.length - 1];

  if (Math.abs(d4) <= tiny && Math.abs(d3) <= tiny) {
    return { kind: 'converges', value: m5, error: Math.abs(d4) + (Number.isFinite(end.spread) ? end.spread : 0), reliable: true };
  }

  const r3 = Math.abs(d2) > tiny ? Math.abs(d3) / Math.abs(d2) : 0;
  const r4 = Math.abs(d3) > tiny ? Math.abs(d4) / Math.abs(d3) : 0;
  const slowest = Math.max(r3, r4);
  if (slowest < 0.8) {
    const e1 = m4 - m3;
    const e2 = m5 - m4;
    if (slowest >= 0.5) return { kind: 'converges', value: m5, error: Math.abs(e2) / (1 - slowest), reliable: false };
    const denominator = e2 - e1;
    if (Math.abs(denominator) > tiny) {
      const extrapolated = m5 - (e2 * e2) / denominator;
      if (Number.isFinite(extrapolated) && Math.abs(extrapolated - m5) <= 10 * Math.abs(e2)) {
        return { kind: 'converges', value: extrapolated, error: Math.max(Math.abs(extrapolated - m5), 1e-15 * scale), reliable: true };
      }
    }
    return { kind: 'converges', value: m5, error: Math.abs(e2) + (Number.isFinite(end.spread) ? end.spread : 0), reliable: true };
  }

  if (Math.sign(d4) === Math.sign(d3) && Math.abs(d4) >= 0.8 * Math.abs(d3)) return { kind: 'diverges', sign: d4 > 0 ? 1 : -1 };
  return { kind: 'unclear', reason: 'the values neither settle nor grow in a steady way' };
}

export type ExactLimit =
  | { readonly kind: 'finite'; readonly text: string; readonly approx: number; readonly exact: boolean }
  | { readonly kind: 'infinite'; readonly sign: 1 | -1 };

/**
 * Asks the Calculus engine for the limit of the formula as n → ∞, treating n as a real variable.
 * Only results that carry over to the sequence are returned: a finite limit or an infinite one.
 * "Does not exist" is never returned, because a sequence such as sin(πn) can converge when the real function does not.
 * Only results the engine derived symbolically are kept (its numerical fallback is not used), and a result is
 * dropped if the terms do not move towards it.
 */
export function exactLimit(source: string, a: TermFunction): ExactLimit | null {
  const calculusSource = toCalculusSource(source);
  if (calculusSource === null) return null;
  // A negative base raised to n only makes sense for whole n, so a real-variable limit says nothing about the sequence.
  if (/\(\s*[-−]/.test(source) && source.includes('^')) return null;
  let expr: Expr;
  try {
    expr = parseExpression(calculusSource);
  } catch {
    return null;
  }
  try {
    const result = computeLimit(expr, { kind: 'infinity', sign: 1 }, 'both');
    const value = result.value;
    if (result.verdict === 'exists' && value?.kind === 'finite' && value.exact) {
      const near = Math.abs(a(1e3) - value.approx);
      const far = Math.abs(a(1e6) - value.approx);
      if (!(far <= near || far <= 1e-9 * (1 + Math.abs(value.approx)))) return null;
      return { kind: 'finite', text: value.expr ? formatExpr(simplify(value.expr)) : formatApprox(value.approx), approx: value.approx, exact: value.exact };
    }
    if (result.verdict === 'infinite' && value?.kind === 'infinite' && value.exact) {
      if (!(Math.abs(a(1e6)) >= Math.abs(a(1e3)))) return null;
      return { kind: 'infinite', sign: value.sign };
    }
  } catch {
    return null;
  }
  return null;
}

