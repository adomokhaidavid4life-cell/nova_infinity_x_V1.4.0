import { describe, expect, it } from 'vitest';
import { estimateLimit, exactLimit, type LimitEstimate } from './limits';
import { compileTerm } from './term';

const estimate = (source: string, start = 1): LimitEstimate => estimateLimit(compileTerm(source), start);

function expectConverges(source: string, limit: number, tolerance: number, start = 1): void {
  const result = estimate(source, start);
  expect(result.kind).toBe('converges');
  if (result.kind === 'converges') {
    expect(Math.abs(result.value - limit)).toBeLessThan(tolerance);
    expect(result.error).toBeGreaterThanOrEqual(0);
  }
}

describe('numerical limit estimates', () => {
  it.each([
    ['1/n', 0, 1e-7],
    ['n/(n+1)', 1, 1e-7],
    ['(1+1/n)^n', Math.E, 1e-6],
    ['n^(1/n)', 1, 1e-4],
    ['sqrt(n+1) - sqrt(n)', 0, 1e-6],
    ['(-1)^n/n', 0, 1e-6],
    ['(2n^2+1)/(n^2+3n)', 2, 1e-6],
    ['5', 5, 1e-12],
    ['sin(1/n)', 0, 1e-6],
    ['1/n^2', 0, 1e-8],
    ['(1+2/n)^n', Math.exp(2), 1e-5],
  ])('finds that %s tends to %f', (source, limit, tolerance) => {
    expectConverges(source, limit as number, tolerance as number);
  });

  it('copes with terms that overflow for large n, such as factorials', () => {
    expectConverges('n!/n^n', 0, 1e-10);
    expectConverges('2^n/n!', 0, 1e-10);
    expectConverges('1/n!', 0, 1e-10);
  });

  it('finds divergence to infinity of either sign', () => {
    expect(estimate('n')).toEqual({ kind: 'diverges', sign: 1 });
    expect(estimate('-n^2')).toEqual({ kind: 'diverges', sign: -1 });
    expect(estimate('ln(n)')).toEqual({ kind: 'diverges', sign: 1 });
    expect(estimate('sqrt(n)')).toEqual({ kind: 'diverges', sign: 1 });
    expect(estimate('2^n')).toEqual({ kind: 'diverges', sign: 1 });
    expect(estimate('n^2 - n')).toEqual({ kind: 'diverges', sign: 1 });
  });

  it('separates the limits of the even and odd terms of an oscillating sequence', () => {
    const result = estimate('(-1)^n');
    expect(result.kind).toBe('oscillates');
    if (result.kind === 'oscillates') {
      expect(result.even).toBeCloseTo(1, 6);
      expect(result.odd).toBeCloseTo(-1, 6);
    }
    const shifted = estimate('(-1)^n', 2);
    if (shifted.kind === 'oscillates') expect(shifted.even).toBeCloseTo(1, 6);
  });

  it('reports other oscillation without claiming two limits', () => {
    const result = estimate('sin(n)');
    expect(result.kind).toBe('oscillates');
    if (result.kind === 'oscillates') {
      expect(result.even).toBeNull();
      expect(result.spread).toBeGreaterThan(0.1);
    }
    expect(estimate('(-2)^n').kind).toBe('oscillates');
    expect(estimate('(-1)^n + 1/n').kind).toBe('oscillates');
  });

  it('flags convergence that is too slow to estimate rather than quoting a misleading error bar', () => {
    for (const source of ['1/ln(n)', '1/ln(ln(n))']) {
      const result = estimate(source, 3);
      expect(result.kind).toBe('converges');
      if (result.kind === 'converges') expect(result.reliable).toBe(false);
    }
  });

  it('quotes an error bar that covers the true error for every well-behaved case', () => {
    const cases: [string, number][] = [
      ['1/n', 0], ['n/(n+1)', 1], ['(1+1/n)^n', Math.E], ['n^(1/n)', 1], ['sqrt(n+1) - sqrt(n)', 0], ['(2n^2+1)/(n^2+3n)', 2],
      ['(1+2/n)^n', Math.exp(2)], ['ln(n)/n', 0], ['atan(n)', Math.PI / 2], ['1+1/sqrt(n)', 1], ['n/2^n', 0],
    ];
    for (const [source, truth] of cases) {
      const result = estimate(source);
      expect(result.kind).toBe('converges');
      if (result.kind === 'converges') {
        expect(result.reliable).toBe(true);
        expect(Math.abs(result.value - truth)).toBeLessThanOrEqual(result.error);
      }
    }
  });

  it('says so when the formula is undefined', () => {
    const result = estimate('ln(-n)');
    expect(result.kind).toBe('unclear');
  });

  it('honours the starting index', () => {
    expectConverges('1/(n-4)', 0, 1e-6, 5);
  });
});

describe('symbolic limits of formulas in n', () => {
  const exact = (source: string) => exactLimit(source, compileTerm(source));

  it('finds exact finite limits', () => {
    expect(exact('n/(n+1)')).toMatchObject({ kind: 'finite', text: '1', exact: true });
    expect(exact('(2n^2+1)/(n^2+3n)')).toMatchObject({ kind: 'finite', text: '2' });
  });

  it('does not pass a numerical estimate off as an exact limit', () => {
    const result = exact('(1+1/n)^n');
    if (result !== null) expect(result).toMatchObject({ kind: 'finite', exact: true });
  });

  it('finds infinite limits', () => {
    expect(exact('n^2')).toEqual({ kind: 'infinite', sign: 1 });
  });

  it('returns nothing for formulas the Calculus engine cannot read, such as factorials', () => {
    expect(exact('n!/n^n')).toBeNull();
  });

  it('never reports "does not exist", because the sequence may still converge', () => {
    expect(exact('sin(pi*n)')).toBeNull();
    expect(exact('(-1)^n')).toBeNull();
  });
});
