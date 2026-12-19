import { describe, expect, it } from 'vitest';
import { CalculusError } from './errors';
import { formatExpr } from './format';
import { parseExpression } from './expr';
import { evalAt } from './evaluate';
import { integrateIndefinite, linearParts } from './integrate';

const POINTS = [0.37, 0.81, 1.23, 1.9, 2.6];

function integrate(source: string) {
  return integrateIndefinite(parseExpression(source));
}

function expectAntiderivative(source: string, points: number[] = POINTS) {
  const f = parseExpression(source);
  const { expr: F } = integrate(source);
  const h = 1e-6;
  for (const p of points) {
    const target = evalAt(f, p);
    if (!Number.isFinite(target)) continue;
    const slope = (evalAt(F, p + h) - evalAt(F, p - h)) / (2 * h);
    expect(Math.abs(slope - target), `d/dx of antiderivative of ${source} at ${p}`).toBeLessThan(1e-5 * (1 + Math.abs(target)));
  }
  return formatExpr(F);
}

function expectUnsupported(source: string) {
  expect(() => integrate(source), source).toThrow(CalculusError);
}

describe('linearParts', () => {
  it('recognises a·x + b with nonzero slope', () => {
    expect(linearParts(parseExpression('3x - 2'))).toEqual({
      a: expect.anything(),
      b: expect.anything(),
    });
    expect(linearParts(parseExpression('x^2'))).toBeNull();
    expect(linearParts(parseExpression('5'))).toBeNull();
  });
});

describe('table antiderivatives', () => {
  it.each([
    'x^3',
    'x^-2',
    'x^(1/2)',
    'x^0.5',
    'sin(x)',
    'cos(x)',
    'exp(x)',
    'sinh(x)',
    'cosh(x)',
    'sec(x)^2',
    'csc(x)^2',
    '1/x',
    '1/(x^2+1)',
    '1/√(1-x^2)',
    '1/√(x^2+1)',
    '1/√(x^2-1)',
    '1/(1-x^2)',
    '1/(x^2-1)',
    '1/cos(x)^2',
    '1/sin(x)^2',
  ])('antiderivative of %s verifies numerically', (source) => {
    expectAntiderivative(source, [0.37, 0.81, 1.23, 1.9, 2.6, -0.64, -1.4]);
  });

  it('gives ln|x| for 1/x', () => {
    const { expr } = integrate('1/x');
    expect(formatExpr(expr)).toContain('ln');
  });
});

describe('linearity and constants', () => {
  it('pulls out constant multiples', () => {
    expectAntiderivative('7 * x^2');
    expectAntiderivative('-3 * sin(x)');
  });

  it('integrates sums and differences term by term', () => {
    expectAntiderivative('x^2 + 3x - 4');
    expectAntiderivative('exp(x) - cos(x)');
  });

  it('integrates a constant as c·x', () => {
    expectAntiderivative('5');
  });

  it('integrates |x| to x·|x|/2', () => {
    expectAntiderivative('abs(x)');
  });
});

describe('linear substitution', () => {
  it.each([
    'sin(2x + 1)',
    '(3x - 1)^4',
    'exp(-x)',
    'cos(5x)',
    '1/(2x+3)',
    'sqrt(3x+1)',
  ])('handles %s', (source) => {
    expectAntiderivative(source, [0.37, 0.81, 1.23, 1.9, 2.6, -0.5]);
  });
});

describe('u-substitution', () => {
  it.each([
    '2x * cos(x^2)',
    'x * exp(x^2)',
    'sin(x) * cos(x)',
    'x / (x^2 + 1)',
    '2x * (x^2 + 1)^3',
  ])('handles %s', (source) => {
    expectAntiderivative(source, [0.37, 0.81, 1.23, 1.9, -0.5]);
  });
});

describe('integration by parts', () => {
  it.each([
    'x * exp(x)',
    'x * sin(x)',
    'x * cos(x)',
    'x^2 * exp(3x)',
    'x^2 * sin(x)',
    'x * cosh(x)',
    'x * ln(x)',
    'x^2 * ln(x)',
    'x * atan(x)',
    'x^2 * atan(x)',
    'x * atanh(x)',
  ])('handles %s', (source) => {
    expectAntiderivative(source, [0.37, 0.81, -0.64, -0.3]);
  });

  it.each(['x * asin(x)', 'x * acos(x)', 'x * asinh(x)', 'x * acosh(x)'])(
    'rejects %s because its remaining integral needs trigonometric substitution',
    (source) => {
      expectUnsupported(source);
    },
  );

  it('gives a readable exact result for x·e^x', () => {
    const text = formatExpr(integrate('x * exp(x)').expr);
    expect(text).toContain('exp(x)');
  });
});

describe('rational functions', () => {
  it('integrates 1/(x²+1) to arctan', () => {
    expectAntiderivative('1/(x^2+1)');
  });

  it('integrates 1/(x²−1) with a logarithm pair', () => {
    expectAntiderivative('1/(x^2-1)', [0.37, 0.81, -0.64, -1.4, 2.6]);
  });

  it.each(['x^2/(x^2+1)', 'x^3/(x+1)', '(2x^2+3)/(x^2+1)', 'x^4/(x^2-1)'])('divides %s before integrating', (source) => {
    expectAntiderivative(source, [0.37, 0.81, -0.64, 1.9, 2.6]);
  });
});

describe('unsupported integrands', () => {
  it.each([
    'exp(x^2)',
    'sin(x^2)',
    'sqrt(sin(x))',
    'ln(x)/x * exp(x^2)',
  ])('rejects %s with an unsupported error', (source) => {
    expectUnsupported(source);
  });
});

describe('steps', () => {
  it('records at least one step for every result', () => {
    const { steps } = integrate('x * exp(x)');
    expect(steps.length).toBeGreaterThan(0);
  });
});
