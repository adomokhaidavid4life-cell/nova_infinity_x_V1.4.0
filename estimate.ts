import type { SeriesAnalysis } from './analysis';
import { CompensatedSum, cvzAlternating, sumRange, sumUntilNegligible, sumWithEulerMaclaurin } from './summation';
import type { TermFunction } from './term';

export type SumEstimate =
  | {
      readonly kind: 'sum';
      readonly value: number;
      /** A practical estimate of how far `value` may be from the true sum. */
      readonly error: number;
      readonly method: string;
    }
  /** The series converges but its sum could not be pinned down; this is only a partial sum. */
  | { readonly kind: 'partial'; readonly value: number; readonly lastIndex: number };

const MAX_DIRECT_TERMS = 5_000_000;
const PARTIAL_TERMS = 1_000_000;

function blockMax(a: TermFunction, from: number, to: number): number {
  let max = 0;
  for (let n = from; n < to; n += 1) max = Math.max(max, Math.abs(a(n)));
  return max;
}

function alternatingSum(a: TermFunction, start: number): SumEstimate | null {
  const sign = Math.sign(a(start));
  const b = (k: number) => Math.abs(a(start + k));
  const fine = sign * cvzAlternating(b, 30);
  const coarse = sign * cvzAlternating(b, 24);
  const checkTerms = 50_000;
  const partial = sumRange(a, start, start + checkTerms);
  const bound = Math.abs(a(start + checkTerms + 1));
  const consistent = Math.abs(fine - coarse) <= 1e-9 * (1 + Math.abs(fine));
  const insideBound = Math.abs(fine - partial) <= 1.0001 * bound + 1e-12 * (1 + Math.abs(fine));
  if (!Number.isFinite(fine) || !consistent || !insideBound) return null;
  return {
    kind: 'sum',
    value: fine,
    error: Math.max(Math.abs(fine - coarse), 1e-13 * (1 + Math.abs(fine))),
    method: 'Cohen–Villegas–Zagier acceleration of the alternating series, checked against the alternating-series error bound',
  };
}

/**
 * Estimates the sum of a series that has been judged convergent, using the method that suits how it converges.
 * Returns a partial sum when none of the methods can be trusted.
 */
export function estimateSum(a: TermFunction, start: number, analysis: SeriesAnalysis): SumEstimate {
  if (analysis.geometric && Math.abs(analysis.geometric.ratio) < 1) {
    const { first, ratio } = analysis.geometric;
    const value = first / (1 - ratio);
    // Rounding in the ratio is amplified by 1 / (1 - |ratio|) in the sum.
    const error = 8 * Number.EPSILON * Math.abs(value) * (1 + 1 / (1 - Math.abs(ratio)));
    return { kind: 'sum', value, error, method: `geometric series formula: first term ÷ (1 − ratio), with ratio ${Number(ratio.toPrecision(10))}` };
  }

  if (analysis.ratio !== null && analysis.ratio < 0.99) {
    const direct = sumUntilNegligible(a, start, MAX_DIRECT_TERMS);
    if (direct?.settled) {
      const rho = analysis.ratio;
      return {
        kind: 'sum',
        value: direct.value,
        // Besides the tail, the rounding of each term is amplified by about 1 / (1 - ρ) when the terms decay slowly.
        error: Math.abs(direct.last) * (rho / (1 - rho)) + 8 * Number.EPSILON * Math.abs(direct.value) * (1 + 1 / (1 - rho)),
        method: `adding terms until they are negligible (${direct.terms} terms), with compensated summation`,
      };
    }
  }

  if (analysis.signs === 'alternating') {
    const accelerated = alternatingSum(a, start);
    if (accelerated) return accelerated;
  }

  const sameSign = analysis.signs === 'positive' || analysis.signs === 'negative';
  if (sameSign && analysis.exponent !== null && analysis.exponent >= 1.1) {
    const tail = sumWithEulerMaclaurin(a, start);
    if (tail && tail.error <= 1e-7 * Math.max(1, Math.abs(tail.value))) {
      return { kind: 'sum', value: tail.value, error: tail.error, method: 'adding the first terms and replacing the tail by an integral with Euler–Maclaurin corrections' };
    }
  }

  const last = start + PARTIAL_TERMS - 1;
  const total = new CompensatedSum();
  for (let n = start; n <= last; n += 1) total.add(a(n));
  const value = total.value;
  if (!Number.isFinite(value)) return { kind: 'partial', value, lastIndex: last };

  if (analysis.signs === 'alternating') {
    const bound = Math.abs(a(last + 1));
    const midpoint = value + (a(last + 1)) / 2;
    return { kind: 'sum', value: midpoint, error: bound / 2, method: `the partial sum to n = ${last} plus half the next term; for alternating terms that decrease, the true sum lies within half a term of this` };
  }
  if (analysis.exponent !== null && analysis.exponent > 1.05) {
    const p = analysis.exponent;
    const tailBound = (blockMax(a, last + 1, 2 * (last + 1)) * (last + 1)) / (p - 1);
    return { kind: 'sum', value, error: tailBound, method: `the partial sum to n = ${last}, with the tail bounded using the estimated decay exponent p ≈ ${p.toFixed(3)}` };
  }
  return { kind: 'partial', value, lastIndex: last };
}
