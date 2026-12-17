import { describe, expect, it } from 'vitest';
import { analyzeSeries } from './analysis';
import { estimateSum, type SumEstimate } from './estimate';
import { compileTerm, factorialOf } from './term';

const APERY = 1.2020569031595942;
const CATALAN = 0.915965594177219;

function estimate(source: string, start: number): SumEstimate {
  const a = compileTerm(source);
  return estimateSum(a, start, analyzeSeries(source, a, start));
}

function expectSum(source: string, start: number, truth: number, tolerance: number): void {
  const result = estimate(source, start);
  expect(result.kind).toBe('sum');
  if (result.kind === 'sum') {
    expect(Math.abs(result.value - truth)).toBeLessThan(tolerance);
    // The quoted error must cover the actual error.
    expect(Math.abs(result.value - truth)).toBeLessThanOrEqual(Math.max(result.error, 1e-15 * Math.abs(truth)) * 1.0001);
  }
}

describe('sums of geometric-type series', () => {
  it('uses the closed form', () => {
    expectSum('1/2^n', 0, 2, 1e-13);
    expectSum('3/4^n', 0, 4, 1e-13);
    expectSum('(2/3)^n', 1, 2, 1e-13);
    expectSum('(-1/2)^n', 0, 2 / 3, 1e-13);
    expect(estimate('3/4^n', 0)).toMatchObject({ kind: 'sum' });
  });

  it('adds terms directly when the ratio settles below 1', () => {
    expectSum('n/2^n', 1, 2, 1e-13);
    expectSum('n^2/2^n', 1, 6, 1e-12);
    expectSum('1/n!', 0, Math.E, 1e-13);
    expectSum('1/n!', 1, Math.E - 1, 1e-13);
    expectSum('2^n/n!', 0, Math.exp(2), 1e-12);
    expectSum('n/3^n', 1, 3 / 4, 1e-13);
  });

  it('sums factorial terms that would overflow, without producing NaN', () => {
    const a = (n: number) => 1 / factorialOf(n);
    expect(a(200)).toBe(0);
    expectSum('n!/n^n', 1, 1.8798538621752585, 1e-12);
  });
});

describe('sums of power-law series', () => {
  it('finds zeta values and rational telescoping sums', () => {
    expectSum('1/n^2', 1, Math.PI ** 2 / 6, 1e-12);
    expectSum('1/n^3', 1, APERY, 1e-12);
    expectSum('1/n^4', 1, Math.PI ** 4 / 90, 1e-12);
    expectSum('1/(n(n+1))', 1, 1, 1e-12);
    expectSum('1/(n^2+1)', 1, (Math.PI / Math.tanh(Math.PI) - 1) / 2, 1e-11);
    expectSum('1/(4n^2-1)', 1, 0.5, 1e-12);
    expectSum('1/n^1.5', 1, 2.612375348685488, 1e-8);
  });
});

describe('sums of alternating series', () => {
  it('accelerates the classic conditionally convergent series', () => {
    expectSum('(-1)^(n+1)/n', 1, Math.LN2, 1e-12);
    expectSum('(-1)^n/(2n+1)', 0, Math.PI / 4, 1e-12);
    expectSum('(-1)^(n+1)/n^2', 1, Math.PI ** 2 / 12, 1e-12);
    expectSum('(-1)^n/(2n+1)^2', 0, CATALAN, 1e-12);
    expectSum('(-1)^(n+1)/sqrt(n)', 1, 0.6048986434216305, 1e-9);
    expectSum('(-1)^(n+1)/n^3', 1, (3 * APERY) / 4, 1e-12);
  });
});

describe('sums of mixed-sign absolutely convergent series', () => {
  it('bounds the tail instead of guessing', () => {
    const result = estimate('sin(n)/n^2', 1);
    expect(result.kind).toBe('sum');
    if (result.kind === 'sum') {
      // The true sum is the Clausen value Cl₂(1) = 1.01395913236077.
      expect(result.error).toBeGreaterThan(0);
      expect(result.error).toBeLessThan(1e-5);
      expect(Math.abs(result.value - 1.01395913236077)).toBeLessThanOrEqual(result.error);
    }
  });
});

describe('regression: sums checked against mpmath at 25 digits', () => {
  it('sums p-series with fractional exponents', () => {
    expectSum('1/n^1.2', 1, 5.591582441177752, 1e-8);
    expectSum('1/(n*sqrt(n+1))', 1, 2.184009470267852, 1e-9);
    expectSum('1/n^2+1/2^n', 1, Math.PI ** 2 / 6 + 1, 1e-12);
  });

  it('sums terms with a logarithmic factor', () => {
    expectSum('1/(n^2*ln(n+1))', 1, 1.8820397458823508, 1e-8);
    expectSum('ln(n)/n^3', 2, 0.19812624288563685, 1e-10);
    expectSum('atan(n)/n^2', 1, 1.6072819433166443, 1e-11);
    expectSum('tanh(n)/n^2', 1, 1.3969397161924033, 1e-11);
  });

  it('sums alternating series whose terms shrink very slowly', () => {
    expectSum('(-1)^(n+1)/ln(n+1)', 1, 0.9242998972229388, 1e-9);
    expectSum('(-1)^n*n/(n^2+1)', 1, -0.26961050270800896, 1e-10);
  });

  it('quotes an error bar that covers rounding when the ratio is close to 1', () => {
    expectSum('n*(0.95)^n', 1, 380, 1e-10);
    expectSum('(0.9)^n', 0, 10, 1e-12);
    expectSum('0.99^n', 0, 100, 1e-11);
  });
});

describe('series whose sum cannot be pinned down', () => {
  it('returns only a partial sum for an extremely slowly convergent series', () => {
    const result = estimate('1/(n*ln(n)^2)', 2);
    expect(result.kind).toBe('partial');
    // The true sum is about 2.0658 for the cube; the partial sum to 1e6 terms is visibly short of it.
    const cube = estimate('1/(n*ln(n)^3)', 2);
    expect(cube.kind).toBe('partial');
    if (cube.kind === 'partial') expect(Math.abs(cube.value - 2.065828587127255)).toBeGreaterThan(1e-3);
  });
});
