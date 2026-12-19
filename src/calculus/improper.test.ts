import { describe, expect, it } from 'vitest';
import { parseExpression } from './expr';
import { parseTarget } from './bounds';
import { computeImproper, type ImproperResult } from './improper';
import { formatExpr } from './format';

function improper(f: string, lower: string, upper: string): ImproperResult {
  return computeImproper(parseExpression(f), parseTarget(lower), parseTarget(upper));
}

describe('convergent improper integrals', () => {
  it('converges to 1 for 1/x^2 on [1, ∞)', () => {
    const result = improper('1/x^2', '1', '∞');
    expect(result.verdict).toBe('convergent');
    expect(result.approx).toBeCloseTo(1, 10);
    expect(result.exact).toBe(true);
  });

  it('converges to 1 for e^x on (−∞, 0]', () => {
    const result = improper('e^x', '-∞', '0');
    expect(result.verdict).toBe('convergent');
    expect(result.approx).toBeCloseTo(1, 10);
  });

  it('converges to π for 1/(1+x^2) on the whole line', () => {
    const result = improper('1/(1+x^2)', '-∞', '∞');
    expect(result.verdict).toBe('convergent');
    expect(result.approx).toBeCloseTo(Math.PI, 10);
  });

  it('converges to 2 for 1/√x on (0, 1]', () => {
    const result = improper('x^(-1/2)', '0', '1');
    expect(result.verdict).toBe('convergent');
    expect(result.approx).toBeCloseTo(2, 10);
  });

  it('converges to −1 for ln(x) on (0, 1]', () => {
    const result = improper('ln(x)', '0', '1');
    expect(result.verdict).toBe('convergent');
    expect(result.approx).toBeCloseTo(-1, 10);
  });

  it('flips the sign when the limits are reversed', () => {
    const forward = improper('1/x^2', '1', '∞');
    const backward = improper('1/x^2', '∞', '1');
    expect(backward.approx).toBeCloseTo(-(forward.approx ?? NaN), 12);
  });
});

describe('divergent improper integrals', () => {
  it('diverges for 1/x on [1, ∞)', () => {
    const result = improper('1/x', '1', '∞');
    expect(result.verdict).toBe('divergent');
    expect(result.summary).toContain('diverges');
  });

  it('diverges for 1/x on (0, 1]', () => {
    expect(improper('1/x', '0', '1').verdict).toBe('divergent');
  });

  it('diverges for 1/x^2 across the interior singularity at 0', () => {
    expect(improper('1/x^2', '-1', '1').verdict).toBe('divergent');
  });

  it('diverges when the antiderivative has no limit, as for sin(x) on [1, ∞)', () => {
    const result = improper('sin(x)', '1', '∞');
    expect(result.verdict).toBe('divergent');
    expect(result.summary).toContain('diverges');
  });
});

describe('scope limits', () => {
  it('does not guess for a Gaussian tail with no elementary antiderivative', () => {
    const result = improper('e^(-x^2)', '0', '∞');
    expect(result.verdict).toBe('unresolved');
    expect(result.value).toBeNull();
  });

  it('reports the exact value text for a convergent integral', () => {
    const result = improper('1/x^2', '1', '∞');
    expect(result.value).not.toBeNull();
    if (result.value) expect(formatExpr(result.value)).toBe('1');
  });
});
