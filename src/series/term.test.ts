import { describe, expect, it } from 'vitest';
import { SeriesError } from './errors';
import { compileTerm, factorialOf, toCalculusSource } from './term';

const at = (source: string, n: number) => compileTerm(source)(n);

describe('term parser', () => {
  it('reads powers, quotients and sums with the usual precedence', () => {
    expect(at('1/n^2', 3)).toBeCloseTo(1 / 9, 14);
    expect(at('n^2 + 2n + 1', 4)).toBe(25);
    expect(at('-2^2', 0)).toBe(-4);
    expect(at('2^3^2', 0)).toBe(512);
    expect(at('2^-n', 3)).toBe(0.125);
    expect(at('(n+1)/(n+2)', 1)).toBeCloseTo(2 / 3, 14);
  });

  it('treats implicit multiplication like explicit multiplication, left to right', () => {
    expect(at('2n', 5)).toBe(10);
    expect(at('n(n+1)', 4)).toBe(20);
    expect(at('(n+1)(n+2)', 1)).toBe(6);
    expect(at('1/2n', 4)).toBe(2);
    expect(at('1/(2n)', 4)).toBe(0.125);
    expect(at('3 sin(n)', 1)).toBeCloseTo(3 * Math.sin(1), 14);
  });

  it('supports factorials, alternating signs and constants', () => {
    expect(at('n!', 5)).toBe(120);
    expect(at('2^n / n!', 4)).toBeCloseTo(16 / 24, 14);
    expect(at('(n+1)!/n!', 7)).toBe(8);
    expect(at('(-1)^n', 5)).toBe(-1);
    expect(at('(-1)^n / (2n+1)', 2)).toBeCloseTo(0.2, 14);
    expect(at('e^n', 0)).toBe(1);
    expect(at('n pi', 2)).toBeCloseTo(2 * Math.PI, 14);
    expect(at('π', 0)).toBeCloseTo(Math.PI, 14);
  });

  it('reads function names without confusing them with the variable', () => {
    expect(at('ln(n)', Math.E)).toBeCloseTo(1, 14);
    expect(at('log(n)', Math.E)).toBeCloseTo(1, 14);
    expect(at('sqrt(n)', 9)).toBe(3);
    expect(at('√n', 16)).toBeCloseTo(4, 14);
    expect(at('exp(n)', 0)).toBe(1);
    expect(at('tanh(n)', 0)).toBe(0);
    expect(at('atan(n)', 1)).toBeCloseTo(Math.PI / 4, 14);
    expect(at('nsin(n)', 2)).toBeCloseTo(2 * Math.sin(2), 14);
    expect(at('abs(-n)', 3)).toBe(3);
  });

  it('gives NaN or infinity outside a function’s domain instead of throwing', () => {
    expect(Number.isNaN(at('ln(n)', -1))).toBe(true);
    expect(at('ln(n)', 0)).toBe(Number.NEGATIVE_INFINITY);
    expect(Number.isNaN(at('(-8)^(n/3)', 1))).toBe(true);
    expect(at('1/n', 0)).toBe(Infinity);
    expect(Number.isNaN(at('n!', 2.5))).toBe(true);
    expect(at('n!', 171)).toBe(Infinity);
  });

  it('reports mistakes in plain words', () => {
    expect(() => compileTerm('')).toThrow(SeriesError);
    expect(() => compileTerm('k^2')).toThrow(/Use n as the variable/);
    expect(() => compileTerm('(n+1')).toThrow(/not closed/);
    expect(() => compileTerm('sin n')).toThrow(/brackets after sin/);
    expect(() => compileTerm('n +')).toThrow(/incomplete/);
    expect(() => compileTerm('n $ 2')).toThrow(/not understood/);
    expect(() => compileTerm('n)')).toThrow(/could not be read/);
    expect(() => compileTerm('x', 'n')).toThrow(/Use n/);
    expect(compileTerm('x^2', 'x')(3)).toBe(9);
  });

  it('computes factorials exactly up to 170', () => {
    expect(factorialOf(0)).toBe(1);
    expect(factorialOf(10)).toBe(3628800);
    expect(factorialOf(170)).toBeGreaterThan(7e306);
    expect(factorialOf(-1)).toBeNaN();
  });

  it('rewrites n as x for the Calculus engine without touching function names', () => {
    expect(toCalculusSource('n^2 + sin(n)')).toBe('x^2+sin(x)');
    expect(toCalculusSource('ln(n)/n')).toBe('ln(x)/x');
    expect(toCalculusSource('(-1)^n / atan(n)')).toBe('(-1)^x/atan(x)');
    expect(toCalculusSource('n!')).toBeNull();
  });
});
