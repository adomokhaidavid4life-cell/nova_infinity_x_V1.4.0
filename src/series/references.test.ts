import { describe, expect, it } from 'vitest';
import { analyzeSeries } from './analysis';
import { estimateSum } from './estimate';
import { REFERENCE_SUMS, UNSUMMABLE_REFERENCES } from './references';
import { compileTerm } from './term';

function summarize(source: string, start: number) {
  const a = compileTerm(source);
  const analysis = analyzeSeries(source, a, start);
  return { analysis, sum: estimateSum(a, start, analysis) };
}

describe('series sums against mpmath references', () => {
  it.each(REFERENCE_SUMS.map((row) => [...row]))('sums %s from n = %d to the reference value', (source, start, reference) => {
    const { analysis, sum } = summarize(source as string, start as number);
    expect(analysis.verdict.startsWith('converges')).toBe(true);
    expect(sum.kind).toBe('sum');
    if (sum.kind === 'sum') {
      const truth = reference as number;
      const actual = Math.abs(sum.value - truth);
      // The quoted error bar must cover the true error, and the sum must be accurate to at least 6 significant digits.
      expect(actual).toBeLessThanOrEqual(Math.max(sum.error, 1e-15 * Math.abs(truth)) * 1.0001);
      expect(actual).toBeLessThan(1e-6 * Math.max(1, Math.abs(truth)));
    }
  });

  it.each(UNSUMMABLE_REFERENCES.map((row) => [...row]))('declines to quote a sum for %s from n = %d, which converges too slowly', (source, start, reference) => {
    const { analysis, sum } = summarize(source as string, start as number);
    expect(analysis.verdict).toBe('converges');
    expect(sum.kind).toBe('partial');
    if (sum.kind === 'partial') expect(Math.abs(sum.value - (reference as number))).toBeGreaterThan(1e-4);
  });

  it('covers the variety of series that matter: convergence of every kind and size', () => {
    expect(REFERENCE_SUMS.length).toBeGreaterThanOrEqual(40);
    expect(REFERENCE_SUMS.some(([source]) => source.includes('(-1)'))).toBe(true);
    expect(REFERENCE_SUMS.some(([source]) => source.includes('!'))).toBe(true);
    expect(REFERENCE_SUMS.some(([source]) => source.includes('ln'))).toBe(true);
  });
});
