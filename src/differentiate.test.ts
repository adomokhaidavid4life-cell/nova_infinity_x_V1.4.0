import { describe, expect, it } from 'vitest';
import { CalculusError } from './errors';
import { formatExpr } from './format';
import { parseExpression } from './expr';
import { differentiate, higherDerivatives } from './differentiate';
import { evalAt } from './evaluate';

const deriv = (source: string) => differentiate(parseExpression(source));

function centralDifference(f: (x: number) => number, x: number): number {
  const h = 1e-6;
  return (f(x + h) - f(x - h)) / (2 * h);
}

function expectMatchesNumerically(source: string, points: number[]) {
  const e = parseExpression(source);
  const d = differentiate(e).expr;
  for (const p of points) {
    const expected = centralDifference((x) => evalAt(e, x), p);
    const actual = evalAt(d, p);
    expect(Math.abs(actual - expected), `d/dx ${source} at ${p}`).toBeLessThan(1e-5 * Math.max(1, Math.abs(expected)));
  }
}

describe('parsing', () => {
  it('reads implicit multiplication and precedence', () => {
    expect(formatExpr(parseExpression('2x^2 + 3x'))).toBe('2·x^2 + 3·x');
    expect(formatExpr(parseExpression('-x^2'))).toBe('−x^2');
    expect(formatExpr(parseExpression('2^-1'))).toBe('2^(−1)');
  });

  it('reads sqrt, log as natural log and unicode symbols', () => {
    expect(formatExpr(parseExpression('√(x^2+1)'))).toBe('√(x^2 + 1)');
    expect(formatExpr(parseExpression('log(x)'))).toBe('ln(x)');
    expect(formatExpr(parseExpression('π x'))).toBe('π·x');
  });

  it('rejects unknown names, unclosed brackets and empty input', () => {
    expect(() => parseExpression('y + 1')).toThrow(CalculusError);
    expect(() => parseExpression('sin x')).toThrow(/brackets/);
    expect(() => parseExpression('(x + 1')).toThrow(/bracket/);
    expect(() => parseExpression('   ')).toThrow(/Enter an expression/);
    expect(() => parseExpression('x +')).toThrow(CalculusError);
  });
});

describe('differentiation rules', () => {
  it('differentiates polynomials with the power and sum rules', () => {
    expect(formatExpr(deriv('x^3').expr)).toBe('3·x^2');
    expect(formatExpr(deriv('5').expr)).toBe('0');
    expect(formatExpr(deriv('x').expr)).toBe('1');
    expectMatchesNumerically('4x^5 - 3x^2 + 7x - 9', [-2, 0.5, 3]);
  });

  it('handles negative and fractional exponents', () => {
    expectMatchesNumerically('x^(-3)', [0.7, 2]);
    expectMatchesNumerically('√(x)', [0.25, 4]);
    expectMatchesNumerically('x^(3/2)', [1.5]);
  });

  it('applies the product and quotient rules', () => {
    expectMatchesNumerically('x^2 * sin(x)', [0.3, 2]);
    expectMatchesNumerically('(x^2 + 1)/(x - 3)', [0, 2, 5]);
    expect(deriv('x*sin(x)').steps.some((s) => s.startsWith('Product rule'))).toBe(true);
    expect(deriv('x/(x+1)').steps.some((s) => s.startsWith('Quotient rule'))).toBe(true);
  });

  it('differentiates exponentials and general powers', () => {
    expectMatchesNumerically('e^(2x)', [0, 1]);
    expectMatchesNumerically('2^x', [0.5, 2]);
    expectMatchesNumerically('x^x', [0.5, 2]);
    expectMatchesNumerically('x^(sin(x))', [0.5, 2]);
  });

  it('differentiates logarithms and all trigonometric functions', () => {
    expectMatchesNumerically('ln(x^2+1)', [0, 2]);
    expectMatchesNumerically('sin(x)+cos(x)+tan(x)', [0.2, 0.9]);
    expectMatchesNumerically('cot(x)+sec(x)+csc(x)', [0.4, 1.1]);
  });

  it('differentiates inverse trigonometric functions', () => {
    expectMatchesNumerically('asin(x)+acos(x)', [-0.5, 0.3]);
    expectMatchesNumerically('atan(2x)', [-1, 0.5]);
  });

  it('differentiates hyperbolic and inverse hyperbolic functions', () => {
    expectMatchesNumerically('sinh(x)*cosh(x)', [0.4, -1]);
    expectMatchesNumerically('tanh(x)', [0.5]);
    expectMatchesNumerically('asinh(x)', [0.5, 3]);
    expectMatchesNumerically('acosh(x)', [1.5, 4]);
    expectMatchesNumerically('atanh(x)', [0.2, -0.6]);
  });

  it('applies the chain rule through nested functions', () => {
    expectMatchesNumerically('sin(cos(x^2))', [0.5, 1.2]);
    expect(deriv('sin(x^2)').steps.some((s) => s.startsWith('Chain rule'))).toBe(true);
  });

  it('gives exact symbolic forms for simple cases', () => {
    expect(formatExpr(deriv('e^x').expr)).toBe('e^x');
    expect(formatExpr(deriv('ln(x)').expr)).toBe('1/x');
    expect(formatExpr(deriv('sin(x)').expr)).toBe('cos(x)');
  });

  it('reports undifferentiable absolute value as unsupported', () => {
    expect(() => deriv('abs(x)')).toThrow(/Absolute value/);
  });

  it('computes higher derivatives', () => {
    const series = higherDerivatives(parseExpression('x^4'), 3).map((d) => formatExpr(d.expr));
    expect(series).toEqual(['4·x^3', '12·x^2', '24·x']);
    const sine = higherDerivatives(parseExpression('sin(x)'), 4).map((d) => formatExpr(d.expr));
    expect(sine).toEqual(['cos(x)', '−sin(x)', '−cos(x)', 'sin(x)']);
  });
});
