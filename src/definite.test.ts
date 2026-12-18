import { describe, expect, it } from 'vitest';
import { parseExpression } from './expr';
import { computeDefinite, type DefiniteResult } from './definite';
import { formatExpr } from './format';

function definite(f: string, lower: string, upper: string): DefiniteResult {
  return computeDefinite(parseExpression(f), parseExpression(lower), parseExpression(upper));
}

describe('exact definite integrals', () => {
  it('evaluates the antiderivative at both endpoints', () => {
    const result = definite('x^2', '0', '1');
    expect(result.kind).toBe('exact');
    if (result.kind !== 'exact') return;
    expect(result.approx).toBeCloseTo(1 / 3, 10);
    expect(formatExpr(result.value)).toContain('1/3');
  });

  it('gives exact 2 for the sine over a half period', () => {
    const result = definite('sin(x)', '0', 'pi');
    expect(result.kind).toBe('exact');
    if (result.kind !== 'exact') return;
    expect(result.approx).toBeCloseTo(2, 10);
  });

  it('flips the sign when the limits are reversed', () => {
    const forward = definite('x', '0', '2');
    const backward = definite('x', '2', '0');
    expect(forward.kind).toBe('exact');
    expect(backward.kind).toBe('exact');
    if (forward.kind !== 'exact' || backward.kind !== 'exact') return;
    expect(backward.approx).toBeCloseTo(-forward.approx, 12);
  });

  it('returns zero for equal limits', () => {
    const result = definite('1/(1+x^2)', '3', '3');
    expect(result.kind).toBe('exact');
    if (result.kind !== 'exact') return;
    expect(result.approx).toBe(0);
  });

  it('integrates 1/x over [1, e] to 1', () => {
    const result = definite('1/x', '1', 'e');
    expect(result.kind).toBe('exact');
    if (result.kind !== 'exact') return;
    expect(result.approx).toBeCloseTo(1, 10);
  });
});

describe('numerical fallback', () => {
  it('estimates a Gaussian integral that has no elementary antiderivative', () => {
    const result = definite('e^(x^2)', '0', '1');
    expect(result.kind).toBe('numerical');
    if (result.kind !== 'numerical') return;
    expect(result.approx).toBeCloseTo(1.46265174590718, 8);
    expect(result.error).toBeLessThan(1e-8);
  });
});

describe('endpoint and domain failures', () => {
  it('refuses an integrand that is unbounded at an endpoint', () => {
    const result = definite('1/x', '0', '1');
    expect(result.kind).toBe('failed');
    if (result.kind !== 'failed') return;
    expect(result.reason).toContain('improper');
  });

  it('refuses ln(x) on [0, 1] because it is undefined at 0', () => {
    expect(definite('ln(x)', '0', '1').kind).toBe('failed');
  });

  it('refuses non-finite limits', () => {
    expect(definite('x', '1/0', '1').kind).toBe('failed');
  });
});
