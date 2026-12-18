import { describe, expect, it } from 'vitest';
import { compileGraphExpression } from './functions';
import {
  advance,
  describeValues,
  findParameters,
  newParameter,
  plainDecimal,
  substituteParameters,
  valuesOf,
  withRange,
  withValue,
} from './parameters';

describe('finding parameters', () => {
  it('finds the letters used as parameters, in order, once each', () => {
    expect(findParameters('a*sin(b*x) + c')).toEqual(['a', 'b', 'c']);
    expect(findParameters('a*x^2 + b*x + a')).toEqual(['a', 'b']);
    expect(findParameters('m*x + k')).toEqual(['m', 'k']);
  });

  it('never mistakes a function name or constant for parameters', () => {
    expect(findParameters('sin(x)')).toEqual([]);
    expect(findParameters('tan(x) + atan(x) + tanh(x) + atanh(x)')).toEqual([]);
    expect(findParameters('sec(x) + csc(x) + cot(x)')).toEqual([]);
    expect(findParameters('sqrt(x) + abs(x) + ln(x) + log(x) + exp(x)')).toEqual([]);
    expect(findParameters('cosh(x) + sinh(x) + asinh(x) + acosh(x)')).toEqual([]);
    expect(findParameters('e^x + pi*x')).toEqual([]);
  });

  it('reads implicit multiplication, and ignores x and letters that are not parameters', () => {
    expect(findParameters('ax')).toEqual(['a']);
    expect(findParameters('2ab')).toEqual(['a', 'b']);
    expect(findParameters('asin(x)')).toEqual([]);
    expect(findParameters('a sin(x)')).toEqual(['a']);
    expect(findParameters('x^2 + y')).toEqual([]);
    expect(findParameters('A*sin(B*x)')).toEqual(['a', 'b']);
    expect(findParameters('')).toEqual([]);
  });
});

describe('substituting parameters', () => {
  it('replaces each letter by its value in brackets', () => {
    expect(substituteParameters('a*sin(b*x)', { a: 2, b: -1.5 })).toBe('(2)*sin((-1.5)*x)');
    expect(substituteParameters('ax + c', { a: 3, c: 0.25 })).toBe('(3)x + (0.25)');
    expect(substituteParameters('a sin(x)', { a: 2 })).toBe('(2) sin(x)');
    expect(substituteParameters('asin(x)', { a: 2 })).toBe('asin(x)');
    expect(substituteParameters('A*x', { a: 2 })).toBe('(2)*x');
  });

  it('leaves everything else alone', () => {
    expect(substituteParameters('sin(x) + tan(x)', { a: 2 })).toBe('sin(x) + tan(x)');
    expect(substituteParameters('a*x', {})).toBe('a*x');
    expect(substituteParameters('x^2 + e^x', { a: 1 })).toBe('x^2 + e^x');
  });

  it('never writes an exponent, which the Calculus parser would misread', () => {
    expect(plainDecimal(1e-7)).toBe('0.0000001');
    expect(plainDecimal(1e-12)).toBe('0');
    expect(plainDecimal(2.5)).toBe('2.5');
    expect(plainDecimal(-3)).toBe('-3');
    expect(plainDecimal(123456789)).toBe('123456789');
    expect(plainDecimal(Number.NaN)).toBe('0');
    expect(substituteParameters('a*x', { a: 1e-7 })).toBe('(0.0000001)*x');
  });

  it('produces formulas the graphing engine evaluates correctly', () => {
    const f = compileGraphExpression(substituteParameters('a*x^2 + b*x + c', { a: 2, b: -3, c: 1 }));
    expect(f.evaluate(2)).toBeCloseTo(3, 12);
    const g = compileGraphExpression(substituteParameters('a*sin(b*x)', { a: 2, b: 0.5 }));
    expect(g.evaluate(Math.PI)).toBeCloseTo(2, 12);
    const h = compileGraphExpression(substituteParameters('a^x', { a: 2 }));
    expect(h.evaluate(10)).toBeCloseTo(1024, 9);
    const k = compileGraphExpression(substituteParameters('x^a', { a: -1 }));
    expect(k.evaluate(4)).toBeCloseTo(0.25, 12);
  });
});

describe('slider settings', () => {
  it('starts at 1 on a -5 to 5 slider', () => {
    expect(newParameter('a')).toEqual({ name: 'a', value: 1, min: -5, max: 5, playing: false });
  });

  it('widens the range when a value outside it is typed', () => {
    const parameter = withValue(newParameter('a'), 12.5);
    expect(parameter.value).toBe(12.5);
    expect(parameter.max).toBe(12.5);
    expect(parameter.min).toBe(-5);
    expect(withValue(newParameter('a'), Number.NaN)).toEqual(newParameter('a'));
    expect(withValue(newParameter('a'), 1e12).value).toBe(1e6);
  });

  it('changes the range and keeps the value inside it', () => {
    const parameter = withRange({ ...newParameter('a'), value: 4 }, -1, 2);
    expect(parameter).toMatchObject({ min: -1, max: 2, value: 2 });
    expect(withRange(newParameter('a'), 3, 3)).toEqual(newParameter('a'));
    expect(withRange(newParameter('a'), 3, -3)).toEqual(newParameter('a'));
  });

  it('collects the values for substitution and describes them', () => {
    const parameters = [withValue(newParameter('a'), 2), withValue(newParameter('b'), -0.5)];
    expect(valuesOf(parameters)).toEqual({ a: 2, b: -0.5 });
    expect(describeValues(parameters)).toBe('a = 2, b = -0.5');
  });
});

describe('animation', () => {
  it('sweeps the slider in five seconds', () => {
    const start = { ...newParameter('a'), value: -5 };
    const moved = advance(start, 1, 1);
    expect(moved.parameter.value).toBeCloseTo(-3, 12);
    expect(moved.direction).toBe(1);
  });

  it('bounces off both ends without leaving the range', () => {
    const top = advance({ ...newParameter('a'), value: 4.5 }, 1, 1);
    expect(top.parameter.value).toBe(5);
    expect(top.direction).toBe(-1);
    const bottom = advance({ ...newParameter('a'), value: -4.5 }, -1, 1);
    expect(bottom.parameter.value).toBe(-5);
    expect(bottom.direction).toBe(1);
  });

  it('covers the whole range and returns, over many frames', () => {
    let parameter = { ...newParameter('a'), value: 0 };
    let direction: 1 | -1 = 1;
    let min = Infinity;
    let max = -Infinity;
    for (let frame = 0; frame < 700; frame += 1) {
      ({ parameter, direction } = advance(parameter, direction, 1 / 60));
      min = Math.min(min, parameter.value);
      max = Math.max(max, parameter.value);
    }
    expect(min).toBe(-5);
    expect(max).toBe(5);
  });
});
