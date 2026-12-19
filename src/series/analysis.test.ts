import { describe, expect, it } from 'vitest';
import { analyzeSeries, signPattern, type SeriesVerdict } from './analysis';
import { compileTerm } from './term';

const analyse = (source: string, start = 1) => analyzeSeries(source, compileTerm(source), start);
const verdictOf = (source: string, start = 1): SeriesVerdict => analyse(source, start).verdict;

describe('sign patterns', () => {
  const pattern = (source: string, start = 1) => signPattern(compileTerm(source), start);
  it('recognises positive, negative, alternating, mixed and zero terms', () => {
    expect(pattern('1/n^2')).toBe('positive');
    expect(pattern('-1/n^2')).toBe('negative');
    expect(pattern('(-1)^n/n')).toBe('alternating');
    expect(pattern('sin(n)/n^2')).toBe('mixed');
    expect(pattern('0')).toBe('zero');
  });
});

describe('series that converge', () => {
  it.each([
    ['1/n^2', 1],
    ['1/n^3', 1],
    ['1/n^1.5', 1],
    ['1/(n^2+1)', 1],
    ['1/(n(n+1))', 1],
    ['1/n^4', 1],
    ['1/2^n', 0],
    ['3/4^n', 0],
    ['(2/3)^n', 1],
    ['n/2^n', 1],
    ['n^2/3^n', 1],
    ['1/n!', 0],
    ['2^n/n!', 0],
    ['n!/n^n', 1],
    ['1/(n^2+n+1)', 1],
    ['n/(n^3+1)', 1],
    ['(n/(2n+1))^n', 1],
    ['1/(n*ln(n)^2)', 2],
    ['1/n^1.01', 1],
  ])('finds that %s converges', (source, start) => {
    expect(['converges', 'converges-absolutely']).toContain(verdictOf(source as string, start as number));
  });

  it('finds absolute convergence when the signs vary', () => {
    expect(verdictOf('sin(n)/n^2')).toBe('converges-absolutely');
    expect(verdictOf('(-1)^n/n^2')).toBe('converges-absolutely');
    expect(verdictOf('(-1)^n/2^n', 0)).toBe('converges-absolutely');
    expect(verdictOf('cos(n)/n^3')).toBe('converges-absolutely');
  });

  it('finds conditional convergence of the alternating harmonic and Leibniz series', () => {
    expect(verdictOf('(-1)^(n+1)/n')).toBe('converges-conditionally');
    expect(verdictOf('(-1)^n/(2n+1)', 0)).toBe('converges-conditionally');
    expect(verdictOf('(-1)^n/sqrt(n)')).toBe('converges-conditionally');
  });
});

describe('series with logarithmic factors', () => {
  it('decides them by comparison when the fitted exponent stays clear of 1', () => {
    expect(verdictOf('1/(n^2*ln(n+1))')).toBe('converges');
    expect(verdictOf('ln(n)/n^3', 2)).toBe('converges');
    expect(verdictOf('ln(n)/sqrt(n)', 2)).toBe('diverges');
  });

  it('uses the exact limit of |aₙ| for alternating series with a slowly shrinking size', () => {
    expect(verdictOf('(-1)^(n+1)/ln(n+1)')).toBe('converges-conditionally');
  });

  it('settles the borderline cases with the integral test, not with a guess', () => {
    expect(verdictOf('1/(n*ln(n))', 2)).toBe('diverges');
    expect(verdictOf('1/(n*ln(n)^3)', 2)).toBe('converges');
  });
});

describe('series that diverge', () => {
  it.each([
    ['1/n', 1],
    ['1/sqrt(n)', 1],
    ['1/n^0.5', 1],
    ['n/(n+1)', 1],
    ['2^n', 0],
    ['n', 1],
    ['(-1)^n', 0],
    ['1', 1],
    ['(3/2)^n', 0],
    ['(1+1/n)^n', 1],
    ['n!', 0],
    ['1/ln(n)', 2],
    ['1/(n*ln(n))', 2],
    ['1/(2n-1)', 1],
    ['(n+1)/n^2', 1],
  ])('finds that %s diverges', (source, start) => {
    expect(verdictOf(source as string, start as number)).toBe('diverges');
  });
});

describe('what the tests report', () => {
  it('uses the nth-term test alone when the terms do not tend to 0', () => {
    const result = analyse('n/(n+1)');
    expect(result.tests).toHaveLength(1);
    expect(result.tests[0].name).toBe('nth-term test');
    expect(result.tests[0].rigor).toBe('exact');
    expect(result.tests[0].detail).toContain('tend to 1');
  });

  it('detects a geometric series and its ratio', () => {
    const result = analyse('3/4^n', 0);
    expect(result.geometric?.ratio).toBeCloseTo(0.25, 12);
    expect(result.geometric?.first).toBe(3);
    expect(result.tests.map((test) => test.name)).toContain('Geometric series');
  });

  it('reports the limit of the ratio and the exponent when they settle', () => {
    expect(analyse('n/2^n').ratio).toBeCloseTo(0.5, 4);
    expect(analyse('n!/n^n').ratio).toBeCloseTo(1 / Math.E, 2);
    expect(analyse('n^2/3^n').ratio).toBeCloseTo(1 / 3, 4);
    expect(analyse('1/n^2').exponent).toBeCloseTo(2, 2);
    expect(analyse('1/n^3').exponent).toBeCloseTo(3, 2);
  });

  it('says the ratio test is inconclusive for a p-series and falls through to comparison', () => {
    const names = analyse('1/n^2').tests.map((test) => `${test.name}:${test.verdict}`);
    expect(names).toContain('Ratio test:inconclusive');
    expect(names).toContain('Comparison with 1/nᵖ:converges');
  });

  it('uses the integral test when comparison is too close to call', () => {
    const result = analyse('1/n');
    expect(result.tests.find((test) => test.name === 'Integral test')?.verdict).toBe('diverges');
  });

  it('is honest when a series cannot be settled', () => {
    const result = analyse('sin(n)/n');
    expect(['unresolved', 'converges', 'converges-conditionally']).toContain(result.verdict);
    expect(verdictOf('sin(n)')).toBe('diverges');
  });

  it('never claims divergence from slow shrinkage alone for sin(n)/ln(n)', () => {
    expect(verdictOf('sin(n)/ln(n)', 2)).not.toBe('diverges');
  });

  it('treats all-zero terms as converging to zero', () => {
    expect(verdictOf('0')).toBe('converges');
  });
});
