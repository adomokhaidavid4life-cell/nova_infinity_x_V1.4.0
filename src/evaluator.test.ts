import { describe, expect, it } from 'vitest';
import { evaluate } from './evaluator';
import { MathError } from './errors';

const deg = { angle: 'deg' as const };
const rad = { angle: 'rad' as const };

describe('arithmetic', () => {
  it('respects operator precedence', () => {
    expect(evaluate('2+3*4', deg)).toBe(14);
    expect(evaluate('(2+3)*4', deg)).toBe(20);
    expect(evaluate('10-4-3', deg)).toBe(3);
    expect(evaluate('12/4/3', deg)).toBe(1);
  });

  it('handles powers with the expected associativity and sign rules', () => {
    expect(evaluate('-2^2', deg)).toBe(-4);
    expect(evaluate('2^3^2', deg)).toBe(512);
    expect(evaluate('2^-1', deg)).toBe(0.5);
    expect(evaluate('(-8)^3', deg)).toBe(-512);
  });

  it('supports implicit multiplication', () => {
    expect(evaluate('2(3+4)', deg)).toBe(14);
    expect(evaluate('3 4', deg)).toBe(12);
    expect(evaluate('2pi', rad)).toBeCloseTo(2 * Math.PI);
  });

  it('supports percentages and factorials', () => {
    expect(evaluate('50%', deg)).toBe(0.5);
    expect(evaluate('5!', deg)).toBe(120);
    expect(evaluate('0!', deg)).toBe(1);
    expect(evaluate('2*3!', deg)).toBe(12);
    expect(evaluate('2^3!', deg)).toBe(64);
  });

  it('supports scientific notation', () => {
    expect(evaluate('2E3', deg)).toBe(2000);
    expect(evaluate('1.5E-3', deg)).toBeCloseTo(0.0015);
    expect(evaluate('2E3+1', deg)).toBe(2001);
  });

  it('uses the Ans value when provided', () => {
    expect(evaluate('ans*2', { angle: 'rad', ans: 4 })).toBe(8);
    expect(() => evaluate('ans', deg)).toThrow(/previous result/);
  });
});

describe('functions', () => {
  it('computes roots and logarithms', () => {
    expect(evaluate('sqrt(16)', deg)).toBe(4);
    expect(evaluate('root(3,27)', deg)).toBeCloseTo(3);
    expect(evaluate('root(3,-8)', deg)).toBeCloseTo(-2);
    expect(evaluate('cbrt(-27)', deg)).toBeCloseTo(-3);
    expect(evaluate('log(1000)', deg)).toBe(3);
    expect(evaluate('log(8,2)', deg)).toBeCloseTo(3);
    expect(evaluate('ln(e)', deg)).toBeCloseTo(1);
  });

  it('gives exact trigonometric values at right angles in degree mode', () => {
    expect(evaluate('sin(90)', deg)).toBe(1);
    expect(evaluate('cos(90)', deg)).toBe(0);
    expect(evaluate('cos(180)', deg)).toBe(-1);
    expect(evaluate('sin(180)', deg)).toBe(0);
    expect(evaluate('sin(30)', deg)).toBeCloseTo(0.5);
    expect(evaluate('tan(45)', deg)).toBeCloseTo(1);
  });

  it('uses radians when requested', () => {
    expect(evaluate('sin(pi/2)', rad)).toBeCloseTo(1);
    expect(evaluate('cos(0)', rad)).toBe(1);
  });

  it('returns inverse trigonometric values in the active angle unit', () => {
    expect(evaluate('asin(1)', deg)).toBeCloseTo(90);
    expect(evaluate('atan(1)', rad)).toBeCloseTo(Math.PI / 4);
  });

  it('computes hyperbolic and inverse hyperbolic functions', () => {
    expect(evaluate('sinh(0)', deg)).toBe(0);
    expect(evaluate('cosh(0)', deg)).toBe(1);
    expect(evaluate('asinh(0)', deg)).toBe(0);
    expect(evaluate('acosh(1)', deg)).toBe(0);
  });

  it('computes combinations and permutations', () => {
    expect(evaluate('ncr(5,2)', deg)).toBe(10);
    expect(evaluate('npr(5,2)', deg)).toBe(20);
  });
});

describe('errors', () => {
  it('reports division by zero', () => {
    expect(() => evaluate('1/0', deg)).toThrow(/Division by zero/);
  });

  it('reports complex-valued results instead of returning NaN', () => {
    expect(() => evaluate('sqrt(-1)', deg)).toThrow(MathError);
    expect(() => evaluate('(-8)^(1/3)', deg)).toThrow(/Complex result/);
    expect(() => evaluate('root(2,-4)', deg)).toThrow(/not a real value/);
  });

  it('reports domain violations', () => {
    expect(() => evaluate('log(0)', deg)).toThrow(/positive/);
    expect(() => evaluate('acos(2)', deg)).toThrow(/between -1 and 1/);
    expect(() => evaluate('tan(90)', deg)).toThrow(/undefined/);
    expect(() => evaluate('atanh(1)', deg)).toThrow(/strictly between/);
    expect(() => evaluate('2.5!', deg)).toThrow(/non-negative integers/);
  });

  it('reports overflow', () => {
    expect(() => evaluate('10^400', deg)).toThrow(/too large/);
  });

  it('reports syntax errors clearly', () => {
    expect(() => evaluate('', deg)).toThrow(/Enter an expression/);
    expect(() => evaluate('2+', deg)).toThrow(/incomplete/);
    expect(() => evaluate('(2+3', deg)).toThrow(/Missing closing parenthesis/);
    expect(() => evaluate('2+3)', deg)).toThrow(/Unmatched closing parenthesis/);
    expect(() => evaluate('1.2.3', deg)).toThrow(/two decimal points/);
    expect(() => evaluate('E3', deg)).toThrow(/Scientific notation/);
    expect(() => evaluate('foo(2)', deg)).toThrow(/Unknown function/);
    expect(() => evaluate('bar', deg)).toThrow(/Unknown name/);
    expect(() => evaluate('sin', deg)).toThrow(/needs parentheses/);
    expect(() => evaluate('sin(1,2)', deg)).toThrow(/expects/);
    expect(() => evaluate('constructor', deg)).toThrow(/Unknown name/);
  });
});
