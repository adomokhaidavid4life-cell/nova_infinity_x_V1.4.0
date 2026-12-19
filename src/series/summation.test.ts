import { describe, expect, it } from 'vitest';
import { factorialOf } from './term';
import { CompensatedSum, cvzAlternating, gaussLegendre, integralToInfinity, sumRange, sumUntilNegligible, sumWithEulerMaclaurin } from './summation';

const APERY = 1.2020569031595942;

describe('compensated summation', () => {
  it('keeps the rounding error of a long sum tiny', () => {
    const naive = Array.from({ length: 1_000_000 }, () => 0.1).reduce((a, b) => a + b, 0);
    const exact = sumRange(() => 0.1, 1, 1_000_000);
    expect(Math.abs(exact - 100000)).toBeLessThan(1e-9);
    expect(Math.abs(exact - 100000)).toBeLessThan(Math.abs(naive - 100000));
  });

  it('refuses a sum containing a non-finite term', () => {
    expect(sumRange((n) => (n === 3 ? Infinity : 1), 1, 5)).toBeNaN();
    const total = new CompensatedSum();
    total.add(1e16);
    total.add(1);
    total.add(-1e16);
    expect(total.value).toBe(1);
  });
});

describe('Gauss–Legendre quadrature', () => {
  it('has the known 2-point nodes and integrates polynomials exactly', () => {
    const two = gaussLegendre(2);
    expect(two.nodes[1]).toBeCloseTo(1 / Math.sqrt(3), 14);
    expect(two.weights[0]).toBeCloseTo(1, 14);
    const sixteen = gaussLegendre(16);
    expect(sixteen.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(2, 13);
    const integral = sixteen.nodes.reduce((total, node, i) => total + sixteen.weights[i] * node ** 10, 0);
    expect(integral).toBeCloseTo(2 / 11, 13);
  });
});

describe('integral to infinity', () => {
  it('integrates power-law and exponential decay', () => {
    expect(integralToInfinity((x) => 1 / (x * x), 1)).toBeCloseTo(1, 10);
    expect(integralToInfinity((x) => Math.exp(-x), 0.5)).toBeCloseTo(Math.exp(-0.5), 12);
    expect(integralToInfinity((x) => x ** -1.5, 4)).toBeCloseTo(1, 6);
  });

  it('gives up when the integrand does not decay fast enough to estimate the remainder', () => {
    expect(integralToInfinity((x) => 1 / x, 1)).toBeNull();
  });
});

describe('Euler–Maclaurin sums', () => {
  it('sums 1/n^2 to pi^2/6', () => {
    const result = sumWithEulerMaclaurin((x) => 1 / (x * x), 1);
    expect(Math.abs((result?.value ?? 0) - Math.PI ** 2 / 6)).toBeLessThan(1e-13);
    expect(result?.error).toBeLessThan(1e-12);
  });

  it('sums 1/n^3 to Apery’s constant', () => {
    expect(Math.abs((sumWithEulerMaclaurin((x) => x ** -3, 1)?.value ?? 0) - APERY)).toBeLessThan(1e-13);
  });

  it('sums a slowly decaying term, 1/n^1.5, to zeta(1.5)', () => {
    expect(Math.abs((sumWithEulerMaclaurin((x) => x ** -1.5, 1)?.value ?? 0) - 2.612375348685488)).toBeLessThan(1e-9);
  });

  it('sums 1/(n^2+1) to (pi coth(pi) - 1)/2', () => {
    const exact = (Math.PI / Math.tanh(Math.PI) - 1) / 2;
    expect(Math.abs((sumWithEulerMaclaurin((x) => 1 / (x * x + 1), 1)?.value ?? 0) - exact)).toBeLessThan(1e-12);
  });

  it('starts from any index', () => {
    expect(Math.abs((sumWithEulerMaclaurin((x) => 1 / (x * x), 5)?.value ?? 0) - (Math.PI ** 2 / 6 - 1 - 1 / 4 - 1 / 9 - 1 / 16))).toBeLessThan(1e-13);
  });

  it('returns null for a divergent harmonic-type term', () => {
    expect(sumWithEulerMaclaurin((x) => 1 / x, 1)).toBeNull();
  });
});

describe('Cohen–Villegas–Zagier acceleration', () => {
  it('sums the alternating harmonic series to ln 2', () => {
    expect(Math.abs(cvzAlternating((k) => 1 / (k + 1), 30) - Math.LN2)).toBeLessThan(1e-14);
  });

  it('sums the Leibniz series to pi/4', () => {
    expect(Math.abs(cvzAlternating((k) => 1 / (2 * k + 1), 30) - Math.PI / 4)).toBeLessThan(1e-14);
  });

  it('sums alternating 1/n^2 to pi^2/12', () => {
    expect(Math.abs(cvzAlternating((k) => 1 / (k + 1) ** 2, 30) - Math.PI ** 2 / 12)).toBeLessThan(1e-14);
  });
});

describe('direct summation of fast-decaying terms', () => {
  it('sums a geometric series until the terms are negligible', () => {
    const result = sumUntilNegligible((n) => 0.5 ** n, 1, 1000);
    expect(result?.value).toBeCloseTo(1, 14);
    expect(result?.settled).toBe(true);
  });

  it('sums 1/n! to e - 1, including terms beyond 170! where n! overflows to infinity', () => {
    const result = sumUntilNegligible((n) => 1 / factorialOf(n), 1, 500);
    expect(result?.value).toBeCloseTo(Math.E - 1, 14);
    expect(result?.settled).toBe(true);
  });

  it('reports a series that is still not settled at the term limit', () => {
    expect(sumUntilNegligible((n) => 1 / n, 1, 1000)?.settled).toBe(false);
  });

  it('returns null when a term is not finite', () => {
    expect(sumUntilNegligible((n) => (n === 4 ? Number.NaN : 1 / n ** 2), 1, 100)).toBeNull();
  });
});
